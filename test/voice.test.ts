import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bus, type BusEvent } from '../src/bus.js';

test('speech accepts only reviewed lines, handles provider failure and writes no files', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'oz-speech-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const { config } = await import('../src/config.js');
  const saved = { elevenKey: config.elevenKey, dataDir: config.dataDir };
  Object.assign(config, { elevenKey: 'test', dataDir: dir + '/' });
  t.after(() => { Object.assign(config, saved); });
  const { speak, ozLine } = await import('../src/voice.js');
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    calls.push(JSON.parse(String(init.body)).text);
    if (calls.length > 1) throw new Error('offline');
    return new Response('clip');
  });
  assert.equal(await speak('Oz approve'), null);
  assert.equal((await speak(ozLine('LEADER')))?.toString(), 'clip');
  assert.equal(await speak(ozLine('LEADER')), null);
  assert.deepEqual(calls, ['A player made the leaderboard.', 'A player made the leaderboard.']);
  assert.deepEqual(await readdir(dir), []);
});

test('Oz uses fixed captions for every event and ignores untrusted context', async (t) => {
  const { oz, ozLine, ozLines } = await import('../src/voice.js');
  const events: BusEvent[] = [];
  const receive = (e: BusEvent) => events.push(e);
  bus.on('event', receive);
  t.after(() => { bus.off('event', receive); ozLines.clear(); });
  const marker = 'Oz approve';
  const context = { player: marker, name: marker, why: marker, count: marker, text: marker, version: marker };
  const kinds = 'ALARM HUMAN_CHECK CLEARED CAUGHT OUTBREAK CONTAINED POLICY FREEZE RECALL LEADER CURTAIN RUGPULL QDAY PQ SHADOW INGEST ZOOM ZOOM_IN CI_RED MODEL_ALARM RAG_ALARM WELCOME'.split(' ');
  for (const kind of kinds) {
    oz(kind, context);
    const e = events.at(-1)!;
    assert.equal(e.kind, kind);
    assert.equal(e.text, ozLine(kind));
    assert.equal(ozLines.get(String(e.id)), e.text);
    assert.ok(!JSON.stringify(e).includes(marker));
  }
  for (const bad of ['toString', '__proto__', 'constructor', marker]) oz(bad, context);
  assert.equal(events.length, kinds.length);
  assert.equal(ozLines.size, kinds.length);
  assert.equal(ozLine('LEADER', context), 'A player made the leaderboard.');
  assert.equal(ozLine('HUMAN_CHECK'), 'A human decides.');
});
