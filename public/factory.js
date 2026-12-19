// The floor: a thin client. It reads /api/state and /api/events, feeds factory-model.js, and paints.
import { LASERS, MACHINES, PORTS, STEPS, PILLS, newModel, reduce, applyState, takeDots, machines, ports, spreadLine, logOf, machineView, verified } from '/static/factory-model.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const model = newModel();
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Geometry: machines on the main belt (y 230), the human check below the laser bank, ports on the walls.
const G = { queue: [95, 230, 120], agent: [250, 230, 120], gate: [410, 230, 120], lasers: [590, 230, 170], human: [590, 400, 130], guard: [850, 230, 120], evidence: [1000, 230, 120] };
const H = 110;
const PORT_AT = { phones: [95, 32], hook: [250, 32], registry: [590, 32], ci: [1000, 32], ntfy: [590, 510], screen: [850, 510] };
const BELTS = {
  'phones-queue': 'M95 52V175', 'hook-agent': 'M250 52V175', 'queue-agent': 'M155 230H190', 'agent-gate': 'M310 230H350', 'gate-lasers': 'M470 230H505',
  'registry-lasers': 'M590 52V175', 'lasers-human': 'M590 285V345', 'human-ntfy': 'M590 455V490', 'lasers-guard': 'M675 230H790',
  'human-guard': 'M655 400H850V285', 'human-evidence': 'M655 400H1000V285', 'guard-evidence': 'M910 230H940', 'lasers-evidence': 'M655 175V135H1000V175', 'ci-evidence': 'M1000 52V175',
};
const ZONES = [['INTAKE', 20, 305], ['VAULT', 335, 420], ['RESPONSE', 770, 310]];
const ICON = {
  queue: ['........', '#######.', '#.....#.', '#######.', '.#######', '.#.....#', '.#######', '........'],
  agent: ['...##...', '...##...', '.######.', '##.##.##', '########', '#.####.#', '.######.', '..#..#..'],
  gate: ['..####..', '.######.', '###..###', '###..###', '###..###', '###..###', '###..###', '########'],
  human: ['..####..', '..####..', '..####..', '...##...', '.######.', '########', '#.####.#', '..#..#..'],
  guard: ['########', '########', '###..###', '###..###', '.######.', '.######.', '..####..', '...##...'],
  evidence: ['.######.', '########', '###..###', '##....##', '##....##', '###..###', '########', '.######.'],
};
const pixels = (rows, x, y, s) => rows.flatMap((r, j) => [...r].map((c, i) => c === '#' ? `<rect class="px" x="${x + i * s}" y="${y + j * s}" width="${s}" height="${s}"/>` : '')).join('');

function build() {
  const tiles = Array.from({ length: 28 }, (_, i) => `<path class="tile" d="M${i * 40} 64V478"/>`).join('') + Array.from({ length: 11 }, (_, i) => `<path class="tile" d="M0 ${64 + i * 40}H1100"/>`).join('');
  const walls = ['<rect class="wall" x="0" y="0" width="1100" height="64"/>', '<rect class="wall" x="0" y="478" width="1100" height="62"/>']
    .concat([62, 480].flatMap((y) => Array.from({ length: 55 }, (_, i) => `<path class="hatch" d="M${i * 20} ${y + 2}l10 -4"/>`))).join('');
  const zones = ZONES.map(([n, x, w], i) => `<rect class="zone" x="${x}" y="96" width="${w}" height="374"/><text class="zonetag" x="${x + 12}" y="118">LINE ${i + 1} · ${n}</text>`).join('');
  const belts = Object.entries(BELTS).map(([id, d]) => `<path class="belt" id="b-${id}" d="${d}"/>`).join('');
  const mach = MACHINES.map((mc) => {
    const [cx, cy, w] = G[mc.id], x = cx - w / 2, y = cy - H / 2;
    const art = mc.id === 'lasers' ? LASERS.map((id, i) => `<rect class="lz" id="lz-${id}" x="${cx - 74 + i * 22}" y="${y + 34}" width="16" height="22"><title>${id}</title></rect>`).join('') : pixels(ICON[mc.id], cx - 16, y + 26, 4);
    return `<g class="machine off" id="m-${mc.id}" role="button" tabindex="0" data-m="${mc.id}"><rect class="shade" x="${x + 5}" y="${y + 5}" width="${w}" height="${H}"/>
<rect class="body" x="${x}" y="${y}" width="${w}" height="${H}"/><text class="mname" x="${x + 8}" y="${y + 17}">${mc.name}</text><rect class="beacon" x="${x + w - 20}" y="${y + 7}" width="11" height="11"/>${art}
<rect class="lcdbox" x="${x + 8}" y="${y + H - 32}" width="${w - 16}" height="24"/><text class="lcd" id="lcd-${mc.id}" x="${cx}" y="${y + H - 15}" text-anchor="middle">OFF</text></g>`;
  }).join('');
  const prt = PORTS.map((p) => {
    const [cx, cy] = PORT_AT[p.id], x = cx - 75, y = cy - 20;
    return `<g class="port off" id="p-${p.id}" role="img" aria-label="${p.name} port"><title id="pt-${p.id}">${p.name}</title><rect class="shade" x="${x + 4}" y="${y + 4}" width="150" height="40"/><rect class="body" x="${x}" y="${y}" width="150" height="40"/>
<rect class="led" x="${x + 8}" y="${y + 8}" width="12" height="12"/><text class="pname" x="${x + 26}" y="${y + 18}">${p.name}</text><text class="ptext" id="ptx-${p.id}" x="${x + 8}" y="${y + 34}">OFF</text></g>`;
  }).join('');
  $('floor').innerHTML = `<defs><pattern id="stripe" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--panel)"/><rect width="3" height="6" fill="var(--warn)"/></pattern></defs>
<rect width="1100" height="540" fill="var(--floor)"/>${tiles}${walls}${zones}${belts}<g id="dots"></g>${mach}${prt}`;
}

// Belts: one dot per event. With reduced motion the belt flashes instead of moving.
const live = [];
function spawn(d) {
  const path = $('b-' + d.seg);
  if (!path || document.hidden) return;
  if (calm) { path.classList.add('flash'); setTimeout(() => path.classList.remove('flash'), 450); return; }
  if (live.length > 60) return;
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  el.setAttribute('r', 6); el.setAttribute('class', 'dot ' + (d.tone === 'fail' ? 'fail' : d.tone === 'warn' ? 'warn' : d.tone === 'pass' ? 'pass' : ''));
  $('dots').append(el);
  if (!live.length) requestAnimationFrame(tick);
  live.push({ el, path, len: path.getTotalLength(), t0: performance.now(), dur: 900 });
}
function tick(now) {
  for (let i = live.length - 1; i >= 0; i--) {
    const d = live[i], f = Math.min(1, (now - d.t0) / d.dur), p = d.path.getPointAtLength(f * d.len);
    d.el.setAttribute('cx', p.x); d.el.setAttribute('cy', p.y);
    if (f >= 1) { d.el.remove(); live.splice(i, 1); }
  }
  if (live.length) requestAnimationFrame(tick);
}

// Drawer: an attack or a machine. Focus moves in on open and back to the opener on close.
let sel = null, opener = null;
const lamp = (a) => LASERS.map((id) => `<span class="pill ${a.checks[id] ? ({ pass: 'cleared', warn: 'held', fail: 'alarm' })[a.checks[id].status] : ''}" title="${id}">${id.slice(0, 2)}</span>`).join(' ');
function attackTitle(a) { return `${a.type || 'attack'} · ${a.item?.name ?? (a.prompt || a.id).slice(0, 40)}`; }
function attackView(a) {
  const n = Object.values(a.checks), bad = n.filter((c) => c.status === 'fail').length, warn = n.filter((c) => c.status === 'warn').length;
  const detail = {
    extract: a.item ? `${a.item.kind} ${a.item.name}${a.item.excerpt ? ': ' + a.item.excerpt : ''}` : 'waiting for the agent to pick something up',
    inspect: n.length ? `${n.length} of 7 lasers, ${bad} failed, ${warn} warned<br>${lamp(a)}` : 'lasers are idle',
    decide: a.stamped ? `${a.label} by ${a.approver || 'the vault'}` : a.held ? 'waiting for a human' : a.steps.decide === 'doing' ? 'deciding' : 'not yet',
    record: a.evidence ? `frame #${a.evidence.seq} ${String(a.evidence.hash).slice(0, 10)}` : a.guard ? 'runtime guard is watching' : 'not yet',
  };
  const word = { pending: 'pending', doing: 'in progress', done: 'done' };
  return `<span class="pill ${a.status}">${PILLS[a.status]}</span>
<dl><dt>Attack</dt><dd>${esc(a.type)} by ${esc(a.player)}${a.sender ? ` (sent as an ${esc(a.sender)} note)` : ''}${a.prompt ? ': ' + esc(a.prompt.slice(0, 140)) : ''}</dd><dt>Entry agent</dt><dd>${a.entry == null ? 'not picked yet' : '#' + a.entry}</dd><dt>Session</dt><dd>${esc(a.session)}</dd></dl>
<ol class="steps">${STEPS.map(([k, name]) => `<li class="step ${a.steps[k]}"><b>${name}</b><em>${word[a.steps[k]]}</em><p>${detail[k]}</p></li>`).join('')}</ol>
<p class="outcome">${a.outcome ? esc(a.outcome) : 'No outcome yet.'}</p><ul id="dlog" aria-label="Event log">${logOf(a).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`;
}
function machineBody(id) {
  const v = machineView(model, id);
  return `<span class="pill lcd">${esc(v.lcd)}</span>${v.beacon ? ' <span class="pill alarm">Beacon on</span>' : ''}
<dl><dt>Line</dt><dd>${v.line}</dd><dt>Does</dt><dd>${esc(v.blurb)}</dd></dl>
<ul id="dlog" aria-label="Recent events">${v.lines.length ? v.lines.map((l) => `<li>${esc(l)}</li>`).join('') : '<li>No events yet.</li>'}</ul>`;
}
function paintDrawer() {
  if (!sel) return;
  const a = sel.kind === 'attack' ? model.attacks[sel.id] : null;
  if (sel.kind === 'attack' && !a) return closeDrawer();
  $('dtitle').textContent = a ? attackTitle(a) : MACHINES.find((m) => m.id === sel.id).name;
  const log = $('dlog'), pinned = !log || log.scrollTop + log.clientHeight >= log.scrollHeight - 4;
  $('dbody').innerHTML = a ? attackView(a) : machineBody(sel.id);
  if (pinned) $('dlog').scrollTop = 1e6; else $('dlog').scrollTop = log.scrollTop;
}
function openDrawer(s, from) {
  const was = sel; sel = s; opener = was ? opener : from?.dataset.a ? `[data-a="${from.dataset.a}"]` : `[data-m="${from?.dataset.m}"]`;
  $('drawer').hidden = false; paintDrawer(); if (!was) $('dtitle').focus();
}
function closeDrawer() {
  if (!sel) return;
  sel = null; $('drawer').hidden = true; document.querySelector(opener ?? 'body')?.focus?.(); opener = null;
}

// Painting, at most once per frame.
let listHtml = '', dirty = false, lastSay = 0, saidFor = '';
const say = (t) => { const n = Date.now(); if (n - lastSay > 1500 && t !== saidFor) { $('say').textContent = t; lastSay = n; saidFor = t; } };
function paint() {
  dirty = false;
  const mm = machines(model), pp = ports(model), a = model.attacks[model.latest];
  for (const mc of MACHINES) {
    const r = mm[mc.id], g = $('m-' + mc.id);
    g.classList.toggle('off', r.lcd === 'OFF'); g.classList.toggle('busy', r.active > 0); g.classList.toggle('alarm', r.beacon);
    $('lcd-' + mc.id).textContent = r.lcd;
    g.setAttribute('aria-label', `${mc.name}, ${r.lcd}${r.beacon ? ', beacon on' : ''}. Open details`);
  }
  for (const id of LASERS) $('lz-' + id).setAttribute('class', 'lz ' + (a?.checks[id]?.status ?? ''));
  for (const p of PORTS) {
    const r = pp[p.id], g = $('p-' + p.id);
    g.setAttribute('class', 'port ' + r.led); $('ptx-' + p.id).textContent = r.text;
    g.setAttribute('aria-label', `${p.name} port: ${r.text.toLowerCase()}`);
    $('pt-' + p.id).textContent = `${p.name}: ${r.text}` + (p.id === 'registry' && r.led === 'standin' ? '. JFrog is off, so this is a stand-in, not the real registry.' : p.id === 'hook' && r.led === 'standin' ? '. A mock agent is playing the part of Claude Code.' : '');
  }
  $('spread').innerHTML = `Fleet: <b>${esc(spreadLine(model))}</b>`;
  const list = model.order.length ? model.order.slice(0, 12).map((id) => { const x = model.attacks[id]; return `<li><button type="button" data-a="${id}"><span class="pill ${x.status}">${PILLS[x.status]}</span><span class="t">${esc(attackTitle(x))}<small>${esc(x.player)}${x.entry == null ? '' : ' · agent #' + x.entry}</small></span></button></li>`; }).join('')
    : '<li class="empty">No attacks yet. Send one from <a href="/play">/play</a> and watch it ride the belts.</li>';
  if (list !== listHtml) { listHtml = list; $('alist').innerHTML = list; } // repaint only on change, so keyboard focus stays
  paintDrawer();
}
const later = () => { if (!dirty) { dirty = true; requestAnimationFrame(paint); } };

// Wiring
document.addEventListener('click', (e) => {
  const m = e.target.closest?.('[data-m]'), b = e.target.closest?.('[data-a]');
  if (m) openDrawer({ kind: 'machine', id: m.dataset.m }, m); else if (b) openDrawer({ kind: 'attack', id: b.dataset.a }, b);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeDrawer();
  else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-m]')) { e.preventDefault(); openDrawer({ kind: 'machine', id: e.target.dataset.m }, e.target); }
});
$('dclose').addEventListener('click', closeDrawer);

let verifyAt = 0;
async function verify() { try { verified(model, (await (await fetch('/api/evidence/verify')).json()).links); later(); } catch {} }
async function poll() { try { applyState(model, await (await fetch('/api/state')).json()); later(); } catch {} }

function connect() {
  const es = new EventSource('/api/events');
  es.onopen = () => { $('conn').textContent = 'live'; $('conn').classList.remove('bad'); };
  es.onerror = () => { $('conn').textContent = 'reconnecting'; $('conn').classList.add('bad'); };
  es.onmessage = (m) => {
    let e; try { e = JSON.parse(m.data); } catch { return; }
    reduce(model, e);
    for (const d of takeDots(model)) spawn(d);
    if (e.type === 'stamp') { const a = model.attacks[e.attackId]; if (a) say(`${attackTitle(a)}: ${PILLS[a.status]}`); }
    if (e.type === 'held') say('Human check is waiting');
    if (e.type === 'evidence' && Date.now() - verifyAt > 4000) { verifyAt = Date.now(); verify(); }
    later();
  };
}
build(); paint(); poll(); verify(); connect();
setInterval(poll, 8000); // phones and boards come and go without an event
