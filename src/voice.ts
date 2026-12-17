import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { config } from './config.js';

// Oz's voice: ElevenLabs TTS with an on-disk cache, so each line costs credits once.
const DIR = `${config.dataDir}voice/`;

export async function speak(text: string): Promise<Buffer | null> {
  if (!config.elevenKey) return null;
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, 400);
  // Slower, more expressive delivery. Model and pace are part of the cache key so changing them re-makes the lines.
  const model = process.env.ELEVENLABS_MODEL ?? 'eleven_multilingual_v2';
  const speed = Math.min(1.2, Math.max(0.7, Number(process.env.ELEVENLABS_SPEED ?? 0.88)));
  const file = `${DIR}${createHash('sha256').update([config.elevenVoice, model, speed, clean].join('|')).digest('hex').slice(0, 20)}.mp3`;
  if (existsSync(file)) return readFile(file);
  try {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${config.elevenVoice}?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': config.elevenKey, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text: clean, model_id: model, voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.4, speed, use_speaker_boost: true } }),
      signal: AbortSignal.timeout(15000),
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

// Oz the wizard: booming Magician up front, Trickster behind the curtain.
const pick = <T,>(a: T[], seed: string) => a[[...seed].reduce((s, c) => s + c.charCodeAt(0), 0) % a.length];
export function ozLine(kind: string, ctx: Record<string, any> = {}): string {
  const who = ctx.player ?? 'traveler';
  const item = ctx.name ?? 'that';
  const lines: Record<string, string[]> = {
    ALARM: [`Alarm! ${who} tripped the lasers with ${item}.`, `Nice try, ${who}. ${item} never made it past the lasers.`, `The great and powerful vault says no.`],
    HUMAN_CHECK: [`Hmm. ${item} looks clean. Too clean. Calling a human.`, `${item} waits at the desk. A human decides.`],
    CLEARED: [`${item} is clean. Welcome to the Emerald City.`, `Cleared. Carry on, ${who}.`],
    CAUGHT: [`It got inside, but the motion sensors caught it red-handed.`, `Inside the vault and still caught. Defence in depth, ${who}.`],
    OUTBREAK: [`Breach! ${ctx.count} agents cracked. Somebody turn the alarms back on.`, `${ctx.count} agents looted. This is why vaults have alarms.`, `${ctx.count} agents cracked. You didn't rob one car. You got into the airbag factory.`],
    CONTAINED: [`Alarm tripped at the first agent. ${ctx.potential} agents never knew they were in danger.`, `Stopped at one. The crew would have cracked ${ctx.potential}.`],
    POLICY: [`New lock combination, version ${ctx.version}. All one thousand agents re-keyed.`, `Rules version ${ctx.version} is live. Everywhere. Instantly.`],
    FREEZE: [`Change freeze. The agents have the IQ. The rules have the calendar. Everything new waits for a human today.`],
    RECALL: [`Lockdown. ${item} evicted from ${ctx.count} agents.`],
    LEADER: [`We have a new most wanted: ${who}!`, `${who} takes the lead. Ring the gong.`],
    CURTAIN: [`Pay no attention to the nine hundred ninety-two simulated agents behind the curtain.`],
    RUGPULL: [`Rug pull! ${item} just shipped an update. Same name, same publisher, new instructions. Approval is not a one-time thing.`],
    QDAY: [`Plot twist. A quantum crew doesn't pick the locks. They forge the security footage. ${ctx.forgeable ?? 'Every'} frames signed with ed25519 alone, and they can fake every one.`],
    PQ: [`Re-keyed with post-quantum locks. ML-DSA plus ed25519. To forge the footage now, you would have to break both.`],
    SHADOW: [`Shadow sweep. ${ctx.count} agents were running skills and MCP servers nobody registered. Enrolled. Now they go through the vault too.`],
    INGEST: [`${ctx.gb} of weights vetted, and I didn't download a single byte. ${ctx.alarms ? `One of them is a known reverse shell.` : ''}`],
    ZOOM: [`One thousand agents is a demo. Ten thousand is a Tuesday.`],
    ZOOM_IN: [`Back to our one thousand.`],
    CI_RED: [`CircleCI went red before a single package was installed. An agent added ${item}. ${ctx.why}. The build never ran npm install.`],
    MODEL_ALARM: [`A pickle with a payload. It runs the moment someone loads it. I read the opcodes instead.`],
    RAG_ALARM: [`Poisoned pages. ${ctx.quarantined} chunks quarantined before they ever reached the vector database.`],
    WELCOME: [`I am Oz, the great and powerful. I built this vault. Crack one agent, I dare you.`],
  };
  return pick(lines[kind] ?? [''], `${kind}${who}${item}${ctx.count ?? ''}`);
}

import { randomUUID } from 'node:crypto';
import { emit } from './bus.js';
export const ozLines = new Map<string, string>();
export function oz(kind: string, ctx: Record<string, any> = {}) {
  const text = ozLine(kind, ctx);
  if (!text) return;
  const id = randomUUID().slice(0, 12);
  ozLines.set(id, text);
  if (ozLines.size > 500) ozLines.delete(ozLines.keys().next().value!);
  emit({ type: 'oz', id, kind, text, voice: Boolean(config.elevenKey) });
}

// Sound effects from ElevenLabs sound generation, cached on disk. The browser falls back to synth.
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
