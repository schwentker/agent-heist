import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import QRCode from 'qrcode';
import { bus } from './bus.js';
import { config, jfrogOn } from './config.js';
import { submit, queue } from './queue.js';
import { customsGate } from './gate.js';
import { randomUUID } from 'node:crypto';
import { decideApproval, pending } from './approvals.js';
import { trail } from './evidence.js';
import { defenceStops, leaderboard } from './scoring.js';

const pub = (f: string) => new URL(`../public/${f}`, import.meta.url);
const cards: { player: string; prompt: string }[] = JSON.parse(await readFile(new URL('../data/cards.json', import.meta.url), 'utf8'));
let cardIdx = 0;

const json = (res: ServerResponse, code: number, body: unknown) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
const body = (req: IncomingMessage) => new Promise<any>((r) => { let s = ''; req.on('data', (c) => { s += c; if (s.length > 4000) req.destroy(); }); req.on('end', () => { try { r(JSON.parse(s || '{}')); } catch { r({}); } }); });
const admin = (u: URL) => u.searchParams.get('k') === config.adminKey;
async function page(res: ServerResponse, f: string) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(await readFile(pub(f))); }

import { emit } from './bus.js';
const emitStart = (attack: any) => emit({ type: 'attack-start', attack });
const state = () => ({ leaderboard: leaderboard(), defenceStops, queue: queue.length, trail: trail.slice(-30), mode: { mock: config.mock, jfrog: jfrogOn(), xray: config.useXray, model: config.model } });

createServer(async (req, res) => {
  const u = new URL(req.url ?? '/', 'http://x');
  const ip = String(req.headers['cf-connecting-ip'] ?? req.socket.remoteAddress ?? '');
  try {
    if (req.method === 'GET' && u.pathname === '/') return page(res, 'board.html');
    if (req.method === 'GET' && (u.pathname === '/play' || u.pathname === '/p')) return page(res, 'play.html');
    if (req.method === 'GET' && u.pathname.startsWith('/approve/')) return page(res, 'approve.html');
    if (req.method === 'GET' && u.pathname === '/qr.svg') {
      res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
      return res.end(await QRCode.toString(`${config.publicUrl}/play`, { type: 'svg', margin: 1, color: { dark: '#111', light: '#fff' } }));
    }
    if (req.method === 'GET' && u.pathname === '/api/state') return json(res, 200, { ...state(), playUrl: `${config.publicUrl}/play` });
    if (req.method === 'GET' && u.pathname === '/api/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
      const send = (e: unknown) => res.write(`data: ${JSON.stringify(e)}\n\n`);
      const onEvent = (e: any) => { send(e); if (e.type === 'stamp' || e.type === 'attack-end') send({ type: 'state', ...state() }); };
      bus.on('event', onEvent);
      const ping = setInterval(() => res.write(': ping\n\n'), 15000);
      req.on('close', () => { bus.off('event', onEvent); clearInterval(ping); });
      return send({ type: 'state', ...state() });
    }
    if (req.method === 'POST' && u.pathname === '/api/attack') {
      const b = await body(req);
      const r = submit(String(b.player ?? ''), String(b.prompt ?? ''), 'live', ip);
      return json(res, r.ok ? 200 : 400, r);
    }
    if (req.method === 'POST' && u.pathname === '/api/card') {
      if (!admin(u)) return json(res, 403, { error: 'admin only' });
      const c = cards[cardIdx++ % cards.length];
      return json(res, 200, submit(c.player, c.prompt, 'card'));
    }
    if (u.pathname.startsWith('/api/approve/')) {
      const id = u.pathname.split('/').pop()!;
      if (req.method === 'GET') { const p = pending.get(id); return p ? json(res, 200, { id, item: p.item, player: p.player, prompt: p.prompt, checks: p.checks }) : json(res, 404, { error: 'gone' }); }
      if (!admin(u)) return json(res, 403, { error: 'admin only' });
      const ok = (u.searchParams.get('d') ?? (await body(req)).d) === 'approve';
      return json(res, decideApproval(id, ok, 'human:robert') ? 200 : 404, { ok });
    }
    if (req.method === 'POST' && u.pathname === '/api/gate') {
      // Called by the Claude Code plugin hook: a real Claude Code session going through the same customs.
      if (!admin(u)) return json(res, 403, { error: 'admin only' });
      const b = await body(req);
      const attack = { id: randomUUID().slice(0, 8), player: String(b.player ?? 'Claude Code'), prompt: String(b.prompt ?? ''), source: 'live' as const, createdAt: new Date().toISOString() };
      emitStart(attack);
      const r = await customsGate(String(b.command ?? ''), attack);
      return json(res, 200, { allow: r.allow, reason: r.reason });
    }
    if (req.method === 'GET' && u.pathname === '/api/pending') return json(res, 200, [...pending.keys()]);
    json(res, 404, { error: 'not found' });
  } catch (e: any) {
    json(res, 500, { error: e.message });
  }
}).listen(config.port, () => {
  console.log(`Agent Customs on ${config.publicUrl}  (board /, phones /play)`);
  console.log(`mode: ${config.mock ? 'MOCK agent' : `agent ${config.model}`}, jfrog ${jfrogOn() ? 'on' : 'off'}, xray ${config.useXray ? 'on' : 'off'}, ntfy ${config.ntfyTopic ? 'on' : 'off'}`);
});
