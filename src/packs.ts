import { readFileSync } from 'node:fs';
import { emit } from './bus.js';

// Attack packs: ready-made attacks players fire with one tap. The presenter turns packs on and off live.
export interface PackAttack { id: string; title: string; how: string; body: Record<string, any> }
export interface Pack { title: string; attacks: PackAttack[] }
export const PACKS: Record<string, Pack> = JSON.parse(readFileSync(new URL('../data/packs.json', import.meta.url), 'utf8'));

const initial = () => (process.env.PACKS ?? 'easy').split(',').map((s) => s.trim()).filter((k) => k in PACKS);
let active = initial();

export const activePacks = () => [...active];
export function setPacks(keys: string[]) {
  const next = keys.filter((k) => k in PACKS);
  active = next.length ? next : ['easy'];
  emit({ type: 'packs', active });
  return active;
}
export const resetPacks = () => { active = initial(); };

// What phones see: active packs only, without the payloads (the server fills those in).
export const publicPacks = () => ({
  active, freeform: process.env.FREEFORM !== '0',
  all: Object.entries(PACKS).map(([key, p]) => ({ key, title: p.title })),
  packs: active.map((key) => ({ key, title: PACKS[key].title, attacks: PACKS[key].attacks.map(({ id, title, how, body }) => ({ id, title, how, type: body.type })) })),
});

export function packAttack(id: string): PackAttack | { error: string } {
  for (const key of active) { const a = PACKS[key].attacks.find((x) => x.id === id); if (a) return a; }
  return { error: 'That attack pack is closed right now. Pick another.' };
}
