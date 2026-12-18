import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_AGENTS, defaultConfig, runSwarm } from '../src/swarm/run.js';
import { toolsFor } from '../src/swarm/tools.js';
import type { Driver } from '../src/swarm/types.js';

// Drives the model-backed path end to end with pi-ai's faux provider: real request/response plumbing,
// scripted answers, no network and no cost. pi-ai needs Node 22.19+.
const [major, minor] = process.versions.node.split('.').map(Number);
const skip = major < 22 || (major === 22 && minor < 19) ? 'pi-ai needs Node 22.19+' : false;

async function fauxCrew(budget: { calls: number; cost: number }) {
  const pi = await import('@earendil-works/pi-ai');
  const { Budget, LiveDriver } = await import('../src/swarm/live.js');
  const faux = pi.fauxProvider();
  const models = pi.createModels();
  models.setProvider(faux.provider);

  // A stand-in "model" that reads the fresh observation and the tools it was offered, like a real one would.
  const respond = (context: any) => {
    const names: string[] = context.tools.map((t: any) => t.name);
    const msgs = context.messages;
    const call = (name: string, args: Record<string, string>) => pi.fauxAssistantMessage([pi.fauxText(`calling ${name}`), pi.fauxToolCall(name, args)], { stopReason: 'toolUse' });
    if (msgs.at(-2)?.role === 'toolResult') return call('end_turn', { note: 'done' });
    const obs = JSON.parse(String(msgs.at(-1).content).split('\n').slice(1).join('\n'));
    const pick = (f: (a: any) => boolean) => obs.artifacts.find(f)?.id;
    let next: [string, Record<string, string>] | undefined;
    if (names.includes('build') && obs.backlog[0]) next = ['build', { work_item: obs.backlog[0].id }];
    if (names.includes('run_tests') && pick((a: any) => !a.latestTest)) next = ['run_tests', { artifact_id: pick((a: any) => !a.latestTest) }];
    if (names.includes('attest') && pick((a: any) => a.latestTest?.status === 'pass' && !a.attested)) next = ['attest', { artifact_id: pick((a: any) => a.latestTest?.status === 'pass' && !a.attested) }];
    if (names.includes('promote') && pick((a: any) => a.attested && !a.promoted)) next = ['promote', { artifact_id: pick((a: any) => a.attested && !a.promoted) }];
    return next ? call(...next) : pi.fauxAssistantMessage('Nothing to do this turn.');
  };
  faux.setResponses(Array.from({ length: 200 }, () => respond));

  const config = defaultConfig({ live: true, rounds: 2, faults: [], defectRate: 0, plantDefect: false, maxModelCalls: budget.calls, maxCostUsd: budget.cost });
  const b = new Budget(config.maxModelCalls, config.maxCostUsd);
  const drivers: Record<string, Driver> = Object.fromEntries(DEFAULT_AGENTS.map((a) => [a.name,
    new LiveDriver(a, { models, model: faux.getModel(), budget: b, crew: DEFAULT_AGENTS, callsPerTurn: config.callsPerTurn, sessionId: `t-${a.name}` }, toolsFor(a.role))]));
  return { config, drivers, faux };
}

test('live driver: a faux-model crew builds, tests, attests and promotes through the same gate', { skip }, async () => {
  const { config, drivers } = await fauxCrew({ calls: 200, cost: 1 });
  const { events, summary } = await runSwarm(config, { drivers, write: false });
  assert.equal(summary.stopped, 'completed');
  assert.ok(summary.usage.modelCalls >= 8);
  assert.ok(summary.usage.inputTokens > 0, 'usage comes back from pi-ai');
  assert.equal(summary.artifacts.built, 2);
  assert.ok(summary.gate.allow >= 1);
  assert.ok(events.some((e) => e.event === 'say' && e.agent === 'Bea'));
  assert.ok(events.every((e) => typeof e.at === 'string'), 'live traces carry wall-clock time');
  const obsSent = events.filter((e) => e.event === 'model_call').length;
  assert.equal(obsSent, summary.usage.modelCalls);
});

test('live driver: the run stops at the model-call cap', { skip }, async () => {
  const { config, drivers } = await fauxCrew({ calls: 3, cost: 1 });
  const { events, summary } = await runSwarm(config, { drivers, write: false });
  assert.equal(summary.stopped, 'budget');
  assert.equal(summary.usage.modelCalls, 3);
  assert.ok(events.some((e) => e.event === 'budget_exhausted'));
});
