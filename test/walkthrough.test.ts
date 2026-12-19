import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PassThrough } from 'node:stream';
import { sendWalkFile, walkFile, walkManifest, WALK_DIR } from '../src/walkthrough.js';
// @ts-ignore: plain browser module
import { view, step, dwellMs, fromHash } from '../public/walkthrough-model.js';

const beat = (id: string, tag = 'mock') => ({ id, title: id, tag, caption: `${id} caption`, real_parts: [], mock_parts: [] });
function fixture(withAudio: boolean) {
  const root = mkdtempSync(join(tmpdir(), 'walk-'));
  mkdirSync(join(root, 'media')); mkdirSync(join(root, 'audio'));
  writeFileSync(join(root, 'beats.json'), JSON.stringify([beat('01-a', 'real'), beat('02-b'), beat('03-gap', 'gap')]));
  writeFileSync(join(root, 'media', '01-a.mp4'), Buffer.alloc(1000, 1)); writeFileSync(join(root, 'media', '01-a.jpg'), 'jpg');
  if (withAudio) writeFileSync(join(root, 'audio', '01-a.mp3'), 'mp3');
  return pathToFileURL(root + '/');
}

test('the /walkthrough route serves the page, and the page is linked from /learn and the lobby', () => {
  const server = readFileSync(new URL('../src/server.ts', import.meta.url), 'utf8');
  assert.match(server, /'\/walkthrough': 'walkthrough\.html'/);
  assert.match(server, /p === '\/api\/walkthrough'/);
  assert.match(readFileSync(new URL('../public/walkthrough.html', import.meta.url), 'utf8'), /\/api\/walkthrough/);
  assert.match(readFileSync(new URL('../public/learn.html', import.meta.url), 'utf8'), /href="\/walkthrough"/);
  assert.match(readFileSync(new URL('../public/play.html', import.meta.url), 'utf8'), /href="\/walkthrough"/);
});

test('missing narration falls back to captions; a dropped-in MP3 turns it on', async () => {
  const none = (await walkManifest(fixture(false))).beats;
  assert.equal(none[0].audio, null);
  assert.deepEqual(view(none[0]), { text: '01-a caption', mode: 'captions', media: 'clip', badge: 'Real' });
  const some = (await walkManifest(fixture(true))).beats;
  assert.equal(some[0].audio, '/walkthrough/audio/01-a.mp3');
  assert.equal(view(some[0]).mode, 'audio');
  assert.equal(view({ ...some[0], vo: 'Narration line.' }).text, 'Narration line.');
});

test('a beat with no footage says so, and every tag keeps its badge', async () => {
  const [, mock, gap] = (await walkManifest(fixture(false))).beats;
  assert.deepEqual([mock.still, mock.clip], [null, null]);
  assert.equal(view(mock).badge, 'Mock');
  assert.deepEqual([view(gap).media, view(gap).badge], ['none', 'Not captured']);
});

test('the shipped manifest is tagged, captioned, and every clip is under 2 MB', async () => {
  const { beats } = await walkManifest();
  assert.equal(beats.length, 11);
  for (const b of beats) {
    assert.ok(['real', 'mock', 'gap'].includes(b.tag), b.id);
    assert.ok(b.caption.length > 20, b.id);
    if (b.tag !== 'gap') assert.ok(b.clip && b.still, b.id);
    if (b.clip) assert.ok(readFileSync(new URL(b.clip.slice('/walkthrough/'.length), WALK_DIR)).length < 2_000_000, b.id);
  }
});

test('only media paths are served, never anything else in the folder', () => {
  assert.ok(walkFile('/walkthrough/media/01-lobby-qr.mp4'));
  for (const bad of ['/walkthrough/beats.json', '/walkthrough/raw/01-lobby-qr.webm', '/walkthrough/media/../CAPTURE.md', '/walkthrough/media/a.mp4.png', '/walkthrough/audio/.env'])
    assert.equal(walkFile(bad), null, bad);
});

function fakeRes() {
  const out = new PassThrough() as any; const chunks: Buffer[] = [];
  out.on('data', (c: Buffer) => chunks.push(c));
  out.writeHead = (status: number, headers: Record<string, unknown>) => { out.status = status; out.headers = headers; return out; };
  out.done = new Promise((r) => out.on('finish', r));
  out.body = () => Buffer.concat(chunks);
  return out;
}

test('clips honour Range requests so Safari will play them', async () => {
  const file = new URL('media/01-a.mp4', fixture(false));
  const part = fakeRes();
  assert.equal(await sendWalkFile({ method: 'GET', headers: { range: 'bytes=0-99' } } as any, part, file), true);
  await part.done;
  assert.equal(part.status, 206); assert.equal(part.headers['Content-Range'], 'bytes 0-99/1000'); assert.equal(part.body().length, 100);
  const whole = fakeRes();
  await sendWalkFile({ method: 'GET', headers: {} } as any, whole, file); await whole.done;
  assert.equal(whole.status, 200); assert.equal(whole.headers['Accept-Ranges'], 'bytes'); assert.equal(whole.body().length, 1000);
  const past = fakeRes();
  await sendWalkFile({ method: 'GET', headers: { range: 'bytes=5000-' } } as any, past, file);
  assert.equal(past.status, 416);
  assert.equal(await sendWalkFile({ method: 'GET', headers: {} } as any, fakeRes(), new URL('audio/missing.mp3', fixture(false))), false);
});

test('stepper helpers stay in range and deep links land on their step', () => {
  assert.equal(step(0, 11, -1), 0); assert.equal(step(10, 11, 1), 10); assert.equal(step(3, 11, 1), 4);
  const beats = [beat('01-a'), beat('02-b')];
  assert.equal(fromHash('#02-b', beats), 1); assert.equal(fromHash('#nope', beats), 0);
  assert.equal(dwellMs(beat('x')), 6000);
  assert.equal(dwellMs({ ...beat('x'), caption: 'word '.repeat(100) }), 15000);
});

test('narration: 1 to 3 sentences, 8 to 15 s spoken, and stand-in beats say so', async () => {
  const beats = JSON.parse(readFileSync(new URL('beats.json', WALK_DIR), 'utf8'));
  const manifest = JSON.parse(readFileSync(new URL('../tools/vo-manifest.json', import.meta.url), 'utf8'));
  assert.equal(manifest.lines.length, beats.length);
  beats.forEach((b: any, k: number) => {
    const sentences = b.vo.split(/(?<=[.!?])\s+/).filter(Boolean).length, words = b.vo.split(/\s+/).length;
    assert.ok(sentences >= 1 && sentences <= 3, `${b.id}: ${sentences} sentences`);
    assert.ok(words >= 20 && words <= 40, `${b.id}: ${words} words is outside 8 to 15 s`);
    if (b.tag !== 'real') assert.match(b.vo, /stand-in|rehearsal|simulated|a script|demo data|can't .* yet/i, b.id);
    assert.deepEqual([manifest.lines[k].beat, manifest.lines[k].text, manifest.lines[k].target], [b.id, b.vo, `walkthrough/audio/${b.id}.mp3`]);
  });
});
