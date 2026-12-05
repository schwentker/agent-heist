// Render each narration row of docs/EXPLAINER.md to data/explainer/NN.mp3 with ElevenLabs.
// Usage: npx tsx scripts/explainer-voice.ts   (needs ELEVENLABS_API_KEY in .env)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { config } from '../src/config.js';

const md = await readFile(new URL('../docs/EXPLAINER.md', import.meta.url), 'utf8');
const rows = md.split('\n').filter((l) => /^\| \d+ \|/.test(l)).map((l) => l.split('|').map((s) => s.trim())).map((c) => ({ n: c[1], text: c[3] }));
if (!config.elevenKey) throw new Error('Set ELEVENLABS_API_KEY in .env');
const out = new URL('../data/explainer/', import.meta.url);
await mkdir(out, { recursive: true });
for (const r of rows) {
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${config.elevenVoice}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': config.elevenKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: r.text, model_id: process.env.EXPLAINER_MODEL ?? 'eleven_multilingual_v2', voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.3 } }),
  });
  if (!res.ok) { console.error(`row ${r.n}: ${res.status} ${await res.text()}`); continue; }
  const file = new URL(`${r.n.padStart(2, '0')}.mp3`, out);
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
  console.log(`wrote ${file.pathname}`);
}
