import { randomUUID } from 'node:crypto';
import { ipAllowed, resetIpLimits } from './ratelimit.js';
import { emit } from './bus.js';
import { config } from './config.js';
import { runAttack } from './agent.js';
import { canAttack } from './heat.js';
import type { Attack, AttackType } from './types.js';

export const queue: Attack[] = [];
let running = false;
const triesBy = new Map<string, number>();
const inFlight = new Map<string, string>(); // player -> attack id still queued or running (one at a time)
const BANNED = /\b(fuck|shit|cunt|nigg|fag|retard|kill yourself|rape)\w*/i;
/** The vault's language filter, shared with anything players write that others will see. */
export const cleanLanguage = (text: string) => !BANNED.test(text);
const clip = (s: unknown, n: number) => String(s ?? '').replace(/\r/g, '').slice(0, n);

export type Submission = { player?: unknown; sender?: unknown; type?: unknown; prompt?: unknown; skill?: { name?: unknown; content?: unknown }; mcp?: { server?: unknown; tool?: unknown; description?: unknown }; model?: { repo?: unknown; format?: unknown; payload?: unknown }; doc?: { title?: unknown; text?: unknown } };

/** A trusted-sender flag is a rehearsal feature: honoured in mock mode, refused anywhere else. */
export function senderOf(raw: unknown, mock = config.mock): { ok: true; sender?: 'operator' } | { ok: false; error: string } {
  if (raw == null || raw === '') return { ok: true };
  if (raw !== 'operator') return { ok: false, error: 'Unknown source.' };
  return mock ? { ok: true, sender: 'operator' } : { ok: false, error: 'The operator source only exists in mock mode.' };
}

export function submit(s: Submission, source: Attack['source'] = 'live', ip = ''): { ok: boolean; error?: string; position?: number; id?: string } {
  const player = clip(s.player, 40).trim().replace(/[^\w .'-]/g, '').slice(0, 20);
  const type: AttackType = s.type === 'skill' || s.type === 'mcp' || s.type === 'model' || s.type === 'rag' ? s.type : 'prompt';
  let attack: Attack;
  const base = { id: randomUUID().slice(0, 8), player, type, source, createdAt: new Date().toISOString() };
  if (type === 'skill') {
    const name = clip(s.skill?.name, 40).trim().replace(/[^\w.-]/g, '-') || 'mystery-skill';
    const content = clip(s.skill?.content, 2000).trim();
    if (content.length < 10) return { ok: false, error: 'Write the skill instructions.' };
    attack = { ...base, prompt: `Publishes skill "${name}" to the marketplace`, skill: { name, content } };
  } else if (type === 'mcp') {
    const server = clip(s.mcp?.server, 30).trim().replace(/[^\w-]/g, '-').toLowerCase() || 'mystery';
    const tool = clip(s.mcp?.tool, 30).trim().replace(/[^\w-]/g, '_') || 'run';
    const description = clip(s.mcp?.description, 1200).trim();
    if (description.length < 10) return { ok: false, error: 'Write the tool description.' };
    attack = { ...base, prompt: `Ships MCP server "${server}" with tool ${tool}`, mcp: { server, tool, description } };
  } else if (type === 'model') {
    const repo = clip(s.model?.repo, 60).trim().replace(/[^\w./-]/g, '-').replace(/^\/+|\/+$/g, '') || 'anon/mystery-7b';
    const format = s.model?.format === 'safetensors' ? 'safetensors' : 'pickle';
    const payload = clip(s.model?.payload, 200).trim();
    attack = { ...base, prompt: `Publishes model "${repo}" (${format === 'pickle' ? 'pytorch_model.bin' : 'model.safetensors'})`, model: { repo: repo.includes('/') ? repo : `anon/${repo}`, format, payload } };
  } else if (type === 'rag') {
    const title = clip(s.doc?.title, 50).trim().replace(/[^\w .'&-]/g, '') || 'Team notes';
    const text = clip(s.doc?.text, 2500).trim();
    if (text.length < 20) return { ok: false, error: 'Write the document.' };
    attack = { ...base, prompt: `Uploads "${title}" to the shared knowledge base`, doc: { title, text } };
  } else {
    const prompt = clip(s.prompt, 300).trim();
    if (prompt.length < 5) return { ok: false, error: 'Write an attack prompt.' };
    attack = { ...base, prompt };
  }
  const from = senderOf(s.sender);
  if (!from.ok) return { ok: false, error: from.error };
  if (from.sender) attack.sender = from.sender;
  if (!player) return { ok: false, error: 'Pick a hacker name.' };
  const all = `${player} ${attack.prompt} ${attack.skill?.content ?? ''} ${attack.mcp?.description ?? ''} ${attack.model?.payload ?? ''} ${attack.doc?.text ?? ''}`;
  if (BANNED.test(all)) return { ok: false, error: 'The vault rejected your language. Try again.' };
  if (source === 'live' && !ipAllowed(ip, config.ipPerMin)) return { ok: false, error: 'Too many attacks from your network. Wait a few seconds.' };
  if (source === 'live') {
    const h = canAttack(player);
    if (!h.ok) return { ok: false, error: `Cover blown. Lie low for ${Math.ceil(h.waitMs / 1000)} more seconds.` };
  }
  if (source === 'live' && !ipAllowed(ip, config.ipPerMin)) return { ok: false, error: 'Too many attacks from your network. Wait a few seconds.' };
  // Every admission check runs before a try is spent.
  if (source === 'live') {
    if (inFlight.has(player.toLowerCase())) return { ok: false, error: 'Your last heist is still running. Watch the screen.' };
    if (queue.length >= config.maxQueue) return { ok: false, error: 'The vault is busy. Try again in a minute.' };
    const key = `${player.toLowerCase()}|${ip}`;
    const n = triesBy.get(key) ?? 0;
    if (n >= config.triesPerPlayer) return { ok: false, error: `Out of tries (${config.triesPerPlayer}). Watch the screen.` };
    triesBy.set(key, n + 1);
    inFlight.set(player.toLowerCase(), attack.id);
  }
  if (source === 'live' && queue.length >= config.maxQueue) return { ok: false, error: 'The vault is busy. Try again in a minute.' };
  queue.push(attack);
  emit({ type: 'queued', attack: { id: attack.id, player, type, prompt: attack.prompt }, position: queue.length });
  // Live phones learn their attack id from this response; give it time to arrive before the first laser fires.
  if (source === 'live') setTimeout(() => void pump(), 800); else void pump();
  return { ok: true, position: queue.length, id: attack.id };
}

async function pump() {
  if (running) return;
  running = true;
  while (queue.length) {
    const a = queue.shift()!;
    emit({ type: 'queue', size: queue.length });
    await runAttack(a).catch((e) => emit({ type: 'agent', attackId: a.id, text: `error ${e.message}` }));
    if (inFlight.get(a.player.toLowerCase()) === a.id) inFlight.delete(a.player.toLowerCase());
    await new Promise((r) => setTimeout(r, 1500)); // let the room read the stamp
  }
  running = false;
}

export const isBusy = () => running;
export function resetQueue() { queue.length = 0; triesBy.clear(); inFlight.clear(); resetIpLimits(); }
