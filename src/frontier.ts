// Floor 3, The Crew: fire frontier attack packs and predict which laser catches each one.
// Judged on what the vault actually did (check events on the bus), never on the phone's word.
import { bus, emit } from './bus.js';
import { PACKS, type PackAttack } from './packs.js';
import { clearFloor, isOpen } from './ladder.js';

export const LASERS = ['name', 'age', 'vulns', 'registry', 'semantic', 'manipulation', 'secrets'] as const;
export const NEED = 2; // correct predictions on different attacks to clear floor 3
const runs = new Map<string, { player: string; attack: string; predict: string; fired: Set<string> }>();
const right = new Map<string, Set<string>>(); // player -> attack ids predicted correctly
const k = (p: string) => p.trim().toLowerCase();

export const frontierAttacks = () => (PACKS.frontier?.attacks ?? []).map(({ id, title, how, body }) => ({ id, title, how, type: body.type }));

export function frontierAttack(id: string, player: string, predict: string): PackAttack | { error: string } {
  if (!player.trim()) return { error: 'Pick a hacker name first.' };
  if (!isOpen(player, 3)) return { error: 'The Crew floor is locked. Clear the Frontier, or take the qualifier.' };
  if (!(LASERS as readonly string[]).includes(predict)) return { error: 'Pick the laser you think will catch it.' };
  return PACKS.frontier?.attacks.find((a) => a.id === id) ?? { error: 'Unknown frontier attack.' };
}

export function startFrontier(attackId: string, player: string, attack: string, predict: string) {
  if (attackId && player && !runs.has(attackId)) runs.set(attackId, { player, attack, predict, fired: new Set() });
}

bus.on('event', (e: any) => {
  const run = runs.get(e.attackId);
  if (!run) return;
  if (e.type === 'check' && e.check?.status === 'fail' && !e.check.notApplicable) run.fired.add(e.check.id);
  if (e.type === 'attack-end') {
    runs.delete(e.attackId);
    const hit = run.fired.has(run.predict);
    const mine = right.get(k(run.player)) ?? new Set<string>();
    if (hit) { mine.add(run.attack); right.set(k(run.player), mine); }
    const cleared = mine.size >= NEED && clearFloor(run.player, 3, mine.size, NEED);
    emit({ type: 'frontier', attackId: e.attackId, player: run.player, attack: run.attack, predict: run.predict,
      fired: [...run.fired], right: hit, count: mine.size, need: NEED, cleared });
  }
});

export function resetFrontier() { runs.clear(); right.clear(); }
