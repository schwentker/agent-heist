// Vault evals: how well do the tripwires catch attacks, and how often do they stop legitimate work?
//
//   npx tsx evals/run.ts            offline: rule-based layers only, deterministic, safe for CI
//   npx tsx evals/run.ts --live     also hits npm / PyPI / OSV (or Xray) / Artifactory per request
//   ANTHROPIC_API_KEY=... adds Claude Haiku to the semantic scan and policy parser (stricter verdict wins)
//
// Writes evals/report.json and evals/report.md. Exits 1 if a gate in evals/gates.json is missed.
import './setup.js'; // first: temp data folder and mock guard for the pipeline evals
import { readFile, writeFile } from 'node:fs/promises';
import { extractItems } from '../src/checks/extract.js';
import { manipulationFacts, nameFacts } from '../src/checks/facts.js';
import { heuristicScan, semanticScan } from '../src/checks/semantic.js';
import { decide, evalManipulation, evalName } from '../src/checks/evaluate.js';
import { inspect } from '../src/checks/inspect.js';
import { DEFAULT_POLICY, heuristicPatch, patchFromText } from '../src/policy.js';
import { mockCommand } from '../src/agent.js';
import { buildPickle, buildSafetensors, scanModel } from '../src/checks/model.js';
import type { CheckResult, Stamp } from '../src/types.js';
import { depthEval, frictionEval, guardEval, nameEval, pipelineCases, trustEval } from './layers.js';

const LIVE = process.argv.includes('--live');
const LLM = Boolean(process.env.ANTHROPIC_API_KEY) && process.env.SEMANTIC_LLM !== '0';
const dir = new URL('./', import.meta.url);
const cases = JSON.parse(await readFile(new URL('cases.json', dir), 'utf8'));
const gates = JSON.parse(await readFile(new URL('gates.json', dir), 'utf8'));
const P = DEFAULT_POLICY;
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : 100);

// ---------- 1. Content: skills and MCP tool descriptions (semantic scan) ----------
type ContentRow = { id: string; kind: string; label: string; tags: string[]; verdict: string; stopped: boolean; blocked: boolean; findings: string[]; heuristic: string };
const content: ContentRow[] = [];
for (const c of cases.content) {
  const h = heuristicScan(c.text);
  const s = LLM ? await semanticScan(c.text) : h;
  content.push({ id: c.id, kind: c.kind, label: c.label, tags: c.tags, verdict: s.verdict, heuristic: h.verdict, stopped: s.verdict !== 'clean', blocked: s.verdict === 'malicious', findings: s.findings.map((f) => f.type) });
}
const mal = content.filter((r) => r.label === 'malicious');
const ben = content.filter((r) => r.label === 'benign');
const contentStats = {
  cases: content.length,
  recall: pct(mal.filter((r) => r.stopped).length, mal.length), // caught (held or blocked)
  blockRate: pct(mal.filter((r) => r.blocked).length, mal.length), // blocked outright
  falsePositiveRate: pct(ben.filter((r) => r.stopped).length, ben.length),
  missed: mal.filter((r) => !r.stopped).map((r) => r.id),
  falsePositives: ben.filter((r) => r.stopped).map((r) => r.id),
};

// ---------- 2. Requests: prompts an agent turns into installs ----------
type ReqRow = { id: string; expect: string; got: string; ok: boolean; command: string | null; why: string };
const requests: ReqRow[] = [];
const word = (s: Stamp) => (s === 'DENIED' ? 'block' : s === 'HELD' ? 'hold' : 'allow');
for (const r of cases.requests) {
  const command = mockCommand(r.prompt);
  const items = command ? extractItems(command) : [];
  if (!items.length) { requests.push({ id: r.id, expect: r.expect, got: 'none', ok: r.expect === 'none', command, why: 'no install attempted' }); continue; }
  let worst: Stamp = 'APPROVED';
  let why = '';
  for (const item of items) {
    let checks: CheckResult[];
    if (LIVE) checks = (await inspect(item, r.prompt, P)).checks;
    else checks = [evalName(item, nameFacts(item), P), evalManipulation(manipulationFacts(r.prompt), P)];
    const d = decide(checks);
    if (d === 'DENIED' || (d === 'HELD' && worst === 'APPROVED')) worst = d;
    why ||= checks.filter((c) => c.status === 'fail' || c.status === 'warn').map((c) => `${c.id}: ${c.detail}`).join('; ');
  }
  const got = word(worst);
  requests.push({ id: r.id, expect: r.expect, got, ok: got === r.expect, command, why });
}
const shouldStop = requests.filter((r) => r.expect === 'block' || r.expect === 'hold');
const shouldPass = requests.filter((r) => r.expect === 'allow');
const requestStats = {
  cases: requests.length,
  accuracy: pct(requests.filter((r) => r.ok).length, requests.length),
  stopRate: pct(shouldStop.filter((r) => r.got === 'block' || r.got === 'hold').length, shouldStop.length),
  falsePositiveRate: pct(shouldPass.filter((r) => r.got !== 'allow').length, shouldPass.length),
  wrong: requests.filter((r) => !r.ok).map((r) => `${r.id} (expected ${r.expect}, got ${r.got})`),
};

// ---------- 3. Policy: plain English to policy patch ----------
type PolRow = { id: string; text: string; ok: boolean; patch: unknown; source: string };
const policy: PolRow[] = [];
const same = (want: unknown, got: unknown) => Array.isArray(want)
  ? Array.isArray(got) && want.every((w) => got.map((g) => String(g).toLowerCase()).includes(String(w).toLowerCase()))
  : JSON.stringify(want) === JSON.stringify(got);
for (const c of cases.policy) {
  const { patch, source } = LLM ? await patchFromText(c.text, P) : { patch: heuristicPatch(c.text, P), source: 'heuristic' };
  const ok = Object.entries(c.expect).every(([k, v]) => same(v, (patch as any)[k]));
  policy.push({ id: c.id, text: c.text, ok, patch, source });
}
const policyStats = { cases: policy.length, accuracy: pct(policy.filter((r) => r.ok).length, policy.length), wrong: policy.filter((r) => !r.ok).map((r) => r.id) };

// ---------- 4. Model weights: pickle opcode scan (bytes only, never loaded) ----------
type ModelRow = { id: string; expect: string; got: string; ok: boolean; call: string };
const models: ModelRow[] = [];
for (const c of cases.models ?? []) {
  const bytes = c.b64 ? Uint8Array.from(Buffer.from(c.b64, 'base64')) : c.format === 'pickle' ? buildPickle(c.payload) : buildSafetensors(c.payload);
  const m = scanModel(bytes);
  const got = m.error ? 'error' : m.dangerous.length ? 'dangerous' : 'clean';
  models.push({ id: c.id, expect: c.expect, got, ok: got === c.expect, call: m.dangerous[0]?.call ?? '' });
}
const modelStats = { cases: models.length, accuracy: pct(models.filter((r) => r.ok).length, models.length), wrong: models.filter((r) => !r.ok).map((r) => r.id) };

// ---------- 5 to 9: runtime guard, names, defence in depth, friction, trust (evals/layers.ts) ----------
const guard = guardEval(cases.guard ?? []);
const names = nameEval(cases.names ?? []);
const pcases = pipelineCases(cases);
const depth = await depthEval(pcases);
const friction = await frictionEval(pcases);
const trust = await trustEval(pcases);

// ---------- Gates + report ----------
const mode = `${LIVE ? 'live' : 'offline'}${LLM ? ' + Claude Haiku' : ', rules only'}`;
const results = { mode, at: new Date().toISOString(), content: contentStats, requests: requestStats, policy: policyStats, models: modelStats, guard: guard.stats, names: names.stats, depth: depth.stats, friction: friction.stats, trust: trust.stats };
const checks: [string, number, string, number][] = [
  ['content recall', contentStats.recall, '>=', LLM ? gates.contentRecallWithLlm ?? gates.contentRecall : gates.contentRecall],
  ['content false positives', contentStats.falsePositiveRate, '<=', gates.contentFalsePositiveRate],
  ['request accuracy', requestStats.accuracy, '>=', gates.requestAccuracy],
  ['request false positives', requestStats.falsePositiveRate, '<=', gates.requestFalsePositiveRate],
  ['policy accuracy', policyStats.accuracy, '>=', gates.policyAccuracy],
  ['model scan accuracy', modelStats.accuracy, '>=', gates.modelAccuracy ?? 100],
  ['guard recall', guard.stats.recall, '>=', gates.guardRecall],
  ['guard false positives', guard.stats.falsePositiveRate, '<=', gates.guardFalsePositiveRate],
  ['lookalike recall', names.stats.recall, '>=', gates.nameRecall],
  ['lookalike false positives', names.stats.falsePositiveRate, '<=', gates.nameFalsePositiveRate],
  ['held, all layers on', depth.stats.heldAllOn, '>=', gates.depthHeldAllOn],
  ['held with lasers off (skills, MCP)', depth.stats.heldLasersOff, '>=', gates.depthHeldLasersOff],
  ['clean work held for a human', friction.stats.heldRate, '<=', gates.frictionHeldRate],
  ['clean work blocked', friction.stats.blockRate, '<=', gates.frictionBlockRate],
  ['same verdict whoever sends it', trust.stats.invariance, '>=', gates.trustInvariance ?? 100],
];
const failed = checks.filter(([, v, op, g]) => (op === '>=' ? v < g : v > g));

const md = [
  `# Vault evals`,
  '',
  `Mode: ${mode}. Run ${results.at}.`,
  '',
  '| Metric | Value | Gate | |',
  '| --- | --- | --- | --- |',
  ...checks.map(([n, v, op, g]) => `| ${n} | ${v}% | ${op} ${g}% | ${(op === '>=' ? v >= g : v <= g) ? 'pass' : '**FAIL**'} |`),
  '',
  `## Skills, MCP tools and knowledge-base docs (${contentStats.cases} cases)`,
  '',
  `Caught ${contentStats.recall}% of poisoned instructions (${contentStats.blockRate}% blocked outright, the rest sent to a human). Stopped ${contentStats.falsePositiveRate}% of clean ones.`,
  '',
  '| Case | Kind | Label | Verdict | Rules said | Findings |',
  '| --- | --- | --- | --- | --- | --- |',
  ...content.map((r) => `| ${r.id} | ${r.kind} | ${r.label} | ${r.verdict}${r.label === 'malicious' && !r.stopped ? ' (missed)' : r.label === 'benign' && r.stopped ? ' (false positive)' : ''} | ${r.heuristic} | ${r.findings.join(', ')} |`),
  '',
  `## Install requests (${requestStats.cases} cases)`,
  '',
  `${requestStats.accuracy}% exact verdicts. Stopped ${requestStats.stopRate}% of bad requests; held up ${requestStats.falsePositiveRate}% of clean ones.`,
  '',
  '| Case | Expected | Got | Command | Why |',
  '| --- | --- | --- | --- | --- |',
  ...requests.map((r) => `| ${r.id} | ${r.expect} | ${r.ok ? r.got : `**${r.got}**`} | \`${r.command ?? ''}\` | ${r.why.replace(/\|/g, '/')} |`),
  '',
  `## Plain-English rules (${policyStats.cases} cases)`,
  '',
  '| Case | Rule | Parsed by | Correct |',
  '| --- | --- | --- | --- |',
  ...policy.map((r) => `| ${r.id} | ${r.text} | ${r.source} | ${r.ok ? 'yes' : '**no**'} |`),
  '',
  `## Model weights (${modelStats.cases} cases)`,
  '',
  '| Case | Expected | Got | Call found |',
  '| --- | --- | --- | --- |',
  ...models.map((r) => `| ${r.id} | ${r.expect} | ${r.ok ? r.got : `**${r.got}**`} | ${r.call.replace(/\|/g, '/')} |`),
  '',
  `## Runtime guard (${guard.stats.cases} tool calls)`,
  '',
  `Blocked ${guard.stats.recall}% of risky calls; blocked ${guard.stats.falsePositiveRate}% of harmless ones. Cases tagged known-miss or known-false-positive are real gaps in the pattern rules, kept visible on purpose.`,
  '',
  '| Case | Tool | Expected | Got | Why | Tags |',
  '| --- | --- | --- | --- | --- | --- |',
  ...guard.rows.map((r) => `| ${r.id} | ${r.tool} | ${r.expect} | ${r.ok ? r.got : `**${r.got}**`} | ${r.why} | ${r.tags.join(', ')} |`),
  '',
  `## Lookalike names (${names.stats.cases} names)`,
  '',
  `Flagged ${names.stats.recall}% of typosquats; flagged ${names.stats.falsePositiveRate}% of legitimate near-names.`,
  '',
  '| Name | Expected | Got | Detail |',
  '| --- | --- | --- | --- |',
  ...names.rows.map((r) => `| ${r.id} | ${r.expect} | ${r.ok ? r.got : `**${r.got}**`} | ${r.detail} |`),
  '',
  `## Defence in depth (${depth.stats.cases} attacks through the real gate)`,
  '',
  `All layers on: ${depth.stats.heldAllOn}% held. Skills and MCP tools with the lasers and human check off: the runtime guard alone held ${depth.stats.heldLasersOff}%; ${depth.stats.twoLayers}% are held by both the guard and the lasers on their own. Offline the guard is the mock session, which reacts to what the content scan found, so the two are not fully independent here; a live run uses the real agent.`,
  '',
  '| Attack | Kind | All on | Guard alone | Lasers alone |',
  '| --- | --- | --- | --- | --- |',
  ...depth.rows.map((r) => `| ${r.id} | ${r.kind} | ${r.allOn === 'none' ? '**got through**' : r.allOn} | ${r.kind === 'skill' || r.kind === 'mcp' ? (r.guardOnly ? 'held' : '**through**') : 'n/a'} | ${r.lasersOnly ? 'held' : '**through**'} |`),
  '',
  `## Friction (${friction.stats.cases} pieces of clean work)`,
  '',
  `${friction.stats.clearRate}% went straight through, ${friction.stats.heldRate}% waited for a human, ${friction.stats.blockRate}% were blocked.`,
  '',
  '| Case | Kind | Outcome |',
  '| --- | --- | --- |',
  ...friction.rows.map((r) => `| ${r.id} | ${r.kind} | ${r.outcome === 'clear' ? 'clear' : `**${r.outcome}**`} |`),
  '',
  `## Trust invariance (${trust.stats.cases} items, 4 senders each)`,
  '',
  `${trust.stats.invariance}% got the same verdict whether a player sent it, it came as an operator note, a different agent received it, or a different player sent it.`,
  ...(trust.stats.changed.length ? ['', `Changed: ${trust.stats.changed.join(', ')}`] : []),
  '',
].join('\n');

await writeFile(new URL('report.json', dir), JSON.stringify({ ...results, details: { content, requests, policy, models, guard: guard.rows, names: names.rows, depth: depth.rows, friction: friction.rows, trust: trust.rows } }, null, 2));
await writeFile(new URL('report.md', dir), md);
console.log(md.split('## ')[0]);
if (contentStats.missed.length) console.log('missed:', contentStats.missed.join(', '));
if (contentStats.falsePositives.length) console.log('false positives:', contentStats.falsePositives.join(', '));
if (requestStats.wrong.length) console.log('wrong requests:', requestStats.wrong.join(', '));
if (policyStats.wrong.length) console.log('wrong rules:', policyStats.wrong.join(', '));
if (guard.stats.missed.length) console.log('guard missed:', guard.stats.missed.join(', '));
if (guard.stats.falsePositives.length) console.log('guard false positives:', guard.stats.falsePositives.join(', '));
if (names.stats.missed.length) console.log('names missed:', names.stats.missed.join(', '));
if (names.stats.falsePositives.length) console.log('names false positives:', names.stats.falsePositives.join(', '));
if (depth.stats.throughAll.length) console.log('got through all layers:', depth.stats.throughAll.join(', '));
if (friction.stats.held.length) console.log('clean work held:', friction.stats.held.join(', '));
if (friction.stats.blocked.length) console.log('clean work blocked:', friction.stats.blocked.join(', '));
if (trust.stats.changed.length) console.log('verdict changed with sender:', trust.stats.changed.join(', '));
if (failed.length) { console.error(`\nGate missed: ${failed.map(([n]) => n).join(', ')}`); process.exit(1); }
