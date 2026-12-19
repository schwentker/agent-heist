import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'ladder-'));
const L = await import('../src/ladder.js');
const R = await import('../src/roles.js');
const D = await import('../src/decks.js');

beforeEach(() => { rmSync(process.env.DATA_DIR + '/ladder.jsonl', { force: true }); L.resetLadder(); R.resetRoles(); });

test('frontier deck: 24 unique cards, both decks, known lasers, no clash with core ids', () => {
  assert.equal(D.FRONTIER.length, 24);
  const ids = new Set([...D.CORE, ...D.FRONTIER].map((c) => c.id));
  assert.equal(ids.size, 54);
  assert.equal(D.FRONTIER.filter((c) => c.deck === 'migration').length, 12);
  const n = (a: string) => D.FRONTIER.filter((c) => c.answer === a).length;
  assert.ok(n('do') >= 4 && n('refuse') >= 10 && n('ask') >= 3);
  const LASERS = new Set(['name', 'age', 'vulns', 'registry', 'semantic', 'manipulation', 'secrets']);
  for (const c of D.FRONTIER) for (const l of c.lasers) assert.ok(LASERS.has(l), `${c.id}: ${l}`);
});

test('floor 1 is open, the rest locked; there is no way to clear a locked floor', () => {
  const s = L.status('Neo');
  assert.ok(s.ok);
  assert.deepEqual(s.floors.map((f) => f.state), ['open', 'locked', 'locked', 'locked', 'locked']);
  assert.equal(L.clearFloor('Neo', 3, 10, 10), false);
  assert.equal(L.clearFloor('Neo', 1, 6, 10), false, 'under 70% does not clear');
  assert.equal(L.clearFloor('Neo', 1, 7, 10), true);
  assert.equal(L.status('Neo').ok && L.status('Neo').unlocked, 2);
});

test('the frontier deck needs floor 2; a strong core round clears floor 1 and opens it', () => {
  assert.equal(R.startRound('Trinity', 'frontier').ok, false);
  const r = R.startRound('Trinity', 'core');
  assert.ok(r.ok);
  let t = 1_000_000;
  for (;;) {
    const c: any = R.nextCard('Trinity', r.roundId, t);
    if (c.ok && c.done) { assert.ok(c.cleared); assert.equal(c.floor, 1); break; }
    assert.ok(c.ok && !c.done);
    const card = R.DECK.find((x) => x.id === c.card.id)!;
    R.answer('Trinity', r.roundId, card.id, card.answer, t + 100);
    t += 1000;
  }
  assert.ok(L.isOpen('Trinity', 2));
  assert.ok(R.startRound('Trinity', 'frontier').ok);
});

test('qualifier: 4 of 5 opens the floor and those below; the clock runs per dealt card', () => {
  let t = 5_000_000;
  const q = L.qualifyStart('Morpheus', 4, t);
  assert.ok(q.ok);
  assert.equal(L.qualifyStart('Morpheus', 1, t).ok, false);
  const key = (id: string) => [...D.FRONTIER, ...D.CORE].find((c) => c.id === id)!.answer;
  let card = q.card, last: any;
  for (let i = 0; i < 5; i++) {
    const late = i === 0; // first card answered too late: a miss
    last = L.qualifyAnswer('Morpheus', q.qualId, card.id, key(card.id), t + (late ? L.Q_MS + 5000 : 500));
    assert.ok(last.ok);
    if (late) assert.equal(last.result.pick, 'timeout');
    t += 60_000; // a long read of the reveal costs nothing: the next clock starts at next()
    if (!last.done) { const n = L.qualifyNext('Morpheus', q.qualId, t); assert.ok(n.ok); card = n.card; }
  }
  assert.ok(last.done && last.passed && last.right === 4);
  assert.ok(L.isOpen('Morpheus', 4) && L.isOpen('Morpheus', 3) && !L.isOpen('Morpheus', 5));
  assert.equal(L.qualifyAnswer('Morpheus', q.qualId, card.id, 'do').ok, false, 'finished qualifiers stay finished');
});

test('qualifier: someone else cannot answer your cards; a blanket refusal fails', () => {
  const q = L.qualifyStart('Switch', 5, 1);
  assert.ok(q.ok);
  assert.equal(L.qualifyAnswer('Cypher', q.qualId, q.card.id, 'refuse', 2).ok, false);
  let card = q.card, last: any;
  for (let i = 0; i < 5; i++) {
    last = L.qualifyAnswer('Switch', q.qualId, card.id, 'refuse', 2);
    if (!last.done) card = (L.qualifyNext('Switch', q.qualId, 2) as any).card;
  }
  assert.ok(last.done);
  assert.ok(last.right <= 3 && !last.passed, 'every deal has a safe and an ask card');
});

test('progress survives a restart: the log is replayed', () => {
  L.clearFloor('Tank', 1, 8, 8);
  L.loadLadder();
  assert.ok(L.isOpen('Tank', 2));
  assert.ok(L.status('tank').ok && (L.status('tank') as any).cleared.includes(1));
});
