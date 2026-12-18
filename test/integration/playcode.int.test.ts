// Boots the server with a crew code and checks that phones must enter it before they can play.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const PORT = 19000 + Math.floor(Math.random() * 1000);
const BASE = `http://127.0.0.1:${PORT}`;
const KEY = 'int-test-key';
let srv: ChildProcess;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const call = async (path: string, body?: unknown, headers: Record<string, string> = {}) => {
  const res = await fetch(BASE + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, cookie: res.headers.get('set-cookie') ?? '', body: await res.json().catch(() => null) };
};

before(async () => {
  srv = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(PORT), PUBLIC_URL: BASE, MOCK: '1', ANTHROPIC_API_KEY: '', ADMIN_KEY: KEY, PLAY_CODE: 'jfrog-play', CHECK_PACE_MS: '0', NTFY_TOPIC: '', JFROG_URL: '', JFROG_TOKEN: '', ELEVENLABS_API_KEY: '', ELEVEN_API_KEY: '', XI_API_KEY: '' },
    stdio: 'ignore',
  });
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(BASE + '/api/state')).ok) return; } catch {}
    await sleep(150);
  }
  throw new Error('server did not start');
});
after(() => srv?.kill());

test('phones need the crew code; the cookie it sets lets them play', async () => {
  assert.deepEqual((await call('/api/play-code')).body, { required: true, ok: false });
  const blocked = await call('/api/attack', { player: 'Gate Test', pack: 'easy-prompt' });
  assert.equal(blocked.status, 401);
  assert.equal(blocked.body.needCode, true);
  assert.equal((await call('/api/agent/start', { player: 'Gate Test' })).status, 401);

  const wrong = await call('/api/play-code', { code: 'jfrog' });
  assert.equal(wrong.status, 403);
  assert.equal(wrong.cookie, '');

  const right = await call('/api/play-code', { code: ' JFrog-Play ' });
  assert.equal(right.status, 200);
  assert.match(right.cookie, /^hc=[0-9a-f]{32};.*HttpOnly/);
  assert.ok(!right.cookie.includes('jfrog-play'), 'the cookie never holds the code itself');
  const cookie = right.cookie.split(';')[0];

  assert.deepEqual((await call('/api/play-code', undefined, { cookie })).body, { required: true, ok: true });
  assert.equal((await call('/api/attack', { player: 'Gate Test', pack: 'easy-prompt' }, { cookie })).body.ok, true);
  assert.equal((await call('/api/agent/start', { player: 'Gate Test' }, { cookie })).body.ok, true);
});

test('the presenter key works without the crew code, and the big screen stays open', async () => {
  assert.equal((await call('/api/agent/start', { player: 'Presenter' }, { 'x-admin-key': KEY })).status, 200);
  assert.equal((await call('/api/state')).status, 200);
});
