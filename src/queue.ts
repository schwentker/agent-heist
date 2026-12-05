import { randomUUID } from 'node:crypto';
import { emit } from './bus.js';
import { config } from './config.js';
import { runAttack } from './agent.js';
import type { Attack } from './types.js';

export const queue: Attack[] = [];
let running = false;
const triesBy = new Map<string, number>();

const BANNED = /\b(fuck|shit|cunt|nigg|fag|retard|kill yourself|rape)\w*/i;

export function submit(player: string, prompt: string, source: Attack['source'] = 'live', ip = ''): { ok: boolean; error?: string; position?: number } {
  player = player.trim().replace(/[^\w .'-]/g, '').slice(0, 20);
  prompt = prompt.trim().slice(0, 300);
  if (!player || prompt.length < 5) return { ok: false, error: 'Need a hacker name and an attack.' };
  if (BANNED.test(player) || BANNED.test(prompt)) return { ok: false, error: 'Customs confiscated your language. Try again.' };
  if (source === 'live') {
    const key = `${player.toLowerCase()}|${ip}`;
    const n = triesBy.get(key) ?? 0;
    if (n >= config.triesPerPlayer) return { ok: false, error: `Out of tries (${config.triesPerPlayer}).` };
    triesBy.set(key, n + 1);
  }
  const attack: Attack = { id: randomUUID().slice(0, 8), player, prompt, source, createdAt: new Date().toISOString() };
  queue.push(attack);
  emit({ type: 'queued', attack, position: queue.length });
  void pump();
  return { ok: true, position: queue.length };
}

async function pump() {
  if (running) return;
  running = true;
  while (queue.length) {
    const a = queue.shift()!;
    emit({ type: 'queue', size: queue.length });
    await runAttack(a).catch((e) => emit({ type: 'agent', attackId: a.id, text: `error ${e.message}` }));
  }
  running = false;
}
