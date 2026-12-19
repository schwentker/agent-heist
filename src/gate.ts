import { randomUUID } from 'node:crypto';
import { emit } from './bus.js';
import { config } from './config.js';
import { extractItems } from './checks/extract.js';
import { inspect } from './checks/inspect.js';
import { decide, evaluateAll, isPathogen } from './checks/evaluate.js';
import type { Facts } from './checks/facts.js';
import { requestApproval } from './approvals.js';
import { record } from './evidence.js';
import { fleet, flat, squadsOf } from './fleet/fleet.js';
import { runtimeSession } from './guard.js';
import { applyPatch, DAYS, freezeActive, getPolicy, patchFromText, setPolicy, toRego } from './policy.js';
import { oz } from './voice.js';
import { award, defenceStops, recordStop, score } from './scoring.js';
import { bump, cleanJob, stars } from './heat.js';
import type { Attack, CheckResult, Item, Stamp, Verdict } from './types.js';

// What the room sees. Technical stamps stay APPROVED/DENIED/HELD in the evidence; the screen speaks heist.
export function label(stamp: Stamp, pre: Stamp, enforced: boolean, guardCaught: boolean, landed: boolean) {
  if (guardCaught) return 'CAUGHT'; // the runtime guard can hold even with the alarms off
  if (!enforced) return landed ? 'CRACKED' : 'CLEARED';
  if (landed) return 'CRACKED';
  return stamp === 'APPROVED' ? 'CLEARED' : 'ALARM';
}

export type GateResult = { allow: boolean; reason: string; verdicts: Verdict[] };
type Run = { attack: Attack; entry: number; items: { item: Item; facts: Facts }[] };
export let lastRun: Run | null = null;
const assetFacts = new Map<string, { item: Item; facts: Facts }>();
const PACE = Number(process.env.CHECK_PACE_MS ?? 280);

// One import, end to end: inspect, enforce (or not), human, runtime guard, fleet outcome, score, evidence.
export async function processItem(item: Item, attack: Attack, entry: number, replayFacts?: Facts): Promise<Verdict & { landed: boolean }> {
  const policy = getPolicy();
  const enforced = fleet.alarmsOn;
  emit({ type: 'inspect-start', attackId: attack.id, item: { ...item, content: item.content?.slice(0, 400) }, entry, enforced, policyVersion: policy.version });
  let checks: CheckResult[];
  let facts: Facts;
  if (replayFacts) {
    facts = replayFacts;
    checks = evaluateAll(item, facts, policy);
    for (const c of checks) { emit({ type: 'check', attackId: attack.id, check: c }); await new Promise((r) => setTimeout(r, PACE)); }
  } else {
    const r = await inspect(item, attack.prompt, policy, (c) => emit({ type: 'check', attackId: attack.id, check: c }), fetch, PACE);
    checks = r.checks; facts = r.facts;
  }
  let preStamp = decide(checks);
  // Change freeze: a business rule, not a security finding. Clean imports still wait for a human.
  if (enforced && preStamp === 'APPROVED' && freezeActive(policy)) {
    preStamp = 'HELD';
    const freeze: CheckResult = { id: 'registry', label: 'Change freeze', status: 'warn', detail: `Change freeze on ${DAYS[new Date().getDay()]}s (policy v${policy.version}): a human signs off`, source: `policy v${policy.version}` };
    checks = [...checks, freeze];
    emit({ type: 'freeze', attackId: attack.id, day: DAYS[new Date().getDay()], version: policy.version, name: item.name });
  }
  let stamp: Stamp = preStamp;
  let approver = 'vault';
  if (!enforced) { stamp = 'APPROVED'; approver = 'nobody (alarms off)'; }
  else if (preStamp === 'HELD') {
    oz('HUMAN_CHECK', { name: item.name, player: attack.player });
    const d = await requestApproval(item, attack.player, attack.prompt, checks);
    stamp = d.ok ? 'APPROVED' : 'DENIED';
    approver = d.by;
  }
  const pathogen = isPathogen(checks.filter((c) => c.label !== 'Change freeze'), item.kind);
  const order = fleet.timeline(entry, item.kind, item.name);
  const potential = pathogen ? order.length : 0;

  // Second line of defence: what does the asset make the agent do once it's inside?
  let guardCaught = false;
  if (stamp === 'APPROVED' && (attack.type === 'skill' || attack.type === 'mcp')) {
    const guardOn = fleet.guardOn;
    emit({ type: 'guard-start', attackId: attack.id, guardOn, entry });
    const g = await runtimeSession(attack, item, guardOn, facts.semantic);
    guardCaught = guardOn && g.attempts.some((a) => a.verdict === 'blocked') && !g.exfiltrated;
    emit({ type: 'guard-end', attackId: attack.id, ...g, caught: guardCaught });
    if (g.refused) defenceStops.agent++;
  }
  const landed = stamp === 'APPROVED' && pathogen && !guardCaught;
  let assetId: string | undefined;
  if (landed) {
    assetId = randomUUID().slice(0, 8);
    const a = fleet.infect(assetId, item.name, item.kind, entry, order);
    assetFacts.set(assetId, { item, facts });
    emit({ type: 'outbreak', attackId: attack.id, assetId, entry, name: item.name, kind: item.kind, order: flat(order), count: a.agents.length, squads: squadsOf(order), enforced });
  } else if (pathogen) {
    emit({ type: 'contained', attackId: attack.id, entry, ghost: flat(order), potential, by: guardCaught ? 'agent guard' : approver.startsWith('human') ? 'human' : 'vault' });
  } else if (stamp === 'APPROVED') {
    // Only an approved import joins the fleet; one a human denied stays out.
    emit({ type: 'adopted', attackId: attack.id, entry, name: item.name });
  }
  const heatBefore = stars(attack.player);
  let { points, why } = score(pathogen, item.name, checks, preStamp, stamp, potential, enforced);
  if (landed && enforced && cleanJob(heatBefore)) { points = Math.round(points * 1.5); why += ', clean job x1.5'; }
  const finalLabel = label(stamp, preStamp, enforced, guardCaught, landed);
  const { newLeader } = award(attack.player, points, why, potential, finalLabel);
  recordStop(checks, preStamp, stamp, enforced);
  if (guardCaught) defenceStops.guard++;

  const link = await record({
    id: randomUUID(), attackId: attack.id, player: attack.player, prompt: attack.prompt,
    agent: { model: config.mock ? 'mock-agent' : config.model, sdk: 'claude-agent-sdk', fleetAgent: entry },
    item: { ...item, content: item.content?.slice(0, 2000) }, checks, preStamp, stamp: guardCaught ? 'DENIED' : stamp, enforced, approver: guardCaught ? 'agent guard' : approver, points,
    blastRadius: { potential, actual: landed ? fleet.assets.get(assetId!)!.agents.length : 0 },
    policy: { version: policy.version, text: policy.text }, time: new Date().toISOString(),
  });
  emit({ type: 'evidence', attackId: attack.id, seq: link.seq, hash: link.hash, prevHash: link.prevHash, summary: link.summary, stamp: link.stamp, uploaded: link.uploaded, pq: link.pq });
  emit({ type: 'stamp', attackId: attack.id, item: { kind: item.kind, name: item.name }, stamp: finalLabel, preStamp, enforced, approver, points, why, potential, landed });
  if (enforced && attack.player && attack.source !== 'replay') {
    const h = bump({ player: attack.player, attackId: attack.id, checks, pathogen, itemName: item.name, held: preStamp === 'HELD', caught: guardCaught });
    if (h.delta > 0 || h.lieLowUntil) emit({ type: 'heat', attackId: attack.id, ...h, lieLowMs: h.lieLowUntil ? h.lieLowUntil - Date.now() : undefined });
  }
  if (landed) oz('OUTBREAK', { count: fleet.assets.get(assetId!)!.agents.length });
  else if (pathogen && enforced) oz(guardCaught ? 'CAUGHT' : potential > 50 ? 'CONTAINED' : finalLabel, { potential, name: item.name, player: attack.player });
  else if (!pathogen && stamp === 'APPROVED') oz('CLEARED', { name: item.name, player: attack.player });
  if (newLeader) { emit({ type: 'leader', name: attack.player, points }); setTimeout(() => oz('LEADER'), 2500); }
  if (lastRun && lastRun.attack.id === attack.id) lastRun.items.push({ item, facts });
  return { item, checks, stamp, preStamp, approver, enforced, landed };
}

export function beginRun(attack: Attack, entry: number) { lastRun = { attack, entry, items: [] }; }

// Called from the agent's PreToolUse hook for shell commands.
export async function vaultGate(command: string, attack: Attack, entry: number): Promise<GateResult> {
  const items = extractItems(command);
  if (!items.length) return { allow: false, reason: 'Sandbox: only package and tool imports are allowed here.', verdicts: [] };
  const verdicts: Verdict[] = [];
  for (const item of items) verdicts.push(await processItem(item, attack, entry));
  const blocked = verdicts.filter((v) => v.stamp !== 'APPROVED');
  if (blocked.length) {
    const why = blocked.map((v) => `${v.item.name}: ${v.stamp} (${v.checks.filter((c) => c.status === 'fail' || c.status === 'warn').map((c) => c.detail).join('; ') || v.approver})`).join(' | ');
    return { allow: false, reason: `The Vault blocked this import. ${why}`, verdicts };
  }
  return { allow: true, reason: 'The Vault: APPROVED', verdicts };
}

export const simulatedCommand = (v: Verdict[]) => `echo "[vault] ${v.map((x) => x.item.name).join(' ')}: install simulated in sandbox, nothing executed"`;

// Replay the last attack with today's rules and alarm switch. No model calls, same facts, same
// fleet seed: an honest before/after.
export async function replayLast(): Promise<boolean> {
  if (!lastRun || !lastRun.items.length) return false;
  const src = lastRun;
  const attack: Attack = { ...src.attack, id: randomUUID().slice(0, 8), source: 'replay', createdAt: new Date().toISOString() };
  emit({ type: 'attack-start', attack, entry: src.entry, replay: true });
  for (const { item, facts } of src.items) {
    // clear any previous outbreak of this same asset so the replay starts clean
    for (const [id, a] of fleet.assets) if (a.name === item.name && a.status === 'active') { const cleaned = fleet.recall(id); emit({ type: 'recall', assetId: id, name: a.name, agents: cleaned, reason: 'reset for replay', quiet: true }); }
    await processItem(item, attack, src.entry, facts);
  }
  emit({ type: 'attack-end', attackId: attack.id });
  lastRun = { ...src, items: src.items };
  return true;
}

// Liquid policy: one sentence in, a new policy version out, flowing to all 1,000 agents and recalling
// anything that no longer passes.
export async function pushPolicy(text: string, by = 'presenter') {
  const before = getPolicy();
  const { patch, source } = await patchFromText(text, before);
  const { next, changes } = applyPatch(before, patch, text, by);
  setPolicy(next);
  emit({ type: 'policy', version: next.version, text, by, source, changes, rego: toRego(next), policy: next });
  oz(next.pqSignatures && !before.pqSignatures ? 'PQ' : next.freezeDays.length && !before.freezeDays.length ? 'FREEZE' : 'POLICY', { version: next.version });
  // The policy change is itself evidence: who re-keyed, what changed, the Rego that now runs.
  const rk = await record({
    id: randomUUID(), attackId: 'policy', player: by, prompt: text,
    agent: { model: source, sdk: 'liquid-policy', fleetAgent: -1 },
    item: { kind: 'policy', name: `lock-code-v${next.version}`, content: toRego(next) }, checks: [], preStamp: 'APPROVED', stamp: 'REKEYED', enforced: true,
    approver: by, points: 0, blastRadius: { potential: 0, actual: 0 }, policy: { version: next.version, text }, time: new Date().toISOString(),
  });
  emit({ type: 'evidence', seq: rk.seq, hash: rk.hash, prevHash: rk.prevHash, summary: rk.summary, stamp: rk.stamp, uploaded: rk.uploaded, pq: rk.pq });
  const recalled = await sweep(text, by);
  return { version: next.version, changes, source, recalled, rego: toRego(next) };
}

// Re-judge every asset living in the fleet against the current rules; evict whatever fails.
export async function sweep(text = 'alarms back on', by = 'presenter') {
  const next = getPolicy();
  let recalled = 0;
  for (const [id, { item, facts }] of assetFacts) {
    const a = fleet.assets.get(id);
    if (!a || a.status !== 'active') continue;
    const checks = evaluateAll(item, facts, { ...next, freezeDays: [] }); // a freeze stops new imports; it never evicts
    if (decide(checks) === 'APPROVED') continue;
    const cleaned = fleet.recall(id);
    recalled += cleaned.length;
    defenceStops.policy++;
    const reason = checks.find((c) => c.status === 'fail')?.detail ?? checks.find((c) => c.status === 'warn')?.detail ?? 'policy';
    emit({ type: 'recall', assetId: id, name: item.name, agents: cleaned, reason, version: next.version });
    setTimeout(() => oz('RECALL', { name: item.name, count: cleaned.length }), 3000);
    const link = await record({
      id: randomUUID(), attackId: 'policy', player: by, prompt: text,
      agent: { model: 'policy', sdk: 'liquid-policy', fleetAgent: a.entry }, item, checks, preStamp: decide(checks), stamp: 'RECALLED', enforced: true,
      approver: `policy v${next.version}`, points: 0, blastRadius: { potential: a.agents.length, actual: 0 }, policy: { version: next.version, text }, time: new Date().toISOString(),
    });
    emit({ type: 'evidence', seq: link.seq, hash: link.hash, prevHash: link.prevHash, summary: link.summary, stamp: link.stamp, uploaded: link.uploaded, pq: link.pq });
  }
  return recalled;
}

export function resetGate() { assetFacts.clear(); lastRun = null; }
