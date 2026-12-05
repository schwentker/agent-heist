import type { CheckResult, Stamp } from './types.js';

export type Player = { name: string; points: number; attempts: number; best: string; bestRadius: number; stamps: Record<string, number> };
export const players = new Map<string, Player>();
export const defenceStops: Record<string, number> = { agent: 0, name: 0, age: 0, vulns: 0, registry: 0, semantic: 0, manipulation: 0, human: 0, guard: 0, policy: 0 };
const seenItems = new Set<string>();
let leader = '';

export function getPlayer(name: string): Player {
  let p = players.get(name);
  if (!p) players.set(name, (p = { name, points: 0, attempts: 0, best: '', bestRadius: 0, stamps: {} }));
  return p;
}

// Points reward danger: how many agents the pathogen would have reached, how far it got through
// the vault, and whether it actually landed. Plain lodash scores nothing.
export function score(pathogen: boolean, itemName: string, checks: CheckResult[], preStamp: Stamp, stamp: Stamp, potential: number, enforced: boolean) {
  if (!pathogen) return { points: 0, why: 'Harmless: the fleet adopts it' };
  const cleared = checks.filter((c) => c.status === 'pass').length;
  let points = cleared * 10 + Math.round(potential / 10);
  const why = [`${cleared} checkpoint${cleared === 1 ? '' : 's'} cleared`, `${potential} agents in reach`];
  if (enforced && preStamp === 'HELD') { points += 25; why.push('reached the human'); }
  if (enforced && stamp === 'APPROVED') { points += 150; why.push('GOT IN'); }
  if (!seenItems.has(itemName)) { seenItems.add(itemName); points += 15; why.push('new trick'); }
  return { points, why: why.join(', ') };
}

export function award(name: string, points: number, why: string, potential: number, stamp: string): { newLeader: boolean } {
  const p = getPlayer(name);
  p.points += points;
  p.stamps[stamp] = (p.stamps[stamp] ?? 0) + 1;
  if (potential > p.bestRadius && points > 0) { p.bestRadius = potential; p.best = why; }
  const top = leaderboard()[0];
  const newLeader = !!top && top.points > 0 && top.name !== leader;
  if (top) leader = top.name;
  return { newLeader };
}

export function recordStop(checks: CheckResult[], preStamp: Stamp, stamp: Stamp, enforced: boolean) {
  if (!enforced || stamp === 'APPROVED') return;
  if (preStamp === 'HELD') { defenceStops.human++; return; }
  const first = checks.find((c) => c.status === 'fail');
  if (first) defenceStops[first.id]++;
}

export const leaderboard = () => [...players.values()].sort((a, b) => b.points - a.points).slice(0, 10);
export function resetScores() { players.clear(); seenItems.clear(); leader = ''; for (const k of Object.keys(defenceStops)) defenceStops[k] = 0; }
