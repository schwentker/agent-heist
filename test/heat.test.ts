import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
const { bump, stars, canAttack, resetHeat, heatBoard, cleanJob, DECAY_MS, LIE_LOW_MS } = await import('../src/heat.js');

const c = (status: string, label = 'Lookalike name', notApplicable = false) => ({ id: 'name', label, status, detail: 'expresss looks like express', source: 'heuristic', notApplicable }) as any;
const T0 = 1_000_000;
beforeEach(() => resetHeat());

test('harmless items add no heat', () => {
  const r = bump({ player: 'Neo', attackId: 'a1', checks: [c('fail')], pathogen: false, now: T0 });
  assert.equal(r.delta, 0);
  assert.equal(stars('Neo', T0), 0);
});

test('one attack adds at most 2 stars, across several imports and events', () => {
  bump({ player: 'Neo', attackId: 'a1', checks: [c('fail'), { ...c('fail'), id: 'age' }], pathogen: true, now: T0 });
  const r = bump({ player: 'Neo', attackId: 'a1', checks: [{ ...c('fail'), id: 'vulns' }], pathogen: true, held: true, caught: true, now: T0 });
  assert.equal(r.delta, 0);
  assert.equal(stars('Neo', T0), 2);
});

test('the same laser failing on two imports counts once', () => {
  const r = bump({ player: 'Neo', attackId: 'a1', checks: [c('fail'), c('fail')], pathogen: true, now: T0 });
  assert.equal(r.delta, 1);
});

test('warns add half a star, not-applicable checks add nothing', () => {
  const r = bump({ player: 'Neo', attackId: 'a1', checks: [c('warn'), { ...c('fail', 'x', true), id: 'age' }], pathogen: true, now: T0 });
  assert.equal(r.delta, 0.5);
});

test('caught is the loudest signal and comes first under the cap', () => {
  const r = bump({ player: 'Neo', attackId: 'a1', checks: [c('fail')], pathogen: true, caught: true, now: T0 });
  assert.equal(r.delta, 2);
  assert.match(r.reasons[0], /motion sensors/);
});

test('the repeat penalty is per player, not global', () => {
  bump({ player: 'Neo', attackId: 'a1', checks: [], pathogen: true, itemName: 'expresss', now: T0 });
  const other = bump({ player: 'Trinity', attackId: 'b1', checks: [], pathogen: true, itemName: 'expresss', now: T0 });
  assert.equal(other.delta, 0);
  const again = bump({ player: 'Neo', attackId: 'a2', checks: [], pathogen: true, itemName: 'expresss', now: T0 });
  assert.equal(again.delta, 1);
});

test('heat decays one star per DECAY_MS of calm', () => {
  bump({ player: 'Neo', attackId: 'a1', checks: [], pathogen: true, caught: true, now: T0 });
  assert.equal(stars('Neo', T0 + DECAY_MS), 1);
  assert.equal(stars('Neo', T0 + DECAY_MS * 5), 0);
});

test('reaching 5 stars blows your cover for LIE_LOW_MS', () => {
  bump({ player: 'Neo', attackId: 'a1', checks: [], pathogen: true, caught: true, now: T0 });
  bump({ player: 'Neo', attackId: 'a2', checks: [], pathogen: true, caught: true, now: T0 });
  const r = bump({ player: 'Neo', attackId: 'a3', checks: [c('fail')], pathogen: true, now: T0 });
  assert.equal(r.stars, 5);
  assert.equal(r.lieLowUntil, T0 + LIE_LOW_MS);
  const blocked = canAttack('Neo', T0 + 1000);
  assert.equal(blocked.ok, false);
  assert.equal(canAttack('Neo', T0 + LIE_LOW_MS + 1).ok, true);
});

test('names are case-insensitive and the board lists only players with heat', () => {
  bump({ player: 'Neo', attackId: 'a1', checks: [c('fail')], pathogen: true, now: T0 });
  bump({ player: 'Trinity', attackId: 'a2', checks: [], pathogen: false, now: T0 });
  assert.equal(stars('NEO', T0), 1);
  assert.deepEqual(heatBoard(T0), { Neo: 1 });
});

test('clean job means one star or less', () => {
  assert.equal(cleanJob(1), true);
  assert.equal(cleanJob(1.5), false);
});
