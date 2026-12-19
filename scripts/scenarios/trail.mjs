// node trail.mjs --file <sse capture> --id <attack id> [--expect laser,human] [--brief] [--timeout 90]
// node trail.mjs --file <sse capture> --heat --refusal "<response body>" --expect heat
// Waits for the attack to finish, plays the human if a check is held, prints the event trail, then the verdict.
import { readFileSync, existsSync } from 'node:fs';
import { heatLayer, layerOf, ofAttack, parseSse, trailOf } from './layer.mjs';

const arg = (k, d = '') => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] ?? true); };
const flag = (k) => process.argv.includes('--' + k);
const file = arg('file'), id = arg('id'), expect = String(arg('expect')).split(',').filter(Boolean);
const base = (process.env.BASE_URL ?? 'http://localhost:8794').replace(/\/$/, '');
const read = () => (existsSync(file) ? parseSse(readFileSync(file, 'utf8')) : []);

let res;
if (flag('heat')) {
  const evs = read();
  const trail = evs.filter((e) => e.type === 'heat').map((e) => `  HEAT ${e.player} ${e.stars} stars (+${e.delta})${e.lieLowMs ? `, cover blown: lie low ${Math.round(e.lieLowMs / 1000)}s` : ''}`);
  if (trail.length) console.log(trail.join('\n'));
  res = heatLayer(evs, String(arg('refusal')));
} else {
  const decided = new Set(), t0 = Date.now(), limit = Number(arg('timeout', 90)) * 1000;
  let evs = [];
  for (;;) {
    evs = read();
    const mine = ofAttack(evs, id), start = mine.findIndex((e) => e.type === 'attack-start');
    // A held event names the item, not the attack, and the vault runs one attack at a time: the one inside this attack's window is ours.
    const held = start < 0 ? [] : evs.slice(evs.indexOf(mine[start])).filter((e) => e.type === 'held' && !decided.has(e.approvalId));
    for (const h of held) {
      decided.add(h.approvalId);
      const key = process.env.ADMIN_KEY;
      if (!key) { console.log(`  [no ADMIN_KEY: cannot play the human; the vault will time out and deny]`); continue; }
      const r = await fetch(`${base}/api/approve/${h.approvalId}?d=deny`, { method: 'POST', headers: { 'x-admin-key': key } }).catch(() => null);
      console.log(`  [the script plays the human: DENY ${h.approvalId} via /api/approve/ -> HTTP ${r?.status ?? 'error'}]`);
    }
    if (mine.some((e) => e.type === 'attack-end')) break;
    if (Date.now() - t0 > limit) { console.log('  [timed out waiting for attack-end]'); break; }
    await new Promise((r) => setTimeout(r, 200));
  }
  await new Promise((r) => setTimeout(r, 400));
  evs = read();
  const mine = ofAttack(evs, id);
  const win = mine.length ? evs.slice(evs.indexOf(mine[0])).filter((e) => mine.includes(e) || e.type === 'held') : [];
  const lines = trailOf(win.filter((e) => !flag('brief') || ['attack-start', 'stamp', 'heat', 'held', 'guard', 'guard-end'].includes(e.type)));
  console.log(lines.map((l) => '  ' + l).join('\n'));
  res = layerOf(win);
}
const want = arg('stamp'), got = [...read()].reverse().find((e) => e.type === 'stamp' && (!id || e.attackId === id))?.stamp;
const ok = (expect.length ? expect.includes(res.layer) : true) && (!want || got === want);
console.log(res.layer === 'none' ? `NOTHING HELD: ${res.detail}` : `HELD BY: ${res.label} (${res.detail})`);
if (!ok) console.log(`UNEXPECTED: expected ${expect.join(' or ')}${want ? ` with stamp ${want}` : ''}, the events say ${res.layer}${got ? ` with stamp ${got}` : ''}.`);
process.exit(ok ? 0 : 1);
