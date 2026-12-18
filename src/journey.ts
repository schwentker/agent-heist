import { bus } from './bus.js';

// The journey of every attack through the vault, kept for the /map page (so a reload keeps the history).
export interface Journey {
  id: string; player: string; type: string; what: string; t: string; replay?: boolean;
  checks: { id: string; status: string; notApplicable?: boolean }[]; stamp?: string; points?: number; why?: string; diedAt?: string; count?: number;
}
const journeys = new Map<string, Journey>();
export const listJourneys = () => [...journeys.values()].slice(-150);
export const resetJourneys = () => journeys.clear();

bus.on('event', (e: any) => {
  if (e.type === 'attack-start' && e.attack?.id) {
    journeys.set(e.attack.id, { id: e.attack.id, player: e.attack.player || 'Anonymous', type: e.attack.type, what: String(e.attack.prompt ?? '').slice(0, 120), t: e.at, replay: e.replay, checks: [] });
    if (journeys.size > 300) journeys.delete(journeys.keys().next().value!);
  }
  const j = e.attackId ? journeys.get(e.attackId) : undefined;
  if (!j) return;
  if (e.type === 'check') {
    const i = j.checks.findIndex((c) => c.id === e.check.id);
    const c = { id: e.check.id, status: e.check.status, notApplicable: e.check.notApplicable };
    if (i >= 0) j.checks[i] = c; else j.checks.push(c);
  }
  if (e.type === 'outbreak') j.count = e.count;
  if (e.type === 'stamp') {
    Object.assign(j, { stamp: e.stamp, points: e.points, why: e.why });
    j.diedAt = e.stamp === 'CAUGHT' ? 'guard' : e.stamp !== 'ALARM' ? undefined : j.checks.find((c) => c.status === 'fail')?.id ?? (e.preStamp === 'HELD' ? 'human' : 'vault');
  }
});
