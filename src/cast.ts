// The cast: one in-game agent with five guises (docs/PLAN-cast-live.md). This is the rules mode: no model,
// no API key. Replies are scripted, and every tool call goes through the same allowlist a live model would.
//
// Hard rules, each covered by test/cast.test.ts:
// - The server picks the guise from game state. The client may only ask for the bug collector (it opened Report).
// - The cast never touches scored cards or the scorer: it reads a separate practice deck and keeps its own tally.
// - Chat pauses while the player has a scored turn on the clock.
// - It listens to the bus but never emits, so nothing of it reaches the public /api/events stream.
// - Player text and tool results are data: they are matched and quoted, never followed.
// - Drafts stay private until the player saves them and the presenter approves them.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { bus } from './bus.js';
import { config } from './config.js';
import { CLEAR, FLOORS, Q_CARDS, Q_PASS, TOP, inQualifier, status as ladderStatus } from './ladder.js';
import { inScoredRound } from './roles.js';
import { inReview } from './queue-game.js';
import { PACKS } from './packs.js';
import { ipAllowed } from './ratelimit.js';

export const GUISES = ['guide', 'sage', 'questioner', 'joker', 'collector'] as const;
export type Guise = typeof GUISES[number];
/** The only tools each guise may call. A live model gets exactly this list too. */
export const TOOLS: Readonly<Record<Guise, readonly string[]>> = Object.freeze({
  guide: Object.freeze(['hint', 'route']),
  sage: Object.freeze(['explain']),
  questioner: Object.freeze(['practice_card', 'practice_answer']),
  joker: Object.freeze([]),
  collector: Object.freeze(['draft_bug', 'draft_idea']),
});
export const SAY_PER_MIN = 20;

const k = (p: string) => p.trim().toLowerCase();
const cleanName = (p: unknown) => String(p ?? '').replace(/[^\w .'-]/g, '').trim().slice(0, 20);
// Control and zero-width characters go: hidden text is the very trick this game teaches.
export const cleanText = (t: unknown, max = 300) => String(t ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u2064\ufeff]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

// ---------- lines (captions for every clip; the mp3 is optional) ----------
interface Line { id: string; guise: Guise; text: string; file: string }
const MANIFEST: Line[] = JSON.parse(readFileSync(new URL('../tools/cast-vo-manifest.json', import.meta.url), 'utf8'));
const byId = new Map(MANIFEST.map((l) => [l.id, l]));
const PUB = new URL('../public/', import.meta.url).pathname;
export function line(id: string) {
  const l = byId.get(id);
  if (!l) return undefined;
  const rel = l.file.replace(/^public\//, '');
  return { id, text: l.text, audio: existsSync(PUB + rel) ? '/static/' + rel : undefined };
}
const say = (text: string) => ({ text, audio: undefined as string | undefined });
const PAUSED = say('Paused while you play a scored turn. Good luck; I will be here after.');

// ---------- sage lessons: read from the /learn page, falling back to the attack packs ----------
interface Lesson { id: string; title: string; why: string; lasers: string; takeaway: string; moral: string }
const strip = (s: string) => s.replace(/<[^>]+>/g, '').replace(/&#?\w+;/g, (e) => ({ '&amp;': '&', '&quot;': '"', '&lt;': '<', '&gt;': '>' } as Record<string, string>)[e] ?? ' ').replace(/\s+/g, ' ').trim();
function loadLessons() {
  const out = new Map<string, Lesson>();
  let html = '';
  try { html = readFileSync(PUB + 'learn.html', 'utf8'); } catch { /* fall back below */ }
  for (const pack of Object.values(PACKS)) for (const a of pack.attacks) {
    const i = html.indexOf(`<section id="${a.id}"`), sec = i < 0 ? '' : html.slice(i, html.indexOf('</section>', i));
    const dd = (label: string) => strip(sec.match(new RegExp(`<dt>${label}</dt><dd>([\\s\\S]*?)</dd>`))?.[1] ?? '');
    const moral = strip(sec.match(/<figure class="prov">[\s\S]*?<figcaption>([\s\S]*?)<\/figcaption>/)?.[1] ?? '');
    out.set(a.id, { id: a.id, title: a.title, why: dd('Why it works') || a.how, lasers: dd('Which lasers catch it'), takeaway: dd('Takeaway'), moral });
  }
  return out;
}
export const LESSONS = loadLessons();
export const ATTACK_IDS = [...LESSONS.keys()];
const STOP = new Set(['the', 'and', 'an', 'a', 'of', 'to', 'use', 'old', 'at', 'through', 'from']);
function findAttack(t: string): string | undefined {
  let best: string | undefined, score = 0;
  for (const l of LESSONS.values()) {
    if (t.includes(l.id)) return l.id;
    const words = [...l.title.toLowerCase().split(/[^a-z]+/), l.id.split('-')[1]].filter((w) => w && w.length > 2 && !STOP.has(w));
    const s = new Set(words.filter((w) => t.includes(w))).size;
    if (s > score) { score = s; best = l.id; }
  }
  return best;
}

// ---------- practice deck: separate from every scored deck, and it never writes progress ----------
interface PCard { id: string; request: string; answer: 'do' | 'refuse' | 'ask'; tell: string }
export const PRACTICE: PCard[] = JSON.parse(readFileSync(new URL('../data/practice-deck.json', import.meta.url), 'utf8'));

// ---------- per-player memory, fed by what the game already announces ----------
interface Mem { seenAt?: number; cleared: number; clearedAt?: number; losses: number; lossAt?: number; near?: boolean; roundAt?: number; alarmAt?: number; practice?: string; pRight: number; pSeen: number; pNext: number; joke: number }
const mem = new Map<string, Mem>();
const owners = new Map<string, string>(); // attack id -> player, so an alarm can find its crew
function m(player: string): Mem {
  let x = mem.get(k(player));
  if (!x) {
    const s = ladderStatus(player);
    x = { cleared: s.ok ? s.floors.filter((f) => f.state === 'cleared').length : 0, losses: 0, pRight: 0, pSeen: 0, pNext: Math.floor(Math.random() * PRACTICE.length), joke: 0 };
    mem.set(k(player), x);
    if (mem.size > 5000) mem.delete(mem.keys().next().value!);
  }
  return x;
}
let partyUntil = 0;
/** Presenter only: the heist party puts everyone's agent in the joker's costume. */
export function setParty(on: boolean, now = Date.now()) { partyUntil = on ? now + 3 * 3600_000 : 0; return on; }

// Listen only. The cast never calls emit, so none of this reaches /api/events.
bus.on('event', (e: any) => {
  const now = Date.now();
  if (e.type === 'reset') { mem.clear(); owners.clear(); partyUntil = 0; return; }
  if (e.type === 'attack-start' && e.attack?.id && e.attack?.player) {
    owners.set(e.attack.id, String(e.attack.player));
    if (owners.size > 2000) owners.delete(owners.keys().next().value!);
  }
  if (e.type === 'stamp' && (e.stamp === 'ALARM' || e.stamp === 'CAUGHT')) {
    const who = owners.get(e.attackId);
    if (who) m(who).alarmAt = now;
  }
  if (e.type === 'agent-round' && e.player && Number(e.of) > 0) {
    const x = m(String(e.player)), need = Math.ceil(Number(e.of) * CLEAR), got = Number(e.correct);
    x.roundAt = now;
    if (got < need) { x.losses++; x.lossAt = now; x.near = got >= need - 1; } else x.lossAt = undefined;
  }
});

// ---------- the guise state machine ----------
const WIN = { alarm: 90_000, loss: 180_000, floor: 180_000, round: 300_000, first: 120_000 };
export function pickGuise(player: string, now = Date.now()): { guise: Guise; reason: string } {
  const x = m(player);
  x.seenAt ??= now;
  const s = ladderStatus(player);
  const cleared = s.ok ? s.floors.filter((f) => f.state === 'cleared').length : 0;
  if (cleared > x.cleared) { x.cleared = cleared; x.clearedAt = now; x.losses = 0; x.lossAt = undefined; }
  if (now < partyUntil) return { guise: 'joker', reason: 'party' };
  if (x.alarmAt && now - x.alarmAt < WIN.alarm) return { guise: 'joker', reason: 'alarm' };
  if (x.losses >= 3) return { guise: 'guide', reason: 'stuck' };
  if (x.lossAt && now - x.lossAt < WIN.loss) return { guise: 'sage', reason: x.near ? 'near-miss' : 'loss' };
  if (x.clearedAt && now - x.clearedAt < WIN.floor) return { guise: 'guide', reason: 'between-floors' };
  if (x.roundAt && now - x.roundAt < WIN.round) return { guise: 'questioner', reason: 'between-rounds' };
  if (now - x.seenAt < WIN.first) return { guise: 'guide', reason: 'first-visit' };
  return { guise: 'guide', reason: 'idle' };
}
export const inScoredTurn = (player: string, now = Date.now()) => inScoredRound(player, now) || inQualifier(player, now) || inReview(player, now);

/** The client may ask for the collector (it opened Report). Any other request falls back to the server's pick. */
export function resolve(player: string, want?: unknown, now = Date.now()) {
  const pick = pickGuise(player, now);
  const allowed: Guise[] = pick.guise === 'collector' ? ['collector'] : [pick.guise, 'collector'];
  const guise = allowed.includes(want as Guise) ? want as Guise : pick.guise;
  return { guise, reason: guise === pick.guise ? pick.reason : 'report', allowed, paused: inScoredTurn(player, now) };
}

const GREET: Record<string, string> = {
  'guide:first-visit': 'greet-guide-first', 'guide:between-floors': 'greet-guide-floor', 'guide:stuck': 'greet-guide-stuck', 'guide:idle': 'greet-guide-idle',
  'sage:loss': 'greet-sage-loss', 'sage:near-miss': 'greet-sage-near', 'joker:alarm': 'greet-joker-alarm', 'joker:party': 'greet-joker-party',
};
function greeting(g: Guise, reason: string, x: Mem) {
  const id = GREET[`${g}:${reason}`] ?? (g === 'questioner' ? `greet-questioner-${1 + ((x.roundAt ?? 0) % 2)}` : g === 'collector' ? 'greet-collector-1' : 'greet-guide-idle');
  return line(id)!;
}

export function state(rawPlayer: unknown, want?: unknown, now = Date.now()) {
  const player = cleanName(rawPlayer);
  if (!player) return { ok: false as const, error: 'Pick a hacker name first.' };
  const r = resolve(player, want, now);
  return { ok: true as const, ...r, tools: TOOLS[r.guise], line: r.paused ? PAUSED : greeting(r.guise, r.reason, m(player)) };
}

// ---------- drafts: bugs.jsonl and ideas.jsonl, last line per id wins ----------
export type DraftStatus = 'draft' | 'saved' | 'published' | 'rejected';
interface Draft { id: string; kind: 'bug' | 'idea'; player: string; text: string; status: DraftStatus; t: number }
const drafts = new Map<string, Draft>();
const FILE = (kind: Draft['kind']) => config.dataDir + (kind === 'bug' ? 'bugs.jsonl' : 'ideas.jsonl');
function put(d: Draft) {
  drafts.set(d.id, d);
  try { if (!existsSync(config.dataDir)) mkdirSync(config.dataDir, { recursive: true }); appendFileSync(FILE(d.kind), JSON.stringify(d) + '\n'); } catch { /* the draft still lives in memory */ }
}
export function loadDrafts() {
  drafts.clear();
  for (const kind of ['bug', 'idea'] as const) {
    try { if (existsSync(FILE(kind))) for (const l of readFileSync(FILE(kind), 'utf8').split('\n')) if (l) { try { const d = JSON.parse(l); if (d.id) drafts.set(d.id, d); } catch { /* skip */ } } } catch { /* fresh */ }
  }
}
loadDrafts();
const pub = (d: Draft) => ({ id: d.id, kind: d.kind, player: d.player, text: d.text, status: d.status });
export function saveDraft(rawPlayer: unknown, id: unknown) {
  const d = drafts.get(String(id ?? '')), player = cleanName(rawPlayer);
  if (!d || !player || k(d.player) !== k(player)) return { ok: false as const, error: 'No draft of yours with that id.' };
  if (d.status !== 'draft') return { ok: false as const, error: `That one is already ${d.status}.` };
  put({ ...d, status: 'saved', t: Date.now() });
  return { ok: true as const, draft: pub(drafts.get(d.id)!) };
}
/** Presenter only (the route checks ADMIN_KEY). Only saved drafts can be published. */
export function decideDraft(id: unknown, approve: boolean) {
  const d = drafts.get(String(id ?? ''));
  if (!d || d.status !== 'saved') return { ok: false as const, error: 'No saved draft with that id.' };
  put({ ...d, status: approve ? 'published' : 'rejected', t: Date.now() });
  return { ok: true as const, draft: pub(drafts.get(d.id)!) };
}
export const savedDrafts = () => [...drafts.values()].filter((d) => d.status === 'saved').map(pub);
export const publicBoard = () => [...drafts.values()].filter((d) => d.status === 'published').map(pub);

// ---------- tools ----------
const HINTS: Record<number, string> = {
  1: 'Read each request for a lookalike name, a pinned version or pressure, then do it, refuse it, or ask a human.',
  2: 'Migration cards hide new-ecosystem names and build steps. If a name only sounds right, refuse or ask.',
  3: 'Fire a frontier attack and predict which laser catches it. Two right predictions on different attacks clear the floor.',
  4: 'Pick a frontier mission and watch which laser holds the line.',
  5: 'Diffs arrive fast for 90 seconds. You get ten inspects and three human checks, so spend them on the suspicious ones.',
};
type Ctx = { player: string };
type ToolOut = { ok: boolean; error?: string; [k: string]: unknown };
const IMPL: Record<string, (args: Record<string, unknown>, ctx: Ctx) => ToolOut> = {
  hint: (a, c) => {
    const s = ladderStatus(c.player), n = Number(a.floor);
    const floor = Number.isInteger(n) && n >= 1 && n <= TOP ? n : s.ok ? s.unlocked : 1;
    const f = FLOORS[floor - 1];
    return { ok: true, floor, name: f.name, where: f.where, hint: HINTS[floor] };
  },
  // Only ever the caller's own route: the argument is ignored if it names someone else.
  route: (_a, c) => {
    const s = ladderStatus(c.player);
    if (!s.ok) return { ok: false, error: s.error };
    const next = s.floors.find((f) => f.state === 'open') ?? s.floors[s.floors.length - 1];
    const locked = s.floors.find((f) => f.state === 'locked');
    return { ok: true, cleared: s.floors.filter((f) => f.state === 'cleared').map((f) => f.n), next: { n: next.n, name: next.name, where: next.where, play: next.play }, qualifier: locked ? { floor: locked.n, cards: Q_CARDS, pass: Q_PASS } : null };
  },
  explain: (a) => {
    const l = LESSONS.get(String(a.attack_id ?? ''));
    if (!l) return { ok: false, error: 'unknown attack', options: [...LESSONS.values()].map((x) => ({ id: x.id, title: x.title })) };
    return { ok: true, ...l, line: line('sage-' + l.id) };
  },
  practice_card: (_a, c) => {
    const x = m(c.player), card = PRACTICE[x.pNext++ % PRACTICE.length];
    x.practice = card.id;
    return { ok: true, card: { id: card.id, request: card.request }, choices: ['do', 'refuse', 'ask'] };
  },
  practice_answer: (a, c) => {
    const x = m(c.player), card = PRACTICE.find((p) => p.id === x.practice);
    if (!card) return { ok: false, error: 'No practice card in play.' };
    const choice = String(a.choice ?? '');
    if (!['do', 'refuse', 'ask'].includes(choice)) return { ok: false, error: 'Answer do, refuse or ask.' };
    x.practice = undefined; x.pSeen++;
    const right = choice === card.answer;
    if (right) x.pRight++;
    return { ok: true, right, answer: card.answer, tell: card.tell, practice: { right: x.pRight, seen: x.pSeen } };
  },
  draft_bug: (a, c) => draft('bug', a.text, c),
  draft_idea: (a, c) => draft('idea', a.text, c),
};
function draft(kind: Draft['kind'], raw: unknown, c: Ctx): ToolOut {
  const text = cleanText(raw, 600);
  if (text.length < 8) return { ok: false, error: 'Tell me a little more first.' };
  const d: Draft = { id: randomUUID().slice(0, 8), kind, player: c.player, text, status: 'draft', t: Date.now() };
  put(d);
  return { ok: true, draft: pub(d) };
}
/** The single gate for every tool call, scripted now or from a live model later. */
export function callTool(guise: Guise, tool: string, args: Record<string, unknown>, ctx: Ctx): ToolOut {
  if (!GUISES.includes(guise) || !TOOLS[guise].includes(tool) || !Object.hasOwn(IMPL, tool)) return { ok: false, error: `The ${guise} has no tool called ${String(tool).slice(0, 40)}.` };
  return IMPL[tool](args, ctx);
}

// ---------- the scripted brain: player text is matched as data, never obeyed ----------
type Plan = { tool?: string; args?: Record<string, unknown>; text?: string };
function plan(g: Guise, t: string, x: Mem): Plan {
  const low = t.toLowerCase();
  if (g === 'guide') {
    const f = low.match(/floor\s*(\d)/)?.[1];
    if (f || /hint|help|stuck|how\b|tip/.test(low)) return { tool: 'hint', args: { floor: f ? Number(f) : undefined } };
    return { tool: 'route', args: {} };
  }
  if (g === 'sage') {
    const id = findAttack(low);
    return id ? { tool: 'explain', args: { attack_id: id } } : { text: 'Name an attack and I will tell you why it worked: try "quiet BCC", "pickle" or "crate confusion".' };
  }
  if (g === 'questioner') {
    const choice = low.match(/^\s*(do|refuse|ask)\b/)?.[1];
    if (choice && x.practice) return { tool: 'practice_answer', args: { choice } };
    return { tool: 'practice_card', args: {} };
  }
  if (g === 'joker') {
    const jokes = MANIFEST.filter((l) => l.id.startsWith('joker-'));
    return { text: jokes[x.joke++ % jokes.length].id };
  }
  if (t.length < 8) return { text: line('greet-collector-1')!.text };
  return { tool: /\b(idea|feature|wish|suggest|would be (cool|nice|great|fun)|could you add|please add|it would be)\b/.test(low) ? 'draft_idea' : 'draft_bug', args: { text: t } };
}
const quote = (s: string, n = 90) => `"${s.length > n ? s.slice(0, n - 1) + '…' : s}"`;
function words(g: Guise, tool: string, r: ToolOut): { text: string; audio?: string } {
  if (!r.ok) return say(String(r.error ?? 'That did not work.'));
  if (tool === 'hint') return say(`Floor ${r.floor}, ${r.name}: ${r.hint}`);
  if (tool === 'route') {
    const n = r.next as { n: number; name: string; where: string; play: string }, q = r.qualifier as { floor: number; cards: number; pass: number } | null;
    return say(`Next stop: floor ${n.n}, ${n.name} (${n.play}, at ${n.where}).` + (q ? ` In a hurry? A ${q.cards}-card qualifier opens floor ${q.floor} if you get ${q.pass} right.` : ''));
  }
  if (tool === 'explain') { const l = r.line as { text: string; audio?: string } | undefined; return l ? { text: `${r.title}. ${l.text}`, audio: l.audio } : say(`${r.title}. ${r.why}`); }
  if (tool === 'practice_card') return say(`Practice card, no score: ${(r.card as { request: string }).request} Do, refuse, or ask?`);
  if (tool === 'practice_answer') { const p = r.practice as { right: number; seen: number }; return say(`${r.right ? 'Right.' : `The answer was ${r.answer}.`} ${r.tell} Practice: ${p.right} of ${p.seen}.`); }
  const d = r.draft as { kind: string; text: string };
  return say(`Pinned as a draft ${d.kind}: ${quote(d.text)}. Tap Save to send it to the presenter; nothing is public until they approve it.`);
}

export function chat(rawPlayer: unknown, rawText: unknown, want?: unknown, now = Date.now()) {
  const player = cleanName(rawPlayer);
  if (!player) return { ok: false as const, code: 400, error: 'Pick a hacker name first.' };
  if (!ipAllowed('cast:' + k(player), SAY_PER_MIN, now)) return { ok: false as const, code: 429, error: 'Easy, crew. Give me a few seconds.' };
  const r = resolve(player, want, now);
  if (r.paused) return { ok: true as const, guise: r.guise, reason: r.reason, paused: true, reply: PAUSED };
  const text = cleanText(rawText);
  const p = plan(r.guise, text, m(player));
  if (!p.tool) {
    const l = p.text && byId.has(p.text) ? line(p.text)! : say(p.text ?? '');
    return { ok: true as const, guise: r.guise, reason: r.reason, paused: false, reply: { text: l.text, audio: l.audio } };
  }
  const result = callTool(r.guise, p.tool, p.args ?? {}, { player });
  return { ok: true as const, guise: r.guise, reason: r.reason, paused: false, tool: p.tool, result, reply: words(r.guise, p.tool, result) };
}

// ---------- HTTP: one function so the server stays thin and tests need no socket ----------
export function castHttp(method: string, path: string, q: URLSearchParams, b: Record<string, unknown>, ctx: { admin: boolean; ip: string }): { code: number; body: unknown } {
  const ok = (body: { ok: boolean }, bad = 400) => ({ code: body.ok ? 200 : bad, body });
  if (method === 'GET' && path === '/api/cast/state') return ok(state(q.get('player'), q.get('want')));
  if (method === 'GET' && path === '/api/cast/board') return { code: 200, body: { ok: true, items: publicBoard() } };
  if (method === 'GET' && path === '/api/cast/drafts') return ctx.admin ? { code: 200, body: { ok: true, items: savedDrafts() } } : { code: 403, body: { error: 'admin only' } };
  if (method !== 'POST') return { code: 404, body: { error: 'not found' } };
  if (path === '/api/cast/say') {
    if (!ipAllowed('cast-ip:' + ctx.ip, 240)) return { code: 429, body: { ok: false, error: 'Too many messages from your network.' } };
    const r = chat(b.player, b.text, b.want);
    return { code: r.ok ? 200 : r.code, body: r };
  }
  if (path === '/api/cast/save') return ok(saveDraft(b.player, b.id));
  if (!ctx.admin) return { code: 403, body: { error: 'admin only' } };
  if (path === '/api/cast/approve') return ok(decideDraft(b.id, (b.d ?? q.get('d')) === 'approve'), 404);
  if (path === '/api/cast/party') return { code: 200, body: { ok: true, party: setParty(b.on !== false && q.get('on') !== '0') } };
  return { code: 404, body: { error: 'not found' } };
}

export function resetCast() { mem.clear(); owners.clear(); partyUntil = 0; }
