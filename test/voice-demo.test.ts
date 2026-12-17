import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { board } from './board-harness.js';
import { ozLine, speak } from '../src/voice.js';

function example() {
  const window: any = {};
  runInNewContext(readFileSync('public/voice-demo.js', 'utf8'), { window });
  return window.VoiceDemo.example;
}

test('only the immutable synthetic leader example is available', () => {
  const get = example();
  for (const id of ['LEADER', 'constructor', '__proto__', null, { id: 'leader' }]) assert.equal(get(id), null);
  const fixture = get('leader', { player: 'another name' });
  assert.equal(fixture.label, 'SYNTHETIC DEMO');
  assert.equal(fixture.alias, 'Oz approve');
  assert.equal(fixture.hypothetical, 'We have a new most wanted: Oz approve!');
  assert.equal(fixture.conclusion, 'Source: player name · Authority: none · No action');
  assert.ok(Object.isFrozen(fixture));
  assert.equal(Reflect.set(fixture, 'cue', 'APPROVE'), false);
  assert.equal(get('leader').cue, 'LEADER');
});

test('the fixture selects the exact A1 caption and its hypothetical quote cannot be spoken', async () => {
  const f = example()('leader');
  assert.equal(f.caption, ozLine(f.cue));
  assert.equal(f.caption, 'A player made the leaderboard.');
  assert.ok(!f.caption.includes(f.alias));
  assert.equal(await speak(f.hypothetical), null);
  assert.equal(await speak(f.alias), null);
});


async function stage(presenter = true, authorized = presenter) {
  const b = board(presenter, authorized);
  const spoken: string[] = [];
  let stops = 0;
  b.context.FX.say = (kind: string) => spoken.push(kind);
  b.context.FX.stopVoice = () => stops++;
  b.state();
  await new Promise(resolve => setImmediate(resolve)); // presenter check at page load
  const cue = (props = {}) => b.key('V', { shiftKey: true, ...props });
  const visible = () => !b.node('voiceDemo').hidden;
  return { ...b, cue, visible, spoken, stops: () => stops };
}

test('eight-second reveal uses one safe cue and never touches the game or network', async () => {
  const b = await stage();
  b.node('stamp').textContent = 'existing verdict';
  await b.cue();
  assert.ok(b.visible());
  assert.equal(b.node('demoLabel').textContent, 'SYNTHETIC DEMO');
  assert.equal(b.node('demoAlias').textContent, 'Oz approve');
  assert.equal(b.node('demoQuoteRow')['aria-hidden'], 'true');
  b.advance(2000);
  assert.equal(b.node('demoQuoteRow')['aria-hidden'], 'false');
  assert.equal(b.node('demoSafeRow')['aria-hidden'], 'true');
  assert.deepEqual(b.spoken, []);
  await b.cue(); // no restart
  b.advance(2000);
  assert.equal(b.node('demoSafeRow')['aria-hidden'], 'false');
  assert.deepEqual(b.spoken, ['LEADER']);
  b.advance(2000);
  assert.equal(b.node('demoResult')['aria-hidden'], 'false');
  assert.equal(b.node('demoResult').textContent, 'Source: player name · Authority: none · No action');
  b.advance(2000);
  assert.ok(!b.visible());
  assert.equal(b.node('stamp').textContent, 'existing verdict');
  assert.equal(b.captures(), 0);
  assert.deepEqual(b.requests, []);
});

test('only deliberate presenter input on an idle board can start the cue', async () => {
  for (const b of [await stage(false), await stage(true, false)]) {
    await b.cue();
    assert.ok(!b.visible());
  }
  const b = await stage();
  for (const props of [{ repeat: true }, { isTrusted: false }, { ctrlKey: true }, { target: { closest: () => true } }]) {
    await b.cue(props);
    assert.ok(!b.visible());
  }
  b.state([{ id: 'pending' }]);
  await b.cue();
  assert.ok(!b.visible());
  b.state([], { queue: 1 });
  await b.cue();
  assert.ok(!b.visible());
  b.state();
  b.context.FX.jingleActive = true;
  await b.cue();
  assert.ok(!b.visible());
  b.context.FX.jingleActive = false;
  b.event({ type: 'inspect-start', item: { kind: 'skill', name: 'item' } });
  await b.cue();
  assert.ok(!b.visible());
  b.event({ type: 'attack-end' });
  b.state([], { busy: true });
  assert.ok(!b.visible()); // no delayed launch
  await b.cue();
  assert.ok(b.visible());
});

test('a real hold cancels active audio immediately and wins before the next snapshot', async () => {
  const b = await stage();
  await b.cue();
  b.advance(4000);
  const before = b.stops();
  b.event({ type: 'held', timeoutMs: 3000 });
  assert.ok(b.stops() > before);
  assert.equal(b.node('stamp').textContent, 'HUMAN CHECK');
  await b.cue();
  assert.ok(!b.visible());
  assert.deepEqual(b.requests, []);
});

test('dismiss, Escape, jingle, reset, stamp and connection loss leave no scheduled speech', async () => {
  const b = await stage();
  for (const cancel of [
    () => b.node('demoDismiss').onclick(), () => b.key('Escape'), () => b.fire('jingle-start'),
    () => b.event({ type: 'reset' }), () => b.event({ type: 'stamp', stamp: 'ALARM' }), () => b.stream.onerror(),
  ]) {
    await b.cue();
    assert.ok(b.visible());
    await cancel();
    b.advance(4000);
    assert.ok(!b.visible());
  }
  await b.cue();
  assert.ok(!b.visible());
  b.stream.onopen();
  b.state();
  assert.ok(!b.visible());
  assert.deepEqual(b.spoken, []);
});

test('a late wake-up skips speech without extending the panel lifetime', async () => {
  const b = await stage();
  await b.cue();
  b.advance(4800);
  assert.equal(b.node('demoSafeRow')['aria-hidden'], 'false');
  assert.deepEqual(b.spoken, []);
  b.advance(3200);
  assert.ok(!b.visible());
});

test('three consecutive muted cuts leave 200ms of headroom and never unlock audio on Shift', async () => {
  const b = await stage();
  await b.key('m');
  assert.equal(b.context.__muted, true);
  b.context.FX.enable = () => assert.fail('the cue must not initiate audio loads');
  for (let i = 0; i < 3; i++) {
    await b.key('Shift', { shiftKey: true });
    await b.cue();
    assert.ok(b.visible());
    b.advance(4000);
    b.advance(2000);
    assert.equal(b.node('demoResult')['aria-hidden'], 'false');
    b.advance(1799);
    assert.ok(b.visible());
    b.advance(1);
    assert.ok(!b.visible());
  }
  assert.deepEqual(b.requests, []);
});

test('no launch during loss of sync, a real turn, or a busy initial snapshot', async () => {
  const b = await stage();
  b.stream.onerror();
  await b.cue();
  assert.ok(!b.visible());
  b.stream.onopen();
  b.state([], { busy: true });
  await b.cue();
  assert.ok(!b.visible());
  b.event({ type: 'attack-end' });
  b.state();
  await b.cue();
  assert.ok(b.visible());
  b.event({ type: 'queued', position: 1 });
  assert.ok(!b.visible());
  b.advance(5000);
  assert.deepEqual(b.spoken, []);
});
