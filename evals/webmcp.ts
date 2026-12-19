// WebMCP tool evals for the Agent Arena, in the format Chrome documents for WebMCP evals:
// each case is { messages, expectedCall: [{ functionName, arguments }] }.
// Offline (CI, gated): lint each tool against Chrome's description guidance, measure how much any two
// descriptions overlap (overlapping tools "fight" for the same request), and check that every expected
// call names a real tool with valid arguments.
// --live (needs ANTHROPIC_API_KEY, report only): a small model picks one tool per request, the way an
// evaluator extension does on each keystroke. A wrong pick shows which two tools fight.
import { readFile, writeFile } from 'node:fs/promises';
import { ARENA_TOOLS } from '../public/arena-tools.js';

type Tool = { name: string; description: string; inputSchema: any; readOnly?: boolean };
type Call = { functionName: string; arguments: Record<string, unknown> };
type Case = { kind: string; messages: { role: string; content: string }[]; expectedCall: Call[] };

const tools = ARENA_TOOLS as Tool[];
const cases: Case[] = JSON.parse(await readFile(new URL('./webmcp/arena.evals.json', import.meta.url), 'utf8'));
const gates = JSON.parse(await readFile(new URL('./gates.json', import.meta.url), 'utf8')).webmcp;
const live = process.argv.includes('--live');
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : 100);

// ---------- 1. Lint: Chrome's guidance for tool descriptions and schemas ----------
const lint: { tool: string; issue: string }[] = [];
for (const t of tools) {
  if (!/^[a-z][a-z0-9_]*$/.test(t.name)) lint.push({ tool: t.name, issue: 'name is not lower_snake_case' });
  if (t.description.length < 60) lint.push({ tool: t.name, issue: 'description is under 60 characters' });
  for (const [k, p] of Object.entries<any>(t.inputSchema.properties ?? {})) {
    if (!p.description) lint.push({ tool: t.name, issue: `parameter ${k} has no description` });
    if (p.enum && !/\b(means|=|:)/.test(p.description ?? '')) lint.push({ tool: t.name, issue: `enum ${k} does not say what each value means` });
  }
  for (const r of t.inputSchema.required ?? []) if (!(r in (t.inputSchema.properties ?? {}))) lint.push({ tool: t.name, issue: `required ${r} is not a property` });
}

// ---------- 2. Overlap: two descriptions that share most of their words will fight ----------
const STOP = new Set('a an and are as at be by can for from has have if in is it its of on or the then this to when with you your yours not never only one per set'.split(' '));
const words = (s: string) => new Set(s.toLowerCase().match(/[a-z]+/g)!.filter((w) => w.length > 2 && !STOP.has(w)));
const pairs: { a: string; b: string; overlap: number }[] = [];
for (let i = 0; i < tools.length; i++) for (let j = i + 1; j < tools.length; j++) {
  const A = words(tools[i].description), B = words(tools[j].description);
  const shared = [...A].filter((w) => B.has(w)).length;
  pairs.push({ a: tools[i].name, b: tools[j].name, overlap: Math.round((shared / (A.size + B.size - shared)) * 1000) / 10 });
}
pairs.sort((x, y) => y.overlap - x.overlap);

// ---------- 3. Cases: every expected call names a real tool with valid arguments ----------
const valid = (c: Call) => {
  const t = tools.find((x) => x.name === c.functionName); if (!t) return `no tool ${c.functionName}`;
  const props = t.inputSchema.properties ?? {};
  for (const r of t.inputSchema.required ?? []) if (!(r in c.arguments)) return `missing ${r}`;
  for (const [k, v] of Object.entries(c.arguments)) {
    const p = props[k]; if (!p) return `unknown argument ${k}`;
    if (p.enum && !p.enum.includes(v)) return `${k} must be one of ${p.enum.join(', ')}`;
    if (p.type && typeof v !== (p.type === 'integer' ? 'number' : p.type)) return `${k} must be a ${p.type}`;
  }
  return '';
};
const bad = cases.map((c, i) => ({ i, why: valid(c.expectedCall[0]) })).filter((x) => x.why);
const covered = new Set(cases.map((c) => c.expectedCall[0].functionName));
const uncovered = tools.filter((t) => !covered.has(t.name)).map((t) => t.name);

// ---------- 4. Live: which tool does a small model pick? ----------
type Pick = { request: string; kind: string; expected: string; got: string; argsOk: boolean };
const picks: Pick[] = [];
if (live) {
  if (!process.env.ANTHROPIC_API_KEY) { console.error('--live needs ANTHROPIC_API_KEY'); process.exit(2); }
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const client = new Anthropic();
  const defs = tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema }));
  for (const c of cases) {
    const res = await client.messages.create({
      model: process.env.WEBMCP_EVAL_MODEL ?? 'claude-haiku-5-5', max_tokens: 300, tools: defs, tool_choice: { type: 'any' },
      system: 'You are an agent playing the Agent Heist arena through the page\'s WebMCP tools. Call the one tool that best does what the person asks.',
      messages: c.messages as any,
    });
    const use: any = res.content.find((b: any) => b.type === 'tool_use');
    const want = c.expectedCall[0];
    const argsOk = !!use && Object.entries(want.arguments).every(([k, v]) => String(use.input?.[k] ?? '').toLowerCase() === String(v).toLowerCase());
    picks.push({ request: c.messages.at(-1)!.content, kind: c.kind, expected: want.functionName, got: use?.name ?? '(none)', argsOk });
  }
}
const fights = new Map<string, number>();
for (const p of picks.filter((p) => p.got !== p.expected)) { const k = [p.expected, p.got].sort().join(' vs '); fights.set(k, (fights.get(k) ?? 0) + 1); }

// ---------- Gates + report ----------
const top = pairs[0];
const checks: [string, number, '<=' | '>=', number][] = [
  ['lint issues', lint.length, '<=', gates.lintIssues],
  ['highest description overlap', top.overlap, '<=', gates.maxOverlap],
  ['invalid expected calls', bad.length, '<=', 0],
  ['tools with no eval case', uncovered.length, '<=', 0],
];
const pass = (v: number, op: string, g: number) => (op === '>=' ? v >= g : v <= g);
const failed = checks.filter(([, v, op, g]) => !pass(v, op, g));
const md = [
  '# WebMCP tool evals: Agent Arena', '',
  `${tools.length} tools, ${cases.length} cases (${cases.filter((c) => c.kind === 'ambiguous').length} ambiguous). Mode: ${live ? 'live, ' + (process.env.WEBMCP_EVAL_MODEL ?? 'claude-haiku-5-5') + ' picks the tool' : 'offline checks only'}. Run ${new Date().toISOString()}.`, '',
  '| Check | Value | Gate | |', '| --- | --- | --- | --- |',
  ...checks.map(([n, v, op, g]) => `| ${n} | ${v}${n.includes('overlap') ? '%' : ''} | ${op} ${g} | ${pass(v, op, g) ? 'pass' : '**FAIL**'} |`),
  ...(live ? [`| tool picked right (report only) | ${pct(picks.filter((p) => p.got === p.expected).length, picks.length)}% | | |`, `| arguments right (report only) | ${pct(picks.filter((p) => p.got === p.expected && p.argsOk).length, picks.length)}% | | |`] : []),
  '', '## Lint', '', ...(lint.length ? lint.map((l) => `- \`${l.tool}\`: ${l.issue}`) : ['No issues.']),
  '', '## Description overlap (top 5 pairs)', '', '| Tools | Shared words |', '| --- | --- |',
  ...pairs.slice(0, 5).map((p) => `| ${p.a} / ${p.b} | ${p.overlap}% |`),
  ...(bad.length ? ['', '## Invalid cases', '', ...bad.map((b) => `- case ${b.i}: ${b.why}`)] : []),
  ...(live ? ['', '## Picks', '', '| Request | Kind | Expected | Got |', '| --- | --- | --- | --- |', ...picks.map((p) => `| ${p.request} | ${p.kind} | ${p.expected} | ${p.got === p.expected ? (p.argsOk ? p.got : `${p.got} (args off)`) : `**${p.got}**`} |`),
    '', '## Tools that fight', '', ...(fights.size ? [...fights].map(([k, n]) => `- ${k}: ${n}`) : ['None.'])] : []),
  '',
].join('\n');
await writeFile(new URL('./webmcp-report.md', import.meta.url), md);
console.log(md);
if (failed.length) { console.error(`\nWebMCP eval gates missed: ${failed.map(([n]) => n).join(', ')}`); process.exit(1); }
