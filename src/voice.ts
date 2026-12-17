import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { config } from './config.js';

import { emit } from './bus.js';

// Event context stays out of captions, synthesis and the line lookup, even on delayed cues.
const lines = new Map<string, string>([
  ['ALARM', 'Alarm! The vault says no.'],
  ['HUMAN_CHECK', 'A human decides.'],
  ['CLEARED', 'Cleared. Welcome to the Emerald City.'],
  ['CAUGHT', 'The motion sensors caught it inside.'],
  ['OUTBREAK', 'Breach! Watch it spread.'],
  ['CONTAINED', 'The vault stopped it at the first agent.'],
  ['POLICY', 'New rules for the whole fleet.'],
  ['FREEZE', 'Change freeze. New arrivals wait for a human.'],
  ['RECALL', 'Lockdown. The fleet evicted an asset.'],
  ['LEADER', 'A player made the leaderboard.'],
  ['CURTAIN', 'Pay no attention to the simulated agents behind the curtain.'],
  ['RUGPULL', 'Same publisher, new instructions. Check again.'],
  ['QDAY', 'Simulated quantum attack. Which signatures are at risk?'],
  ['PQ', 'New footage gets two signatures.'],
  ['SHADOW', 'Shadow sweep complete.'],
  ['INGEST', 'Model metadata checked.'],
  ['ZOOM', 'Ten fleets. One set of rules.'],
  ['ZOOM_IN', 'Back to our one thousand.'],
  ['CI_RED', 'The pipeline stopped before installation.'],
  ['MODEL_ALARM', 'Unsafe model blocked.'],
  ['RAG_ALARM', 'Poisoned pages quarantined.'],
  ['WELCOME', 'I am Oz. Crack my vault.'],
]);
const approvedSpeech = new Set(lines.values());

export function ozLine(kind: string, _context?: unknown): string {
  return lines.get(kind) ?? '';
}

export async function speak(text: string): Promise<Buffer | null> {
  if (!config.elevenKey || !approvedSpeech.has(text)) return null;
  const model = process.env.ELEVENLABS_MODEL ?? 'eleven_multilingual_v2';
  const speed = Math.min(1.2, Math.max(0.7, Number(process.env.ELEVENLABS_SPEED ?? 0.88)));
  try {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${config.elevenVoice}?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': config.elevenKey, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text, model_id: model, voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.4, speed, use_speaker_boost: true } }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch {
    return null;
  }
}

export const ozLines = new Map<string, string>();
export function oz(kind: string, _context?: unknown) {
  const text = ozLine(kind);
  if (!text) return;
  const id = randomUUID().slice(0, 12);
  ozLines.set(id, text);
  if (ozLines.size > 500) ozLines.delete(ozLines.keys().next().value!);
  emit({ type: 'oz', id, kind, text, voice: Boolean(config.elevenKey) });
}

// Sound effects from ElevenLabs sound generation, cached on disk. The browser falls back to synth.
const DIR = `${config.dataDir}voice/`;
export const SFX: Record<string, { text: string; seconds: number }> = {
  gong: { text: 'A huge bronze temple gong struck once, long shimmering decay', seconds: 4 },
  applause: { text: 'Enthusiastic audience applause and cheering in a conference hall', seconds: 6 },
  laugh: { text: 'Studio audience bursts into warm laughter', seconds: 3 },
  rimshot: { text: 'Drum rimshot ba-dum-tss joke sting', seconds: 1.5 },
  alarm: { text: 'Biohazard containment alarm siren, urgent, sci-fi lab', seconds: 3 },
  whoosh: { text: 'Fast cinematic whoosh with a shimmering magical sparkle tail', seconds: 1.5 },
  stamp: { text: 'Heavy rubber stamp slammed onto a wooden desk', seconds: 1 },
  siren: { text: 'Police car siren wailing past, rising and falling, close and loud', seconds: 4 },
  thunder: { text: 'Violent thunderstorm, a close lightning crack then deep rolling thunder and heavy rain', seconds: 5 },
  tires: { text: 'Car tires screeching hard on asphalt during a getaway, long skid', seconds: 2.5 },
  crowd: { text: 'Large crowd in a packed auditorium erupting into big laughter', seconds: 4 },
};
const JINGLE = `${config.dataDir}sfx/jingle.mp3`;
export async function sfx(name: string): Promise<Buffer | null> {
  if (name === 'jingle') return existsSync(JINGLE) ? readFile(JINGLE) : null; // your own track, e.g. made with ElevenLabs Music
  const s = SFX[name];
  if (!s || !config.elevenKey) return null;
  const file = `${DIR}sfx-${name}.mp3`;
  if (existsSync(file)) return readFile(file);
  try {
    const res = await fetch('https://api.elevenlabs.io/v1/sound-generation', {
      method: 'POST',
      headers: { 'xi-api-key': config.elevenKey, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text: s.text, duration_seconds: s.seconds, prompt_influence: 0.5 }),
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    await mkdir(DIR, { recursive: true });
    await writeFile(file, buf);
    return buf;
  } catch {
    return null;
  }
}
