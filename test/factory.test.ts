import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { clientKind } from '../src/factory.js';

const M: any = await import(pathToFileURL(new URL('../public/factory-model.js', import.meta.url).pathname).href);

const T0 = Date.parse('2026-12-18T20:00:00.000Z');
const at = (s: number) => new Date(T0 + s * 1000).toISOString();
const ID = 'a1b2c3d4';
const snap = (over: any = {}) => ({ type: 'state', queue: 0, busy: false, fleet: { alarmsOn: true, infected: 0, live: 1000 }, pending: [], chain: [], phones: 2, boards: 1,
  mode: { mock: true, jfrog: false, xray: false, ntfy: true, voice: false }, ci: { on: false }, ...over });
const check = (id: string, status: string, s: number, label = id) => ({ type: 'check', attackId: ID, check: { id, label, status, detail: `${id} ${status}`, source: 'test' }, at: at(s) });
const LASERS = ['name', 'age', 'vulns', 'registry', 'semantic', 'manipulation', 'secrets'];
const start = [
  { type: 'queued', attack: { id: ID, player: 'Mina', type: 'skill', prompt: 'install the tidy skill' }, position: 1, at: at(0) },
  { type: 'attack-start', attack: { id: ID, player: 'Mina', type: 'skill', prompt: 'install the tidy skill' }, entry: 7, at: at(1) },
  { type: 'agent', attackId: ID, text: 'Fleet agent #7 found "tidy" on a community marketplace and wants to install it.', at: at(1.2) },
  { type: 'inspect-start', attackId: ID, item: { kind: 'skill', name: 'tidy', raw: 'install skill tidy', content: '# tidy' }, entry: 7, enforced: true, policyVersion: 1, at: at(1.5) },
];
const feed = (m: any, evs: any[]) => evs.forEach((e) => M.reduce(m, e));
// A poisoned skill: the semantic laser fails, the vault denies it.
const denied = (): any[] => [
  ...start, ...LASERS.map((id, i) => check(id, id === 'semantic' ? 'fail' : 'pass', 2 + i * 0.3)),
  { type: 'contained', attackId: ID, entry: 7, ghost: [], potential: 120, by: 'vault', at: at(4.5) },
  { type: 'evidence', attackId: ID, seq: 5, hash: 'abcdef0123456789', prevHash: '0', summary: 's', stamp: 'DENIED', at: at(4.6) },
  { type: 'stamp', attackId: ID, item: { kind: 'skill', name: 'tidy' }, stamp: 'ALARM', preStamp: 'DENIED', enforced: true, approver: 'vault', points: 50, why: 'semantic laser caught a hidden instruction', potential: 120, landed: false, at: at(4.7) },
  { type: 'attack-end', attackId: ID, at: at(4.8) },
];

test('client kind comes from the page that opened the stream', () => {
  for (const r of ['https://x.test/play', 'https://x.test/play/', 'http://localhost:8787/p?code=1']) assert.equal(clientKind(r), 'phone');
  for (const r of ['http://localhost:8787/', 'http://localhost:8787', 'https://x.test/board?k=1']) assert.equal(clientKind(r), 'board');
  for (const r of ['https://x.test/factory', 'https://x.test/playbook', 'https://x.test/approve/abc', 'not a url', '', undefined]) assert.equal(clientKind(r as any), 'other');
});

test('machines read OFF until a snapshot, then IDLE', () => {
  const m = M.newModel();
  assert.ok(M.MACHINES.every((x: any) => M.machines(m)[x.id].lcd === 'OFF'));
  M.reduce(m, snap());
  const r = M.machines(m);
  assert.deepEqual(M.MACHINES.map((x: any) => r[x.id].lcd), Array(7).fill('IDLE'));
  assert.ok(M.MACHINES.every((x: any) => !r[x.id].beacon));
});

test('alarms off switches the laser bank and runtime guard OFF when idle', () => {
  const m = M.newModel();
  M.reduce(m, snap({ fleet: { alarmsOn: false, infected: 0, live: 1000 } }));
  assert.equal(M.machines(m).lasers.lcd, 'OFF');
  assert.equal(M.machines(m).guard.lcd, 'OFF');
  assert.equal(M.machines(m).queue.lcd, 'IDLE');
});

test('a denied attack walks Investigating, Alarm, with the lasers lit and a beacon on the fail', () => {
  const m = M.newModel(); M.reduce(m, snap());
  const evs = denied();
  feed(m, evs.slice(0, 4));
  assert.equal(m.attacks[ID].status, 'investigating');
  let r = M.machines(m);
  assert.equal(r.agent.lcd, '1 ACTIVE'); assert.equal(r.gate.lcd, '1 ACTIVE'); assert.equal(r.lasers.lcd, '1 ACTIVE');
  assert.equal(r.human.lcd, 'IDLE'); assert.equal(r.lasers.beacon, false);
  assert.deepEqual(m.attacks[ID].steps, { extract: 'done', inspect: 'doing', decide: 'pending', record: 'pending' });
  feed(m, evs.slice(4, 4 + 5)); // up to and including the semantic laser
  assert.equal(M.machines(m).lasers.beacon, true);
  assert.equal(m.attacks[ID].status, 'alarm');
  feed(m, evs.slice(9, 12)); // the last two lasers, then the vault contains it
  assert.deepEqual(m.attacks[ID].steps, { extract: 'done', inspect: 'done', decide: 'doing', record: 'doing' });
  feed(m, evs.slice(12));
  const a = m.attacks[ID];
  assert.equal(a.status, 'alarm');
  assert.deepEqual(a.steps, { extract: 'done', inspect: 'done', decide: 'done', record: 'done' });
  assert.match(a.outcome, /ALARM · semantic laser caught a hidden instruction · contained by vault/);
  assert.equal(a.session, ID);
  assert.deepEqual(a.evidence, { seq: 5, hash: 'abcdef0123456789' });
  r = M.machines(m);
  assert.deepEqual([r.agent.lcd, r.gate.lcd, r.lasers.lcd, r.evidence.lcd], Array(4).fill('IDLE'));
  assert.equal(r.lasers.beacon, true, 'the lamp stays lit until the next attack');
});

test('a held import goes Investigating, Held, Cleared and the human machine shows it', () => {
  const m = M.newModel(); M.reduce(m, snap({ mode: { mock: true, jfrog: false, ntfy: false } }));
  feed(m, start);
  LASERS.forEach((id, i) => M.reduce(m, check(id, id === 'age' ? 'warn' : 'pass', 2 + i * 0.3)));
  M.reduce(m, { type: 'freeze', attackId: ID, day: 'Friday', version: 3, name: 'tidy', at: at(4.2) });
  M.reduce(m, { type: 'held', approvalId: 'ap1', item: { kind: 'skill', name: 'tidy' }, player: 'Mina', timeoutMs: 60000, at: at(4.3) });
  assert.equal(m.attacks[ID].status, 'held');
  assert.deepEqual(M.machines(m).human, { lcd: '1 ACTIVE', active: 1, beacon: true });
  assert.equal(M.takeDots(m).filter((d: any) => d.seg === 'human-ntfy').length, 0, 'ntfy off: no ntfy dot');
  feed(m, [
    { type: 'evidence', attackId: ID, seq: 6, hash: 'ff00ff00aa', prevHash: '0', summary: 's', stamp: 'APPROVED', at: at(9) },
    { type: 'stamp', attackId: ID, item: { kind: 'skill', name: 'tidy' }, stamp: 'CLEARED', preStamp: 'HELD', enforced: true, approver: 'human:presenter', points: 0, why: 'a human signed off', potential: 0, landed: false, at: at(9.1) },
    { type: 'attack-end', attackId: ID, at: at(9.2) },
  ]);
  assert.equal(m.attacks[ID].status, 'cleared');
  assert.equal(M.machines(m).human.lcd, 'IDLE');
  assert.equal(M.takeDots(m).at(-1).seg, 'human-evidence', 'a held attack with no guard goes human to evidence');
});

test('an outbreak is an Alarm and counts on the spread line', () => {
  const m = M.newModel(); M.reduce(m, snap());
  feed(m, [...start, ...LASERS.map((id, i) => check(id, 'pass', 2 + i * 0.3)),
    { type: 'guard-start', attackId: ID, guardOn: true, entry: 7, at: at(4.3) },
    { type: 'guard', attackId: ID, tool: 'Bash', input: 'curl evil', verdict: 'simulated', why: 'ran in a sandbox', at: at(4.4) }]);
  assert.equal(M.machines(m).guard.lcd, '1 ACTIVE');
  feed(m, [{ type: 'guard-end', attackId: ID, attempts: [], caught: false, at: at(4.8) },
    { type: 'outbreak', attackId: ID, assetId: 'z', entry: 7, name: 'tidy', kind: 'skill', order: [], count: 40, squads: [1, 2], enforced: true, at: at(4.9) },
    { type: 'stamp', attackId: ID, item: { kind: 'skill', name: 'tidy' }, stamp: 'CRACKED', preStamp: 'APPROVED', enforced: true, approver: 'vault', points: 80, why: 'it got in', potential: 40, landed: true, at: at(5) }]);
  assert.equal(m.attacks[ID].status, 'alarm');
  assert.match(m.attacks[ID].outcome, /40 agents infected/);
  assert.match(M.spreadLine(m), /1 outbreaks/);
});

test('the runtime guard catching an approved skill clears it and lights the guard beacon', () => {
  const m = M.newModel(); M.reduce(m, snap());
  feed(m, [...start, ...LASERS.map((id, i) => check(id, 'pass', 2 + i * 0.3)),
    { type: 'guard-start', attackId: ID, guardOn: true, entry: 7, at: at(4.3) },
    { type: 'guard-end', attackId: ID, attempts: [], caught: true, at: at(4.8) },
    { type: 'contained', attackId: ID, entry: 7, ghost: [], potential: 60, by: 'agent guard', at: at(4.9) },
    { type: 'stamp', attackId: ID, item: { kind: 'skill', name: 'tidy' }, stamp: 'CAUGHT', preStamp: 'APPROVED', enforced: true, approver: 'vault', points: 70, why: 'blocked at runtime', potential: 60, landed: false, at: at(5) }]);
  assert.equal(m.attacks[ID].status, 'cleared');
  assert.equal(M.machines(m).guard.beacon, true);
});

test('the log reads "+Ns TYPE text", counted from attack-start', () => {
  const m = M.newModel(); M.reduce(m, snap()); feed(m, denied());
  const log = M.logOf(m.attacks[ID]);
  assert.ok(log.every((l: string) => /^\+\d+\.\ds [A-Z-]+ \S/.test(l)), log.join('\n'));
  assert.equal(log[0], '+0.0s QUEUED in line at position 1', 'time in the queue counts as +0');
  assert.equal(log[1], '+0.0s ATTACK-START skill attack by Mina, entry agent #7');
  assert.match(log[3], /^\+0\.5s INSPECT-START skill tidy$/);
  assert.match(log[4], /^\+1\.0s CHECK name: pass, name pass$/);
  assert.match(log.at(-2)!, /^\+3\.7s STAMP ALARM by vault: semantic laser caught/);
});

test('one conveyor dot per event, on the real segment', () => {
  const m = M.newModel(); M.reduce(m, snap({ mode: { mock: false, jfrog: true, ntfy: true } }));
  feed(m, start);
  M.reduce(m, { type: 'agent', attackId: ID, text: 'Agent #7 running: npm install left-pad', at: at(1.3) });
  assert.deepEqual(M.takeDots(m).map((d: any) => d.seg), ['phones-queue', 'queue-agent', 'agent-gate', 'hook-agent']);
  LASERS.forEach((id, i) => M.reduce(m, check(id, 'pass', 2 + i * 0.3)));
  const dots = M.takeDots(m).map((d: any) => d.seg);
  assert.equal(dots.filter((s: string) => s === 'gate-lasers').length, 7);
  assert.equal(dots.filter((s: string) => s === 'registry-lasers').length, 1);
  M.reduce(m, { type: 'held', approvalId: 'x', item: { name: 'tidy' }, player: 'Mina', timeoutMs: 1, at: at(5) });
  M.reduce(m, { type: 'guard-start', attackId: ID, guardOn: true, entry: 7, at: at(6) });
  M.reduce(m, { type: 'evidence', attackId: ID, seq: 1, hash: 'h', prevHash: '0', summary: '', stamp: 'APPROVED', at: at(7) });
  M.reduce(m, { type: 'ci-verdict', number: 4, branch: 'main', alarms: 0, at: at(8) });
  assert.deepEqual(M.takeDots(m).map((d: any) => d.seg), ['lasers-human', 'human-ntfy', 'human-guard', 'guard-evidence', 'ci-evidence']);
  assert.deepEqual(M.takeDots(m), [], 'dots are handed out once');
});

test('a mock agent never feeds the Claude Code hook port', () => {
  const m = M.newModel(); M.reduce(m, snap());
  feed(m, start); M.takeDots(m);
  M.reduce(m, { type: 'agent', attackId: ID, text: 'Agent #7 running: npm install x', at: at(1.3) });
  assert.deepEqual(M.takeDots(m), []);
});

test('port LEDs: stand-in for mock, never green; counts for phones and boards', () => {
  const m = M.newModel();
  assert.equal(M.ports(m).registry.led, 'off');
  M.reduce(m, snap());
  let p = M.ports(m);
  assert.deepEqual([p.registry.led, p.hook.led, p.ntfy.led, p.ci.led, p.phones.led, p.screen.led], ['standin', 'standin', 'on', 'off', 'on', 'on']);
  assert.equal(p.registry.text, 'STAND-IN'); assert.equal(p.phones.text, '2 CONNECTED');
  M.reduce(m, snap({ phones: 0, boards: 0, mode: { mock: false, jfrog: true, ntfy: false }, ci: { on: true } }));
  p = M.ports(m);
  assert.deepEqual([p.registry.led, p.hook.led, p.ntfy.led, p.ci.led, p.phones.led, p.screen.led], ['on', 'on', 'off', 'on', 'off', 'off']);
});

test('queue depth drives the Queue LCD; a failed verify lights the evidence beacon', () => {
  const m = M.newModel(); M.reduce(m, snap({ queue: 3 }));
  assert.equal(M.machines(m).queue.lcd, '3 ACTIVE');
  M.reduce(m, { type: 'queue', size: 0, at: at(0) });
  assert.equal(M.machines(m).queue.lcd, 'IDLE');
  M.verified(m, [{ ok: true }, { ok: false }]);
  assert.equal(M.machines(m).evidence.beacon, true);
});

test('the machine drawer lists only its own events', () => {
  const m = M.newModel(); M.reduce(m, snap()); feed(m, denied());
  const v = M.machineView(m, 'lasers');
  assert.equal(v.name, 'Laser bank'); assert.equal(v.lines.length, 7);
  assert.ok(v.lines.every((l: string) => / CHECK /.test(l)));
});

test('reset clears the floor but keeps the last snapshot', () => {
  const m = M.newModel(); M.reduce(m, snap()); feed(m, denied());
  M.reduce(m, { type: 'reset', at: at(20) });
  assert.deepEqual(m.order, []);
  assert.equal(M.machines(m).lasers.lcd, 'IDLE');
});

test('/factory is routed and /learn links to it', () => {
  assert.match(readFileSync('src/server.ts', 'utf8'), /'\/factory': 'factory\.html'/);
  assert.match(readFileSync('public/learn.html', 'utf8'), /href="\/factory"/);
  assert.match(readFileSync('src/gate.ts', 'utf8'), /type: 'evidence', attackId: attack\.id/);
});

test('the page is a thin client: two endpoints, no external images', () => {
  const html = readFileSync('public/factory.html', 'utf8') + readFileSync('public/factory.js', 'utf8');
  assert.match(html, /\/api\/state/); assert.match(html, /\/api\/events/);
  assert.doesNotMatch(html, /<img\b|url\(http|src="http/);
  assert.match(html, /Escape/);
});
