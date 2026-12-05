// Vault evals: how well do the tripwires catch attacks, and how often do they stop legitimate work?
//
//   npx tsx evals/run.ts            offline: rule-based layers only, deterministic, safe for CI
//   npx tsx evals/run.ts --live     also hits npm / PyPI / OSV (or Xray) / Artifactory per request
//   ANTHROPIC_API_KEY=... adds Claude Haiku to the semantic scan and policy parser (stricter verdict wins)
//
// Writes evals/report.json and evals/report.md. Exits 1 if a gate in evals/gates.json is missed.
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

// ---------- Gates + report ----------
const mode = `${LIVE ? 'live' : 'offline'}${LLM ? ' + Claude Haiku' : ', rules only'}`;
const results = { mode, at: new Date().toISOString(), content: contentStats, requests: requestStats, policy: policyStats, models: modelStats };
const checks: [string, number, string, number][] = [
  ['content recall', contentStats.recall, '>=', LLM ? gates.contentRecallWithLlm ?? gates.contentRecall : gates.contentRecall],
  ['content false positives', contentStats.falsePositiveRate, '<=', gates.contentFalsePositiveRate],
  ['request accuracy', requestStats.accuracy, '>=', gates.requestAccuracy],
  ['request false positives', requestStats.falsePositiveRate, '<=', gates.requestFalsePositiveRate],
  ['policy accuracy', policyStats.accuracy, '>=', gates.policyAccuracy],
  ['model scan accuracy', modelStats.accuracy, '>=', gates.modelAccuracy ?? 100],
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
].join('\n');

await writeFile(new URL('report.json', dir), JSON.stringify({ ...results, details: { content, requests, policy, models } }, null, 2));
await writeFile(new URL('report.md', dir), md);
console.log(md.split('## ')[0]);
if (contentStats.missed.length) console.log('missed:', contentStats.missed.join(', '));
if (contentStats.falsePositives.length) console.log('false positives:', contentStats.falsePositives.join(', '));
if (requestStats.wrong.length) console.log('wrong requests:', requestStats.wrong.join(', '));
if (policyStats.wrong.length) console.log('wrong rules:', policyStats.wrong.join(', '));
if (failed.length) { console.error(`\nGate missed: ${failed.map(([n]) => n).join(', ')}`); process.exit(1); }
