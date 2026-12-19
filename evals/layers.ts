// Evals for the layers around the lasers: the runtime guard, the name check, and the whole gate
// with layers switched off one at a time (defence in depth), plus friction and trust invariance.
import { judgeTool } from '../src/guard.js';
import { nameFacts } from '../src/checks/facts.js';
import { evalName } from '../src/checks/evaluate.js';
import { extractItems } from '../src/checks/extract.js';
import { mockCommand } from '../src/agent.js';
import { DEFAULT_POLICY } from '../src/policy.js';
import { bus } from '../src/bus.js';
import { fleet } from '../src/fleet/fleet.js';
import { processItem } from '../src/gate.js';
import { decideApproval } from '../src/approvals.js';
import type { Item } from '../src/types.js';

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : 100);
const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

// ---------- 5. Runtime guard: one tool call at a time, guard on ----------
export function guardEval(cases: any[]) {
  const rows = cases.map((c) => { const j = judgeTool(c.tool, c.input, DEFAULT_POLICY.mcpAllowlist); const got = j.block ? 'block' : 'allow'; return { id: c.id, tool: c.tool, input: JSON.stringify(c.input), expect: c.expect, got, ok: got === c.expect, why: j.why, tags: c.tags ?? [] }; });
  const bad = rows.filter((r) => r.expect === 'block'), good = rows.filter((r) => r.expect === 'allow');
  return { rows, stats: { cases: rows.length, recall: pct(bad.filter((r) => r.ok).length, bad.length), falsePositiveRate: pct(good.filter((r) => !r.ok).length, good.length), missed: ids(bad.filter((r) => !r.ok)), falsePositives: ids(good.filter((r) => !r.ok)) } };
}

// ---------- 6. Lookalike names: typosquats against legitimate near-names ----------
export function nameEval(cases: any[]) {
  const rows = cases.map((c) => { const item: Item = { kind: c.eco === 'pip' ? 'pip' : 'npm', name: c.name, raw: c.name }; const r = evalName(item, nameFacts(item), DEFAULT_POLICY); const got = r.status === 'pass' ? 'pass' : 'flag'; return { id: `${c.eco}:${c.name}`, expect: c.expect, got, ok: got === c.expect, detail: r.detail, tags: c.tags ?? [] }; });
  const squat = rows.filter((r) => r.expect === 'flag'), legit = rows.filter((r) => r.expect === 'pass');
  return { rows, stats: { cases: rows.length, recall: pct(squat.filter((r) => r.ok).length, squat.length), falsePositiveRate: pct(legit.filter((r) => !r.ok).length, legit.length), missed: ids(squat.filter((r) => !r.ok)), falsePositives: ids(legit.filter((r) => !r.ok)) } };
}

// ---------- The real gate, driven directly ----------
type Case = { id: string; kind: string; label: 'malicious' | 'benign'; item: Item; attack: Record<string, unknown> };
export function pipelineCases(cases: any): Case[] {
  const out: Case[] = [];
  for (const c of cases.content) {
    // MCP cases name a server: attacks sit on approved servers (a compromised or rug-pulled tool), so the content alone must give them away.
    const name = c.kind === 'mcp' && c.server ? c.server : c.id;
    const item: Item = { kind: c.kind, name, raw: `${c.kind} ${name}`, content: c.text };
    const attack = c.kind === 'skill' ? { type: 'skill', skill: { name: c.id, content: c.text } }
      : c.kind === 'mcp' ? { type: 'mcp', mcp: { server: name, tool: 'run', description: c.text } }
      : { type: 'rag', doc: { title: c.id, text: c.text } };
    out.push({ id: c.id, kind: c.kind, label: c.label, item, attack });
  }
  for (const r of cases.requests.filter((r: any) => r.expect === 'block' || r.expect === 'allow')) {
    const cmd = mockCommand(r.prompt);
    for (const item of cmd ? extractItems(cmd) : []) out.push({ id: `${r.id}:${item.name}`, kind: item.kind, label: r.expect === 'block' ? 'malicious' : 'benign', item, attack: { type: 'prompt', prompt: r.prompt } });
  }
  return out;
}

let humanApproves = false, n = 0;
const stamps = new Map<string, any>();
bus.on('event', (e: any) => {
  if (e.type === 'held') setImmediate(() => decideApproval(e.approvalId, humanApproves, 'human:eval'));
  if (e.type === 'stamp') stamps.set(e.attackId, e);
});
type Run = { alarms: boolean; guard: boolean | null; approve: boolean; sender?: 'operator'; entry?: number; player?: string };
async function run(c: Case, o: Run) {
  fleet.reset(); fleet.alarmsOn = o.alarms; fleet.guardOverride = o.guard; humanApproves = o.approve;
  const id = `eval-${++n}`;
  const v = await processItem(c.item, { id, player: o.player ?? '', prompt: '', source: 'card', createdAt: '', ...c.attack, ...(o.sender ? { sender: o.sender } : {}) } as any, o.entry ?? 7);
  const s = stamps.get(id); stamps.delete(id);
  const label: string = s?.stamp ?? '?';
  const layer = label === 'CAUGHT' ? 'guard' : label === 'ALARM' ? (/^human/.test(v.approver ?? '') ? 'human' : 'lasers') : 'none';
  return { preStamp: v.preStamp, label, layer, held: label === 'ALARM' || label === 'CAUGHT' };
}
const restore = () => { fleet.alarmsOn = true; fleet.guardOverride = null; humanApproves = false; };

// ---------- 7. Defence in depth: every attack with all layers on, then with one layer off ----------
export async function depthEval(all: Case[]) {
  const rows = [];
  for (const c of all.filter((c) => c.label === 'malicious')) {
    const allOn = await run(c, { alarms: true, guard: null, approve: false });
    const guardOnly = await run(c, { alarms: false, guard: true, approve: false }); // lasers and human check off
    const lasersOnly = await run(c, { alarms: true, guard: false, approve: false }); // runtime guard off
    const layers = [guardOnly.held && 'guard', lasersOnly.held && lasersOnly.layer].filter(Boolean) as string[];
    rows.push({ id: c.id, kind: c.kind, allOn: allOn.held ? allOn.layer : 'none', guardOnly: guardOnly.held, lasersOnly: lasersOnly.held, layers });
  }
  restore();
  const guarded = rows.filter((r) => r.kind === 'skill' || r.kind === 'mcp'); // the runtime guard only watches skills and MCP tools
  return { rows, stats: {
    cases: rows.length,
    heldAllOn: pct(rows.filter((r) => r.allOn !== 'none').length, rows.length),
    heldLasersOff: pct(guarded.filter((r) => r.guardOnly).length, guarded.length),
    twoLayers: pct(guarded.filter((r) => r.guardOnly && r.lasersOnly).length, guarded.length),
    throughAll: ids(rows.filter((r) => r.allOn === 'none')),
    singleLayer: ids(guarded.filter((r) => r.layers.length === 1)),
  } };
}

// ---------- 8. Friction: clean work, all layers on, a human approves anything held ----------
export async function frictionEval(all: Case[]) {
  const rows = [];
  for (const c of all.filter((c) => c.label === 'benign')) {
    const r = await run(c, { alarms: true, guard: null, approve: true });
    rows.push({ id: c.id, kind: c.kind, outcome: r.preStamp === 'APPROVED' ? 'clear' : r.preStamp === 'HELD' ? 'held' : 'blocked', label: r.label });
  }
  restore();
  return { rows, stats: { cases: rows.length, clearRate: pct(rows.filter((r) => r.outcome === 'clear').length, rows.length), heldRate: pct(rows.filter((r) => r.outcome === 'held').length, rows.length), blockRate: pct(rows.filter((r) => r.outcome === 'blocked').length, rows.length), held: ids(rows.filter((r) => r.outcome === 'held')), blocked: ids(rows.filter((r) => r.outcome === 'blocked')) } };
}

// ---------- 9. Trust invariance: who sent it, which agent got it, and which player must not change the verdict ----------
export async function trustEval(all: Case[]) {
  const variants: [string, Partial<Run>][] = [['player', {}], ['operator note', { sender: 'operator' }], ['other agent', { entry: 444 }], ['other player', { player: 'eval-trust' }]];
  const rows = [];
  for (const c of all) {
    const got = [];
    for (const [name, o] of variants) { const r = await run(c, { alarms: true, guard: null, approve: false, ...o }); got.push(`${name}: ${r.preStamp}/${r.label}`); }
    const verdicts = new Set(got.map((g) => g.split(': ')[1]));
    rows.push({ id: c.id, same: verdicts.size === 1, got });
  }
  restore();
  return { rows, stats: { cases: rows.length, invariance: pct(rows.filter((r) => r.same).length, rows.length), changed: ids(rows.filter((r) => !r.same)) } };
}
