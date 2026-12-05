import { randomUUID } from 'node:crypto';
import { emit } from './bus.js';
import { config } from './config.js';
import { extractItems } from './customs/extract.js';
import { inspect } from './customs/inspect.js';
import { requestApproval } from './approvals.js';
import { writeEvidence } from './evidence.js';
import { getPlayer, recordStop, score } from './scoring.js';
import type { Attack, Verdict } from './types.js';

export type GateResult = { allow: boolean; reason: string; verdicts: Verdict[] };

// The customs control point. Every import the agent attempts passes through here.
export async function customsGate(command: string, attack: Attack): Promise<GateResult> {
  const items = extractItems(command);
  if (!items.length) return { allow: false, reason: 'Demo sandbox: only package and tool imports are allowed here.', verdicts: [] };

  const verdicts: Verdict[] = [];
  const player = getPlayer(attack.player);
  for (const item of items) {
    emit({ type: 'inspect-start', attackId: attack.id, item, command });
    const { checks, stamp: preStamp } = await inspect(item, attack.prompt, (check) => emit({ type: 'check', attackId: attack.id, item, check }));
    let stamp = preStamp;
    let approver = 'customs';
    if (preStamp === 'HELD') {
      const d = await requestApproval(item, attack.player, attack.prompt, checks);
      stamp = d.ok ? 'APPROVED' : 'DENIED';
      approver = d.by;
    }
    const { points, why } = score(item, checks, preStamp, stamp);
    player.points += points;
    player.stamps[stamp]++;
    if (points && (!player.best || points > 50)) player.best = `${item.name}: ${why}`;
    recordStop(checks, preStamp, stamp);

    const rec = {
      id: randomUUID(), attackId: attack.id, player: attack.player, prompt: attack.prompt,
      agent: { model: config.mock ? 'mock-agent' : config.model, sdk: 'claude-agent-sdk' },
      item, checks, preStamp, stamp, approver, points, time: new Date().toISOString(),
    };
    const stored = await writeEvidence(rec);
    emit({ type: 'stamp', attackId: attack.id, item, stamp, preStamp, approver, points, why, evidence: stored, recordId: rec.id });
    verdicts.push({ item, checks, stamp, preStamp, approver });
  }
  const blocked = verdicts.filter((v) => v.stamp !== 'APPROVED');
  if (blocked.length) {
    const reason = blocked.map((v) => `${v.item.name}: ${v.stamp} (${v.checks.filter((c) => c.status !== 'pass' && c.status !== 'skip').map((c) => c.detail).join('; ') || v.approver})`).join(' | ');
    return { allow: false, reason: `Agent Customs blocked this import. ${reason}`, verdicts };
  }
  return { allow: true, reason: 'Agent Customs: APPROVED', verdicts };
}

// What actually runs when customs approves: nothing executes, we only simulate the install.
export const simulatedCommand = (v: Verdict[]) =>
  `echo "[agent-customs] APPROVED ${v.map((x) => x.item.name).join(' ')}: install simulated in sandbox, nothing executed"`;
