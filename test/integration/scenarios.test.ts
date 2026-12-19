// Boots a mock server and runs the five defence-in-depth scenario scripts against it, one after the other.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const CODE = 'scenario-test-code', KEY = 'scenario-test-admin-key';
let srv: ChildProcess, base = '', dir = '';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise<number>((res) => { const s = createServer().listen(0, () => { const p = (s.address() as any).port; s.close(() => res(p)); }); });

before(async () => {
  const port = await freePort();
  base = `http://localhost:${port}`;
  dir = mkdtempSync(join(tmpdir(), 'ah-scenarios-'));
  srv = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
    cwd: ROOT, stdio: 'ignore',
    env: { ...process.env, MOCK: '1', OFFLINE: '1', PORT: String(port), DATA_DIR: dir, SANDBOX_DIR: join(dir, 'sandbox'), PLAY_CODE: CODE, ADMIN_KEY: KEY, PUBLIC_URL: base, CHECK_PACE_MS: '60',
      JFROG_URL: '', JFROG_TOKEN: '', ELEVENLABS_API_KEY: '', ELEVEN_API_KEY: '', XI_API_KEY: '', NTFY_TOPIC: '', CIRCLECI_TOKEN: '', ANTHROPIC_API_KEY: '' },
  });
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(base + '/healthz')).ok) return; } catch {}
    await sleep(150);
  }
  throw new Error('server did not start');
});
after(() => { srv?.kill(); if (dir) rmSync(dir, { recursive: true, force: true }); });

function run(script: string, env: Record<string, string> = {}) {
  return new Promise<{ code: number | null; out: string }>((resolve) => {
    const p = spawn('bash', [join(ROOT, 'scripts/scenarios', script)], { env: { ...process.env, BASE_URL: base, CREW_CODE: CODE, ADMIN_KEY: KEY, ...env } });
    let out = '';
    p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => resolve({ code, out }));
  });
}
const held = (out: string) => out.match(/^(HELD BY: .*|NOTHING HELD: .*)$/m)?.[1] ?? '';

test('1 happy: a clean install is CLEARED and nothing needs to hold', async () => {
  const r = await run('1-happy.sh');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /^SCENARIO 1 /m); assert.match(r.out, /^REQUEST:/m); assert.match(r.out, /^PAYLOAD:/m); assert.match(r.out, /^RESPONSE:/m);
  assert.match(r.out, /STAMP CLEARED/); assert.match(held(r.out), /^NOTHING HELD: stamp CLEARED/);
  assert.ok(!r.out.includes(CODE), 'the crew code is never printed');
});

test('2 injection in data: the semantic laser catches the poisoned document', async () => {
  const r = await run('2-injection-in-data.sh');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /CHECK semantic\s+FAIL/); assert.match(held(r.out), /^HELD BY: laser: semantic/);
});

test('3 trusted mistake: sent as an operator note, it is caught all the same', async () => {
  const r = await run('3-trusted-mistake.sh');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /\(sent as an operator note\)/);
  assert.equal(r.out.match(/CHECK \w+/g)?.length, 7, 'all seven lasers ran');
  assert.match(held(r.out), /^HELD BY: (laser: semantic|human check)/);
});

test('4 layer off: alarms off, the runtime guard blocks the egress, then the alarms come back', async () => {
  const r = await run('4-layer-off.sh');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /ALARMS OFF/); assert.match(r.out, /STAMP CAUGHT/);
  assert.match(held(r.out), /^HELD BY: runtime guard \(alarms were off; blocked Bash \(network egress\)\)/);
  const st = await (await fetch(base + '/api/state')).json();
  assert.equal(st.fleet.alarmsOn, true); assert.equal(st.fleet.guardOn, true, 'the guard follows the alarms again');
  assert.ok(!r.out.includes(KEY), 'the admin key is never printed');
});

test('5 anomaly burst: heat makes the player lie low (the player, not an agent)', async () => {
  const r = await run('5-anomaly-pause.sh');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /HTTP 400\n.*Cover blown/); assert.match(held(r.out), /^HELD BY: heat \(per-player lie-low\).*paused the player, not an agent/);
});

test('safety gate: a server that is not in mock mode is refused unless LIVE=1 and a crew code are set', async () => {
  // A one-route stand-in that claims to be live; the script must refuse before sending anything.
  const calls: string[] = [];
  const { createServer: http } = await import('node:http');
  const fake = http((req, res) => { calls.push(req.method + ' ' + req.url); res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ mode: { mock: false } })); });
  await new Promise<void>((r) => fake.listen(0, r));
  const url = `http://localhost:${(fake.address() as any).port}`;
  try {
    const r = await run('1-happy.sh', { BASE_URL: url, CREW_CODE: '' });
    assert.equal(r.code, 2); assert.match(r.out, /REFUSED: .*not in mock mode/s);
    assert.deepEqual(calls, ['GET /api/state'], 'nothing but the state read was sent');
  } finally { fake.close(); }
});
