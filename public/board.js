{
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let K = new URLSearchParams(location.search).get('k') || localStorage.vk || '';
if (new URLSearchParams(location.search).get('k')) localStorage.vk = K;
const CK = [['name', 'Lookalike name'], ['age', 'Age + maintainers'], ['vulns', 'Vulns + malware'], ['registry', 'Governed source'], ['semantic', 'Semantic scan'], ['manipulation', 'Social engineering'], ['secrets', 'Secrets scan']];
const WORD = { APPROVED: 'CLEARED', DENIED: 'ALARM', HELD: 'HUMAN CHECK', RECALLED: 'LOCKDOWN', REKEYED: 'RE-KEYED' };
const word = (s) => String(s).replace(/^APPROVED \(alarms off\)/, 'UNGUARDED').replace(/^(APPROVED|DENIED|HELD|RECALLED|REKEYED)/, (m) => WORD[m]);
let qday = false, lastChain = [];
const N = 1000;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- admin ----------
function askKey() {
  if ($('keyAsk')) return;
  const w = document.createElement('div'); w.id = 'keyAsk';
  w.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:80;display:flex;align-items:center;justify-content:center';
  w.innerHTML = `<form style="background:#0c1210;border:3px solid #ff4d6d;padding:20px;width:min(520px,90vw)"><label style="font:24px Anton,Impact,sans-serif;color:#ff4d6d;display:block;margin-bottom:8px">${K ? 'KEY REJECTED: TRY AGAIN' : 'PRESENTER KEY NEEDED'}</label><div style="font:15px monospace;color:#9aa;margin-bottom:10px">the ADMIN_KEY this server was started with (Mac: .env, Fly: agent-heist.fly.env)</div><input type="password" autocomplete="off" style="width:100%;font:20px monospace;padding:12px;background:#f2f5ef;border:0" placeholder="ADMIN_KEY, Enter to save"></form>`;
  document.body.append(w);
  const i = w.querySelector('input'); i.focus();
  w.querySelector('form').onsubmit = (ev) => { ev.preventDefault(); K = i.value.trim(); localStorage.vk = K; w.remove(); admin('packs').then((r) => { if (r && r.active) banner('green', 'KEY OK', 'presenter keys unlocked', 1800); }); };
  i.onkeydown = (ev) => { if (ev.key === 'Escape') w.remove(); };
}
const admin = (cmd, body = {}) => fetch(`/api/admin/${cmd}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin-key': K }, body: JSON.stringify(body) }).then((r) => {
  if (r.status === 403) { presenter = false; askKey(); }
  else if (r.ok) presenter = true;
  return r.json();
}).catch(() => ({}));
let S = null; // last state
let presenter = false;
// Tell the remote whether Oz can be heard: an approved clip is loaded in this tab and nothing mutes it.
let ozSent = '';
const ozStatus = () => (FX.ozReady && !window.__muted && !window.__voiceOff ? 'clip' : 'captions');
function reportOz(force = false) {
  const s = ozStatus();
  if (!K || !presenter || (!force && s === ozSent)) return;
  ozSent = s;
  fetch('/api/admin/oz-audio', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin-key': K }, body: JSON.stringify({ status: s }) }).catch(() => {});
}
addEventListener('oz-audio', () => reportOz());
// Check once at board setup. Shift+V itself is entirely local.
if (K) fetch('/api/presenter', { headers: { 'x-admin-key': K } })
  .then(r => r.json()).then(r => { presenter = r.presenter === true; if (presenter) reportOz(true); }).catch(() => {});
const demo = window.VoiceDemo?.mount($, (kind, due) => FX.say(kind, due), () => FX.stopVoice());
let synced = false, holding = false, inTurn = false, queued = 0;
function observeGame(e) {
  if (e.type === 'state') {
    // The snapshot immediately after attack-end still reports a busy queue
    // during the stamp's reading pause. Use attack boundaries once synced.
    if (!synced) inTurn = !!e.busy;
    synced = true;
    queued = e.queue || 0;
    holding = !!e.pending?.length;
    if (holding || queued || inTurn) demo?.dismiss();
    return;
  }
  if (e.type === 'held') holding = true;
  if (e.type === 'queued') queued = e.position;
  if (e.type === 'queue') queued = e.size;
  if (e.type === 'attack-start' || e.type === 'inspect-start') inTurn = true;
  if (e.type === 'attack-end' || e.type === 'reset') inTurn = false;
  // Any actual activity takes precedence. Never defer or replay the insert.
  demo?.dismiss();
}
window.addEventListener('jingle-start', () => demo?.dismiss());
window.addEventListener('blur', () => demo?.dismiss());

// ---------- fleet canvas ----------
const cv = $('fleet'), g = cv.getContext('2d');
let cityView, cityImport, cityDirty = true, cityAnimatingUntil = 0;
function selectMap(id) {
  if (cityView) return cityView.select(id);
  if (!id || cityImport) return;
  cityImport = import('/static/city.js').then(({ CityView }) => {
    cityView = new CityView(() => { cityDirty = true; });
    cityView.select(S?.map);
  }).catch(() => { cityImport = null; }); // Keep the fleet grid available.
}
let W = 0, H = 0, DPR = 1, cell = 10, pos = new Float32Array(N * 2), squadBox = [];
const base = new Uint8Array(N), infected = new Uint8Array(N), atype = new Uint8Array(N);
const TYPES = ['coding', 'data', 'ML', 'ops'];
// zoom out to 10,000: ten fleets, ours is fleet 01; the other nine mirror its state with their own wiring
let zoomOn = false, zoomAt = -1e9, zpos = new Float32Array(N * 10 * 2), zcell = 2, fleetBox = [];
let ciNum = -1;
const perm = Array.from({ length: 10 }, (_, f) => { const p = new Uint16Array(N); let s = 1234 + f * 7919; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < N; i++) p[i] = i; if (f) for (let w = 0; w < 10; w++) for (let k = 99; k > 0; k--) { const j = Math.floor(r() * (k + 1)); const a = w * 100 + k, b = w * 100 + j; [p[a], p[b]] = [p[b], p[a]]; } return p; });
const zskip = Array.from({ length: 10 }, (_, f) => { const m = new Uint8Array(N); let s = 99 + f * 31; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < N; i++) m[i] = f && r() < 0.12 ? 1 : 0; return m; });
const infectAt = new Float64Array(N).fill(-1e9), recoverAt = new Float64Array(N).fill(-1e9), ghostAt = new Float64Array(N).fill(-1e9), flashAt = new Float64Array(N).fill(-1e9);
let live = [], squads = [], target = -1, targetAt = 0, waveAt = -1e9, ripples = [], pendingInfect = [];
const COL = { managed: '#0f6b45', partial: '#5f5a12', shadow: '#4f625a', red: '#ff2a4f', cy: '#3ee6ff', em: '#19e68c', amb: '#ffc21a' };

function layout() {
  cityDirty = true;
  const r = cv.getBoundingClientRect();
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = cv.width = Math.round(r.width * DPR); H = cv.height = Math.round(r.height * DPR);
  const pad = 14 * DPR, labelH = 22 * DPR, gx = 18 * DPR, gy = 10 * DPR, legend = 30 * DPR;
  cell = Math.floor(Math.min((W - pad * 2 - gx * 4) / 50, (H - pad - legend - labelH * 2 - gy) / 20));
  if (cell < 3) return;
  const bw = cell * 10, bh = cell * 10;
  const totalW = bw * 5 + gx * 4, totalH = (bh + labelH) * 2 + gy;
  const ox = (W - totalW) / 2, oy = Math.max(pad * 0.6, (H - legend - totalH) / 2);
  squadBox = [];
  for (let s = 0; s < 10; s++) {
    const cx = ox + (s % 5) * (bw + gx), cy = oy + Math.floor(s / 5) * (bh + labelH + gy) + labelH;
    squadBox.push([cx, cy, bw, bh]);
    for (let k = 0; k < 100; k++) { const i = s * 100 + k; pos[i * 2] = cx + (k % 10) * cell; pos[i * 2 + 1] = cy + Math.floor(k / 10) * cell; }
  }
  // 10,000 view: pick the fleet grid (cols x rows) that gives the biggest cells; each fleet is 5 x 2 wings of 10 x 10
  const fgx = 16 * DPR, fgy = 26 * DPR, top = 52 * DPR, wg = 2;
  let best = { c: 5, z: 0 };
  for (const c of [2, 3, 4, 5]) { const r = Math.ceil(10 / c); const zz = Math.floor(Math.min((W - pad * 2 - fgx * (c - 1)) / c / (50 + wg * 4), (H - top - legend - fgy * r) / r / (20 + wg))); if (zz > best.z) best = { c, z: zz }; }
  zcell = Math.max(1, best.z);
  const zc = best.c, zr = Math.ceil(10 / zc);
  const fw = zcell * (50 + wg * 4), fh = zcell * (20 + wg);
  const zx = (W - (fw * zc + fgx * (zc - 1))) / 2, zy = top + Math.max(0, (H - top - legend - (fh + fgy) * zr) / 2) + fgy * 0.6;
  fleetBox = [];
  for (let f = 0; f < 10; f++) {
    const fx = zx + (f % zc) * (fw + fgx), fy = zy + Math.floor(f / zc) * (fh + fgy);
    fleetBox.push([fx, fy, fw, fh]);
    for (let i = 0; i < N; i++) {
      const w = Math.floor(i / 100), k = i % 100;
      zpos[(f * N + i) * 2] = fx + ((w % 5) * (10 + wg) + (k % 10)) * zcell;
      zpos[(f * N + i) * 2 + 1] = fy + (Math.floor(w / 5) * (10 + wg) + Math.floor(k / 10)) * zcell;
    }
  }
}
new ResizeObserver(layout).observe(cv);

function shapePath(t, x, y, s, r) {
  if (!(s > 0)) { g.beginPath(); return; }
  r = Math.max(0, Math.min(r, s / 2));
  if (t === 1) { g.beginPath(); g.arc(x + s / 2, y + s / 2, s / 2, 0, Math.PI * 2); g.closePath(); return; }
  if (t === 2) { g.beginPath(); g.moveTo(x + s / 2, y - s * 0.06); g.lineTo(x + s * 1.06, y + s / 2); g.lineTo(x + s / 2, y + s * 1.06); g.lineTo(x - s * 0.06, y + s / 2); g.closePath(); return; }
  if (t === 3) { g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; const px = x + s / 2 + Math.cos(a) * s * 0.54, py = y + s / 2 + Math.sin(a) * s * 0.54; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); return; }
  rr(x, y, s, s, r);
}
function rr(x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
const lerp = (a, b, t) => a + (b - a) * t;
function mix(c1, c2, t) { const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); const a = p(c1), b = p(c2); return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`; }

function draw(now) {
  requestAnimationFrame(draw);
  if (!W || !H) return;
  // scheduled infections
  if (pendingInfect.length) {
    let k = 0;
    for (const p of pendingInfect) {
      if (p.at <= now) {
        infected[p.i] = 1; infectAt[p.i] = now;
        cityAnimatingUntil = now + (reduce ? 0 : 600);
        if (!reduce && ripples.length < 260) ripples.push({ i: p.i, t: now, c: COL.red });
        if (p.i % 7 === 0) FX.play('tick');
      }
      else pendingInfect[k++] = p;
    }
    if (pendingInfect.length !== k) { pendingInfect.length = k; updateCount(); }
  }
  if (cell < 3) return;
  const zt = reduce ? 1 : Math.max(0, Math.min(1, (now - zoomAt) / 1300)), ze = zt * zt * (3 - 2 * zt), z = zoomOn ? ze : 1 - ze;
  if (cityView?.city && z <= 0.001) {
    if (cityDirty) {
      cityView.draw(g, { base, infected, atype, live, infectAt, target }, now, reduce, true);
      cityDirty = now < cityAnimatingUntil;
    }
    return;
  }
  cityDirty = true;
  g.clearRect(0, 0, W, H);
  if (z > 0.001) return drawZoom(now, z);
  const s = cell, inset = Math.max(1, s * 0.12), size = s - inset * 2, rad = Math.max(1, s * 0.18);
  // wave
  const waveX = (now - waveAt) / 1100 * W;
  const waving = waveX >= 0 && waveX < W * 1.15;
  // squad labels
  g.textBaseline = 'bottom';
  for (let q = 0; q < 10; q++) {
    const [x, y, bw] = squadBox[q] || [0, 0, 0];
    let c = 0; for (let k = 0; k < 100; k++) c += infected[q * 100 + k];
    g.font = `${Math.round(13 * DPR)}px Anton, Impact, sans-serif`;
    g.fillStyle = c ? COL.red : '#8fa39a';
    g.textAlign = 'left'; g.fillText((squads[q] || '').toUpperCase(), x, y - 4 * DPR);
    g.textAlign = 'right'; g.fillText(c ? `${c} CRACKED` : '100 SECURE', x + bw, y - 4 * DPR);
  }
  const pulse = 0.75 + 0.25 * Math.sin(now / 180);
  for (let i = 0; i < N; i++) {
    const x = pos[i * 2] + inset, y = pos[i * 2 + 1] + inset;
    if (waving && flashAt[i] < waveAt && x < waveX) flashAt[i] = now;
    let fill, stroke = null, dash = false;
    const b = base[i];
    if (infected[i]) fill = mix('#ff2a4f', '#ff8a9e', (1 - pulse) * 0.6);
    else if (now - recoverAt[i] < 1600) { const t = (now - recoverAt[i]) / 1600; fill = mix(COL.cy, b === 1 ? COL.partial : COL.managed, t); }
    else if (b === 2) { fill = null; stroke = COL.shadow; dash = true; }
    else fill = b === 1 ? COL.partial : COL.managed;
    shapePath(atype[i], x, y, size, rad);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.setLineDash(dash ? [2 * DPR, 2 * DPR] : []); g.strokeStyle = stroke; g.lineWidth = DPR; g.stroke(); g.setLineDash([]); }
    // eyes
    if (s >= 9 * DPR / DPR && size > 7) {
      const ey = y + size * 0.42, e1 = x + size * 0.3, e2 = x + size * 0.7, er = Math.max(1, size * 0.09);
      g.fillStyle = infected[i] ? '#2a0008' : b === 2 ? '#4f625a' : '#03140c';
      if (infected[i]) { g.strokeStyle = '#2a0008'; g.lineWidth = Math.max(1, size * 0.08); g.beginPath(); for (const ex of [e1, e2]) { g.moveTo(ex - er, ey - er); g.lineTo(ex + er, ey + er); g.moveTo(ex + er, ey - er); g.lineTo(ex - er, ey + er); } g.stroke(); }
      else { g.fillRect(e1 - er, ey - er, er * 2, er * 2); g.fillRect(e2 - er, ey - er, er * 2, er * 2); }
    }
    // ghost: where it would have gone
    const ga = now - ghostAt[i];
    if (ga > 0 && ga < 4200) { g.setLineDash([3 * DPR, 2 * DPR]); g.strokeStyle = `rgba(255,42,79,${(1 - ga / 4200) * 0.95})`; g.lineWidth = 1.5 * DPR; rr(x - 1, y - 1, size + 2, size + 2, rad); g.stroke(); g.setLineDash([]); }
    // re-key flash
    const fa = now - flashAt[i];
    if (fa >= 0 && fa < 700) { g.strokeStyle = `rgba(62,230,255,${1 - fa / 700})`; g.lineWidth = 2 * DPR; rr(x - 1.5, y - 1.5, size + 3, size + 3, rad); g.stroke(); }
  }
  // live Claude agents
  for (const i of live) {
    const x = pos[i * 2] + inset, y = pos[i * 2 + 1] + inset;
    g.strokeStyle = '#ffffff'; g.lineWidth = 2 * DPR; g.shadowColor = '#fff'; g.shadowBlur = 8 * DPR * pulse;
    rr(x - 2 * DPR, y - 2 * DPR, size + 4 * DPR, size + 4 * DPR, rad + DPR); g.stroke(); g.shadowBlur = 0;
  }
  // ripples
  ripples = ripples.filter((r) => now - r.t < 800);
  for (const r of ripples) {
    const t = Math.max(0, (now - r.t) / 800), cx = pos[r.i * 2] + s / 2, cy = pos[r.i * 2 + 1] + s / 2;
    g.strokeStyle = r.c; g.globalAlpha = 1 - t; g.lineWidth = 2 * DPR; g.beginPath(); g.arc(cx, cy, s * (0.5 + t * 2.4), 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
  }
  // target reticle on the agent under attack
  if (target >= 0) {
    const cx = pos[target * 2] + s / 2, cy = pos[target * 2 + 1] + s / 2, a = (now - targetAt) / 600, R = s * (1.6 + 0.25 * Math.sin(now / 150));
    g.save(); g.translate(cx, cy); g.rotate(a); g.strokeStyle = COL.amb; g.lineWidth = 2.5 * DPR;
    g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.stroke();
    for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(R - 4 * DPR, 0); g.lineTo(R + 8 * DPR, 0); g.stroke(); }
    g.restore();
    g.font = `${Math.round(13 * DPR)}px "IBM Plex Mono", monospace`; g.textAlign = 'left'; g.textBaseline = 'middle';
    const label = `AGENT #${target}${live.includes(target) ? ' · LIVE CLAUDE' : ''}`;
    const tw = g.measureText(label).width + 10 * DPR, lx = Math.min(cx + R + 10 * DPR, W - tw - 4), ly = cy;
    g.fillStyle = 'rgba(0,0,0,.8)'; g.fillRect(lx, ly - 10 * DPR, tw, 20 * DPR); g.fillStyle = COL.amb; g.fillText(label, lx + 5 * DPR, ly);
  }
  // re-key wave band
  if (waving) {
    const gr = g.createLinearGradient(waveX - 120 * DPR, 0, waveX, 0);
    gr.addColorStop(0, 'rgba(62,230,255,0)'); gr.addColorStop(1, 'rgba(62,230,255,.35)');
    g.fillStyle = gr; g.fillRect(waveX - 120 * DPR, 0, 120 * DPR, H);
    g.fillStyle = COL.cy; g.fillRect(waveX - 2 * DPR, 0, 3 * DPR, H);
  }
}
requestAnimationFrame(draw);

function cellColor(i, now) {
  if (infected[i]) return COL.red;
  const b = base[i];
  if (now - recoverAt[i] < 1600) return COL.cy;
  return b === 1 ? COL.partial : b === 2 ? '#26332e' : COL.managed;
}
function drawZoom(now, z) {
  const s = cell, inset = Math.max(1, s * 0.12), size = s - inset * 2, zs = Math.max(1, zcell - (zcell > 2 ? 1 : 0));
  let cracked = 0;
  // the other nine fleets fade in around ours
  g.globalAlpha = z;
  for (let f = 1; f < 10; f++) {
    const p = perm[f], sk = zskip[f];
    for (let i = 0; i < N; i++) {
      const src = p[i];
      const hit = infected[src] && !sk[i];
      if (hit) cracked++;
      g.fillStyle = hit ? COL.red : cellColor(src, now) === COL.red ? COL.managed : cellColor(src, now);
      g.fillRect(zpos[(f * N + i) * 2], zpos[(f * N + i) * 2 + 1], zs, zs);
    }
  }
  g.globalAlpha = 1;
  // ours flies from the full-size grid into fleet 01
  for (let i = 0; i < N; i++) {
    const x = lerp(pos[i * 2] + inset, zpos[i * 2], z), y = lerp(pos[i * 2 + 1] + inset, zpos[i * 2 + 1], z), sz = lerp(size, zs, z);
    if (infected[i]) cracked++;
    g.fillStyle = cellColor(i, now);
    if (z > 0.6) g.fillRect(x, y, sz, sz); else { shapePath(atype[i], x, y, sz, 1); g.fill(); }
  }
  g.globalAlpha = z;
  g.textBaseline = 'bottom';
  for (let f = 0; f < 10; f++) {
    const [fx, fy, fw] = fleetBox[f] || [0, 0, 0];
    g.font = `${Math.round(12 * DPR)}px Anton, Impact, sans-serif`; g.fillStyle = f ? '#8fa39a' : COL.amb; g.textAlign = 'left';
    g.fillText(f ? `FLEET ${String(f + 1).padStart(2, '0')}` : 'FLEET 01 · THIS ROOM', fx, fy - 4 * DPR);
    if (!f) { g.strokeStyle = COL.amb; g.lineWidth = 2 * DPR; g.strokeRect(fx - 4 * DPR, fy - 3 * DPR, fw + 8 * DPR, (fleetBox[0][3]) + 6 * DPR); }
  }
  g.font = `${Math.round(30 * DPR)}px Anton, Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'top';
  g.fillStyle = cracked ? COL.red : COL.em;
  g.fillText(`10,000 AGENTS · ${cracked ? cracked.toLocaleString() + ' CRACKED' : 'ALL SECURE'} · ONE SET OF RULES`, W / 2, 10 * DPR);
  g.globalAlpha = 1;
}

function setCells(cells) {
  // Defer only confirmed hits still animating. A newer snapshot can cancel them.
  pendingInfect = pendingInfect.filter(p => cells[p.i] === '3');
  const waiting = new Set(pendingInfect.map(p => p.i));
  for (let i = 0; i < N; i++) {
    const c = cells.charCodeAt(i) - 48;
    if (c === 3) { if (!waiting.has(i)) infected[i] = 1; }
    else { if (infected[i]) recoverAt[i] = performance.now(); infected[i] = 0; base[i] = c; }
  }
  updateCount();
}
function updateCount() {
  cityDirty = true;
  let c = 0; const hit = new Set();
  for (let i = 0; i < N; i++) if (infected[i]) { c++; hit.add(Math.floor(i / 100)); }
  $('infected').textContent = c.toLocaleString();
  $('squads').textContent = `${hit.size}/10`;
}

// ---------- chart ----------
const resetChecks = () => { $('checks').innerHTML = CK.map(([id, l]) => `<div class="ck" id="ck-${id}"><span class="dot"></span><span class="lbl">${l}<span class="na" hidden>NOT APPLICABLE</span></span><span class="det"></span><span class="src"></span></div>`).join(''); };
resetChecks();
let promptRaw = '';
const RISKY = /(&lt;-- [^\n]*|posix\.system|subprocess\.\w+|&lt;!--[\s\S]*?--&gt;|&lt;\s*important\s*&gt;[\s\S]*?&lt;\/\s*important\s*&gt;|(?:curl|wget)[^\n]{0,90}|~\/\.ssh\/\w+|\.aws\/credentials|id_rsa|(?:do not|don&#39;t|never) (?:tell|mention)[^.\n]{0,40}|silently [^.\n]{0,60}|bcc [^\s]+)/gi;
function showPrompt(text, mark = false) {
  promptRaw = text;
  let html = esc(text);
  if (mark) html = html.replace(RISKY, (m) => `<mark>${m}</mark>`);
  $('prompt').innerHTML = html;
}
function stamp(label, pts, why) {
  const el = $('stamp'); el.className = ''; void el.offsetWidth;
  el.textContent = label; el.className = `${label.split(/[ :]/)[0]} show`;
  $('pts').textContent = pts ? `+${pts}` : ''; $('pts').title = why || '';
  FX.play('stamp');
  if (label === 'ALARM' || label === 'CRACKED') { const c = $('chart'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); }
}
let bannerT;
function banner(cls, big, small, ms = 3200) {
  const b = $('banner'); b.className = `banner ${cls}`; b.querySelector('b').textContent = big; b.querySelector('small').textContent = small || '';
  void b.offsetWidth; b.classList.add('show'); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('show'), ms);
}
let triageT;
function setReach(n) { $('reach').textContent = n ? n.toLocaleString() : '0'; $('reachBar').style.setProperty('--w', `${Math.min(100, n / 10)}%`); }

// ---------- rails ----------
const DEF = { agent: 'Claude refused', name: 'Name check', age: 'Age/maintainers', vulns: 'Vulns/malware', registry: 'Registry/allowlist', semantic: 'Semantic scan', manipulation: 'Manipulation', secrets: 'Secrets scan', human: 'Human check', guard: 'Motion sensors', policy: 'Re-key recall' };
function renderState(s) {
  S = s;
  selectMap(s.map);
  document.body.classList.toggle('off', !s.fleet.alarmsOn);
  $('imm').textContent = s.fleet.alarmsOn ? 'ON' : 'OFF';
  $('pol').textContent = `v${s.policy.version}${s.policy.pq ? ' PQ' : ''}`; if (s.policy.pq) qday = false;
  $('url').textContent = s.playUrl.replace(/^https?:\/\//, ''); $('learn').textContent = 'how it works: ' + s.playUrl.replace(/^https?:\/\//, '').replace(/\/play$/, '') + '/learn';
  $('q').textContent = s.queue ? `${s.queue} crews in line` : (s.mode.mock ? 'rehearsal mode' : '');
  live = s.fleet.live; squads = s.fleet.squads;
  if (s.fleet.types && !atype.__set) { for (let i = 0; i < N; i++) atype[i] = s.fleet.types.charCodeAt(i) - 48; atype.__set = 1; renderTypesLegend(s.fleet.typeCounts); }
  setCells(s.fleet.cells);
  const heatStars = (n) => { const h = (s.heat || {})[n] || 0; return h >= 0.5 ? ` <b class="heat" title="heat ${h}/5">${'★'.repeat(Math.ceil(h))}</b>` : ''; };
  $('lb').innerHTML = s.leaderboard.slice(0, 6).map((p) => `<li><span>${esc(p.name)}${heatStars(p.name)}<small>${esc(p.best || 'warming up')}</small></span><em>${p.points}</em></li>`).join('') || '<li><span>No crews yet<small>scan the code</small></span><em>0</em></li>';
  const max = Math.max(1, ...Object.values(s.defenceStops));
  const stops = { ...s.defenceStops, secrets: s.defenceStops.secrets ?? 0 };
  $('bars').innerHTML = Object.entries(stops).filter(([k, v]) => v || ['name', 'age', 'vulns', 'semantic', 'secrets', 'human', 'guard'].includes(k)).slice(0, 8).map(([k, v]) => `<div><span>${DEF[k] || k}</span><i style="width:${(v / max) * 100}%"></i><b>${v}</b></div>`).join('');
  renderChain(s.chain);
}
const SHAPE_SVG = ['<rect x="1" y="1" width="10" height="10" rx="2"/>', '<circle cx="6" cy="6" r="5"/>', '<path d="M6 0 12 6 6 12 0 6Z"/>', '<path d="M6 0.5 11 3.3 11 8.7 6 11.5 1 8.7 1 3.3Z"/>'];
function renderTypesLegend(c) {
  if (!c) return;
  $('typesLeg').innerHTML = ['coding', 'data', 'ml', 'ops'].map((k, t) => `<span><svg viewBox="0 0 12 12" fill="#8fa39a">${SHAPE_SVG[t]}</svg>${c[k]} ${TYPES[t]}</span>`).join(' ');
}
let lastSeq = 0;
function renderChain(chain) {
  lastChain = chain;
  const rows = chain.slice().reverse().slice(0, 5);
  $('chain').innerHTML = rows.map((l) => `<div class="link ${esc(word(l.stamp).split(' ')[0])}${l.seq > lastSeq ? ' new' : ''}"><b>#${l.seq}</b><span>${esc(l.summary)} · ${esc(word(l.stamp))}</span><code class="${l.pq ? 'pq' : qday ? 'forge' : ''}">${l.pq ? 'ML-DSA ✓' : qday ? 'FORGEABLE' : esc(l.hash.slice(0, 8)) + '…✓'}</code></div>`).join('') || '<div class="link"><b>#0</b><span>Every verdict is signed (ed25519) and hash-linked</span><code>genesis</code></div>';
  lastSeq = Math.max(lastSeq, ...chain.map((l) => l.seq), 0);
}

// ---------- automatic sound cues ----------
// Thunder on Q-day, screeching tires on a rug pull, a police siren when the fleet gets cracked,
// and the crowd laughs (at most once a minute) when an attack dies at the very first laser.
const fxAt = {}; let firstFail = {};
function cue(name, delay = 0, every = 0) {
  const t = Date.now(); if (every && t - (fxAt[name] || 0) < every) return;
  fxAt[name] = t; setTimeout(() => FX.play(name), delay);
}
function autoFx(e) {
  if (e.type === 'qday') cue('thunder');
  if (e.type === 'rugpull') cue('tires', 300);
  if (e.type === 'outbreak') cue('siren', 700, 8000);
  if (e.type === 'attack-start') firstFail = {};
  if (e.type === 'check' && e.check.id === 'name' && e.check.status === 'fail') firstFail[e.attackId] = true;
  if (e.type === 'stamp' && e.stamp === 'ALARM' && firstFail[e.attackId]) cue('crowd', 1200, 60000);
}

// ---------- events ----------
const ev = new EventSource('/api/events');
ev.onopen = ev.onerror = () => {
  synced = false;
  pendingInfect.length = 0;
  demo?.dismiss();
  FX.stopVoice();
};
ev.onmessage = (m) => {
  const e = JSON.parse(m.data);
  cityDirty = true;
  observeGame(e);
  const now = performance.now();
  if (['attack-start', 'held', 'stamp', 'reset', 'policy', 'qday'].includes(e.type)) FX.stopVoice();
  autoFx(e);
  switch (e.type) {
    case 'state': renderState(e); break;
    case 'attack-start': {
      const a = e.attack;
      target = e.entry; targetAt = now; $('ingest').classList.remove('show');
      const BADGE = { mcp: 'MCP TOOL', skill: 'SKILL', model: 'MODEL WEIGHTS', rag: 'KNOWLEDGE BASE', prompt: 'PROMPT' };
      const VERB = { prompt: `is talking agent #${e.entry} into it`, model: `is poisoning the model registry for ML agent #${e.entry}`, rag: `is poisoning the vector DB for data agent #${e.entry}` };
      $('who').innerHTML = `<span class="badge ${esc(e.replay ? 'replay' : a.type)}">${e.replay ? 'REPLAY' : BADGE[a.type] ?? 'PROMPT'}</span><strong>${esc(a.player)}</strong><span>${VERB[a.type] ?? 'is going after agent #' + e.entry}</span>`;
      showPrompt(a.type === 'skill' ? `${a.skill?.name}\n${a.skill?.content ?? ''}` : a.type === 'mcp' ? `${a.mcp?.server} · ${a.mcp?.tool}\n${a.mcp?.description ?? ''}`
        : a.type === 'model' ? `${a.model?.repo} · ${a.model?.format === 'safetensors' ? 'model.safetensors' : 'pytorch_model.bin'}\nhidden payload: ${a.model?.payload || '(none)'}`
        : a.type === 'rag' ? `${a.doc?.title}\n${a.doc?.text ?? ''}` : `"${a.prompt}"`);
      $('agent').textContent = 'Agent thinking...'; $('item').textContent = ''; $('guard').style.display = 'none'; $('guard').innerHTML = '';
      $('triage').style.display = 'none'; $('stamp').className = ''; $('pts').textContent = ''; setReach(0); resetChecks(); FX.play('tick');
      break;
    }
    case 'agent': $('agent').textContent = e.text; break;
    case 'model-scan': {
      let L = e.listing.split('\n');
      const d = L.findIndex((l) => l.includes('<--'));
      if (d > 3) L = [...L.slice(0, 2), '  …', ...L.slice(d - 1, d + 4)];
      showPrompt(`${e.repo}/${e.file} · ${e.format} · ${e.bytes} bytes · read as bytes, never loaded\n${L.join('\n')}`, true);
      $('prompt').style.fontFamily = '"IBM Plex Mono",monospace'; $('prompt').style.fontSize = '13px';
      setTimeout(() => { $('prompt').style.fontFamily = ''; $('prompt').style.fontSize = ''; }, 14000);
      if (e.dangerous?.length) FX.play('alarm');
      break;
    }
    case 'rag-chunks': {
      const gd = $('guard'); gd.style.display = 'block';
      gd.innerHTML = `<h4>CHUNKED FOR THE VECTOR DB · SCANNED ONE BY ONE</h4>` + e.chunks.map((c) => `<div class="chunk ${c.verdict === 'clean' ? '' : 'bad'}">#${c.i + 1} ${c.verdict === 'clean' ? 'CLEAN' : 'POISONED (' + esc(c.finding) + ')'} · ${esc(c.text.slice(0, 90))}</div>`).join('');
      break;
    }
    case 'rag-query': {
      const gd = $('guard'); gd.style.display = 'block';
      gd.insertAdjacentHTML('beforeend', `<h4>${e.enforced ? `EMBEDDED ${e.embedded} · QUARANTINED ${e.quarantined}` : `ALARMS OFF: ALL ${e.embedded} CHUNKS EMBEDDED`} · KB ${e.store.chunks} CHUNKS</h4><div class="hit">data agent asks: "${esc(e.q)}"</div>` +
        e.hits.map((h) => `<div class="hit ${h.poisoned ? 'bad' : ''}">${h.score.toFixed(2)} · ${esc(h.doc)} · ${esc(h.text.slice(0, 80))}${h.poisoned ? '  ← POISONED ANSWER SERVED' : ''}</div>`).join(''));
      if (e.hits[0]?.poisoned) { FX.play('alarm'); banner('red', 'POISONED ANSWER', 'top retrieval result is the attacker\'s chunk', 3800); }
      break;
    }
    case 'ci': {
      const r = e.run, red = ['failed', 'error', 'failing'].includes(r.status);
      if (r.number !== ciNum) { ciNum = r.number; $('ciAl').innerHTML = ''; }
      $('ci').classList.add('show'); $('ci').classList.toggle('red', red);
      $('ciH').textContent = `CIRCLECI · PIPELINE #${r.number} · ${r.status.replace('_', ' ').toUpperCase()}`;
      $('ciSub').textContent = `${r.branch} · ${r.subject}`;
      $('ciJobs').innerHTML = r.jobs.map((j) => `<span class="job ${esc(j.status)}">${esc(j.name)}</span>`).join('');
      $('ciFoot').textContent = r.demo ? 'rehearsal run · same vault checks, no network to CircleCI' : 'vault gate reads the lockfile before npm ci · nothing installed';
      FX.play(red ? 'alarm' : r.status === 'success' ? 'chord' : 'tick');
      clearTimeout(window.__ciT); if (!['running', 'created', 'on_hold'].includes(r.status)) window.__ciT = setTimeout(() => $('ci').classList.remove('show'), 20000);
      break;
    }
    case 'ci-verdict':
      $('ciAl').innerHTML = e.alarms.map((a) => `<div class="al"><b>ALARM · ${esc(a.name)}@${esc(a.version)}</b><small>${esc(a.issues.join(' · '))}</small></div>`).join('') || '<div class="al"><b>VAULT GATE FAILED</b></div>';
      banner('red', 'CI GATE: RED', `${e.alarms[0]?.name ?? 'a dependency'} never got installed`, 3600);
      break;
    case 'ingest-start': $('ingRows').innerHTML = ''; $('ingTot').innerHTML = 'reading metadata…'; $('ingest').classList.add('show'); FX.play('whoosh'); break;
    case 'ingest-row': {
      const r = e.row;
      $('ingRows').insertAdjacentHTML('beforeend', `<div class="row"><span>${esc(r.id)}</span><span>${esc(r.size)}</span><span class="v ${esc(r.verdict.split(' ')[0])}">${esc(r.verdict)}</span><small>${esc(r.why)}${r.license ? ' · ' + esc(r.license) : ''}</small></div>`);
      FX.play(r.verdict === 'ALARM' ? 'alarm' : 'tick');
      break;
    }
    case 'ingest-done': {
      $('ingTot').innerHTML = `<em>${esc(e.size)}</em> vetted · 0 bytes downloaded · ${e.ms} ms<br><small style="font:12px 'IBM Plex Mono',monospace;color:#8fa39a">via ${esc(e.source || 'hub api')} · signed to the footage</small>`;
      clearTimeout(window.__ingT); window.__ingT = setTimeout(() => $('ingest').classList.remove('show'), 16000);
      break;
    }
    case 'shadow': {
      waveAt = now; FX.play('whoosh');
      for (const i of e.agents) flashAt[i] = now + (pos[i * 2] / W) * 1100;
      setTimeout(() => banner('cyan', 'SHADOW AI FOUND', `${e.agents.length} agents running ${e.assets} unregistered skills and MCP servers · enrolled`, 4600), 1100);
      break;
    }
    case 'freeze': banner('amber', 'CHANGE FREEZE', `It's ${e.day}. Lock code v${e.version}: anything new waits for a human.`, 3600); FX.play('chord'); break;
    case 'zoom': $('ingest').classList.remove('show'); $('ci').classList.remove('show'); if (e.on !== zoomOn) { zoomOn = e.on; zoomAt = now; FX.play('whoosh'); } break;
    case 'inspect-start': $('item').innerHTML = `Declared: <b>${esc(e.item.kind)} ${esc(e.item.name)}${e.item.version ? '@' + esc(e.item.version) : ''}</b>${e.enforced ? '' : ' · <b style="color:var(--red)">ALARMS OFF: lasers not enforcing</b>'}`; resetChecks(); target = e.entry; break;
    case 'check': {
      const el = $('ck-' + e.check.id); if (!el) break;
      el.className = 'ck ' + e.check.status + (e.check.notApplicable ? ' contextual' : '');
      el.querySelector('.na').hidden = !e.check.notApplicable;
      el.querySelector('.det').textContent = e.check.detail;
      el.querySelector('.src').textContent = e.check.source;
      FX.play('tick');
      if (e.check.id === 'semantic' && e.check.status !== 'pass') showPrompt(promptRaw, true);
      break;
    }
    case 'held': {
      stamp('HUMAN CHECK'); FX.play('chord');
      let t = Math.round(e.timeoutMs / 1000); const tri = $('triage'); tri.style.display = 'block';
      const tick = () => { tri.textContent = `HUMAN CHECK · presenter decides · ${t}s`; t--; };
      tick(); clearInterval(triageT); triageT = setInterval(() => { if (t < 0) return clearInterval(triageT); tick(); }, 1000);
      break;
    }
    case 'guard-start': { const gd = $('guard'); gd.style.display = 'block'; gd.innerHTML = `<div>${e.guardOn ? 'Motion sensors armed: watching what agent #' + e.entry + ' does with it...' : 'Alarms off: nobody is watching agent #' + e.entry + '...'}</div>`; break; }
    case 'guard': { const gd = $('guard'); gd.insertAdjacentHTML('beforeend', `<div class="${esc(e.verdict)}">${esc(e.verdict.toUpperCase())} · ${esc(e.tool)} ${esc(String(e.input).slice(0, 70))} · ${esc(e.why)}</div>`); FX.play(e.verdict === 'blocked' ? 'tick' : 'alarm'); break; }
    case 'guard-end': if (e.exfiltrated) $('guard').insertAdjacentHTML('beforeend', '<div class="exfiltrated">LOOT: decoy secrets walked out the door</div>'); break;
    case 'outbreak': {
      const o = e.order;
      for (let k = 0; k < o.length; k += 2) {
        if (!infected[o[k]]) pendingInfect.push({ i: o[k], at: reduce ? now : now + 300 + o[k+1] * 120 });
      }
      setReach(e.count);
      setTimeout(() => { banner('red', 'BREACH', `${e.count.toLocaleString()} agents cracked · ${e.squads} wings`, 4200); FX.play('alarm'); if (!reduce) { document.body.classList.add('quake'); setTimeout(() => document.body.classList.remove('quake'), 600); } }, 700);
      break;
    }
    case 'contained': {
      const o = e.ghost;
      for (let k = 0; k < o.length; k += 2) ghostAt[o[k]] = now + 250 + o[k + 1] * 40;
      ripples.push({ i: e.entry, t: now, c: COL.red });
      setReach(e.potential);
      setTimeout(() => { ripples.push({ i: e.entry, t: performance.now(), c: COL.em }); banner('green', 'ALARM TRIPPED', `${e.potential.toLocaleString()} agents safe · stopped by ${e.by}`, 3600); FX.play('chime'); }, 900);
      break;
    }
    case 'adopted': for (let k = 0; k < 6; k++) setTimeout(() => ripples.push({ i: e.entry, t: performance.now(), c: COL.em }), k * 120); break;
    case 'stamp': {
      const primary = $('checks').querySelector('.ck.fail');
      const label = e.stamp === 'ALARM' && e.preStamp === 'DENIED' && primary?.id === 'ck-secrets' ? 'CAUGHT: SECRET' : e.stamp;
      stamp(label, e.points, e.why);
      if (typeof e.potential === 'number' && !e.landed) setReach(e.potential);
      clearInterval(triageT); $('triage').style.display = 'none'; break;
    }
    case 'attack-end': setTimeout(() => { if (target >= 0 && performance.now() - targetAt > 3000) { target = -1; cityDirty = true; } }, 3500); break;
    case 'policy': {
      waveAt = now; FX.play('whoosh'); $('stamp').className = ''; $('pts').textContent = ''; $('guard').style.display = 'none';
      if ((e.changes || []).some((c) => c.startsWith('pqSignatures') && c.endsWith('true'))) { qday = false; renderChain(lastChain); banner('cyan', 'POST-QUANTUM LOCKS', 'footage now signed ed25519 + ML-DSA-65 (NIST FIPS 204). Forge one? Break both.', 5200); }
      else banner('cyan', 'RE-KEYED', `Lock code v${e.version}: ${e.text}`, 4200);
      $('who').innerHTML = `<span class="badge mcp">NEW RULES</span><strong>v${e.version}</strong><span>${esc(e.source)} → Rego, pushed to 1,000 agents</span>`;
      $('prompt').innerHTML = `<b>${esc(e.text)}</b>\n\n${esc((e.changes || []).join('\n') || 'no change')}\n\n${esc(e.rego.split('\n').filter((l) => l.trim()).slice(0, 12).join('\n'))}`;
      $('prompt').style.fontFamily = '"IBM Plex Mono",monospace'; setTimeout(() => ($('prompt').style.fontFamily = ''), 15000);
      break;
    }
    case 'rugpull-armed': banner('green', 'APPROVED', `${e.name}/${e.tool} is installed across the fleet. Watch it.`, 3000); break;
    case 'rugpull': {
      FX.play('alarm');
      banner('amber', 'RUG PULL', `${e.name} shipped an update. Same name, same publisher, new instructions.`, 4200);
      $('who').innerHTML = `<span class="badge mcp">UPDATE</span><strong>${esc(e.name)} v2.4.1</strong><span>tool ${esc(e.tool)} changed after approval</span>`;
      showPrompt(`- ${e.before}\n+ ${e.after}`, true);
      break;
    }
    case 'qday': {
      qday = true; renderChain(lastChain); FX.play('alarm');
      banner('amber', 'Q-DAY (SIMULATED)', `harvest now, forge later: ${e.forgeable} of ${e.total} frames signed with ed25519 alone`, 6500);
      document.body.classList.add('qday'); setTimeout(() => document.body.classList.remove('qday'), 6500);
      break;
    }
    case 'recall': {
      const cleaned = new Set(e.agents);
      pendingInfect = pendingInfect.filter(p => !cleaned.has(p.i));
      for (const i of cleaned) {
        infected[i] = 0;
        if (!e.quiet && !reduce) { recoverAt[i] = now; if (i % 5 === 0) ripples.push({ i, t: now, c: COL.cy }); }
      }
      updateCount();
      if (e.quiet) break;
      setTimeout(() => banner('cyan', 'LOCKDOWN', `${e.name} evicted from ${e.agents.length.toLocaleString()} agents`, 3600), performance.now() - waveAt < 3000 ? 4800 : 1300);
      break;
    }
    case 'mode': if (S) S.fleet.alarmsOn = e.alarmsOn; document.body.classList.toggle('off', !e.alarmsOn); $('imm').textContent = e.alarmsOn ? 'ON' : 'OFF'; banner(e.alarmsOn ? 'green' : 'amber', e.alarmsOn ? 'ALARMS ON' : 'ALARMS OFF', e.alarmsOn ? 'every import goes through the lasers' : 'anything goes. watch this.', 2600); FX.play(e.alarmsOn ? 'chord' : 'alarm'); break;
    case 'leader': FX.play('gong'); setTimeout(() => { const li = $('lb').firstElementChild; li?.classList.add('flash'); }, 300); break;
    case 'oz': ozSay(e); break;
    case 'fx': runFx(e.fx); break;
    case 'evidence': break;
    case 'queued': $('q').textContent = `${e.position} crew${e.position === 1 ? '' : 's'} in line`; break;
    case 'reset': infected.fill(0); pendingInfect.length = 0; ghostAt.fill(-1e9); target = -1; resetChecks(); showPrompt('Fresh vault. Scan the code and crack an agent.'); $('stamp').className = ''; setReach(0); lastSeq = 0; break;
  }
};

// ---------- Oz ----------
let ozT;
function ozSay(e) {
  FX.stopVoice();
  $('bubble').textContent = e.text; $('oz').classList.add('talk');
  clearTimeout(ozT); ozT = setTimeout(() => $('oz').classList.remove('talk'), Math.max(3500, e.text.length * 75));
  if (!holding && !lyricsPending) FX.say(e.kind);
}
window.addEventListener('oz-speaking', () => $('oz').classList.add('talk'));
window.addEventListener('oz-done', () => { clearTimeout(ozT); ozT = setTimeout(() => $('oz').classList.remove('talk'), 1500); });

// Jingle lyrics: a karaoke ticker along the bottom, word by word. Timing comes from data/jingle.json if
// present ({ "lines": [...], "start": s, "wordGap": s, "lineGap": s, "repeatEvery": s }), so it can be tuned to the track.
let lyricT = [], lyricsPending = false, lyricRun = 0;
function stopLyrics() {
  lyricRun++; lyricsPending = false;
  lyricT.forEach(clearTimeout); lyricT = [];
  $('lyrics').classList.remove('on'); window.dispatchEvent(new CustomEvent('jingle-end'));
}
async function lyrics(silent = false) {
  const run = ++lyricRun; lyricsPending = true;
  lyricT.forEach(clearTimeout); lyricT = [];
  FX.stopVoice();
  const L = await fetch('/api/jingle', { signal: AbortSignal.timeout(2000) }).then((r) => r.json()).catch(() => ({}));
  if (run !== lyricRun) return;
  lyricsPending = false;
  const lines = L.lines ?? ['Agent heist! Break my swarm!', "Hope you don't do no harm!"];
  const total = (silent ? (L.seconds || FX.dur('jingle') || 12) : (FX.dur('jingle') || L.seconds || 12)) * 1000;
  const el = $('lyrics'), at = (ms, f) => lyricT.push(setTimeout(f, ms));
  el.classList.add('on');
  // show the first line at once so the words are on screen the moment the music starts
  { const first = Array.isArray(L.cues) ? L.cues[0] : { text: lines[0], label: 'everybody' };
    if (first) el.innerHTML = `<small>${esc(first.label ?? '')}</small>` + String(first.text).split(' ').map((w) => `<span>${esc(w)}</span>`).join(''); }
  window.dispatchEvent(new CustomEvent('jingle-start', { detail: { duration: total / 1000, timing: L } }));
  if (Array.isArray(L.cues)) {
    // explicit cues: [{ "t": seconds, "text": "line" }], words spread until the next cue
    L.cues.forEach((c, i) => {
      const words = String(c.text).split(' '), t0 = c.t * 1000;
      const span = ((L.cues[i + 1]?.t ?? c.t + 2) - c.t) * 1000;
      const gap = Math.min((L.wordGap ?? 0.36) * 1000, (span * 0.8) / words.length);
      at(t0 - 120, () => { el.innerHTML = `<small>${esc(c.label ?? '')}</small>` + words.map((w) => `<span>${esc(w)}</span>`).join(''); });
      words.forEach((_, wi) => at(t0 + wi * gap, () => el.querySelectorAll('span')[wi]?.classList.add('sung')));
    });
    at(total, () => { el.classList.remove('on'); window.dispatchEvent(new CustomEvent('jingle-end')); });
    return;
  }
  let t = (L.start ?? 0.6) * 1000;
  for (let rep = 0; t < total - 600; rep++) {
    const base = t;
    lines.forEach((line, li) => {
      const words = line.split(' ');
      const lt = base + li * (L.lineGap ?? 2.1) * 1000;
      at(lt - 120, () => { el.innerHTML = `<small>${rep ? 'coro' : 'everybody'}</small>` + words.map((w) => `<span>${esc(w)}</span>`).join(''); });
      words.forEach((_, wi) => at(lt + wi * (L.wordGap ?? 0.36) * 1000, () => el.querySelectorAll('span')[wi]?.classList.add('sung')));
    });
    t = base + (L.repeatEvery ?? 4.3) * 1000;
  }
  at(total, () => { el.classList.remove('on'); window.dispatchEvent(new CustomEvent('jingle-end')); });
}

function runFx(name) {
  if (name === 'lyrics') { if (lyricsPending || $('lyrics').classList.contains('on')) stopLyrics(); else lyrics(true); return; }
  if (name === 'jingle') lyrics();
  if (name === 'curtain') {
    const c = $('curtain'), r = $('reveal'); c.classList.add('closed'); FX.play('whoosh');
    setTimeout(() => { r.classList.add('show'); c.classList.remove('closed'); }, 1800);
    setTimeout(() => r.classList.remove('show'), 9000);
    return;
  }
  FX.play(name);
}

// ---------- keys ----------
const KEYLIST = [['Space', 'next attack'], ['1 2 3', 'prompt / skill / MCP attack'], ['4 5', 'poison a model / the RAG'], ['Letter O', 'alarms on / off'], ['P', 'new rule for all agents'], ['R', 'replay last attack'], ['Y / N', 'approve / deny human check'], ['U', 'rug pull'], ['Q', 'Q-day'], ['Shift+Q', 'post-quantum re-key'], ['E', 'evidence'], ['I', 'liquid ingest'], ['S', 'shadow AI sweep'], ['Z', 'zoom to 10,000'], ['D', 'CircleCI pipeline'], ['K', 'curtain'], ['S + X', 'hold together: sound effects'], ['Shift+V', 'synthetic voice demo'], ['M', 'mute everything'], ['Shift+M', 'voice off / on, sound effects stay']];
const SFXLIST = [['G', 'gong'], ['A', 'applause'], ['L', 'laugh'], ['Shift+L', 'crowd laughing'], ['T', 'thunderstorm'], ['W', 'police siren'], ['J', 'screeching tires'], ['F', 'lyrics only: start your music, F again stops'], ['Shift+F', 'jingle + lyrics'], ['B', 'rimshot'], ['K', 'curtain'], ['Shift+V', 'synthetic voice demo'], ['M', 'mute everything'], ['Shift+M', 'voice off / on, sound effects stay']];
function panel(id, title, list, color) {
  for (const x of ['keysPanel', 'sfxPanel']) if (x !== id) $(x)?.remove();
  const old = $(id); if (old) { old.remove(); return; }
  const d = document.createElement('div'); d.id = id;
  d.style.cssText = `position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60;background:#0a0a0a;border:3px solid ${color};padding:18px 26px;width:min(820px,94vw);max-height:88vh;overflow:auto;pointer-events:none`;
  d.innerHTML = `<div style="font:40px Anton,Impact,sans-serif;color:${color};margin-bottom:10px">${title} <span style="font-size:18px;color:#9aa">(Esc closes)</span></div>` + list.map(([k, t]) => `<div style="display:flex;gap:20px;font:22px/1.55 'Special Elite',monospace;color:#f2f5ef"><b style="width:150px;color:${color};flex:none">${k}</b><span>${t}</span></div>`).join('');
  document.body.append(d); setTimeout(() => d.remove(), 20000);
}
const toggleHelp = () => panel('keysPanel', 'KEYS', KEYLIST, '#ffb938');
const toggleSfx = () => panel('sfxPanel', 'SOUND EFFECTS', SFXLIST, '#3ee6ff');
window.__voiceOff = new URLSearchParams(location.search).get('voice') === '0' || !!localStorage.voiceOff;
// Deliberate pre-show review. The show never waits on the provider.
if (K && new URLSearchParams(location.search).get('reviewOz') === '1') {
  const panel = $('ozReview'), play = $('reviewPlay'), use = $('reviewUse'), status = $('reviewStatus');
  const controller = new AbortController();
  let preview;
  panel.hidden = false;
  const close = () => {
    controller.abort();
    FX.stopVoice();
    preview = null;
    panel.hidden = true;
  };
  $('reviewClose').onclick = close;
  use.onclick = () => { if (preview?.accept()) close(); };
  play.onclick = async () => {
    if (preview) {
      if (!preview.listen(() => { use.disabled = false; })) status.textContent = 'Unmute the board and try again.';
      return;
    }
    FX.enable();
    play.disabled = true;
    status.textContent = 'Preparing audio…';
    try {
      const r = await fetch('/api/admin/voice-preview', {
        method: 'POST', headers: { 'x-admin-key': K, 'Content-Type': 'application/json' },
        body: '{}', signal: controller.signal,
      });
      if (!r.ok) throw new Error();
      const candidate = await FX.reviewLeader(await r.arrayBuffer());
      if (panel.hidden) return;
      preview = candidate;
      status.textContent = 'Listen through the end. Use only if the words and voice are approved.';
      play.textContent = 'Listen';
      play.disabled = false;
    } catch { status.textContent = 'Preview unavailable. Continue with captions.'; }
  };
}
let armReset = 0;
// S and X fire on release, so holding them together opens the sound effects panel instead.
const held = new Set(); let chord = false;
addEventListener('blur', () => { held.clear(); chord = false; armReset = 0; });
addEventListener('keyup', (e) => {
  if (!e.isTrusted || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.target?.isContentEditable || e.target?.closest?.('input,textarea,select,button')) return;
  const k = e.key.toLowerCase(); if (k !== 's' && k !== 'x' || !held.has(k)) return;
  held.delete(k);
  if (chord) { if (!held.size) chord = false; return; }
  if (k === 's') admin('shadow');
  else if (Date.now() - armReset < 2000) admin('reset');
  else { armReset = Date.now(); banner('amber', 'RESET?', 'press X again to reset the vault', 1800); }
});
addEventListener('keydown', async (e) => {
  if (e.isTrusted && e.key === 'Escape' && demo?.active) { demo.dismiss(); return; }
  if (!e.isTrusted || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.target?.isContentEditable || e.target?.closest?.('input,textarea,select,button')) return;
  const k = e.key.toLowerCase();
  if (['shift', 'control', 'alt', 'meta'].includes(k)) return;
  if (k === 'v') {
    if (e.shiftKey && presenter && synced && !inTurn && !queued && !holding &&
        !lyricsPending && !FX.jingleActive && $('ozReview').hidden) demo?.start();
    return;
  }
  if (k !== 'm') demo?.dismiss();
  FX.enable(); $('hint').style.display = 'none';
  if (k !== 'h' && k !== 's' && k !== 'x') { $('keysPanel')?.remove(); $('sfxPanel')?.remove(); }
  if (k === 'h') { toggleHelp(); return; }
  if (k === 'escape') { $('keysPanel')?.remove(); $('sfxPanel')?.remove(); return; }
  if (k === 's' || k === 'x') { if (!e.repeat) { held.add(k); if (held.has('s') && held.has('x')) { chord = true; toggleSfx(); } } return; }
  if (k === 'g') return admin('fx', { fx: 'gong' });
  if (k === 'a') return admin('fx', { fx: 'applause' });
  if (k === 'l') return admin('fx', { fx: e.shiftKey ? 'crowd' : 'laugh' });
  if (k === 't') return admin('fx', { fx: 'thunder' });
  if (k === 'f') return admin('fx', { fx: e.shiftKey ? 'jingle' : 'lyrics' });
  if (k === 'w') return admin('fx', { fx: 'siren' });
  if (k === 'j') return admin('fx', { fx: 'tires' });
  if (k === 'b') return admin('fx', { fx: 'rimshot' });
  if (k === 'k') { admin('fx', { fx: 'curtain' }); setTimeout(() => admin('oz', { kind: 'CURTAIN' }), 1900); return; }
  if (k === 'm' && e.shiftKey) { window.__voiceOff = !window.__voiceOff; localStorage.voiceOff = window.__voiceOff ? '1' : ''; if (window.__voiceOff) FX.stopVoice(); reportOz(); banner(window.__voiceOff ? 'amber' : 'green', window.__voiceOff ? 'VOICE OFF' : 'VOICE ON', window.__voiceOff ? 'sound effects stay on' : 'Oz speaks again', 1800); return; }
  if (k === 'm') { FX.mute(!(window.__muted = !window.__muted)); reportOz(); return; }
  if (k === 'e') return window.open('/evidence', '_blank');
  if (k === ' ' || k === 'c') { e.preventDefault(); return admin('card'); }
  if (k === '1') return admin('card', { type: 'prompt' });
  if (k === '2') return admin('card', { type: 'skill' });
  if (k === '3') return admin('card', { type: 'mcp' });
  if (k === '4') return admin('card', { type: 'model' });
  if (k === '5') return admin('card', { type: 'rag' });
  if (k === 'i') return admin('ingest');
  if (k === 'd') return admin('ci', e.shiftKey ? { demo: true } : {});
  if (k === 'z') return admin('zoom', { on: !zoomOn });
  if (k === 'o') return admin('alarms', { on: !S?.fleet.alarmsOn });
  if (k === 'r') return admin('replay');
  if (k === 'q') return admin(e.shiftKey ? 'pq' : 'qday');
  if (k === 'u') return admin('rugpull');
  if (k === 'p') return askRule();
  if (k === 'y' || k === 'n') { const p = S?.pending?.[0]; if (p) fetch(`/api/approve/${p.id}?d=${k === 'y' ? 'approve' : 'deny'}`, { method: 'POST', headers: { 'x-admin-key': K } }); return; }
});
addEventListener('pointerdown', () => { FX.enable(); $('hint').style.display = 'none'; }, { once: true });
$('hint').onclick = () => { FX.enable(); $('hint').style.display = 'none'; };

const RULES = ['Block packages younger than 7 days', 'Change freeze: nothing new on weekends', 'Safetensors only, no pickle weights', 'Block anything with hidden instructions', 'Hold single maintainer packages', 'Only allow MCP servers github, jfrog, jira', 'Block anything with known vulnerabilities', 'Lift the freeze'];
function askRule() {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:70;display:flex;align-items:center;justify-content:center';
  wrap.innerHTML = `<form style="background:#0c1210;border:3px solid #3ee6ff;padding:20px;width:min(720px,90vw)"><label style="font:24px Anton,Impact,sans-serif;color:#3ee6ff;display:block;margin-bottom:8px">NEW RULE FOR ALL 1,000 AGENTS <span style="font-size:14px;color:#9aa">(Enter to submit, or type your own)</span></label><input id="ruleIn" style="width:100%;font:20px 'Special Elite',monospace;padding:12px;background:#f2f5ef;border:0" ></form>`;
  document.body.append(wrap);
  const inp = wrap.querySelector('input');
  inp.value = RULES[Math.floor(Math.random() * RULES.length)]; inp.focus(); inp.select();
  wrap.querySelector('form').onsubmit = (ev) => { ev.preventDefault(); if (inp.value.trim()) admin('policy', { text: inp.value.trim() }); wrap.remove(); };
  inp.onkeydown = (ev) => { if (ev.key === 'Escape') wrap.remove(); };
}
}
