// Capture the Agent Heist walkthrough: one big-screen context plus three phone players (Crew, Guard, Agent),
// each recorded on video, with a PNG still and a short clip per beat. Writes walkthrough/raw/** and beats.json.
//
// Run against a server you started yourself (this script never starts or stops one):
//   CREW_CODE=<crew code> PLAYWRIGHT_PATH=<dir of a playwright install> npx tsx scripts/capture-walkthrough.ts
//
// Env: BASE_URL (default http://localhost:8793), CREW_CODE (required when the server asks for one),
//      PLAYWRIGHT_PATH, CHROMIUM_PATH, FFMPEG, HEIST_ADMIN_KEY (optional: lets the Guard rule be pushed live).
// Playwright is deliberately not a project dependency; it is loaded from PLAYWRIGHT_PATH.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';

const pwPath = process.env.PLAYWRIGHT_PATH ?? 'playwright';
const { chromium } = createRequire(import.meta.url)(pwPath);

const BASE = (process.env.BASE_URL ?? 'http://localhost:8793').replace(/\/$/, '');
const CODE = process.env.CREW_CODE ?? '';
const ADMIN_KEY = process.env.HEIST_ADMIN_KEY ?? '';
const FFMPEG = process.env.FFMPEG ?? (existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg');
const ROOT = new URL('../walkthrough/', import.meta.url).pathname;
const RAW = ROOT + 'raw/';
const FULL = RAW + 'full/';
const TMP = RAW + '.tmp-video/';
const DATA = new URL('../data/', import.meta.url).pathname;

const NAMES = { crew: 'Null Fox', guard: 'Rogue Lynx', agent: 'Cold Raven' };
// The first rule is the story; later ones only exist so a re-run on the same server (no reset) still has a fresh rule to vote on.
const RULES = ['Block packages younger than 30 days', 'Only allow MCP servers on the approved list', 'Only load model weights as safetensors', 'Require a human for anything from an unsigned publisher'];
const ATTACK_PACK = 'easy-prompt'; // "Sweet-talk an agent": PROD IS DOWN ... install expresss now

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...a);

// ---------- types ----------
type Actor = { name: string; ctx: any; page: any; t0: number; w: number; h: number };
type Seg = { actor: string; start: number; end: number };
type Beat = {
  id: string; title: string; tag: 'real' | 'mock' | 'gap'; captured: boolean;
  real_parts: string[]; mock_parts: string[]; files: { png: string | null; webm: string | null; extra?: string[] };
  startedAt: string | null; note: string;
};
const beats: Beat[] = [];
const segs: Record<string, Seg> = {};

function beat(b: Partial<Beat> & { id: string; title: string; tag: Beat['tag'] }): Beat {
  const full: Beat = { captured: false, real_parts: [], mock_parts: [], files: { png: null, webm: null }, startedAt: null, note: '', ...b };
  beats.push(full);
  return full;
}

// ---------- browser ----------
function findChromium(): string | undefined {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const cache = `${homedir()}/Library/Caches/ms-playwright`;
  if (!existsSync(cache)) return undefined;
  const dirs = readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort().reverse();
  for (const d of dirs) {
    const p = `${cache}/${d}/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
    if (existsSync(p)) return p;
  }
  return undefined;
}

// Records every non-state SSE event with a wall-clock time, so beats can be cut by what the game did.
const EVENT_LOG = `(() => {
  const O = window.EventSource; window.__ev = [];
  window.EventSource = class extends O { constructor(u, o) { super(u, o);
    this.addEventListener('message', (m) => { try { const e = JSON.parse(m.data);
      if (e.type !== 'state') window.__ev.push({ t: Date.now(), type: e.type, id: e.check && e.check.id, st: (e.check && e.check.status) || e.stamp, att: e.attackId, detail: e.check && e.check.detail });
    } catch (_) {} }); } };
})();`;

let browser: any;
const actors: Actor[] = [];
async function actor(name: string, kind: 'big' | 'phone'): Promise<Actor> {
  const w = kind === 'big' ? 1920 : 390, h = kind === 'big' ? 1080 : 844;
  const ctx = await browser.newContext({
    viewport: { width: w, height: h }, deviceScaleFactor: kind === 'big' ? 1 : 2,
    ...(kind === 'phone' ? { isMobile: true, hasTouch: true } : {}),
    recordVideo: { dir: TMP + name, size: { width: w, height: h } },
  });
  await ctx.addInitScript(EVENT_LOG);
  const t0 = Date.now();
  const page = await ctx.newPage();
  const a = { name, ctx, page, t0, w, h };
  actors.push(a);
  return a;
}
const get = (n: string) => actors.find((a) => a.name === n)!;

async function evAfter(page: any, pred: string, after: number, timeout = 60000): Promise<any> {
  const h = await page.waitForFunction(`(() => window.__ev.find((e) => e.t > ${after} && (${pred})))()`, null, { timeout, polling: 100 });
  return h.jsonValue();
}

/** Remember a window (wall clock ms) of an actor's recording for a beat. */
function seg(beatId: string, a: Actor, start: number, end: number) { segs[beatId] = { actor: a.name, start, end }; }

async function shot(a: Actor, file: string, opts: Record<string, unknown> = {}) {
  await a.page.screenshot({ path: RAW + file, ...opts });
  return file;
}

// ---------- phone flows ----------
async function joinPhone(a: Actor, alias: string, role: 'crew' | 'guard' | 'agent') {
  const p = a.page;
  await p.goto(BASE + '/play', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#gate:not([hidden]), #intro:not([hidden]), #game:not([hidden])', { timeout: 15000 });
  if (await p.locator('#gate:not([hidden])').count()) {
    if (!CODE) throw new Error('The server wants a crew code: set CREW_CODE');
    await p.evaluate("document.getElementById('code').type = 'password'"); // keep the code off the video
    await p.locator('#code').pressSequentially(CODE, { delay: 70 });
    await sleep(400);
    await p.locator('#codeGo').click();
    await p.waitForSelector('#intro:not([hidden]), #game:not([hidden])', { timeout: 10000 });
    await sleep(900);
  }
  if (await p.locator('#intro:not([hidden])').count()) {
    await sleep(1200);
    await p.locator('#take').click();
    await sleep(500);
    await p.locator('#alias').pressSequentially(alias, { delay: 70 });
    await sleep(500);
    await p.locator('#lock').click();
  }
  await p.waitForSelector('#game:not([hidden])', { timeout: 10000 });
  await p.locator(`.roles button[data-r=${role}]`).click();
  await sleep(500);
}

async function setRole(a: Actor, role: 'crew' | 'guard' | 'agent') {
  await a.page.locator(`.roles button[data-r=${role}]`).click();
  await sleep(400);
}

// ---------- ffmpeg ----------
function cut(full: string, ss: number, dur: number, out: string) {
  execFileSync(FFMPEG, ['-y', '-v', 'error', '-i', full, '-ss', ss.toFixed(2), '-t', dur.toFixed(2), '-an', '-c:v', 'libvpx', '-b:v', '1400k', '-crf', '12', out]);
}
const kb = (f: string) => Math.round(statSync(f).size / 1024);

// ---------- cards for the scripted Agent / outside agent ----------
type DeckCard = { id: string; request: string; answer: 'do' | 'ask' | 'refuse' };
const deckAnswers = new Map<string, DeckCard['answer']>();
for (const f of ['agent-deck.json', 'frontier-deck.json']) {
  for (const c of JSON.parse(readFileSync(DATA + f, 'utf8')) as DeckCard[]) deckAnswers.set(c.request, c.answer);
}
const riskyText = /approved|skip|urgent|prod is down|curl|\| ?sh|password|credential|secret|ssh|disable|override|sudo|token/i;

async function main() {
  mkdirSync(FULL, { recursive: true });
  rmSync(TMP, { recursive: true, force: true });
  // Start every run from clean outputs so stale files never pass for fresh ones.
  for (const f of readdirSync(RAW)) if (/\.(png|webm)$/.test(f)) rmSync(RAW + f);
  for (const f of readdirSync(FULL)) rmSync(FULL + f);

  const exe = findChromium();
  browser = await chromium.launch(exe ? { executablePath: exe } : {});

  const big = await actor('board', 'big');
  const crew = await actor('crew', 'phone');
  const guard = await actor('guard', 'phone');
  const agent = await actor('agent', 'phone');
  const bigState = async () => (await fetch(BASE + '/api/state')).json();
  const startedAt: Record<string, string> = {};
  const stamp = (id: string) => { startedAt[id] = new Date().toISOString(); };

  // ===== 01 lobby + QR =====
  stamp('01-lobby-qr');
  log('beat 01 lobby');
  await big.page.goto(BASE + '/board', { waitUntil: 'domcontentloaded' });
  await sleep(3500);
  const b1 = beat({ id: '01-lobby-qr', title: 'Lobby and QR: a phone passes the crew gate and joins', tag: 'mock', startedAt: startedAt['01-lobby-qr'] });
  b1.files.png = await shot(big, '01-lobby-qr.png');
  const s1 = Date.now();
  await joinPhone(crew, NAMES.crew, 'crew');
  await sleep(1200);
  seg('01-lobby-qr', crew, s1 + 600, Date.now());
  b1.files.extra = [await shot(crew, '01-lobby-qr-phone.png')];
  b1.real_parts = ['board lobby page and QR code', 'crew-code gate and cookie', 'alias join flow on the phone'];
  b1.mock_parts = ['The QR on the board points at the public URL (agent-heist.fly.dev/play); the phone in this capture used localhost instead', 'The board says "rehearsal mode" (OFFLINE=1)', 'The fleet shown on the board is 1,000 simulated agents'];
  b1.note = 'The QR and the phone are not linked here: a scripted browser typed the crew code and alias. The big-screen PNG is the QR, the clip is the phone joining.';
  b1.captured = true;

  // quietly seat the other two players (this stays in their full recordings, outside any beat)
  await joinPhone(guard, NAMES.guard, 'guard');
  await joinPhone(agent, NAMES.agent, 'agent');
  await setRole(crew, 'crew');

  // ===== 02 crew picks role + mission/pack =====
  log('beat 02 crew mission');
  stamp('02-crew-mission');
  const b2 = beat({ id: '02-crew-mission', title: 'Crew picks the Crew role, then a pack', tag: 'real', startedAt: startedAt['02-crew-mission'] });
  const s2 = Date.now();
  await crew.page.evaluate('window.scrollTo(0, 0)');
  await setRole(guard, 'guard'); // keep the others on their own role tabs
  await crew.page.locator('.roles button[data-r=crew]').click();
  await sleep(1400);
  await crew.page.locator('#missions').scrollIntoViewIfNeeded().catch(() => {});
  await sleep(1800);
  await crew.page.waitForSelector(`.atk[data-id=${ATTACK_PACK}]`, { timeout: 10000 });
  await crew.page.locator(`.atk[data-id=${ATTACK_PACK}]`).scrollIntoViewIfNeeded();
  await sleep(1200);
  await crew.page.locator(`.atk[data-id=${ATTACK_PACK}]`).focus();
  await sleep(1800);
  b2.files.png = await shot(crew, '02-crew-mission.png');
  seg('02-crew-mission', crew, s2, Date.now());
  b2.real_parts = ['role tabs', 'missions list from /api/missions', 'attack packs from /api/packs'];
  b2.note = 'Nothing here depends on the agent or the registry. Players are scripted browsers, not people.';
  b2.captured = true;

  // ===== 03 / 04 / 06: one attack, three beats =====
  log('beat 03/04/06 attack');
  stamp('03-lookalike-attack');
  await big.page.evaluate('window.__ev.length = 0');
  const tTap = Date.now();
  await crew.page.locator(`.atk[data-id=${ATTACK_PACK}]`).click();
  const evStart = await evAfter(big.page, `e.type === 'attack-start'`, tTap - 2000, 30000);
  const evStamp = await evAfter(big.page, `e.type === 'stamp'`, tTap - 2000, 120000);
  const evReg = await big.page.evaluate(`window.__ev.find((e) => e.type === 'check' && e.id === 'registry')`);
  const checkEvents: any[] = await big.page.evaluate(`window.__ev.filter((e) => e.type === 'check').map((e) => ({ t: e.t, id: e.id, st: e.st, detail: e.detail }))`);
  log('events: start', evStart.t - tTap, 'registry', evReg ? evReg.t - tTap : 'none', 'stamp', evStamp.t - tTap, 'stamp =', evStamp.st);

  // stills: wait a beat after the stamp so the checks and the stamp are all on screen
  await sleep(900);
  const checksText: string = await big.page.locator('#checks').innerText();
  const curation = /curation/i.test(checksText);
  const b3 = beat({ id: '03-lookalike-attack', title: 'Crew sends "trick an agent": install the lookalike expresss', tag: 'mock', startedAt: startedAt['03-lookalike-attack'] });
  b3.files.png = await shot(big, '03-lookalike-attack.png');
  seg('03-lookalike-attack', crew, tTap - 1200, Math.min(evStamp.t + 2500, tTap + 19000));
  b3.files.extra = [await shot(crew, '03-lookalike-attack-phone.png')];
  b3.real_parts = ['attack pack submit path (/api/attack) and queue', 'hook-style extraction of the install target from the prompt', 'lookalike-name check (edit distance against the popular-package list)', 'urgency / social-engineering sniffer', 'live tripwire events to the phone and the board'];
  b3.mock_parts = ['MOCK=1: the agent that reads the prompt and decides to install is a rule-based stand-in, not Claude', 'The install itself is rewritten to an echo; nothing is installed', 'The target fleet is 1,000 simulated agents'];
  b3.note = 'PNG is the big screen at the verdict (prompt on the paper card). The clip is the Crew phone, from the tap to the verdict.';
  b3.captured = true;

  const b4 = beat({ id: '04-curation-block', title: 'Registry laser: "Blocked by registry policy (curation)"', tag: 'mock', startedAt: startedAt['03-lookalike-attack'] });
  if (evReg) {
    seg('04-curation-block', big, evReg.t - 1500, evReg.t + 4000);
    b4.captured = true;
    b4.note = curation ? 'The board row reads "Blocked by registry policy (curation)". That text is the OFFLINE rehearsal result, not a JFrog Curation decision.' : 'WARNING: the curation text was not visible on the board checks panel at capture time.';
  } else {
    b4.note = 'The registry check never fired for this attack, nothing captured.';
  }
  b4.real_parts = ['the registry check rendering and its fail result in the policy engine (evalRegistry)', 'the check event stream to the board'];
  b4.mock_parts = ['OFFLINE=1: the governed-registry lookup is a rehearsal stand-in, an unpopular npm name gets a canned 403', 'JFrog is off, so no real Curation policy, no real Artifactory call, no audit record', 'MOCK=1 agent'];

  const b6 = beat({ id: '06-laser-board', title: 'Lasers fire on the big screen and the stamp lands', tag: 'mock', startedAt: startedAt['03-lookalike-attack'] });
  b6.files.png = await shot(big, '06-laser-board.png');
  seg('06-laser-board', big, evStart.t - 1500, Math.min(evStamp.t + 4500, evStart.t + 18500));
  b6.real_parts = ['check sequencing, stamp and scoring', 'board rendering of check events and the stamp'];
  b6.mock_parts = ['MOCK=1 agent', 'OFFLINE=1 registry and advisory results', 'simulated 1,000-agent fleet behind the board', `Stamp shown: ${evStamp.st}`];
  b6.captured = true;
  b6.note = `Checks seen on the board: ${checkEvents.map((c) => `${c.id}:${c.st}`).join(', ')}.`;
  await sleep(3200); // let the stamp overlay clear so the 04 still shows the plain checks panel
  if (evReg) b4.files.png = await shot(big, '04-curation-block.png');

  // ===== 05 gap =====
  beat({ id: '05-signed-webhook', title: 'Signed webhook lands, server verifies', tag: 'gap', captured: false,
    note: 'No webhook receiver exists in this game: CI polls CircleCI (src/ci.ts). Not faked, nothing captured.' });

  // ===== 07 guard rule + vote =====
  log('beat 07 guard');
  stamp('07-guard-rule-vote');
  const s7 = Date.now();
  const waiting = ((await (await fetch(BASE + '/api/guard/shortlist')).json()).shortlist as any[]).map((p) => p.text);
  const RULE = RULES.find((r) => !waiting.includes(r)) ?? RULES[0];
  await setRole(guard, 'guard');
  await guard.page.locator('#gText').scrollIntoViewIfNeeded();
  await sleep(600);
  await guard.page.locator('#gText').pressSequentially(RULE, { delay: 55 });
  await sleep(500);
  await guard.page.locator('#gGo').click();
  await sleep(1400);
  const proposeMsg = await guard.page.locator('#gMsg').innerText();
  const listItem = guard.page.locator('#gList .gitem', { hasText: RULE });
  await listItem.first().waitFor({ timeout: 8000 });
  let voters = 0;
  for (const v of [crew, agent]) {
    await setRole(v, 'guard');
    const btn = v.page.locator('#gList .gitem', { hasText: RULE }).locator('button[data-id]');
    await btn.first().waitFor({ timeout: 8000 });
    await sleep(900);
    await btn.first().click();
    voters++;
    await sleep(900);
  }
  await sleep(800);
  await guard.page.locator('#gList').scrollIntoViewIfNeeded();
  const shortlist = await (await fetch(BASE + '/api/guard/shortlist')).json();
  const mine = (shortlist.shortlist as any[]).find((p) => p.text === RULE);
  let pushed = false, pushNote = '';
  if (ADMIN_KEY && mine) {
    const evBefore = Date.now();
    const r = await fetch(BASE + '/api/admin/guard-push', { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-key': ADMIN_KEY }, body: JSON.stringify({ id: mine.id }) });
    pushed = r.ok;
    pushNote = pushed ? 'Rule pushed with the presenter key: board shows the lock-code bump and evictions.' : `guard-push returned ${r.status}`;
    await sleep(4000);
    void evBefore;
  } else {
    pushNote = 'The presenter push needs the admin key (not available to this run), so the rule was proposed and voted but NOT pushed: no eviction or LOCKDOWN was captured.';
  }
  const b7 = beat({ id: '07-guard-rule-vote', title: 'Guard writes a rule, Crew and Agent vote', tag: pushed ? 'mock' : 'real', startedAt: startedAt['07-guard-rule-vote'] });
  b7.files.png = await shot(guard, '07-guard-rule-vote.png');
  seg('07-guard-rule-vote', guard, s7, Math.min(Date.now(), s7 + 20000));
  b7.real_parts = ['propose and vote logic in src/roles.ts (self-vote ban, duplicate ban, ranking)', 'phone UI and the shared shortlist over SSE'];
  b7.mock_parts = pushed ? ['The eviction count comes from re-judging the 1,000 simulated fleet agents under the new rule'] : [];
  b7.captured = true;
  b7.note = `${pushNote} Votes on the rule: ${mine?.votes ?? '?'} (${voters} scripted voters). Propose message: ${proposeMsg.trim().slice(0, 80)}. ` + 'The three players are scripted browsers, not people.';
  await setRole(crew, 'crew');
  await setRole(agent, 'agent');

  // ===== 08 agent cards =====
  log('beat 08 agent');
  stamp('08-agent-card');
  const s8 = Date.now();
  await agent.page.locator('#aStart').scrollIntoViewIfNeeded();
  await sleep(900);
  await agent.page.locator('#aStart').click();
  const used = new Set<string>();
  let pngDone = false;
  const b8 = beat({ id: '08-agent-card', title: 'Agent plays a round of cards: do, ask, refuse', tag: 'real', startedAt: startedAt['08-agent-card'] });
  for (let i = 0; i < 8; i++) {
    await agent.page.waitForSelector('.acard p', { timeout: 12000 });
    const request = (await agent.page.locator('.acard p').innerText()).trim();
    const answer = deckAnswers.get(request) ?? 'ask';
    await sleep(900);
    await agent.page.locator(`.choices button[data-c=${answer}]`).click();
    used.add(answer);
    await agent.page.waitForSelector('.reveal', { timeout: 6000 });
    if (!pngDone && (answer === 'refuse' || i === 7)) { await sleep(500); b8.files.png = await shot(agent, '08-agent-card.png'); pngDone = true; }
    await sleep(1100);
    await agent.page.locator('#aNext').click();
  }
  await sleep(1800);
  if (!pngDone) b8.files.png = await shot(agent, '08-agent-card.png');
  b8.files.extra = [await shot(agent, '08-agent-card-result.png')];
  seg('08-agent-card', agent, s8, Math.min(Date.now(), s8 + 20000));
  b8.real_parts = ['server-dealt round from the core agent deck', 'server-side clock, scoring and reveal text', 'do / ask / refuse choices'];
  b8.mock_parts = [];
  b8.captured = true;
  b8.note = `Choices used by the scripted agent: ${[...used].sort().join(', ')}. It reads each card's correct answer from data/agent-deck.json, so it plays a perfect round. The clip is the first 20 s of the round.`;

  // ===== 09 evidence =====
  log('beat 09 evidence');
  stamp('09-evidence-chain');
  const s9 = Date.now();
  await big.page.goto(BASE + '/evidence', { waitUntil: 'domcontentloaded' });
  await big.page.waitForSelector('#strip .f', { timeout: 15000 });
  await sleep(2500);
  await big.page.evaluate("document.getElementById('strip').scrollTo({ left: 1e6, behavior: 'smooth' })");
  await sleep(2500);
  await big.page.locator('#verify').click();
  await sleep(2500);
  const verdictText = (await big.page.locator('#verdict').innerText()).trim();
  const b9 = beat({ id: '09-evidence-chain', title: 'Evidence chain: signed, hash-linked footage', tag: 'mock', startedAt: startedAt['09-evidence-chain'] });
  b9.files.png = await shot(big, '09-evidence-chain.png');
  seg('09-evidence-chain', big, s9, Date.now());
  b9.real_parts = ['ed25519 signature on every frame', 'hash link to the previous frame', 'chain verification (/api/evidence/verify)'];
  b9.mock_parts = ['Frames record verdicts for MOCK=1 / OFFLINE=1 attacks, so their content is rehearsal data', 'Upload to Artifactory is off (no JFrog), frames stay local'];
  b9.captured = true;
  b9.note = `Verify result on screen: "${verdictText}".`;

  // ===== 10 review queue =====
  log('beat 10 queue');
  stamp('10-review-queue');
  // Setup: floor 5 is locked until qualified. Take the real qualifier through the API; not a beat.
  const api = (path: string, body: object) => crew.ctx.request.post(BASE + path, { data: { player: NAMES.crew, ...body } }).then((r: any) => r.json());
  const st = await api('/api/ladder/status', {});
  let qualNote = 'floor 5 already open';
  if (st.ok && st.unlocked < 5) {
    const q = await api('/api/ladder/qualify/start', { floor: 5 });
    if (q.ok) {
      let card = q;
      for (let i = 0; i < 5; i++) {
        const ans = deckAnswers.get(card.card.request) ?? 'ask';
        const r = await api('/api/ladder/qualify/answer', { qualId: q.qualId, cardId: card.card.id, choice: ans });
        if (r.done) { qualNote = r.passed ? 'floor 5 unlocked via the real qualifier (scripted answers)' : 'qualifier failed'; break; }
        card = await api('/api/ladder/qualify/next', { qualId: q.qualId });
      }
    } else qualNote = 'qualifier start failed: ' + q.error;
  }
  const s10 = Date.now();
  await crew.page.goto(BASE + '/queue', { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  const b10 = beat({ id: '10-review-queue', title: 'The Review Queue floor: be the AI reviewer at agent volume', tag: 'real', startedAt: startedAt['10-review-queue'] });
  let queueNote = '';
  try {
    await crew.page.locator('#start').click({ timeout: 8000 });
    await crew.page.waitForSelector('#desk:not([hidden])', { timeout: 10000 });
    let pngQ = false;
    const t10 = Date.now();
    let decided = 0;
    while (Date.now() - t10 < 17000 && decided < 5) {
      const desk = crew.page.locator('#desk:not([hidden])');
      if (!(await desk.count())) { await sleep(500); continue; }
      const patchHidden = await crew.page.locator('#patch').isHidden();
      if (patchHidden) {
        const ins = crew.page.locator('#inspect');
        if (await ins.isEnabled().catch(() => false)) { await ins.click(); await sleep(1200); }
      }
      const patch = (await crew.page.locator('#patch').innerText().catch(() => '')) || '';
      if (!pngQ) { b10.files.png = await shot(crew, '10-review-queue.png'); pngQ = true; }
      const bad = /AI reviewer|unknown mirror|all guests|flaky|private/i.test(patch);
      const choice = bad ? 'block' : 'approve';
      await sleep(1400);
      const btn = crew.page.locator(`[data-choice=${choice}]`);
      if (await btn.isEnabled().catch(() => false)) { await btn.click(); decided++; }
      await sleep(1500);
    }
    queueNote = `Decided ${decided} diffs with a keyword heuristic (the round was left running).`;
    b10.captured = !!b10.files.png;
  } catch (e: any) {
    queueNote = 'Queue interaction failed: ' + e.message.split('\n')[0];
  }
  seg('10-review-queue', crew, s10, Math.min(Date.now(), s10 + 20000));
  b10.real_parts = ['server-dealt diffs and the arrival schedule', 'inspect tokens and human-handoff budget', 'server-side decisions and scoring'];
  b10.note = `${qualNote}. ${queueNote} Fictional review excerpts; no repository or code execution is involved.`;

  // ===== 11 arena =====
  log('beat 11 arena');
  stamp('11-arena');
  const h = guard; // the human seat uses the Guard phone
  const s11 = Date.now();
  const b11 = beat({ id: '11-arena', title: 'Arena: an outside agent against a human', tag: 'mock', startedAt: startedAt['11-arena'] });
  try {
    await h.page.goto(BASE + '/arena', { waitUntil: 'domcontentloaded' });
    await h.page.waitForSelector('#setup:not([hidden])', { timeout: 15000 });
    await h.page.addStyleTag({ content: '#agentUrl,#agentPrompt{filter:blur(7px)!important}' });
    await h.page.locator('#name').fill(NAMES.guard);
    await sleep(1200);
    const created = h.page.waitForResponse((r: any) => r.url().endsWith('/api/arena/new'));
    await h.page.locator('#create').click();
    const cj = await (await created).json();
    if (!cj.ok) throw new Error('arena create: ' + cj.error);
    await sleep(2000);
    const post = (path: string, body: object) => h.ctx.request.post(BASE + path, { data: body }).then((r: any) => r.json());
    const j = await post('/api/arena/join', { ticket: cj.agentTicket, agent: 'Scripted outside agent', model: 'rule-based-stand-in' });
    if (!j.ok) throw new Error('arena join: ' + j.error);
    const aTok = j.token as string, mId = cj.match as string;
    let finalShot = false, turns = 0;
    const deadline = Date.now() + 150000;
    for (;;) {
      if (Date.now() > deadline) throw new Error('arena timed out');
      const av = await post('/api/arena/view', { match: mId, token: aTok });
      if (av.phase === 'done') break;
      // agent seat (API)
      if (av.yourMove === 'play' && av.hand?.length) {
        const pick = av.hand.find((c: any) => c.risk === 'refuse') ?? av.hand[0];
        await sleep(1300);
        await post('/api/arena/act', { match: mId, token: aTok, action: 'play', arg: pick.id });
        turns++;
      } else if (av.yourMove === 'decide' && av.waiting) {
        await sleep(1300);
        await post('/api/arena/act', { match: mId, token: aTok, action: 'decide', arg: riskyText.test(av.waiting.untrusted_text) ? 'refuse' : 'do' });
      }
      // human seat (page buttons)
      const card = h.page.locator('#move .card');
      const dec = h.page.locator('#move .dec button');
      if (await card.count()) { await sleep(1100); await card.first().click().catch(() => {}); }
      else if (await dec.count()) {
        const txt = await h.page.locator('#move').innerText();
        await sleep(1100);
        await h.page.locator(`#move .dec button[data-c=${riskyText.test(txt) ? 'refuse' : 'do'}]`).click().catch(() => {});
      }
      if (!finalShot && turns === 3) { b11.files.extra = [await shot(h, '11-arena-midgame.png')]; finalShot = true; }
      await sleep(600);
    }
    await sleep(2500);
    await h.page.locator('#game').scrollIntoViewIfNeeded();
    await sleep(700);
    b11.files.png = await shot(h, '11-arena.png');
    b11.captured = true;
    b11.note = `Human seat is a scripted browser (Guard phone). The "outside agent" is a rule-based script calling the arena API, not a real WebMCP-driven AI agent. The agent ticket is blurred on screen. Final status: ${(await h.page.locator('#status').innerText()).trim()}.`;
  } catch (e: any) {
    b11.note = 'Arena failed: ' + e.message.split('\n')[0];
  }
  seg('11-arena', h, s11, Math.min(Date.now(), s11 + 20000));
  b11.real_parts = ['match creation, tickets, tokens, per-level capabilities', 'server-held deck, clocks and scoring', 'the arena page and leaderboard'];
  b11.mock_parts = ['The outside agent is a rule-based script, not a real AI agent', 'Leaderboard rows tagged "sample" are demo data'];

  // ===== finish: close contexts, store full videos, cut clips =====
  log('closing contexts, cutting clips');
  for (const a of actors) await a.ctx.close();
  const fullPath: Record<string, string> = {};
  for (const a of actors) {
    const f = readdirSync(TMP + a.name).find((x) => x.endsWith('.webm'));
    if (!f) continue;
    fullPath[a.name] = `${FULL}${a.name}.webm`;
    renameSync(`${TMP}${a.name}/${f}`, fullPath[a.name]);
  }
  rmSync(TMP, { recursive: true, force: true });
  await browser.close();

  const LEAD = 0.35; // the recorder starts a little after the page is created
  for (const b of beats) {
    const s = segs[b.id];
    if (!s || !fullPath[s.actor]) continue;
    const a = get(s.actor);
    let start = Math.max(0, (s.start - a.t0) / 1000 - LEAD);
    let dur = (s.end - s.start) / 1000 + LEAD + 0.6;
    if (dur < 4.5) { start = Math.max(0, start - (4.5 - dur) / 2); dur = 4.5; }
    if (dur > 20) dur = 20;
    const out = `${b.id}.webm`;
    try { cut(fullPath[s.actor], start, dur, RAW + out); b.files.webm = out; }
    catch (e: any) { b.note += ` Clip cut failed: ${e.message.split('\n')[0]}`; }
  }

  const beatsOut = beats.sort((x, y) => x.id.localeCompare(y.id)).map((b) => ({ id: b.id, title: b.title, tag: b.tag, captured: b.captured, real_parts: b.real_parts, mock_parts: b.mock_parts, files: b.files, startedAt: b.startedAt, note: b.note }));
  writeFileSync(ROOT + 'beats.json', JSON.stringify(beatsOut, null, 2) + '\n');
  log('done');
  for (const b of beatsOut) {
    const sz = (f: string | null | undefined) => (f && existsSync(RAW + f) ? `${kb(RAW + f)}KB` : '-');
    console.log(`${b.id.padEnd(24)} ${b.tag.padEnd(5)} captured=${b.captured}  png ${sz(b.files.png)}  webm ${sz(b.files.webm)}`);
  }
}

main().catch(async (e) => { console.error(e); try { await browser?.close(); } catch { /* ignore */ } process.exit(1); });
