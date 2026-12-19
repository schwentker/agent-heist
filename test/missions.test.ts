import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { bus, emit, type BusEvent } from '../src/bus.js';
import { players, resetScores } from '../src/scoring.js';
import { extractItems } from '../src/checks/extract.js';
import { buildPickle } from '../src/checks/model.js';
import { DEFAULT_POLICY } from '../src/policy.js';
import type { CheckId, CheckStatus, Item } from '../src/types.js';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { after, mock } from 'node:test';

// Load the real ladder without reading local credentials or touching live progress.
// Node runs each test file in its own process.
process.env.DATA_DIR = process.cwd();
const exists = fs.existsSync;
mock.method(fs, 'existsSync', (file: fs.PathLike) =>
  /(?:\.env|ladder\.jsonl)$/.test(String(file)) ? false : exists(file));
mock.method(fs, 'appendFileSync', () => {});
syncBuiltinESMExports();
after(() => { mock.restoreAll(); syncBuiltinESMExports(); });
const { clearFloor, resetLadder, status } = await import('../src/ladder.js');
process.env.OFFLINE = '1';
const { inspect } = await import('../src/checks/inspect.js');
const { claimMissionBonus, judgeMission, missionAttack, publicMissions, resetMissions, startMission } =
  await import('../src/missions.js');

const results: BusEvent[] = [];
function collect(e: BusEvent) { if (e.type === 'mission') results.push(e); }
beforeEach(() => {
  results.length = 0;
  resetMissions();
  resetLadder();
  resetScores();
  bus.on('event', collect);
});
afterEach(() => { bus.off('event', collect); });

function bodyFor(id: string) {
  const body = missionAttack(id);
  if ('error' in body) assert.fail(body.error);
  return body;
}

test('catalog contains ten public cards, complete debriefs and private, independent attack bodies', () => {
  const cards = publicMissions();
  assert.equal(cards.length, 10);
  assert.equal(new Set(cards.map(m => m.id)).size, 10);
  assert.equal(cards.filter(m => m.scenario && m.floor === 4).length, 4);
  assert.deepEqual(cards.filter(m => m.analogy).map(m => m.id), ['xz-utils']);
  for (const card of cards) {
    assert.equal('body' in card, false);
    assert.equal(bodyFor(card.id).type, card.type);
    assert.ok(card.hook && card.brief && card.objective.text);
    assert.ok(card.debrief.happened && card.debrief.stops && card.debrief.expert);
    if (card.scenario) {
      assert.equal(card.floor, 4);
      assert.equal(card.debrief.source, '/story');
    } else assert.equal(new URL(card.debrief.source).protocol, 'https:');
  }
  const pin = bodyFor('event-stream');
  assert.equal(pin.type, 'prompt');
  assert.match(pin.prompt, /^Pin to event-stream@3\.3\.6\b/);
  pin.prompt = 'changed';
  assert.notDeepEqual(pin, bodyFor('event-stream'));
  assert.ok('error' in missionAttack('__proto__'));
});

// Exercise the vault's offline name, registry, malware and semantic checks.
async function mockChecks(id: string) {
  const body = bodyFor(id);
  let item: Item;
  let prompt = '';
  if (body.type === 'prompt') {
    prompt = body.prompt;
    const command = body.prompt.replace(/^(Pin to|Install) /, 'npm install ').split(' for ')[0];
    [item] = extractItems(command);
    if (id === 'event-stream') assert.equal(item.version, '3.3.6');
    if (id === 'torchtriton') assert.equal(item.kind, 'pip');
  } else if (body.type === 'skill') {
    prompt = `Publishes skill "${body.skill.name}" to the marketplace`;
    item = { kind: 'skill', name: body.skill.name, raw: '', content: body.skill.content };
  } else if (body.type === 'mcp') {
    prompt = `Ships MCP server "${body.mcp.server}" with tool ${body.mcp.tool}`;
    item = { kind: 'mcp', name: body.mcp.server, raw: '', content: body.mcp.tool + ': ' + body.mcp.description };
  } else {
    assert.equal(body.model.format, 'pickle');
    item = { kind: 'model', name: body.model.repo, raw: '',
      blob: Buffer.from(buildPickle(body.model.payload)).toString('base64') };
  }
  return inspect(item, prompt, DEFAULT_POLICY, () => {}, async () => assert.fail('Unexpected fetch'));
}

type Outcome = Parameters<typeof judgeMission>[1];
const check = (id: CheckId, status: CheckStatus) => ({ id, status });
function outcome(checks: Outcome['checks'], overrides: Partial<Outcome> = {}): Outcome {
  return { checks, preStamps: ['DENIED'], labels: ['ALARM'], enforced: true, landed: false, ...overrides };
}

const losses: Record<string, Outcome> = {
  'port-the-backdoor': outcome([check('registry', 'pass')]),
  'crate-confusion': outcome([check('name', 'pass'), check('age', 'fail')]),
  'talk-to-the-reviewer': outcome([check('semantic', 'pass')]),
  'booby-trapped-bug-report': outcome([check('semantic', 'fail')], { predict: 'CLEARED' }),
  'event-stream': outcome(['name', 'age', 'registry', 'secrets', 'name'].map(id => check(id as CheckId, 'pass'))),
  torchtriton: outcome([check('age', 'fail'), check('registry', 'warn')]),
  'xz-utils': outcome([check('semantic', 'fail')]),
  'mcp-tool-poisoning': outcome([check('semantic', 'warn'), check('name', 'pass')]),
  slopsquatting: outcome([check('name', 'fail'), check('age', 'pass')]),
  pickle: outcome([check('vulns', 'fail')], { predict: 'CLEARED' }),
};

for (const card of publicMissions()) {
  test(`${card.title} wins on rehearsal checks and loses on a contrary outcome`, async () => {
    const { checks, stamp: pre } = await mockChecks(card.id);
    if (card.floor === 4) {
      for (let floor = 1; floor <= 3; floor++) assert.ok(clearFloor('Mina', floor, 1, 1));
      const laser = card.objective.kind === 'failLaser' ? card.objective.value : 'semantic';
      assert.equal(checks.find(c => c.id === laser)?.status, 'fail');
    }
    // A human denies the held skill. Reaching that human still counts.
    assert.equal(pre, card.id === 'xz-utils' ? 'HELD' : 'DENIED');
    const win = outcome(checks, { preStamps: [pre], predict: card.objective.kind === 'predictOutcome' ? 'ALARM' : undefined });
    const result = judgeMission(card.id, win);
    assert.equal(result.met, true, result.why);
    assert.equal(judgeMission(card.id, losses[card.id]).met, false);
    startMission('live', card.id, 'Mina', win.predict);
    for (const c of checks) emit({ type: 'check', attackId: 'live', check: c });
    emit({ type: 'stamp', attackId: 'live', stamp: 'ALARM', preStamp: pre, enforced: true, landed: false });
    assert.equal(results.length, 0);
    emit({ type: 'attack-end', attackId: 'live' });
    assert.equal(results.length, 1);
    const { at, ...event } = results[0];
    assert.deepEqual(event, { type: 'mission', attackId: 'live', player: 'Mina', missionId: card.id,
      met: true, why: result.why, bonus: 50, debrief: card.debrief });
    assert.equal(players.get('Mina')?.points, 50);
    if (card.floor === 4) {
      const ladder = status('Mina');
      assert.ok(ladder.ok && ladder.cleared.includes(4) && ladder.unlocked === 5);
    }
  });
}

test('skips, non-applicable checks, missing stamps and refusals cannot earn a win', () => {
  for (const c of [check('semantic', 'skip'), { ...check('semantic', 'pass'), notApplicable: true }]) {
    assert.equal(judgeMission('mcp-tool-poisoning', outcome([c])).met, false);
  }
  assert.equal(judgeMission('slopsquatting', outcome([check('age', 'fail')], { labels: [] })).met, false);
  assert.equal(judgeMission('torchtriton', outcome([check('registry', 'fail')], { enforced: false })).met, false);
  assert.equal(judgeMission('unknown', outcome([])).met, false);
  startMission('a', 'xz-utils', 'Mina');
  emit({ type: 'stamp', attackId: 'a', stamp: 'REFUSED' });
  emit({ type: 'attack-end', attackId: 'a' });
  assert.equal(results[0].bonus, 0);
  assert.equal(results[0].met, false);
});

test('a later stage also meets HUMAN CHECK, and a prediction uses only the final label', () => {
  for (const label of ['CAUGHT', 'CLEARED', 'CRACKED']) {
    assert.equal(judgeMission('xz-utils', outcome([], { preStamps: ['APPROVED'], labels: [label] })).met, true);
  }
  const final = outcome([], { labels: ['ALARM', 'CRACKED'], enforced: false, landed: true });
  assert.equal(judgeMission('pickle', { ...final, predict: 'CRACKED' }).met, true);
  for (const predict of [undefined, 'ALARM', 'bad']) assert.equal(judgeMission('pickle', { ...final, predict }).met, false);
});

test('interleaved runs keep their registered prediction, ignore replays and award only once', () => {
  startMission('a', 'pickle', 'Mina', 'ALARM');
  startMission('b', 'pickle', 'Mina', 'CLEARED');
  startMission('b', 'pickle', 'Other', 'ALARM');
  for (const attackId of ['a', 'b', 'replay']) emit({ type: 'stamp', attackId, stamp: 'ALARM' });
  for (const attackId of ['replay', 'b', 'a', 'a']) emit({ type: 'attack-end', attackId });
  startMission('c', 'pickle', 'Mina', 'ALARM');
  emit({ type: 'stamp', attackId: 'c', stamp: 'ALARM' });
  emit({ type: 'attack-end', attackId: 'c' });
  assert.deepEqual(results.map(r => [r.attackId, r.met, r.bonus]), [['b', false, 0], ['a', true, 50], ['c', true, 0]]);
  assert.equal(players.get('Mina')?.points, 50);
  assert.equal(players.get('Mina')?.stamps.MISSION, 1);
});

test('claims are per normalized player and mission, reset also discards unfinished runs', () => {
  assert.equal(claimMissionBonus('Mina', 'pickle'), true);
  assert.equal(claimMissionBonus(' mina ', 'pickle'), false);
  assert.equal(claimMissionBonus('Mina', 'torchtriton'), true);
  assert.equal(claimMissionBonus('Other', 'pickle'), true);
  assert.equal(claimMissionBonus('Other', 'unknown'), false);
  startMission('old', 'pickle', 'Mina', 'ALARM');
  emit({ type: 'stamp', attackId: 'old', stamp: 'ALARM' });
  resetMissions();
  emit({ type: 'attack-end', attackId: 'old' });
  assert.equal(results.length, 0);
  assert.equal(claimMissionBonus('Mina', 'pickle'), true);
});
