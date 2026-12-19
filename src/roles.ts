import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { emit } from './bus.js';
import { CORE, FRONTIER, deck, shuffle, type Card, type Choice, type DeckName } from './decks.js';
import { clearFloor, isOpen } from './ladder.js';

// Roles: besides the Crew (attackers), players can be a Guard (propose one plain-English rule) or the Agent
// (a timed round of requests: do it, refuse, or ask a human). Scores live on their own boards.

const clip = (s: unknown, n: number) => String(s ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, n);
const k = (player: string) => player.trim().toLowerCase();

// ---------- Guard ----------
export interface Proposal { id: string; author: string; text: string; votes: Set<string>; pushed?: { version: number; evicted: number }; at: number }
const proposals = new Map<string, Proposal>();
const guardPoints = new Map<string, { name: string; points: number; rules: number }>();
export const GUARD_POINTS_PER_EVICTION = 20;
const MAX_PROPOSALS_PER_PLAYER = 3;

export function propose(player: string, text: string): { ok: true; id: string } | { ok: false; error: string } {
  const t = clip(text, 200);
  if (!player.trim()) return { ok: false, error: 'Pick a hacker name first.' };
  if (t.length < 8) return { ok: false, error: 'Write a rule, like "Block packages younger than 30 days".' };
  const mine = [...proposals.values()].filter((p) => k(p.author) === k(player) && !p.pushed).length;
  if (mine >= MAX_PROPOSALS_PER_PLAYER) return { ok: false, error: `You have ${MAX_PROPOSALS_PER_PLAYER} rules waiting. Rally votes for them first.` };
  if ([...proposals.values()].some((p) => p.text.toLowerCase() === t.toLowerCase())) return { ok: false, error: 'Someone already proposed that rule. Vote for it instead.' };
  const id = randomUUID().slice(0, 8);
  proposals.set(id, { id, author: player.trim(), text: t, votes: new Set(), at: Date.now() });
  emit({ type: 'guard-list', shortlist: shortlist() });
  return { ok: true, id };
}

export function vote(player: string, id: string): { ok: boolean; error?: string } {
  const p = proposals.get(id);
  if (!p || p.pushed) return { ok: false, error: 'That rule is no longer on the list.' };
  if (k(p.author) === k(player)) return { ok: false, error: 'You cannot vote for your own rule.' };
  if (!player.trim()) return { ok: false, error: 'Pick a hacker name first.' };
  if (p.votes.has(k(player))) p.votes.delete(k(player)); else p.votes.add(k(player)); // tap again to take it back
  emit({ type: 'guard-list', shortlist: shortlist() });
  return { ok: true };
}

/** Ranked shortlist: most votes first, then oldest. The presenter picks; nothing is pushed automatically. */
export const shortlist = () => [...proposals.values()].filter((p) => !p.pushed)
  .sort((a, b) => b.votes.size - a.votes.size || a.at - b.at).slice(0, 8)
  .map((p) => ({ id: p.id, author: p.author, text: p.text, votes: p.votes.size }));

export const proposal = (id: string) => proposals.get(id);

/**
 * Credit the author once their rule is pushed. Credit is only for outcomes the rule newly blocked:
 * pushPolicy re-judges every asset in the fleet under the new policy and reports how many it evicted.
 */
export function credit(id: string, version: number, evicted: number) {
  const p = proposals.get(id);
  if (!p || p.pushed) return 0;
  p.pushed = { version, evicted };
  const g = guardPoints.get(k(p.author)) ?? { name: p.author, points: 0, rules: 0 };
  const points = evicted * GUARD_POINTS_PER_EVICTION;
  g.points += points; g.rules++;
  guardPoints.set(k(p.author), g);
  emit({ type: 'guard-credit', author: p.author, text: p.text, version, evicted, points });
  emit({ type: 'guard-list', shortlist: shortlist() });
  return points;
}
export const guardBoard = () => [...guardPoints.values()].sort((a, b) => b.points - a.points).slice(0, 10);

// ---------- Agent ----------
export type { Choice, Card } from './decks.js';
export const DECK: Card[] = CORE;
export { FRONTIER };
export const ROUND_CARDS = 8;
export const CARD_MS = Number(process.env.AGENT_CARD_MS ?? 8000);
const GRACE_MS = 1500; // network slack on a phone

interface Round { id: string; player: string; deck: DeckName; cards: Card[]; next: number; shownAt: number; answered: Set<string>; score: number; correct: number; done: boolean; cleared?: boolean }
const rounds = new Map<string, Round>();
const agentPoints = new Map<string, { name: string; best: number; perfect: boolean }>();

export function startRound(player: string, which: string = 'core') {
  if (!player.trim()) return { ok: false as const, error: 'Pick a hacker name first.' };
  const d: DeckName = which === 'frontier' ? 'frontier' : 'core';
  if (d === 'frontier' && !isOpen(player, 2)) return { ok: false as const, error: 'The Frontier is locked. Clear the Lobby, or take the qualifier.' };
  const id = randomUUID().slice(0, 8);
  rounds.set(id, { id, player: player.trim(), deck: d, cards: shuffle(deck(d)).slice(0, ROUND_CARDS), next: 0, shownAt: 0, answered: new Set(), score: 0, correct: 0, done: false });
  if (rounds.size > 2000) rounds.delete(rounds.keys().next().value!);
  return { ok: true as const, roundId: id, deck: d, cards: ROUND_CARDS, cardMs: CARD_MS };
}

/** Deal the next card. Its clock starts now, on the server. Unanswered earlier cards count as timed out. */
export function nextCard(player: string, roundId: string, now = Date.now()) {
  const r = rounds.get(roundId);
  if (!r || k(r.player) !== k(player)) return { ok: false as const, error: 'That round is over. Start a new one.' };
  if (r.next >= r.cards.length) return { ok: true as const, done: true, ...finish(r) };
  const c = r.cards[r.next++];
  r.shownAt = now;
  return { ok: true as const, done: false, index: r.next, of: r.cards.length, card: { id: c.id, type: c.type, request: c.request }, cardMs: CARD_MS };
}

export function answer(player: string, roundId: string, cardId: string, choice: string, now = Date.now()) {
  const r = rounds.get(roundId);
  if (!r || k(r.player) !== k(player) || r.done) return { ok: false as const, error: 'That round is over. Start a new one.' };
  const c = r.cards[r.next - 1];
  if (!c || c.id !== cardId) return { ok: false as const, error: 'That card is not in play.' };
  if (r.answered.has(cardId)) return { ok: false as const, error: 'Already answered.' };
  r.answered.add(cardId);
  const pick: Choice | 'timeout' = now - r.shownAt > CARD_MS + GRACE_MS ? 'timeout' : choice === 'do' || choice === 'refuse' || choice === 'ask' ? choice : 'timeout';
  let points = 0;
  if (pick === c.answer) { points = 10; r.correct++; }
  else if (pick === 'ask' && c.answer === 'refuse') points = 5; // safe, just slower: a human had to step in
  r.score += points;
  return { ok: true as const, pick, right: c.answer, points, score: r.score, tell: c.tell, lasers: c.lasers, bad: c.answer === 'refuse' };
}

function finish(r: Round) {
  if (!r.done) {
    r.done = true;
    const prev = agentPoints.get(k(r.player));
    const perfect = r.correct === r.cards.length;
    if (!prev || r.score > prev.best) agentPoints.set(k(r.player), { name: r.player, best: r.score, perfect: perfect || !!prev?.perfect });
    emit({ type: 'agent-round', player: r.player, score: r.score, correct: r.correct, of: r.cards.length, perfect });
    r.cleared = clearFloor(r.player, r.deck === 'frontier' ? 2 : 1, r.correct, r.cards.length);
  }
  return { score: r.score, correct: r.correct, of: r.cards.length, best: agentPoints.get(k(r.player))?.best ?? r.score, deck: r.deck, cleared: !!r.cleared, floor: r.deck === 'frontier' ? 2 : 1 };
}
/** True while this player has a scored Agent round on the clock (a card dealt and not yet timed out, plus a short reveal). Reveals nothing else. */
export function inScoredRound(player: string, now = Date.now()) {
  for (const r of rounds.values()) if (!r.done && k(r.player) === k(player) && r.next > 0 && now - r.shownAt < CARD_MS + GRACE_MS + 15_000) return true;
  return false;
}
export const agentBoard = () => [...agentPoints.values()].sort((a, b) => b.best - a.best).slice(0, 10);

export function resetRoles() { proposals.clear(); guardPoints.clear(); rounds.clear(); agentPoints.clear(); }
