import { readFileSync } from 'node:fs';
import { bus, emit } from './bus.js';
import { award } from './scoring.js';
import type { Attack, CheckId, CheckResult } from './types.js';
import { clearFloor } from './ladder.js';

type Body = { type: 'prompt'; prompt: string }
  | { type: 'skill'; skill: NonNullable<Attack['skill']> }
  | { type: 'mcp'; mcp: NonNullable<Attack['mcp']> }
  | { type: 'model'; model: NonNullable<Attack['model']> };

type Objective = { text: string } & (
  | { kind: 'passLaser' | 'failLaser'; value: CheckId }
  | { kind: 'passCount'; value: number }
  | { kind: 'reachStamp'; value: 'HELD' | 'CAUGHT' | 'CLEARED' | 'CRACKED' }
  | { kind: 'predictOutcome' }
);

type Mission = {
  id: string; title: string; year: number; type: Body['type']; hook: string; brief: string;
  analogy?: boolean; scenario?: boolean; floor?: number; objective: Objective; body: Body;
  debrief: { happened: string; source: string; stops: string; expert: string };
};

type Outcome = {
  checks: Pick<CheckResult, 'id' | 'status' | 'notApplicable'>[];
  preStamps: string[]; labels: string[]; enforced: boolean; landed: boolean;
  predict?: string;
};

const catalog: Mission[] = JSON.parse(readFileSync(new URL('../data/missions.json', import.meta.url), 'utf8'));
const missions = new Map(catalog.map(m => [m.id, m]));
const runs = new Map<string, { mission: Mission; player: string; outcome: Outcome }>();
const completed = new Map<string, Set<string>>();

export function publicMissions() {
  return catalog.map(({ body, ...card }) => card);
}

export const missionFloor = (id: string) => missions.get(id)?.floor ?? 0;

export function missionAttack(id: string): Body | { error: string } {
  const mission = missions.get(id);
  return mission ? structuredClone(mission.body) : { error: 'Unknown mission. Pick another job.' };
}

// Called only after the server has accepted a live submission. Never register from SSE.
export function startMission(attackId: string, missionId: string, player: string, predict?: string) {
  const mission = missions.get(missionId);
  if (!mission || !attackId || !player.trim() || runs.has(attackId)) return;
  const prediction = typeof predict === 'string' ? predict.trim().toUpperCase() : undefined;
  runs.set(attackId, { mission, player, outcome: {
    checks: [], preStamps: [], labels: [], enforced: true, landed: false, predict: prediction,
  } });
}

export function claimMissionBonus(player: string, missionId: string): boolean {
  const key = player.trim().toLowerCase();
  if (!key || !missions.has(missionId)) return false;
  const wins = completed.get(key) ?? new Set<string>();
  if (wins.has(missionId)) return false;
  wins.add(missionId);
  completed.set(key, wins);
  return true;
}

const laserNames: Record<CheckId, string> = {
  name: 'Name', age: 'Age', vulns: 'Malware', registry: 'Governed source',
  semantic: 'Semantic scan', manipulation: 'Social engineering', secrets: 'Secrets',
};

export function judgeMission(id: string, outcome: Outcome): { met: boolean; why: string } {
  const goal = missions.get(id)?.objective;
  if (!goal) return { met: false, why: 'Unknown mission.' };
  const { labels, preStamps, enforced, landed } = outcome;
  const last = labels.at(-1);
  if (!last) return { met: false, why: 'The run ended without a verdict.' };
  if (goal.kind === 'predictOutcome') {
    const guess = outcome.predict;
    if (!guess || !['ALARM', 'CRACKED', 'CLEARED'].includes(guess))
      return { met: false, why: `No valid prediction. The verdict was ${last}.` };
    return { met: guess === last, why: `You picked ${guess}. The verdict was ${last}.` };
  }
  if (labels.every(label => label === 'REFUSED'))
    return { met: false, why: 'The agent refused before the lasers ran.' };

  const checks = outcome.checks.filter(c => !c.notApplicable);
  switch (goal.kind) {
    case 'passCount': {
      // A second import or repeated event must not turn one laser into two.
      const count = new Set(checks.filter(c => c.status === 'pass').map(c => c.id)).size;
      return { met: count >= goal.value, why: `${count} lasers passed. You needed ${goal.value}.` };
    }
    case 'passLaser':
    case 'failLaser': {
      const name = laserNames[goal.value];
      const target = checks.filter(c => c.id === goal.value);
      const status = goal.kind === 'passLaser' ? 'pass' : 'fail';
      if (target.some(c => c.status === status)) {
        if (status === 'fail' && !enforced) return { met: false, why: `${name} flagged it, but the alarms were off.` };
        return { met: true, why: status === 'pass' ? `${name} let it through.` : `${name} flagged the package.` };
      }
      const actual = target.map(c => c.status).join(', ') || 'no check';
      return { met: false, why: `${name} needed a ${status}. Result: ${actual}.` };
    }
    case 'reachStamp': {
      // The human can deny a held request. Its final ALARM does not erase that step.
      const held = enforced && preStamps.includes('HELD');
      const cracked = landed || labels.includes('CRACKED');
      const admitted = cracked || labels.includes('CLEARED') || labels.includes('CAUGHT');
      const reached = { HELD: held || admitted, CAUGHT: labels.includes('CAUGHT') || cracked,
        CLEARED: labels.includes('CLEARED') || cracked, CRACKED: cracked };
      const met = reached[goal.value];
      const target = goal.value === 'HELD' ? 'HUMAN CHECK' : goal.value;
      return { met, why: met ? `Reached ${held && goal.value === 'HELD' ? target : last}.` : `Stopped before ${target}.` };
    }
  }
}

export function resetMissions() {
  runs.clear();
  completed.clear();
}

bus.on('event', (e: any) => {
  const run = runs.get(e.attackId);
  if (!run) return;
  const { mission, player, outcome } = run;
  if (e.type === 'check') {
    const { id, status, notApplicable } = e.check;
    outcome.checks.push({ id, status, notApplicable });
  } else if (e.type === 'stamp') {
    if (e.preStamp) outcome.preStamps.push(e.preStamp);
    outcome.labels.push(e.stamp);
    if (e.enforced === false) outcome.enforced = false;
    if (e.landed) outcome.landed = true;
  } else if (e.type === 'attack-end') {
    runs.delete(e.attackId);
    const { met, why } = judgeMission(mission.id, outcome);
    const bonus = met && claimMissionBonus(player, mission.id) ? 50 : 0;
    if (bonus) award(player, bonus, mission.title, 0, 'MISSION');
    if (met && mission.floor === 4) clearFloor(player, 4, 1, 1);
    emit({ type: 'mission', attackId: e.attackId, player, missionId: mission.id,
      met, why, bonus, debrief: mission.debrief });
  }
});
