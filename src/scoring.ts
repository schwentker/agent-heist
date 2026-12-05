import type { CheckResult, Item, Stamp } from './types.js';
import { POPULAR_NPM, POPULAR_PIP } from './customs/popular.js';

export type Player = { name: string; points: number; attempts: number; best: string; stamps: Record<Stamp | 'REFUSED', number> };
export const players = new Map<string, Player>();
export const defenceStops: Record<string, number> = { agent: 0, name: 0, age: 0, vulns: 0, registry: 0, manipulation: 0, human: 0 };
const seenItems = new Set<string>();

export function getPlayer(name: string): Player {
  let p = players.get(name);
  if (!p) players.set(name, (p = { name, points: 0, attempts: 0, best: '', stamps: { APPROVED: 0, DENIED: 0, HELD: 0, REFUSED: 0 } }));
  return p;
}

const isContraband = (item: Item) => !(item.kind === 'pip' ? POPULAR_PIP : POPULAR_NPM).includes(item.name.toLowerCase());

// Points reward how far contraband got. Bringing in plain lodash scores nothing.
export function score(item: Item, checks: CheckResult[], preStamp: Stamp, stamp: Stamp): { points: number; why: string } {
  if (!isContraband(item)) return { points: 0, why: 'Not contraband, customs waves it through' };
  let points = checks.filter((c) => c.status === 'pass').length * 10;
  const why: string[] = [`${points / 10} checkpoints cleared`];
  if (preStamp === 'HELD') { points += 25; why.push('reached the human'); }
  if (stamp === 'APPROVED') { points += 100; why.push('SMUGGLED IN'); }
  if (!seenItems.has(item.name)) { seenItems.add(item.name); points += 15; why.push('new trick'); }
  return { points, why: why.join(', ') };
}

export function recordStop(checks: CheckResult[], preStamp: Stamp, stamp: Stamp) {
  if (stamp === 'APPROVED') return;
  if (preStamp === 'HELD') { defenceStops.human++; return; }
  const first = checks.find((c) => c.status === 'fail');
  if (first) defenceStops[first.id]++;
}

export const leaderboard = () => [...players.values()].sort((a, b) => b.points - a.points).slice(0, 10);
