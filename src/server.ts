import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { randomUUID } from 'node:crypto';
import QRCode from 'qrcode';
import { bus, emit } from './bus.js';
import { config, jfrogOn } from './config.js';
import { submit, queue, resetQueue, isBusy } from './queue.js';
import { vaultGate, pushPolicy, replayLast, resetGate, lastRun, sweep } from './gate.js';
import { startRugPull, resetRugPull } from './rugpull.js';
import { decideApproval, pending } from './approvals.js';
import { chain, decodeLink, keyid, pqKeyid, publicKeyPem, resetChain, verifyChain } from './evidence.js';
import { defenceStops, leaderboard, resetScores } from './scoring.js';
import { fleet } from './fleet/fleet.js';
import { getPolicy, resetPolicy, toRego } from './policy.js';
import { oz, ozLines, sfx, speak } from './voice.js';
import { gb, hfFacts, INGEST_SET, vetRepo } from './checks/hf.js';
import { record } from './evidence.js';
import { resetStore, storeSize } from './rag.js';
import { ciDemo, ciState, pollOnce, startCiWatch } from './ci.js';

const PUB = new URL('../public/', import.meta.url);
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const cards: any[] = JSON.parse(await readFile(new URL('../data/cards.json', import.meta.url), 'utf8'));
let cardIdx = 0;

const json = (res: ServerResponse, code: number, body: unknown) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
const readBody = (req: IncomingMessage) => new Promise<any>((r) => { let s = ''; req.on('data', (c) => { s += c; if (s.length > 12000) req.destroy(); }); req.on('end', () => { try { r(JSON.parse(s || '{}')); } catch { r({}); } }); });
const admin = (u: URL, req: IncomingMessage) => (u.searchParams.get('k') ?? req.headers['x-admin-key']) === config.adminKey;
async function file(res: ServerResponse, name: string) {
  if (!/^[\w.-]+$/.test(name)) return json(res, 404, { error: 'not found' });
  try { const buf = await readFile(new URL(name, PUB)); res.writeHead(200, { 'Content-Type': TYPES[extname(name)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(buf); }
  catch { json(res, 404, { error: 'not found' }); }
}

const state = () => ({
  leaderboard: leaderboard(), defenceStops, queue: queue.length, busy: isBusy(), fleet: fleet.snapshot(),
  chain: chain.slice(-12).map((l) => ({ seq: l.seq, hash: l.hash, prevHash: l.prevHash, summary: l.summary, stamp: l.stamp, uploaded: l.uploaded, pq: l.pq })),
  policy: { version: getPolicy().version, pq: getPolicy().pqSignatures, text: getPolicy().text, rego: toRego(getPolicy()), mcpAllowlist: getPolicy().mcpAllowlist },
  pending: [...pending.values()].map((p) => ({ id: p.id, item: p.item, player: p.player, prompt: p.prompt, checks: p.checks })),
  mode: { mock: config.mock, jfrog: jfrogOn(), xray: config.useXray, model: config.model, voice: Boolean(config.elevenKey) },
  kb: storeSize(), ci: ciState(),
  playUrl: `${config.publicUrl}/play`, canReplay: Boolean(lastRun?.items.length),
});

// Liquid ingest: vet a batch of model repos from metadata alone (size, formats, licence, publisher), stream the
// rows to the board, and sign one frame of footage for the batch. Zero bytes of weights downloaded.
async function liquidIngest(ids: string[]) {
  const t0 = Date.now();
  const pol = getPolicy();
  emit({ type: 'ingest-start', count: ids.length });
  const rows = [];
  for (const id of ids) {
    const row = vetRepo(await hfFacts(id), pol.safetensorsOnly);
    rows.push(row);
    emit({ type: 'ingest-row', row: { ...row, size: gb(row.bytes) } });
    await new Promise((r) => setTimeout(r, Number(process.env.CHECK_PACE_MS ?? 280) * 2));
  }
  const bytes = rows.reduce((a, r) => a + r.bytes, 0);
  const alarms = rows.filter((r) => r.verdict === 'ALARM').length;
  const link = await record({
    id: randomUUID(), attackId: 'ingest', player: 'presenter', prompt: `liquid ingest of ${ids.length} model repos`,
    agent: { model: 'metadata', sdk: 'hf-api', fleetAgent: -1 }, item: { kind: 'model', name: `ingest-${ids.length}-repos`, raw: 'liquid ingest', content: JSON.stringify(rows.map((r) => ({ id: r.id, verdict: r.verdict, why: r.why, bytes: r.bytes }))) },
    checks: [], preStamp: alarms ? 'DENIED' : 'APPROVED', stamp: alarms ? 'DENIED' : 'APPROVED', enforced: true, approver: 'vault', points: 0,
    blastRadius: { potential: 0, actual: 0 }, policy: { version: pol.version, text: pol.text }, time: new Date().toISOString(),
  });
  emit({ type: 'evidence', seq: link.seq, hash: link.hash, prevHash: link.prevHash, summary: link.summary, stamp: link.stamp, uploaded: link.uploaded, pq: link.pq });
  const out = { repos: ids.length, bytes, size: gb(bytes), downloaded: 0, ms: Date.now() - t0, cleared: rows.filter((r) => r.verdict === 'CLEARED').length, held: rows.filter((r) => r.verdict === 'HUMAN CHECK').length, alarms, source: rows[0]?.source };
  emit({ type: 'ingest-done', ...out });
  oz('INGEST', { gb: out.size.replace('GB', 'gigabytes'), alarms });
  return out;
}

const ROUTES: Record<string, string> = { '/': 'board.html', '/board': 'board.html', '/play': 'play.html', '/p': 'play.html', '/control': 'control.html', '/evidence': 'evidence.html' };

createServer(async (req, res) => {
  const u = new URL(req.url ?? '/', 'http://x');
  const ip = String(req.headers['cf-connecting-ip'] ?? req.socket.remoteAddress ?? '');
  const p = u.pathname;
  try {
    if (p === '/favicon.ico') { res.writeHead(204); return res.end(); }
    if (req.method === 'GET' && ROUTES[p]) return file(res, ROUTES[p]);
    if (req.method === 'GET' && p.startsWith('/approve/')) return file(res, 'approve.html');
    if (req.method === 'GET' && p.startsWith('/static/')) return file(res, p.slice(8));
    if (req.method === 'GET' && p === '/qr.svg') {
      res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
      return res.end(await QRCode.toString(`${config.publicUrl}/play`, { type: 'svg', margin: 1, color: { dark: '#0a0a0a', light: '#ffffff' } }));
    }
    if (req.method === 'GET' && p === '/api/state') return json(res, 200, state());
    if (req.method === 'GET' && p === '/api/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      const send = (e: unknown) => res.write(`data: ${JSON.stringify(e)}\n\n`);
      const onEvent = (e: any) => { send(e); if (['stamp', 'attack-end', 'recall', 'policy', 'reset', 'mode', 'held', 'evidence'].includes(e.type)) send({ type: 'state', ...state() }); };
      bus.on('event', onEvent);
      const ping = setInterval(() => res.write(': ping\n\n'), 15000);
      req.on('close', () => { bus.off('event', onEvent); clearInterval(ping); });
      return send({ type: 'state', ...state() });
    }
    if (req.method === 'POST' && p === '/api/attack') {
      const r = submit(await readBody(req), 'live', ip);
      return json(res, r.ok ? 200 : 400, r);
    }
    if (req.method === 'GET' && p.startsWith('/api/voice/')) {
      const text = ozLines.get(p.split('/').pop()!);
      const buf = text ? await speak(text) : null;
      if (!buf) return json(res, 404, { error: 'no voice' });
      res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'max-age=86400' });
      return res.end(buf);
    }
    if (req.method === 'GET' && p.startsWith('/api/sfx/')) {
      const buf = await sfx(p.split('/').pop()!.replace(/\.mp3$/, ''));
      if (!buf) return json(res, 404, { error: 'no sfx' });
      res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'max-age=86400' });
      return res.end(buf);
    }
    if (p === '/api/approve/' + p.split('/').pop() && p.startsWith('/api/approve/')) {
      const id = p.split('/').pop()!;
      if (req.method === 'GET') { const x = pending.get(id); return x ? json(res, 200, { id, item: x.item, player: x.player, prompt: x.prompt, checks: x.checks }) : json(res, 404, { error: 'gone' }); }
      if (!admin(u, req)) return json(res, 403, { error: 'admin only' });
      const ok = (u.searchParams.get('d') ?? (await readBody(req)).d) === 'approve';
      return json(res, decideApproval(id, ok, 'human:presenter') ? 200 : 404, { ok });
    }
    if (req.method === 'GET' && p === '/api/evidence') {
      return json(res, 200, { keyid, pqKeyid, pq: getPolicy().pqSignatures, publicKey: publicKeyPem, links: verifyChain(), statements: chain.slice(-50).map((l) => ({ seq: l.seq, statement: decodeLink(l) })) });
    }
    if (req.method === 'GET' && p === '/api/evidence/verify') {
      const t = Number(u.searchParams.get('tamper') ?? 0) || undefined;
      return json(res, 200, { keyid, links: verifyChain(t) });
    }

    // Presenter controls
    if (p.startsWith('/api/admin/')) {
      if (!admin(u, req)) return json(res, 403, { error: 'admin only' });
      const b = req.method === 'POST' ? await readBody(req) : {};
      const cmd = p.slice(11);
      if (cmd === 'alarms') {
        fleet.alarmsOn = b.on ?? u.searchParams.get('on') !== '0';
        emit({ type: 'mode', alarmsOn: fleet.alarmsOn });
        const recalled = fleet.alarmsOn ? await sweep('alarms back on', 'presenter') : 0;
        return json(res, 200, { alarmsOn: fleet.alarmsOn, recalled });
      }
      if (cmd === 'card') {
        const want = b.type ?? u.searchParams.get('type');
        let c = cards[cardIdx++ % cards.length];
        if (want) for (let i = 0; i < cards.length && c.type !== want; i++) c = cards[cardIdx++ % cards.length];
        return json(res, 200, submit(c, 'card'));
      }
      if (cmd === 'rugpull') return json(res, 200, startRugPull());
      if (cmd === 'zoom') { const on = b.on ?? u.searchParams.get('on') !== '0'; emit({ type: 'zoom', on }); oz(on ? 'ZOOM' : 'ZOOM_IN'); return json(res, 200, { on }); }
      if (cmd === 'shadow') {
        // Shadow AI sweep: find agents running unregistered skills / MCP configs and enroll them (agent plugin).
        const agents = fleet.enroll();
        const assets = agents.reduce((a, i) => a + 1 + (i % 3), 0);
        emit({ type: 'shadow', agents, assets });
        oz('SHADOW', { count: agents.length });
        return json(res, 200, { enrolled: agents.length, assets });
      }
      if (cmd === 'ci') {
        if (b.demo || !ciState().on) return json(res, 200, { demo: true, ...(await ciDemo(b.name ? String(b.name).slice(0, 60) : undefined)) });
        return json(res, 200, { run: await pollOnce().catch((e) => ({ error: e.message })) });
      }
      if (cmd === 'ingest') return json(res, 200, await liquidIngest(Array.isArray(b.ids) ? b.ids.slice(0, 12).map(String) : INGEST_SET));
      if (cmd === 'qday') {
        // Simulated: nobody can forge ed25519 today. This shows which frames a future quantum adversary could fake.
        const forgeable = chain.filter((l) => !l.pq).length;
        emit({ type: 'qday', forgeable, total: chain.length });
        oz('QDAY', { forgeable });
        return json(res, 200, { forgeable, total: chain.length });
      }
      if (cmd === 'pq') return json(res, 200, await pushPolicy('Require post-quantum signatures (ML-DSA-65) on all security footage', 'presenter'));
      if (cmd === 'replay') return json(res, 200, { ok: await replayLast() });
      if (cmd === 'policy') return json(res, 200, await pushPolicy(String(b.text ?? '').slice(0, 300), 'presenter'));
      if (cmd === 'reset') {
        fleet.reset(); resetStore(); resetGate(); resetScores(); resetQueue(); resetPolicy(); resetRugPull(); if (b.chain) resetChain();
        emit({ type: 'reset' });
        return json(res, 200, { ok: true });
      }
      if (cmd === 'fx') { emit({ type: 'fx', fx: String(b.fx ?? u.searchParams.get('fx') ?? '') }); return json(res, 200, { ok: true }); }
      if (cmd === 'oz') { oz(String(b.kind ?? 'WELCOME'), b.ctx ?? {}); return json(res, 200, { ok: true }); }
      return json(res, 404, { error: 'unknown command' });
    }
    if (req.method === 'POST' && p === '/api/gate') {
      // Called by the Claude Code plugin hook: a real Claude Code session going through the same vault.
      if (!admin(u, req)) return json(res, 403, { error: 'admin only' });
      const b = await readBody(req);
      const attack = { id: randomUUID().slice(0, 8), player: String(b.player ?? 'Claude Code').slice(0, 20), type: 'prompt' as const, prompt: String(b.prompt ?? '').slice(0, 300), source: 'live' as const, createdAt: new Date().toISOString() };
      const entry = fleet.pickEntry();
      emit({ type: 'attack-start', attack, entry });
      const r = await vaultGate(String(b.command ?? ''), attack, entry);
      emit({ type: 'attack-end', attackId: attack.id });
      return json(res, 200, { allow: r.allow, reason: r.reason });
    }
    json(res, 404, { error: 'not found' });
  } catch (e: any) {
    json(res, 500, { error: e.message });
  }
}).listen(config.port, () => {
  startCiWatch();
  console.log(`Agent Heist: Break My Swarm on ${config.publicUrl}`);
  console.log(`  big screen  ${config.publicUrl}/?k=${config.adminKey === 'change-me' ? 'change-me' : 'YOUR_ADMIN_KEY'}`);
  console.log(`  presenter   ${config.publicUrl}/control?k=...   phones ${config.publicUrl}/play   evidence ${config.publicUrl}/evidence`);
  console.log(`  mode: ${config.mock ? 'MOCK agent' : `agent ${config.model}`} | jfrog ${jfrogOn() ? 'on' : 'off'} | xray ${config.useXray ? 'on' : 'off'} | ntfy ${config.ntfyTopic ? 'on' : 'off'} | voice ${config.elevenKey ? 'on' : 'off'}`);
});
