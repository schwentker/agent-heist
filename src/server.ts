import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import QRCode from 'qrcode';
import { styledQr } from './qr.js';
import { bus, emit } from './bus.js';
import { config, jfrogOn } from './config.js';
import { submit, queue, resetQueue, isBusy, cleanLanguage } from './queue.js';
import { ipAllowed } from './ratelimit.js';
import { vaultGate, pushPolicy, replayLast, resetGate, lastRun, sweep } from './gate.js';
import { startRugPull, resetRugPull } from './rugpull.js';
import { decideApproval, pending } from './approvals.js';
import { chain, decodeLink, keyid, pqKeyid, publicKeyPem, resetChain, verifyChain } from './evidence.js';
import { defenceStops, leaderboard, resetScores } from './scoring.js';
import { heatBoard, resetHeat } from './heat.js';
import { missionAttack, missionFloor, publicMissions, resetMissions, startMission } from './missions.js';
import { agentBoard, answer as agentAnswer, credit as guardCredit, guardBoard, nextCard, propose, proposal, resetRoles, shortlist, startRound, vote } from './roles.js';
import { fleet } from './fleet/fleet.js';
import { getPolicy, resetPolicy, toRego } from './policy.js';
import { CITIES, city, publicCity } from './cities.js';
import { oz, ozLine, sfx, speak } from './voice.js';
import { gb, hfFacts, INGEST_SET, vetRepo } from './checks/hf.js';
import { record } from './evidence.js';
import { resetStore, storeSize } from './rag.js';
import { ciDemo, ciState, pollOnce, startCiWatch } from './ci.js';
import { activePacks, packAttack, publicPacks, resetPacks, setPacks } from './packs.js';
import { listJourneys, resetJourneys } from './journey.js';
import { queueDecide, queueInspect, queueStart, queueState, resetQueue as resetReviewQueue } from './queue-game.js';
import { frontierAttack, frontierAttacks, resetFrontier, startFrontier } from './frontier.js';
import { isOpen, qualifyAnswer, qualifyNext, qualifyStart, status as ladderStatus } from './ladder.js';
import { clientKind, clients } from './factory.js';
import { castHttp } from './cast.js';
import { act as arenaAct, board as arenaBoard, create as arenaCreate, join as arenaJoin, levels as arenaLevels, view as arenaView } from './arena.js';

const PUB = new URL('../public/', import.meta.url);
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const cards: any[] = JSON.parse(await readFile(new URL('../data/cards.json', import.meta.url), 'utf8'));
let cardIdx = 0;

const json = (res: ServerResponse, code: number, body: unknown) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
const readBody = (req: IncomingMessage) => new Promise<any>((r) => { let s = ''; req.on('data', (c) => { s += c; if (s.length > 12000) req.destroy(); }); req.on('end', () => { try { r(JSON.parse(s || '{}')); } catch { r({}); } }); });
const isLoopback = (a: string) => /^(::1|127\.|::ffff:127\.)/.test(a);
// Crew code: phones enter PLAY_CODE once and get a cookie holding only a hash of it.
const crewToken = () => createHash('sha256').update('agent-heist-crew:' + config.playCode).digest('hex').slice(0, 32);
const hasCrewCookie = (req: IncomingMessage) => (req.headers.cookie ?? '').split(/;\s*/).includes('hc=' + crewToken());
const crewOk = (u: URL, req: IncomingMessage) => !config.playCode || hasCrewCookie(req) || admin(u, req);
const sameCode = (a: string, b: string) => { const x = createHash('sha256').update(a).digest(), y = createHash('sha256').update(b).digest(); return timingSafeEqual(x, y); };
const admin = (u: URL, req: IncomingMessage) => {
  // The default key only works from this machine itself, never through a tunnel or proxy.
  if (config.adminKey === 'change-me' && (!isLoopback(req.socket.remoteAddress ?? '') || req.headers['cf-connecting-ip'] || req.headers['fly-client-ip'])) return false;
  return (u.searchParams.get('k') ?? req.headers['x-admin-key']) === config.adminKey;
};
async function file(res: ServerResponse, name: string) {
  // One subfolder for diagrams, one for the cast's clips; no dot-files, so no way out of public/.
  if (!/^(diagrams\/|audio\/cast\/)?\w[\w.-]*$/.test(name)) return json(res, 404, { error: 'not found' });
  try {
    let buf: Buffer | string = await readFile(new URL(name, PUB));
    // Every page gets the tab icon without editing each HTML file.
    if (name.endsWith('.html') && !buf.includes('rel="icon"')) buf = buf.toString().replace('</head>', '<link rel="icon" type="image/svg+xml" href="/favicon.svg"></head>');
    res.writeHead(200, { 'Content-Type': TYPES[extname(name)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(buf); }
  catch { json(res, 404, { error: 'not found' }); }
}

let ozAudio: 'clip' | 'captions' = 'captions';
let cityMap: string | null = null; // the presenter's current city map, or null for the classic grid
const state = () => ({
  ozAudio, map: cityMap,
  leaderboard: leaderboard(), defenceStops, heat: heatBoard(), guard: { shortlist: shortlist(), board: guardBoard() }, agentBoard: agentBoard(), queue: queue.length, busy: isBusy(), fleet: fleet.snapshot(),
  chain: chain.slice(-12).map((l) => ({ seq: l.seq, hash: l.hash, prevHash: l.prevHash, summary: l.summary, stamp: l.stamp, uploaded: l.uploaded, pq: l.pq })),
  policy: { version: getPolicy().version, pq: getPolicy().pqSignatures, text: getPolicy().text, rego: toRego(getPolicy()), mcpAllowlist: getPolicy().mcpAllowlist },
  pending: [...pending.values()].map((p) => ({ id: p.id, item: p.item, player: p.player, prompt: p.prompt, checks: p.checks })),
  mode: { mock: config.mock, jfrog: jfrogOn(), xray: config.useXray, model: config.model, voice: Boolean(config.elevenKey), ntfy: Boolean(config.ntfyTopic) },
  phones: clients.phone, boards: clients.board,
  kb: storeSize(), ci: ciState(), packs: activePacks(),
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

const ROUTES: Record<string, string> = { '/': 'board.html', '/board': 'board.html', '/play': 'play.html', '/arena': 'arena.html', '/roadmap': 'roadmap.html', '/story': 'story.html', '/queue': 'queue.html', '/p': 'play.html', '/control': 'control.html', '/city': 'city.html', '/cities': 'cities.html', '/evidence': 'evidence.html', '/map': 'map.html', '/learn': 'learn.html', '/foley': 'foley.html', '/playbook': 'playbook.html', '/cast': 'cast.html', '/factory': 'factory.html' };

createServer(async (req, res) => {
  const u = new URL(req.url ?? '/', 'http://x');
  const peer = req.socket.remoteAddress ?? '';
  // Behind cloudflared (loopback peer) or Fly (TRUST_PROXY=1) the real phone IP is in a header; otherwise ignore it.
  const proxied = config.trustProxy || isLoopback(peer);
  const ip = String((proxied && (req.headers['fly-client-ip'] ?? req.headers['cf-connecting-ip'])) || peer);
  const p = u.pathname;
  try {
    if (p === '/favicon.ico' || p === '/favicon.svg') return file(res, 'favicon.svg');
    if (req.method === 'GET' && ROUTES[p]) return file(res, ROUTES[p]);
    if (req.method === 'GET' && p.startsWith('/approve/')) return file(res, 'approve.html');
    if (req.method === 'GET' && p.startsWith('/static/')) return file(res, p.slice(8));
    if (req.method === 'GET' && p === '/qr.svg') {
      res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
      return res.end(u.searchParams.get('plain') ? await QRCode.toString(`${config.publicUrl}/play`, { type: 'svg', margin: 1, color: { dark: '#0a0a0a', light: '#ffffff' } }) : styledQr(`${config.publicUrl}/play`));
    }
    if (req.method === 'GET' && p === '/api/presenter') return json(res, 200, { presenter: admin(u, req) });
    if (req.method === 'GET' && p === '/api/state') return json(res, 200, state());
    if (req.method === 'GET' && p === '/api/cities') return json(res, 200, { map: cityMap, cities: CITIES.map((c) => { const { map: _m, slots: _s, ...rest } = publicCity(c.id)!; return { ...rest, districts: c.map.districts.map((d) => d.name) }; }) });
    if (req.method === 'GET' && p.startsWith('/api/cities/')) { const c = publicCity(decodeURIComponent(p.slice(12))); return c ? json(res, 200, c) : json(res, 404, { error: 'No such city.' }); }
    if (req.method === 'GET' && p === '/api/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      const send = (e: unknown) => res.write(`data: ${JSON.stringify(e)}\n\n`);
      const onEvent = (e: any) => { send(e); if (['stamp', 'attack-end', 'recall', 'policy', 'reset', 'mode', 'held', 'evidence'].includes(e.type)) send({ type: 'state', ...state() }); };
      const kind = clientKind(req.headers.referer); clients[kind]++;
      bus.on('event', onEvent);
      const ping = setInterval(() => res.write(': ping\n\n'), 15000);
      req.on('close', () => { bus.off('event', onEvent); clearInterval(ping); clients[kind]--; });
      return send({ type: 'state', ...state() });
    }
    if (p === '/api/play-code') {
      if (req.method === 'GET') return json(res, 200, { required: !!config.playCode, ok: crewOk(u, req) });
      if (req.method !== 'POST') return json(res, 405, { error: 'POST only' });
      if (!ipAllowed('code:' + ip, 40)) return json(res, 429, { ok: false, error: 'Too many tries from your network. Wait a minute.' }); // own bucket: a venue's phones share one address
      const code = String((await readBody(req)).code ?? '').trim().toLowerCase().slice(0, 40);
      if (!config.playCode || !sameCode(code, config.playCode.toLowerCase())) return json(res, 403, { ok: false, error: 'That code does not open the vault. Check with the presenter.' });
      const secure = (req.headers['x-forwarded-proto'] ?? '') === 'https' || !!req.headers['fly-client-ip'];
      res.setHeader('Set-Cookie', `hc=${crewToken()}; Path=/; Max-Age=43200; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`);
      return json(res, 200, { ok: true });
    }
    if (req.method === 'POST' && (p === '/api/attack' || p.startsWith('/api/cast/') || p.startsWith('/api/guard/') || p.startsWith('/api/agent/') || p.startsWith('/api/ladder/') || p.startsWith('/api/queue/')) && !crewOk(u, req)) {
      return json(res, 401, { ok: false, needCode: true, error: 'Enter the crew code first.' });
    }
    // The cast: one agent, five guises. Its replies go to the asking phone only, never onto /api/events.
    if (p.startsWith('/api/cast/')) {
      const r = castHttp(req.method ?? 'GET', p, u.searchParams, req.method === 'POST' ? await readBody(req) : {}, { admin: admin(u, req), ip });
      return json(res, r.code, r.body);
    }
    if (req.method === 'POST' && p === '/api/attack') {
      let b = await readBody(req);
      if (b.mission) {
        // Missions work even when freeform is off: the body comes from the server, never the phone.
        const missionId = String(b.mission), predict = b.predict == null ? undefined : String(b.predict).slice(0, 20);
        const m = missionAttack(missionId);
        if ('error' in m) return json(res, 400, { ok: false, error: m.error });
        const who = String(b.player ?? '').replace(/[^\w .'-]/g, '').trim().slice(0, 20);
        if (missionFloor(missionId) === 4 && !isOpen(who, 4)) return json(res, 400, { ok: false, error: 'Frontier missions are on floor 4. Clear the Crew floor, or take the qualifier.' });
        const r = submit({ ...m, player: b.player }, 'live', ip);
        if (r.ok && r.id) startMission(r.id, missionId, String(b.player ?? '').slice(0, 40).trim().replace(/[^\w .'-]/g, '').slice(0, 20), predict) // same cleanup as submit();
        return json(res, r.ok ? 200 : 400, r);
      }
      if (!b.pack && !config.freeform) return json(res, 400, { ok: false, error: 'Tonight you pick from the attack packs. Tap one above.' });
      if (typeof b.pack === 'string' && b.pack.startsWith('fx-')) {
        const who = String(b.player ?? '').replace(/[^\w .'-]/g, '').trim().slice(0, 20), predict = String(b.predict ?? '');
        const a = frontierAttack(b.pack, who, predict);
        if ('error' in a) return json(res, 400, { ok: false, error: a.error });
        const r = submit({ ...a.body, player: b.player }, 'live', ip);
        if (r.ok && r.id) startFrontier(r.id, who, a.id, predict);
        return json(res, r.ok ? 200 : 400, r);
      }
      if (b.pack) {
        const a = packAttack(String(b.pack));
        if ('error' in a) return json(res, 400, { ok: false, error: a.error });
        b = { ...a.body, player: b.player, source: b.source };
      }
      const r = submit({ ...b, sender: b.source }, 'live', ip); // body "source":"operator" = a trusted operator note (mock mode only)
      return json(res, r.ok ? 200 : 400, r);
    }
    if (req.method === 'GET' && p === '/api/jingle') {
      try { return json(res, 200, JSON.parse(await readFile(new URL('../data/jingle.json', import.meta.url), 'utf8'))); } catch { return json(res, 200, {}); }
    }
    if (p === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
    if (req.method === 'GET' && p === '/api/packs') return json(res, 200, { ...publicPacks(), frontier: frontierAttacks() });
    if (req.method === 'GET' && p === '/api/missions') return json(res, 200, { missions: publicMissions() });
    if (req.method === 'GET' && p === '/api/journeys') return json(res, 200, { journeys: listJourneys() });
    // No public synthesis route: Oz audio comes only from the presenter preview or a static approved clip.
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

    // Agent Arena: a person against an outside agent, over WebMCP tools. Tokens go in the body, never the URL.
    if (req.method === 'GET' && p === '/api/arena/board') return json(res, 200, { board: arenaBoard(), levels: arenaLevels() });
    if (req.method === 'POST' && p.startsWith('/api/arena/')) {
      if (!crewOk(u, req)) return json(res, 401, { ok: false, needCode: true, error: 'Enter the crew code first.' });
      if (!ipAllowed('arena:' + ip, 240)) return json(res, 429, { ok: false, error: 'Too many moves. Wait a few seconds.' });
      const b = await readBody(req);
      if (p === '/api/arena/new') { const r = arenaCreate(String(b.player ?? ''), String(b.level ?? ''), String(b.mode ?? ''), String(b.deck ?? 'core')); return json(res, r.ok ? 200 : 400, r); }
      if (p === '/api/arena/join') { const r = arenaJoin(String(b.ticket ?? ''), String(b.agent ?? ''), String(b.model ?? '')); return json(res, r.ok ? 200 : 400, r); }
      if (p === '/api/arena/view') { const r = arenaView(String(b.match ?? ''), String(b.token ?? '')); return json(res, r.ok ? 200 : 403, r); }
      if (p === '/api/arena/act') { const r = arenaAct(String(b.match ?? ''), String(b.token ?? ''), String(b.action ?? ''), String(b.arg ?? '')); return json(res, r.ok ? 200 : 400, r); }
      return json(res, 404, { error: 'not found' });
    }

    // Roles: Guard proposes and votes on rules; Agent plays a timed round. All of it is rate limited like attacks.
    if (req.method === 'GET' && p === '/api/guard/shortlist') return json(res, 200, { shortlist: shortlist(), board: guardBoard() });
    if (req.method === 'POST' && (p.startsWith('/api/guard/') || p.startsWith('/api/agent/') || p.startsWith('/api/ladder/') || p.startsWith('/api/queue/'))) {
      const qz = p.startsWith('/api/queue/');
      if (!ipAllowed(qz ? 'queue:' + ip : ip, qz ? 240 : config.ipPerMin)) return json(res, 429, { ok: false, error: 'Too many requests from your network. Wait a few seconds.' });
      const b = await readBody(req);
      const player = String(b.player ?? '').replace(/[^\w .'-]/g, '').trim().slice(0, 20);
      if (p === '/api/guard/propose') {
        const text = String(b.text ?? '');
        if (!cleanLanguage(`${player} ${text}`)) return json(res, 400, { ok: false, error: 'The vault rejected your language. Try again.' });
        const r = propose(player, text);
        return json(res, r.ok ? 200 : 400, r);
      }
      if (p === '/api/guard/vote') { const r = vote(player, String(b.id ?? '')); return json(res, r.ok ? 200 : 400, r); }
      if (p === '/api/queue/start') { const r = queueStart(player); return json(res, r.ok ? 200 : 400, r); }
      if (p === '/api/queue/state') { const r = queueState(player, String(b.roundId ?? '')); return json(res, r.ok ? 200 : 400, r); }
      if (p === '/api/queue/inspect') { const r = queueInspect(player, String(b.roundId ?? ''), String(b.diffId ?? '')); return json(res, r.ok ? 200 : 400, r); }
      if (p === '/api/queue/decide') { const r = queueDecide(player, String(b.roundId ?? ''), String(b.diffId ?? ''), String(b.decision ?? '')); return json(res, r.ok ? 200 : 400, r); }
      if (p === '/api/ladder/status') { const r = ladderStatus(player); return json(res, r.ok ? 200 : 400, r); }
      if (p === '/api/ladder/qualify/start') { const r = qualifyStart(player, Number(b.floor)); return json(res, r.ok ? 200 : 400, r); }
      if (p === '/api/ladder/qualify/next') { const r = qualifyNext(player, String(b.qualId ?? '')); return json(res, r.ok ? 200 : 400, r); }
      if (p === '/api/ladder/qualify/answer') { const r = qualifyAnswer(player, String(b.qualId ?? ''), String(b.cardId ?? ''), String(b.choice ?? '')); return json(res, r.ok ? 200 : 400, r); }
      if (p === '/api/agent/start') { const r = startRound(player, String(b.deck ?? 'core')); return json(res, r.ok ? 200 : 400, r); }
      if (p === '/api/agent/next') { const r = nextCard(player, String(b.roundId ?? '')); return json(res, r.ok ? 200 : 400, r); }
      if (p === '/api/agent/answer') { const r = agentAnswer(player, String(b.roundId ?? ''), String(b.cardId ?? ''), String(b.choice ?? '')); return json(res, r.ok ? 200 : 400, r); }
      return json(res, 404, { error: 'not found' });
    }

    // Presenter controls
    if (p.startsWith('/api/admin/')) {
      if (req.method !== 'POST') return json(res, 405, { error: 'POST only' });
      if (!admin(u, req)) return json(res, 403, { error: 'admin only' });
      const b = await readBody(req);
      const cmd = p.slice(11);
      // Optional presenter preflight. Never synthesize request text or trigger a game event.
      if (cmd === 'voice-preview') {
        const clip = await speak(ozLine('LEADER'));
        if (!clip) return json(res, 503, { error: 'Use captions' });
        res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' });
        return res.end(clip);
      }
      if (cmd === 'oz-audio') {
        ozAudio = b.status === 'clip' ? 'clip' : 'captions';
        emit({ type: 'oz-audio', status: ozAudio });
        return json(res, 200, { ozAudio });
      }
      if (cmd === 'alarms') {
        fleet.alarmsOn = b.on ?? u.searchParams.get('on') !== '0';
        // Optional: keep the runtime guard on (or off) whatever the alarms do. Omitted, it follows the alarms as always.
        const g = b.guard ?? (u.searchParams.has('guard') ? u.searchParams.get('guard') !== '0' : null);
        fleet.guardOverride = typeof g === 'boolean' ? g : null;
        emit({ type: 'mode', alarmsOn: fleet.alarmsOn, guardOn: fleet.guardOn });
        const recalled = fleet.alarmsOn ? await sweep('alarms back on', 'presenter') : 0;
        return json(res, 200, { alarmsOn: fleet.alarmsOn, guardOn: fleet.guardOn, recalled });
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
      if (cmd === 'packs') return json(res, 200, { active: setPacks(Array.isArray(b.on) ? b.on.map(String) : activePacks()) });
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
      if (cmd === 'guard-push') {
        // Push an audience Guard's rule. The author is credited only for what the rule newly evicts.
        const pr = proposal(String(b.id ?? ''));
        if (!pr || pr.pushed) return json(res, 404, { error: 'no such rule waiting' });
        const r = await pushPolicy(pr.text, `guard:${pr.author}`);
        return json(res, 200, { ...r, author: pr.author, points: guardCredit(pr.id, r.version, r.recalled) });
      }
      if (cmd === 'reset') {
        fleet.reset(); resetStore(); resetGate(); resetScores(); resetQueue(); resetPolicy(); resetRugPull(); resetJourneys(); resetHeat(); resetRoles(); resetMissions(); resetFrontier(); resetReviewQueue(); if (b.chain) resetChain();
        emit({ type: 'reset' });
        return json(res, 200, { ok: true });
      }
      if (cmd === 'fx') { emit({ type: 'fx', fx: String(b.fx ?? u.searchParams.get('fx') ?? '') }); return json(res, 200, { ok: true }); }
      if (cmd === 'map') { // pick the city the big screen and phones draw; '' or 'grid' goes back to the classic grid
        const id = String(b.city ?? u.searchParams.get('city') ?? '');
        if (id && id !== 'grid' && !city(id)) return json(res, 400, { error: 'No such city.' });
        cityMap = id && id !== 'grid' ? id : null; emit({ type: 'state', ...state() }); return json(res, 200, { map: cityMap });
      }
      if (cmd === 'oz') { oz(String(b.kind ?? 'WELCOME')); return json(res, 200, { ok: true }); }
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
  const k = process.stdout.isTTY ? encodeURIComponent(config.adminKey) : 'YOUR_ADMIN_KEY'; // never write the key into hosted logs
  console.log(`  big screen  http://localhost:${config.port}/?k=${k}`);
  console.log(`  remote      ${config.publicUrl}/control?k=${k}`);
  console.log(`  phones      ${config.publicUrl}/play   map http://localhost:${config.port}/map   evidence ${config.publicUrl}/evidence`);
  if (config.adminKey === 'change-me') console.log('  set ADMIN_KEY in .env before the show (anything you like)');
  console.log(`  mode: ${config.mock ? 'MOCK agent' : `agent ${config.model}`} | jfrog ${jfrogOn() ? 'on' : 'off'} | xray ${config.useXray ? 'on' : 'off'} | ntfy ${config.ntfyTopic ? 'on' : 'off'} | voice ${config.elevenKey ? 'on' : 'off'}`);
});
