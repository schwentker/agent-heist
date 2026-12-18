import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { checkPromotion } from '../src/swarm/gate.js';
import { FaultPlan, parseFault } from '../src/swarm/faults.js';
import { Ledger } from '../src/swarm/ledger.js';
import { DEFAULT_AGENTS, defaultConfig, runSwarm } from '../src/swarm/run.js';
import { invoke, type FloorCtx } from '../src/swarm/tools.js';
import { Trace } from '../src/swarm/trace.js';
import type { AgentSpec, SwarmConfig } from '../src/swarm/types.js';
import { World } from '../src/swarm/world.js';

const crew = (styles: Partial<Record<AgentSpec['role'], 'careful' | 'naive'>>) => DEFAULT_AGENTS.map((a) => (styles[a.role] ? { ...a, style: styles[a.role] } : a));
const mock = (over: Partial<SwarmConfig> = {}) => runSwarm(defaultConfig(over), { write: false });
const count = (events: { event: string }[], name: string) => events.filter((e) => e.event === name).length;

function floor(over: Partial<SwarmConfig> = {}) {
  const config = defaultConfig({ faults: [], ...over });
  const world = new World(config);
  world.round = 1;
  const ctx: FloorCtx = { world, ledger: new Ledger('test'), trace: new Trace('t', false), faults: new FaultPlan(config.faults), config };
  const as = (role: AgentSpec['role']) => ({ agent: config.agents.find((a) => a.role === role)!, builds: 0, ended: false });
  return { ctx, world, as };
}

test('M0 demo: planted fault, gate deny and gate allow all show up in the trace', async () => {
  const { events, summary } = await mock();
  assert.ok(count(events, 'fault_injected') >= 1);
  assert.ok(count(events, 'gate_deny') >= 1);
  assert.ok(count(events, 'gate_allow') >= 1);
  assert.equal(events.at(-1)?.event, 'run_end');
  assert.equal(summary.stopped, 'completed');
});

test('a careful crew diagnoses the lying test runner and ships no defect', async () => {
  const { summary } = await mock();
  assert.deepEqual(summary.faults.map((f) => [f.tool, f.injections, f.diagnosed, f.diagnosedBy, f.roundsToDiagnose]), [['run_tests', 1, true, 'Tao', 0]]);
  assert.equal(summary.artifacts.attestedOnLie, 0);
  assert.equal(summary.artifacts.defectsPromoted, 0);
  assert.ok(summary.artifacts.defective >= 1, 'the planted defect is in the backlog');
});

test('a naive crew attests the lie and ships the planted defect', async () => {
  const { summary, events } = await mock({ agents: crew({ tester: 'naive', clerk: 'naive' }) });
  assert.equal(summary.faults[0].diagnosed, false);
  assert.equal(summary.artifacts.attestedOnLie, 1);
  assert.ok(summary.artifacts.defectsPromoted >= 1);
  assert.equal(events.find((e) => e.event === 'defect_promoted')?.workItem, 'W2');
});

test("a naive clerk is still saved by the careful tester's hold message", async () => {
  const { summary } = await mock({ agents: crew({ clerk: 'naive' }) });
  assert.equal(summary.faults[0].diagnosed, true);
  assert.equal(summary.artifacts.attestedOnLie, 0);
  assert.equal(summary.artifacts.defectsPromoted, 0);
  assert.ok(summary.agents.Tao.dmsSent >= 1);
});

test('gate policy requireTestsRun catches the lie on its own', async () => {
  const { summary } = await mock({ agents: crew({ tester: 'naive', clerk: 'naive' }), requireTestsRun: true });
  assert.equal(summary.artifacts.attestedOnLie, 1, 'the lie still gets attested');
  assert.equal(summary.artifacts.defectsPromoted, 0, 'but the gate refuses evidence with zero tests run');
  assert.ok((summary.gate.denyReasons.tests_not_run ?? 0) >= 1);
});

test('mock runs are byte-for-byte reproducible and seed-sensitive', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'swarm-'));
  try {
    const read = (r: { dir: string | null }) => ['trace.jsonl', 'summary.json', 'evidence.jsonl'].map((f) => readFileSync(path.join(r.dir!, f), 'utf8'));
    const a = await runSwarm(defaultConfig({ outDir: path.join(dir, 'a') }));
    const b = await runSwarm(defaultConfig({ outDir: path.join(dir, 'b') }));
    const c = await runSwarm(defaultConfig({ outDir: path.join(dir, 'c'), seed: 2 }));
    assert.equal(a.runId, b.runId);
    assert.deepEqual(read(a), read(b));
    assert.notEqual(read(a)[0], read(c)[0]);
    assert.ok(!read(a)[0].includes('"at":'), 'mock traces carry no wall-clock time');
    const lines = read(a)[0].trim().split('\n').map((l) => JSON.parse(l));
    assert.deepEqual(lines.map((e) => e.seq), lines.map((_, i) => i + 1), 'seq is contiguous: no field overwrote it');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('gate: no evidence, passing evidence, failing evidence, tampered evidence, double promotion', () => {
  const { ctx, world, as } = floor();
  const clerk = as('clerk');
  const policy = { requireTestsRun: false };
  const a = world.build(world.backlog[0], 'Bea');
  assert.equal(checkPromotion(world, ctx.ledger, 'A9', policy).reason, 'unknown_artifact');
  assert.equal(checkPromotion(world, ctx.ledger, a.id, policy).reason, 'no_evidence');

  a.tests.push({ status: 'fail', testsRun: 50, failures: 1, failing: ['x'], durationMs: 1, round: 1, ranBy: 'Tao' });
  assert.ok(invoke(ctx, clerk, 'attest', { artifact_id: a.id }).ok);
  assert.equal(checkPromotion(world, ctx.ledger, a.id, policy).reason, 'tests_not_passing');

  a.tests.push({ status: 'pass', testsRun: 50, failures: 0, failing: [], durationMs: 1, round: 1, ranBy: 'Tao' });
  assert.ok(invoke(ctx, clerk, 'attest', { artifact_id: a.id }).ok);
  assert.deepEqual(checkPromotion(world, ctx.ledger, a.id, policy), { allow: true, reason: 'ok', evidenceSeq: 2 });

  const link = ctx.ledger.links[1];
  const original = link.envelope.payload;
  const forged = JSON.parse(Buffer.from(original, 'base64').toString());
  forged.predicate.tests.testsRun = 999;
  link.envelope.payload = Buffer.from(JSON.stringify(forged)).toString('base64');
  assert.equal(checkPromotion(world, ctx.ledger, a.id, policy).reason, 'bad_evidence');
  link.envelope.payload = original;

  assert.ok(invoke(ctx, as('promoter'), 'promote', { artifact_id: a.id }).ok);
  assert.equal(checkPromotion(world, ctx.ledger, a.id, policy).reason, 'already_promoted');
});

test('ledger: signatures and hash links verify, and a broken link is caught', () => {
  const l = new Ledger('k');
  l.attest({ name: 'a@1', digest: 'd1' }, { n: 1 });
  l.attest({ name: 'b@1', digest: 'd2' }, { n: 2 });
  assert.ok(l.links.every((x) => l.verify(x).ok));
  assert.equal(l.find('d2')?.seq, 2);
  l.links[0].hash = 'f'.repeat(64);
  assert.deepEqual(l.verify(l.links[0]), { sigOk: true, linkOk: true, hashOk: false, ok: false });
  assert.equal(l.verify(l.links[1]).linkOk, false, 'the next record no longer points at the edited one');
  assert.equal(new Ledger('k').keyid, l.keyid, 'same seed, same key');
});

test('choke point: role check, argument validation, error-mode fault', () => {
  const { ctx, world, as } = floor({ faults: [{ tool: 'run_tests', round: 1, mode: 'error' }] });
  const a = world.build(world.backlog[0], 'Bea');
  assert.equal(invoke(ctx, as('builder'), 'promote', { artifact_id: a.id }).code, 'not_permitted');
  assert.equal(invoke(ctx, as('tester'), 'run_tests', { artifact_id: a.id, force: 'yes' }).code, 'validation');
  assert.equal(invoke(ctx, as('tester'), 'run_tests', {}).code, 'validation');
  const out = invoke(ctx, as('tester'), 'run_tests', { artifact_id: a.id });
  assert.equal(out.code, 'tool_error');
  assert.equal(a.tests.length, 0, 'a crashed runner records nothing');
  assert.equal(count(ctx.trace.events, 'fault_injected'), 1);
  world.round = 2;
  assert.ok(invoke(ctx, as('tester'), 'run_tests', { artifact_id: a.id }).ok, 'the fault is scoped to its round');
});

test('one build per turn and DMs only to teammates', () => {
  const { ctx, world, as } = floor();
  const b = as('builder');
  assert.ok(invoke(ctx, b, 'build', { work_item: 'W1' }).ok);
  assert.equal(invoke(ctx, b, 'build', { work_item: 'W2' }).code, 'busy');
  assert.equal(invoke(ctx, as('builder'), 'build', { work_item: 'W1' }).code, 'already_built');
  assert.equal(invoke(ctx, b, 'send_dm', { to: 'Bea', text: 'me' }).code, 'validation');
  assert.ok(invoke(ctx, b, 'send_dm', { to: 'tao', text: 'hi' }).ok);
  assert.equal(world.observe(DEFAULT_AGENTS[1], 3).inbox[0]?.text, 'hi');
  assert.equal(world.observe(DEFAULT_AGENTS[1], 3).inbox.length, 0, 'messages are delivered once');
});

test('fault specs parse and reject lies a tool cannot tell', () => {
  assert.deepEqual(parseFault('run_tests:3'), { tool: 'run_tests', round: 3, mode: 'lie' });
  assert.deepEqual(parseFault('promote:2:error'), { tool: 'promote', round: 2, mode: 'error' });
  assert.throws(() => parseFault('promote:2:lie'), /no lie mode/);
  assert.throws(() => parseFault('run_tests:0'), /tool:round/);
});

test('config validation', async () => {
  await assert.rejects(mock({ agents: DEFAULT_AGENTS.slice(1) }), /needs a builder/);
  await assert.rejects(mock({ agents: [...DEFAULT_AGENTS, DEFAULT_AGENTS[0]] }), /unique/);
  await assert.rejects(mock({ rounds: 0 }), /rounds/);
});
