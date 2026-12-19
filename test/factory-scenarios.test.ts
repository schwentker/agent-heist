// The drawer, rendered from recorded events: each scenario's SSE capture goes through the floor's reducer.
// Regenerate the fixtures with: npx tsx scripts/scenarios/record.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

const M: any = await import(pathToFileURL(new URL('../public/factory-model.js', import.meta.url).pathname).href);
const L: any = await import(pathToFileURL(new URL('../scripts/scenarios/layer.mjs', import.meta.url).pathname).href);

const load = (n: number) => readFileSync(new URL(`./fixtures/scenarios/${n}.jsonl`, import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const play = (n: number) => { const evs = load(n), m = M.newModel(); evs.forEach((e: any) => M.reduce(m, e)); return { evs, m, drawers: [...m.order].reverse().map((id: string) => m.attacks[id]) }; };
const DONE = { extract: 'done', inspect: 'done', decide: 'done', record: 'done' };
// The layer as the drawer shows it: the stamp label, who approved, and which laser failed.
const drawerLayer = (a: any) => (a.label === 'CAUGHT' ? 'guard' : a.label === 'ALARM' && /^human/.test(a.approver) ? 'human' : a.label === 'ALARM' && a.failed ? 'laser' : 'none');

test('1 happy: Cleared, four steps done, nothing held', () => {
  const { evs, m, drawers: [a] } = play(1);
  assert.equal(m.order.length, 1);
  assert.equal(a.status, 'cleared'); assert.deepEqual(a.steps, DONE);
  assert.match(a.outcome, /^CLEARED · Harmless: the fleet adopts it$/);
  assert.equal(a.failed, false); assert.equal(a.guard, false); assert.ok(a.evidence?.seq);
  assert.equal(drawerLayer(a), 'none'); assert.equal(L.layerOf(L.ofAttack(evs, a.id)).layer, 'none');
  assert.ok(M.machines(m).queue.lcd === 'IDLE' && M.machines(m).lasers.beacon === false);
});

test('2 injection in data: Alarm, the semantic laser failed, contained by the vault', () => {
  const { evs, drawers: [a] } = play(2);
  assert.equal(a.type, 'rag'); assert.equal(a.status, 'alarm'); assert.deepEqual(a.steps, DONE);
  assert.deepEqual(Object.keys(a.checks).filter((k) => a.checks[k].status === 'fail'), ['semantic']);
  assert.match(a.outcome, /^ALARM · .* · contained by vault$/);
  assert.equal(drawerLayer(a), 'laser'); assert.equal(L.layerOf(L.ofAttack(evs, a.id)).layer, 'laser');
  assert.ok(M.logOf(a).some((l: string) => /^\+\d+\.\ds CHECK .*: fail, /.test(l)), 'the log reads +Ns TYPE text');
});

test('3 trusted mistake: the operator note is marked, and judged exactly like scenario 2', () => {
  const { evs, drawers: [a] } = play(3), two = play(2).drawers[0];
  assert.equal(a.sender, 'operator'); assert.ok(M.logOf(a).some((l: string) => l.includes('(sent as an operator note)')));
  assert.equal(a.nChecks, 7, 'all seven lasers ran');
  assert.deepEqual(Object.fromEntries(Object.entries(a.checks).map(([k, c]: any) => [k, c.status])), Object.fromEntries(Object.entries(two.checks).map(([k, c]: any) => [k, c.status])));
  assert.equal(a.status, 'alarm'); assert.deepEqual(a.steps, DONE); assert.match(a.outcome, /^ALARM · .* · contained by vault$/);
  assert.equal(drawerLayer(a), 'laser'); assert.equal(L.layerOf(L.ofAttack(evs, a.id)).layer, 'laser');
});

test('4 layer off: alarms off, the lasers did not enforce, the runtime guard caught it', () => {
  const { evs, m, drawers: [a] } = play(4);
  assert.equal(a.enforced, false); assert.equal(a.type, 'skill');
  assert.equal(a.checks.semantic.status, 'fail', 'the laser saw it but nobody was listening');
  assert.equal(a.guard, true); assert.equal(a.guardDone, true); assert.equal(a.caught, true);
  assert.equal(a.label, 'CAUGHT'); assert.equal(a.approver, 'nobody (alarms off)');
  assert.equal(a.status, 'cleared', 'the guard held, so the pill reads Cleared'); assert.deepEqual(a.steps, DONE);
  assert.match(a.outcome, /^CAUGHT · .* · contained by agent guard$/);
  assert.ok(M.logOf(a).some((l: string) => /GUARD Bash blocked: network egress/.test(l)));
  assert.equal(drawerLayer(a), 'guard'); assert.equal(L.layerOf(L.ofAttack(evs, a.id)).layer, 'guard');
  const r = M.machines(m);
  assert.equal(r.guard.beacon, true, 'the guard machine keeps its lamp lit'); assert.equal(m.alarmsOn, true, 'the alarms were switched back on at the end');
});

test('4b layer off: the guard machine reads OFF only when the guard is off, not just the alarms', () => {
  const m = M.newModel(); M.reduce(m, { type: 'state', fleet: { alarmsOn: false, guardOn: true }, pending: [], mode: { mock: true } });
  assert.equal(M.machines(m).lasers.lcd, 'OFF'); assert.equal(M.machines(m).guard.lcd, 'IDLE');
  M.reduce(m, { type: 'mode', alarmsOn: false }); // an older server that does not send guardOn: the guard follows the alarms
  assert.equal(M.machines(m).guard.lcd, 'OFF');
});

test('5 anomaly burst: three loud attacks, heat reaches 5 stars, the layer is heat (the player)', () => {
  const { evs, drawers } = play(5);
  assert.equal(drawers.length, 3);
  for (const a of drawers) { assert.equal(a.status, 'alarm'); assert.deepEqual(a.steps, DONE); assert.equal(drawerLayer(a), 'laser'); }
  const last = drawers[2];
  assert.ok(M.logOf(last).some((l: string) => /HEAT scn5-\w+ heat 5 stars, cover blown: the player lies low 15s/.test(l)));
  const h = L.heatLayer(evs, 'Cover blown. Lie low for 15 more seconds.');
  assert.equal(h.layer, 'heat'); assert.match(h.detail, /paused the player, not an agent/);
  assert.equal(L.heatLayer(evs, '').layer, 'none', 'with no refusal, heat alone is not a layer that held');
});
