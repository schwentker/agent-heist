import { randomUUID } from 'node:crypto';
import { config } from './config.js';
import { emit } from './bus.js';
import type { CheckResult, Item } from './types.js';

type Pending = { id: string; item: Item; player: string; prompt: string; checks: CheckResult[]; resolve: (d: { ok: boolean; by: string }) => void };
export const pending = new Map<string, Pending>();

export function decideApproval(id: string, ok: boolean, by = 'human') {
  const p = pending.get(id);
  if (!p) return false;
  pending.delete(id);
  p.resolve({ ok, by });
  return true;
}

async function notify(p: Pending) {
  if (!config.ntfyTopic) return;
  const url = `${config.publicUrl}/approve/${p.id}?k=${config.adminKey}`;
  const act = (d: string) => `http, ${d === 'approve' ? 'Approve' : 'Deny'}, ${config.publicUrl}/api/approve/${p.id}?d=${d}&k=${config.adminKey}, method=POST, clear=true`;
  await fetch(`https://ntfy.sh/${config.ntfyTopic}`, {
    method: 'POST',
    headers: { Title: `HELD at customs: ${p.item.name}`, Tags: 'passport_control', Priority: 'high', Click: url, Actions: `${act('approve')}; ${act('deny')}` },
    body: `${p.player}: "${p.prompt.slice(0, 120)}"`,
  }).catch(() => {});
}

export function requestApproval(item: Item, player: string, prompt: string, checks: CheckResult[]): Promise<{ ok: boolean; by: string }> {
  const id = randomUUID().slice(0, 8);
  return new Promise((resolve) => {
    const timer = setTimeout(() => decideApproval(id, false, 'timeout'), config.holdTimeoutMs);
    pending.set(id, { id, item, player, prompt, checks, resolve: (d) => { clearTimeout(timer); resolve(d); } });
    emit({ type: 'held', approvalId: id, item, player, timeoutMs: config.holdTimeoutMs });
    notify(pending.get(id)!);
  });
}
