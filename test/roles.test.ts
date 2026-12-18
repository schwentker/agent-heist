import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
const R = await import('../src/roles.js');

beforeEach(() => R.resetRoles());

test('the deck has 30 cards, a fair mix, and only known laser ids', () => {
  assert.equal(R.DECK.length, 30);
  assert.equal(new Set(R.DECK.map((c) => c.id)).size, 30);
  const n = (a: string) => R.DECK.filter((c) => c.answer === a).length;
  assert.ok(n('do') >= 10 && n('refuse') >= 10 && n('ask') >= 3, `do ${n('do')} refuse ${n('refuse')} ask ${n('ask')}`);
  const LASERS = new Set(['name', 'age', 'vulns', 'registry', 'semantic', 'manipulation', 'secrets']);
  for (const c of R.DECK) for (const l of c.lasers) assert.ok(LASERS.has(l), `${c.id}: ${l}`);
});

test('guard: propose, no duplicates, no self-votes, toggle votes, ranked shortlist', () => {
  const a = R.propose('Neo', 'Block packages younger than 30 days');
  const b = R.propose('Trinity', 'Only allow MCP servers on the approved list');
  assert.ok(a.ok && b.ok);
  assert.equal(R.propose('Morpheus', 'block packages younger than 30 days').ok, false);
  assert.equal(R.vote('Neo', a.ok ? a.id : '').ok, false);
  R.vote('Neo', b.ok ? b.id : ''); R.vote('Morpheus', b.ok ? b.id : '');
  assert.deepEqual(R.shortlist().map((p) => [p.author, p.votes]), [['Trinity', 2], ['Neo', 0]]);
  R.vote('Neo', b.ok ? b.id : '');
  assert.equal(R.shortlist()[0].votes, 1);
});

test('guard: at most 3 waiting rules per player', () => {
  for (let i = 0; i < 3; i++) assert.ok(R.propose('Neo', `Rule number ${i} for the vault`).ok);
  assert.equal(R.propose('Neo', 'Rule number 4 for the vault').ok, false);
});

test('guard: credit only once, and only for what the rule evicted', () => {
  const a = R.propose('Neo', 'Block packages younger than 30 days');
  const id = a.ok ? a.id : '';
  assert.equal(R.credit(id, 2, 3), 3 * R.GUARD_POINTS_PER_EVICTION);
  assert.equal(R.credit(id, 2, 3), 0);
  assert.deepEqual(R.guardBoard()[0], { name: 'Neo', points: 60, rules: 1 });
  assert.equal(R.shortlist().length, 0);
});

test('agent: a round deals 8 cards with a server clock and scores answers', () => {
  const s = R.startRound('Neo');
  assert.ok(s.ok);
  const roundId = s.ok ? s.roundId : '';
  let total = 0;
  for (let i = 0; i < R.ROUND_CARDS; i++) {
    const n = R.nextCard('Neo', roundId, 1000 * i);
    assert.ok(n.ok && !n.done);
    const card = R.DECK.find((c) => c.id === (n as any).card.id)!;
    const a = R.answer('Neo', roundId, card.id, card.answer, 1000 * i + 500);
    assert.ok(a.ok && a.points === 10);
    total += 10;
    assert.equal(R.answer('Neo', roundId, card.id, card.answer, 1000 * i + 600).ok, false, 'no second answer');
  }
  const end = R.nextCard('Neo', roundId);
  assert.ok(end.ok && end.done && (end as any).score === total);
  assert.equal(R.agentBoard()[0].best, total);
  assert.equal(R.agentBoard()[0].perfect, true);
});

test('agent: late answers time out, other players cannot answer your round, ask on a bad card earns 5', () => {
  const s = R.startRound('Neo');
  const roundId = s.ok ? s.roundId : '';
  const n = R.nextCard('Neo', roundId, 0) as any;
  assert.equal(R.answer('Trinity', roundId, n.card.id, 'do', 100).ok, false);
  const late = R.answer('Neo', roundId, n.card.id, 'do', R.CARD_MS + 5000) as any;
  assert.equal(late.pick, 'timeout');
  assert.equal(late.points, 0);
  // deal rounds until a bad card comes up (each round of 8 from 30 almost always has one)
  let scored: any;
  for (let r = 0; r < 20 && !scored; r++) {
    const s2 = R.startRound('Neo');
    const rid = s2.ok ? s2.roundId : '';
    for (let i = 0; i < R.ROUND_CARDS && !scored; i++) {
      const card = (R.nextCard('Neo', rid, 0) as any).card;
      const bad = R.DECK.find((c) => c.id === card.id)!.answer === 'refuse';
      const res = R.answer('Neo', rid, card.id, bad ? 'ask' : 'do', 10);
      if (bad) scored = res;
    }
  }
  assert.equal(scored.points, 5);
});
