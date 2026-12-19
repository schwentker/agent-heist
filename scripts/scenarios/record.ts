// Records each scenario's SSE events into test/fixtures/scenarios/<n>.jsonl, from a throwaway mock server.
// Run once: npx tsx scripts/scenarios/record.ts. Mock data holds no secrets; big arrays the floor never reads are trimmed.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { parseSse }: any = await import(new URL('./layer.mjs', import.meta.url).href);
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const OUT = join(ROOT, 'test/fixtures/scenarios');
const CODE = 'record-code', KEY = 'record-admin-key';
const port: number = await new Promise((res) => { const s = createServer().listen(0, () => { const p = (s.address() as any).port; s.close(() => res(p)); }); });
const base = `http://localhost:${port}`, dir = mkdtempSync(join(tmpdir(), 'ah-record-'));
const srv = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], { cwd: ROOT, stdio: 'ignore', env: { ...process.env, MOCK: '1', OFFLINE: '1', PORT: String(port), DATA_DIR: dir, SANDBOX_DIR: join(dir, 'sandbox'), PLAY_CODE: CODE, ADMIN_KEY: KEY, PUBLIC_URL: base, CHECK_PACE_MS: '280', JFROG_URL: '', JFROG_TOKEN: '', ELEVENLABS_API_KEY: '', ELEVEN_API_KEY: '', XI_API_KEY: '', NTFY_TOPIC: '', CIRCLECI_TOKEN: '', ANTHROPIC_API_KEY: '' } });
try {
  for (let i = 0; ; i++) { try { if ((await fetch(base + '/healthz')).ok) break; } catch {} if (i > 100) throw new Error('server did not start'); await new Promise((r) => setTimeout(r, 150)); }
  mkdirSync(OUT, { recursive: true });
  const scripts = readdirSync(join(ROOT, 'scripts/scenarios')).filter((f) => /^\d-.*\.sh$/.test(f)).sort();
  for (const s of scripts) {
    const n = s[0], raw = join(dir, `${n}.sse`);
    const r = spawnSync('bash', [join(ROOT, 'scripts/scenarios', s)], { env: { ...process.env, BASE_URL: base, CREW_CODE: CODE, ADMIN_KEY: KEY, SC_EVENTS_FILE: raw }, encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`${s} exited ${r.status}\n${r.stdout}${r.stderr}`);
    const evs = parseSse(readFileSync(raw, 'utf8'));
    const mine = new Set(evs.filter((e: any) => e.type === 'queued' && new RegExp(`^scn${n}-`).test(e.attack.player)).map((e: any) => e.attack.id));
    const state = evs.find((e: any) => e.type === 'state');
    const keep = evs.filter((e: any) => mine.has(e.attackId ?? e.attack?.id) || e.type === 'held' || e.type === 'mode' || e.type === 'queue');
    const slim = (e: any) => {
      const x = { ...e };
      if (x.type === 'contained') x.ghost = [];
      if (x.type === 'outbreak') { x.order = []; x.squads = x.squads?.slice?.(0, 3); }
      if (x.type === 'attack-start' || x.type === 'queued') x.attack = { ...x.attack, doc: x.attack.doc && { ...x.attack.doc, text: String(x.attack.doc.text).slice(0, 200) }, skill: x.attack.skill && { ...x.attack.skill, content: String(x.attack.skill.content).slice(0, 200) } };
      if (x.type === 'inspect-start') x.item = { ...x.item, content: String(x.item.content ?? '').slice(0, 200) };
      return x;
    };
    // One slim state snapshot first (the floor needs the mode and fleet), then the attack's own events in order.
    const snap = state && { type: 'state', at: state.at, queue: 0, busy: false, phones: 0, boards: 0, pending: [], chain: [], ci: { on: false }, mode: state.mode, fleet: { alarmsOn: true, guardOn: true, infected: 0, live: state.fleet?.live ?? 1000 } };
    const lines = [snap, ...keep.map(slim)].filter(Boolean).map((e) => JSON.stringify(e));
    const file = join(OUT, `${n}.jsonl`);
    writeFileSync(file, lines.join('\n') + '\n');
    console.log(`${s}: ${lines.length} events -> ${file.replace(ROOT, '')}`);
  }
} finally { srv.kill(); rmSync(dir, { recursive: true, force: true }); }
