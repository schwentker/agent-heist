import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { extname } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

// The walkthrough page reads beats.json and serves the short clips, stills and narration next to it.
export const WALK_DIR = new URL('../walkthrough/', import.meta.url);
const TYPES: Record<string, string> = { '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg' };
const SAFE = /^\/walkthrough\/(media|audio)\/[\w-]+\.(mp4|jpg|mp3)$/;

export type WalkBeat = { id: string; title: string; tag: 'real' | 'mock' | 'gap'; caption: string; vo?: string; real_parts: string[]; mock_parts: string[]; note?: string; still: string | null; clip: string | null; audio: string | null };

/** The media path for a request, or null when the path is not one of ours. */
export function walkFile(path: string, dir: URL = WALK_DIR): URL | null {
  return SAFE.test(path) ? new URL(path.slice('/walkthrough/'.length), dir) : null;
}

const exists = (u: URL) => stat(u).then((s) => s.isFile(), () => false);

/** Public beat list: what the page shows, plus whether each beat has a still, a clip and narration yet. */
export async function walkManifest(dir: URL = WALK_DIR): Promise<{ beats: WalkBeat[] }> {
  const raw = JSON.parse(await readFile(new URL('beats.json', dir), 'utf8')) as any[];
  const beats = await Promise.all(raw.map(async (b) => {
    const at = async (sub: string, ext: string) => (await exists(new URL(`${sub}/${b.id}${ext}`, dir))) ? `/walkthrough/${sub}/${b.id}${ext}` : null;
    return {
      id: b.id, title: b.title, tag: b.tag, caption: b.caption ?? '', ...(b.vo ? { vo: b.vo } : {}),
      real_parts: b.real_parts ?? [], mock_parts: b.mock_parts ?? [], ...(b.note ? { note: b.note } : {}),
      still: await at('media', '.jpg'), clip: await at('media', '.mp4'), audio: await at('audio', '.mp3'),
    };
  }));
  return { beats };
}

/** Send a clip, still or narration file. Honours Range, which Safari needs before it will play a video. */
export async function sendWalkFile(req: IncomingMessage, res: ServerResponse, file: URL): Promise<boolean> {
  let size: number;
  try { const s = await stat(file); if (!s.isFile()) return false; size = s.size; } catch { return false; }
  const head = { 'Content-Type': TYPES[extname(file.pathname)] ?? 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=3600' };
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''));
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : size - Number(m[2]);
    let end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start < 0) start = 0;
    if (start > end || start >= size) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); res.end(); return true; }
    res.writeHead(206, { ...head, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
    if (req.method === 'HEAD') { res.end(); return true; }
    createReadStream(file, { start, end }).pipe(res); return true;
  }
  res.writeHead(200, { ...head, 'Content-Length': size });
  if (req.method === 'HEAD') { res.end(); return true; }
  createReadStream(file).pipe(res); return true;
}
