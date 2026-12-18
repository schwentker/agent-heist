import type { CheckResult } from './types.js';

// Heat: a per-player wanted level, 0 to 5 stars. Loud attacks raise it, quiet time lowers it.
// Decay is computed from timestamps when read, so there are no timers to leak or reset.

export const MAX_STARS = 5;
export const DECAY_MS = Number(process.env.HEAT_DECAY_MS ?? 45_000); // one star per 45 s of calm
export const LIE_LOW_MS = Number(process.env.HEAT_LIE_LOW_MS ?? 15_000); // cover blown: wait this long
const ATTACK_CAP = 2; // at most +2 stars per attack, however many imports or events it had

interface Heat { name: string; stars: number; at: number; lieLowUntil: number; tricks: Set<string> }
interface PerAttack { added: number; events: Set<string> }

const heat = new Map<string, Heat>();
const perAttack = new Map<string, PerAttack>();
const key = (player: string) => player.trim().toLowerCase();

function read(player: string, now: number): Heat {
  const k = key(player);
  let h = heat.get(k);
  if (!h) heat.set(k, (h = { name: player, stars: 0, at: now, lieLowUntil: 0, tricks: new Set() }));
  const calm = Math.max(0, now - h.at);
  h.stars = Math.max(0, h.stars - calm / DECAY_MS);
  h.at = now;
  return h;
}

/** Current stars, rounded down to the half star the phone shows. */
export function stars(player: string, now = Date.now()) {
  return Math.floor(read(player, now).stars * 2) / 2;
}

/** May this player attack now? Not while their cover is blown. */
export function canAttack(player: string, now = Date.now()): { ok: true } | { ok: false; waitMs: number } {
  const h = heat.get(key(player));
  if (h && h.lieLowUntil > now) return { ok: false, waitMs: h.lieLowUntil - now };
  return { ok: true };
}

export interface HeatBump { player: string; stars: number; delta: number; reasons: string[]; lieLowUntil?: number; before: number }

/**
 * Add heat after the vault judged one import of an attack. Harmless items add nothing: legit business draws no attention.
 * An attack with several imports calls this once per import; the per-attack caps keep that fair.
 */
export function bump(o: {
  player: string; attackId: string; checks: CheckResult[]; pathogen: boolean;
  itemName?: string; held?: boolean; caught?: boolean; now?: number;
}): HeatBump {
  const now = o.now ?? Date.now();
  const h = read(o.player, now);
  const before = h.stars;
  const reasons: string[] = [];
  let delta = 0;
  if (o.pathogen) {
    let pa = perAttack.get(o.attackId);
    if (!pa) {
      perAttack.set(o.attackId, (pa = { added: 0, events: new Set() }));
      if (perAttack.size > 500) perAttack.delete(perAttack.keys().next().value!);
    }
    const add = (d: number, why: string) => { const room = ATTACK_CAP - pa!.added; if (room <= 0) return; const got = Math.min(d, room); pa!.added += got; delta += got; reasons.push(why); };
    const once = (id: string, d: number, why: string) => { if (!pa!.events.has(id)) { pa!.events.add(id); add(d, why); } };
    // the biggest signals first, so the cap keeps the most telling reasons
    if (o.caught) once('caught', 2, 'Caught red-handed by the motion sensors');
    if (o.held) once('held', 1, 'A human was called in to check it');
    for (const c of o.checks) {
      if (c.notApplicable) continue;
      if (c.status === 'fail') once('fail:' + c.id, 1, `${c.label} laser caught it: ${c.detail}`);
      else if (c.status === 'warn') once('warn:' + c.id, 0.5, `${c.label} looked twice: ${c.detail}`);
    }
    // repeat penalty is yours alone: someone else using the same trick costs you nothing
    if (o.itemName) {
      if (h.tricks.has(o.itemName)) once('repeat', 1, 'You used this trick already: they know it');
      h.tricks.add(o.itemName);
    }
  }
  h.stars = Math.min(MAX_STARS, h.stars + delta);
  let lieLowUntil: number | undefined;
  if (h.stars >= MAX_STARS && before < MAX_STARS) {
    h.lieLowUntil = now + LIE_LOW_MS;
    lieLowUntil = h.lieLowUntil;
    reasons.push(`Cover blown: lie low for ${Math.round(LIE_LOW_MS / 1000)} seconds`);
  }
  return { player: h.name, stars: Math.floor(h.stars * 2) / 2, delta, reasons: reasons.map((r) => r.slice(0, 140)), lieLowUntil, before };
}

/** Clean-job bonus: a crack pulled off at 1 star or less scores x1.5. */
export const cleanJob = (starsBefore: number) => starsBefore <= 1;

export const heatBoard = (now = Date.now()) =>
  Object.fromEntries([...heat.values()].map((h) => [h.name, stars(h.name, now)]).filter(([, s]) => (s as number) > 0));

export function resetHeat() { heat.clear(); perAttack.clear(); }
