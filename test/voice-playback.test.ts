import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { board } from './board-harness.js';

function audio() {
  const requests: string[] = [], sources: any[] = [], events: string[] = [];
  const listeners = new Map<string, Function>();
  const master = { gain: { value: 1 }, connect() {} };
  let respond!: (r: Response) => void;
  const response = new Promise<Response>(resolve => { respond = resolve; });
  const context: any = {
    addEventListener: (k: string, fn: Function) => listeners.set(k, fn),
    dispatchEvent: (e: Event) => events.push(e.type), CustomEvent,
    performance: { now: () => 1000 },
    fetch: (url: string) => {
      requests.push(url);
      return url === '/static/oz-leader.mp3' ? response : Promise.resolve(new Response(null, { status: 404 }));
    },
    speechSynthesis: { speak: () => assert.fail('no speech synthesis') },
    AudioContext: class {
      state = 'running';
      createGain() { return master; }
      async decodeAudioData(bytes: ArrayBuffer) {
        if (!bytes.byteLength) throw Error('corrupt');
        return { duration: 1 };
      }
      createBufferSource() {
        return { stopped: false, connect() {}, start() { sources.push(this); }, stop() { this.stopped = true; } };
      }
    },
  };
  context.window = context;
  runInNewContext(readFileSync('public/sfx.js', 'utf8'), context);
  const fx = context.FX;
  fx.enable();
  const load = async (r = new Response('audio')) => { respond(r); await new Promise(resolve => setImmediate(resolve)); };
  return { fx, sources, requests, events, context, master, load, send: (name: string) => listeners.get(name)!() };
}

test('missing, corrupt and late audio stay silent without a speech fallback', async () => {
  for (const r of [new Response(null, { status: 404 }), new Response('')]) {
    const a = audio();
    await a.load(r);
    assert.equal(a.fx.say('LEADER'), false);
  }
  const a = audio();
  assert.equal(a.fx.say('LEADER'), false);
  await a.load();
  assert.equal(a.fx.say('LEADER', 499), false);
  assert.equal(a.fx.say('Oz approve'), false);
  assert.equal(a.sources.length, 0);
  assert.ok(!a.requests.some(url => url.includes('/voice/')));
});

test('one active source, late callbacks ignored, both mutes and jingle interrupt', async () => {
  const a = audio();
  await a.load();
  assert.ok(a.fx.say('LEADER'));
  const stale = a.sources[0].onended;
  a.fx.say('LEADER');
  assert.ok(a.sources[0].stopped);
  stale();
  assert.equal(a.events.at(-1), 'oz-speaking');
  a.send('jingle-start');
  assert.ok(a.sources[1].stopped);
  assert.equal(a.fx.say('LEADER'), false);
  a.send('jingle-end');
  assert.ok(a.fx.say('LEADER'));
  a.fx.mute(true);
  assert.ok(a.sources[2].stopped);
  assert.equal(a.master.gain.value, 0);
  assert.equal(a.fx.say('LEADER'), false);
  a.fx.mute(false);
  a.context.__voiceOff = true;
  assert.equal(a.fx.say('LEADER'), false);
  assert.ok(a.master.gain.value > 0);
});

test('optional preview needs a completed listen and explicit acceptance', async () => {
  const a = audio();
  const review = await a.fx.reviewLeader(new ArrayBuffer(4));
  assert.equal(review.accept(), false);
  review.listen(() => {});
  a.fx.stopVoice();
  assert.equal(review.accept(), false);
  review.listen(() => {});
  a.sources.at(-1).onended();
  assert.equal(a.fx.say('LEADER'), false);
  assert.ok(review.accept());
  assert.ok(a.fx.say('LEADER'));
});

test('captions survive mute, reset and reconnect cancel narration', async () => {
  const b = board();
  let stops = 0;
  b.context.FX.stopVoice = () => stops++;
  b.event({ type: 'oz', kind: 'LEADER', text: 'A player made the leaderboard.' });
  await b.key('M', { shiftKey: true });
  assert.equal(b.node('bubble').textContent, 'A player made the leaderboard.');
  const before = stops;
  b.stream.onerror();
  b.stream.onopen();
  b.event({ type: 'reset' });
  assert.equal(stops, before + 3);
});

test('an approved clip announces itself and ozReady follows it', async () => {
  const a = audio();
  assert.equal(a.fx.ozReady, false);
  await a.load(new Response(null, { status: 404 }));
  assert.equal(a.fx.ozReady, false);
  assert.ok(!a.events.includes('oz-audio'));
  const b = audio();
  await b.load();
  assert.equal(b.fx.ozReady, true);
  assert.ok(b.events.includes('oz-audio'));
});
