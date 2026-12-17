import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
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
