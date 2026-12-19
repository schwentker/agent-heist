// The Heist Ladder: five floors. Clear a floor to open the next, or skip ahead with a qualifier.
// The server deals and scores everything: clears come from server-side rounds, never from a client's claim.
// Progress is keyed by player name (like the rest of the game) and replayed from ladder.jsonl on boot.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { config } from './config.js';
import { CORE, FRONTIER, shuffle, type Card, type Choice } from './decks.js';

export const FLOORS = [
  { n: 1, name: 'The Lobby', play: 'Agent role: core request cards', where: '/play' },
  { n: 2, name: 'The Frontier', play: 'Agent role: migration and scale cards', where: '/play' },
  { n: 3, name: 'The Crew', play: 'Crew role: fire frontier attack packs', where: '/play' },
  { n: 4, name: 'The Job', play: 'Frontier missions', where: '/play' },
  { n: 5, name: 'The Review Queue', play: 'Be the AI reviewer at agent volume', where: '/queue' },
] as const;
export const TOP = FLOORS.length;
export const CLEAR = 0.7;          // share of a floor's max score that clears it
export const Q_CARDS = 5, Q_PASS = 4;
export const Q_MS = Number(process.env.QUALIFY_CARD_MS ?? 10_000);
const GRACE_MS = 1500;

const LOG = () => config.dataDir + 'ladder.jsonl';
const k = (p: string) => p.trim().toLowerCase();
const clean = (p: string) => String(p ?? '').replace(/[^\w .'-]/g, '').trim().slice(0, 20);

interface Prog { name: string; unlocked: number; cleared: Set<number> }
const prog = new Map<string, Prog>();
function get(player: string): Prog {
  const key = k(player);
  let p = prog.get(key);
  if (!p) { p = { name: player.trim(), unlocked: 1, cleared: new Set() }; prog.set(key, p); }
  return p;
}
function log(e: Record<string, unknown>) {
  try { if (!existsSync(config.dataDir)) mkdirSync(config.dataDir, { recursive: true }); appendFileSync(LOG(), JSON.stringify({ t: Date.now(), ...e }) + '\n'); } catch { /* logging never breaks play */ }
}
function apply(e: { ev: string; player: string; floor: number }) {
  const p = get(e.player);
  if (e.ev === 'clear') { p.cleared.add(e.floor); p.unlocked = Math.max(p.unlocked, Math.min(TOP, e.floor + 1)); }
  if (e.ev === 'qualify') p.unlocked = Math.max(p.unlocked, e.floor);
}
export function loadLadder() {
  prog.clear();
  try { if (existsSync(LOG())) for (const line of readFileSync(LOG(), 'utf8').split('\n')) if (line) { try { apply(JSON.parse(line)); } catch { /* skip bad line */ } } } catch { /* fresh start */ }
}
loadLadder();

export const isOpen = (player: string, floor: number) => floor <= 1 || get(player).unlocked >= floor;

export function status(player: string) {
  const name = clean(player);
  if (!name) return { ok: false as const, error: 'Pick a hacker name first.' };
  const p = get(name);
  return { ok: true as const, player: p.name, unlocked: p.unlocked, cleared: [...p.cleared].sort(),
    floors: FLOORS.map((f) => ({ ...f, state: p.cleared.has(f.n) ? 'cleared' : f.n <= p.unlocked ? 'open' : 'locked' })) };
}

/** Server-side only: called by the module that scored the round. Returns true if the floor was cleared. */
export function clearFloor(player: string, floor: number, score: number, max: number) {
  const name = clean(player);
  if (!name || !Number.isInteger(floor) || floor < 1 || floor > TOP || !(max > 0) || !isOpen(name, floor)) return false;
  if (score / max < CLEAR) return false;
  const first = !get(name).cleared.has(floor);
  apply({ ev: 'clear', player: name, floor });
  if (first) log({ ev: 'clear', player: name, floor, score, max });
  return true;
}

// ---------- qualifier: skip the line ----------
// Five server-dealt cards. Each card's clock starts when it is dealt (start, or next), so reading a reveal costs nothing.
interface Qual { id: string; player: string; floor: number; cards: Card[]; i: number; shownAt: number; dealt: boolean; right: number; done: boolean }
const quals = new Map<string, Qual>();
const pool = (floor: number) => floor <= 2 ? FRONTIER : [...FRONTIER, ...CORE.filter((c) => c.answer !== 'do')];
// At least one safe and one ask card in every deal, so refusing everything caps at 3 of 5 and fails.
function dealQual(floor: number): Card[] {
  const all = shuffle(pool(floor));
  const safe = all.find((c) => c.answer === 'do')!, ask = all.find((c) => c.answer === 'ask')!;
  return shuffle([safe, ask, ...all.filter((c) => c !== safe && c !== ask).slice(0, Q_CARDS - 2)]);
}
const deal = (q: Qual, now: number) => { if (!q.dealt) { q.dealt = true; q.shownAt = now; } const c = q.cards[q.i];
  return { index: q.i + 1, of: Q_CARDS, cardMs: Q_MS, card: { id: c.id, type: c.type, request: c.request } }; };
const mine = (player: string, qualId: string) => { const q = quals.get(qualId); return q && k(q.player) === k(clean(player)) && !q.done ? q : undefined; };
const over = { ok: false as const, error: 'That qualifier is over. Start a new one.' };

export function qualifyStart(player: string, floor: number, now = Date.now()) {
  const name = clean(player);
  if (!name) return { ok: false as const, error: 'Pick a hacker name first.' };
  if (!Number.isInteger(floor) || floor < 2 || floor > TOP) return { ok: false as const, error: `Qualifiers are for floors 2 to ${TOP}.` };
  if (isOpen(name, floor)) return { ok: false as const, error: 'That floor is already open.' };
  const q: Qual = { id: randomUUID().slice(0, 8), player: name, floor, cards: dealQual(floor), i: 0, shownAt: 0, dealt: false, right: 0, done: false };
  quals.set(q.id, q);
  if (quals.size > 2000) quals.delete(quals.keys().next().value!);
  return { ok: true as const, qualId: q.id, floor, pass: Q_PASS, ...deal(q, now) };
}

/** Deal the next card, or re-show the current one (its clock keeps running) after a reload. */
export function qualifyNext(player: string, qualId: string, now = Date.now()) {
  const q = mine(player, qualId);
  return q ? { ok: true as const, ...deal(q, now) } : over;
}

export function qualifyAnswer(player: string, qualId: string, cardId: string, choice: string, now = Date.now()) {
  const q = mine(player, qualId);
  if (!q) return over;
  const c = q.cards[q.i];
  if (!q.dealt || c.id !== cardId) return { ok: false as const, error: 'That card is not in play.' };
  const late = now - q.shownAt > Q_MS + GRACE_MS;
  const pick: Choice | 'timeout' = late ? 'timeout' : (['do', 'refuse', 'ask'] as const).find((x) => x === choice) ?? 'timeout';
  const right = pick === c.answer;
  if (right) q.right++;
  const result = { pick, right, answer: c.answer, tell: c.tell, score: q.right };
  q.i++; q.dealt = false;
  if (q.i < q.cards.length) return { ok: true as const, done: false as const, result };
  q.done = true;
  const passed = q.right >= Q_PASS;
  if (passed) { apply({ ev: 'qualify', player: q.player, floor: q.floor }); log({ ev: 'qualify', player: q.player, floor: q.floor, right: q.right }); }
  return { ok: true as const, done: true as const, result, passed, right: q.right, of: Q_CARDS, floor: q.floor, ladder: status(q.player) };
}

/** True while this player is inside a qualifier that is still live. Reveals nothing about the cards. */
export function inQualifier(player: string, now = Date.now()) {
  const name = k(clean(player));
  for (const q of quals.values()) if (!q.done && k(q.player) === name && now - q.shownAt < Q_MS + GRACE_MS + 20_000) return true;
  return false;
}

export function resetLadder() { prog.clear(); quals.clear(); }
