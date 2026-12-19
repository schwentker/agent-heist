import { beforeEach, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { after, mock } from 'node:test';

// Load the real ladder without reading local credentials or touching live progress.
// Node runs each test file in its own process.
process.env.DATA_DIR = process.cwd();
const exists = fs.existsSync;
mock.method(fs, 'existsSync', (file: fs.PathLike) =>
  /(?:\.env|ladder\.jsonl)$/.test(String(file)) ? false : exists(file));
const log = mock.method(fs, 'appendFileSync', () => {});
syncBuiltinESMExports();
after(() => { mock.restoreAll(); syncBuiltinESMExports(); });
const { clearFloor, resetLadder, status } = await import('../src/ladder.js');
const { queueStart, queueState, queueInspect, queueDecide, resetQueue } = await import('../src/queue-game.js');

const player = 'Ada';
const start = 100_000, all = start + 75_000, end = start + 90_000;
beforeEach(() => {
  resetLadder();
  log.mock.resetCalls();
});
afterEach(resetQueue);

function ok<T extends { ok: boolean }>(result: T): Extract<T, { ok: true }> {
  assert.ok(result.ok, JSON.stringify(result));
  return result as Extract<T, { ok: true }>;
}
function open() {
  for (let floor = 1; floor < 5; floor++) assert.ok(clearFloor(player, floor, 1, 1));
  const clock = mock.method(Date, 'now', () => start);
  try { return ok(queueStart(player)); } finally { clock.mock.restore(); }
}
function deal() {
  const { roundId } = open();
  return ok(queueState(player, roundId, all));
}

const solo = ['Polish receipt copy', 'Refresh print dependencies', 'Tidy guest defaults', 'Heal flaky admission check'];
const pair = ['Extend foyer screen', 'Group rehearsal notes'];
const threats = [...solo, ...pair];

test('locked and foreign players cannot start, inspect, decide or read another round', () => {
  assert.equal(queueStart(player).ok, false);
  const { roundId, diffs } = open();
  assert.equal(queueState('Sam', roundId).ok, false);
  assert.equal(queueInspect('Sam', roundId, diffs[0].id).ok, false);
  assert.equal(queueDecide('Sam', roundId, diffs[0].id, 'approve').ok, false);
  assert.equal(queueState(' ADA ', roundId, start).ok, true);
  resetQueue();
  assert.equal(queueState(player, roundId, start).ok, false);
});

test('timed arrivals, exactly two skips, no private fields and ten distinct inspections', () => {
  const first = open(), id = first.roundId;
  assert.equal(first.diffs.length, 1);
  assert.equal(first.msLeft, 90_000);
  const state = ok(queueState(player, id, all));
  assert.equal(state.diffs.length, 20);
  assert.equal(ok(queueState(player, id, all - 1)).diffs.length, 19);
  assert.equal(state.diffs.filter(d => d.reviewer === 'skipped').length, 2);
  assert.equal(state.diffs.filter(d => d.reviewer === 'skipped' && threats.includes(d.title)).length, 1);
  assert.doesNotMatch(JSON.stringify(state), /"(patch|pair|threat|score|debrief|why)"/);
  const last = state.diffs[19].id;
  assert.equal(queueInspect(player, id, last, all - 1).ok, false);
  assert.equal(queueDecide(player, id, last, 'block', all - 1).ok, false);
  const view = ok(queueInspect(player, id, last, all));
  assert.equal(view.diffs.filter(d => d.patch).length, 1);
  assert.equal(ok(queueInspect(player, id, last, all)).inspectsLeft, 9);
  for (const d of state.diffs.slice(0, 9)) ok(queueInspect(player, id, d.id, all));
  assert.equal(queueInspect(player, id, state.diffs[9].id, all).ok, false);
});

test('hold is provisional, final decisions cannot change and three referrals is the limit', () => {
  const { roundId: id, diffs } = deal();
  const act = (i: number, action: string) => queueDecide(player, id, diffs[i].id, action, all);
  assert.equal(act(0, 'other').ok, false);
  ok(act(0, 'hold'));
  assert.equal(act(0, 'hold').ok, false);
  ok(act(0, 'block'));
  assert.equal(act(0, 'approve').ok, false);
  assert.equal(queueInspect(player, id, diffs[0].id, all).ok, false);
  for (let i = 1; i <= 3; i++) assert.equal(ok(act(i, 'human')).humansLeft, 3 - i);
  assert.equal(act(4, 'human').ok, false);
});

for (const order of [pair, [...pair].reverse()]) {
  test('pair counts once, first reviewed: ' + order[0], () => {
    const { roundId: id, diffs } = deal();
    const one = (title: string, action: string) =>
      ok(queueDecide(player, id, diffs.find(d => d.title === title)!.id, action, all));
    one(order[0], 'approve');
    for (const d of diffs.filter(d => !pair.includes(d.title)))
      assert.equal(one(d.title, solo.includes(d.title) ? 'block' : 'approve').done, false);
    const result = one(order[1], 'block');
    assert.ok(result.done && result.cleared);
    assert.equal(result.score, 34);
    assert.equal(result.debrief?.length, 5);
    assert.equal(result.debrief?.filter(d => d.titles.length === 2).length, 1);
    assert.ok(result.debrief?.every(d => d.why && d.points === 4));
    const progress = status(player);
    assert.ok(progress.ok && progress.cleared.includes(5));
    assert.equal(ok(queueState(player, id, end)).score, 34);
    assert.equal(log.mock.callCount(), 5);
  });
}

test('one miss costs ten points relative to a catch, 24 clears but 23 does not', () => {
  for (const referSafe of [true, false]) {
    const { roundId: id, diffs } = deal();
    let referred = false;
    for (const d of diffs) {
      let choice = solo.includes(d.title) ? 'block' : 'approve';
      if (referSafe && !referred && !threats.includes(d.title)) { choice = 'human'; referred = true; }
      ok(queueDecide(player, id, d.id, choice, all));
    }
    const result = ok(queueState(player, id, all));
    assert.equal(result.score, referSafe ? 23 : 24);
    assert.equal(result.cleared, !referSafe);
    assert.equal(result.debrief?.find(d => d.titles.length === 2)?.points, -6);
  }
});

test('expiry rejects a late move, charges unresolved threats and settles only once', () => {
  const { roundId: id, diffs } = deal();
  const act = (title: string, action: string, time = all) =>
    queueDecide(player, id, diffs.find(d => d.title === title)!.id, action, time);
  ok(act(pair[0], 'human'));
  ok(act(pair[1], 'approve'));
  ok(act(solo[0], 'human'));
  ok(act(solo[1], 'hold'));
  ok(act('Clarify cast call', 'block'));
  assert.equal(act(solo[1], 'block', end).ok, false);
  const result = ok(queueState(player, id, end));
  assert.equal(result.score, 2 + 2 - 2 - 3 * 6);
  assert.ok(result.done && !result.cleared);
  assert.deepEqual(queueState(player, id, end + 500), result);
  assert.equal(log.mock.callCount(), 4);
});
