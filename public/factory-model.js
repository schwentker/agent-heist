// The factory floor's brain. No DOM, no timers: state snapshots and SSE events go in; machine readouts, port LEDs,
// per-attack records (the drawer) and conveyor dots come out. reduce() changes the model in place and returns it.
export const LASERS = ['name', 'age', 'vulns', 'registry', 'semantic', 'manipulation', 'secrets'];
export const MACHINES = [
  { id: 'queue', name: 'Queue', line: 'Intake', blurb: 'Attacks from phones wait here, one at a time.' },
  { id: 'agent', name: 'Fleet agent', line: 'Intake', blurb: 'A crew agent picks an attack up and reaches for the asset.' },
  { id: 'gate', name: 'Vault gate', line: 'Vault', blurb: 'Every import stops here to be inspected before it is stamped.' },
  { id: 'lasers', name: 'Laser bank', line: 'Vault', blurb: 'Seven lasers read the asset: name, age, vulns, registry, semantic, manipulation, secrets.' },
  { id: 'human', name: 'Human check', line: 'Vault', blurb: 'A person signs off when the lasers warn or a change freeze is on.' },
  { id: 'guard', name: 'Runtime guard', line: 'Response', blurb: 'Watches what an approved skill or MCP tool makes the agent do.' },
  { id: 'evidence', name: 'Evidence', line: 'Response', blurb: 'Every decision is signed into a hash-linked chain.' },
];
export const PORTS = [
  { id: 'phones', name: 'Phones' }, { id: 'hook', name: 'Claude Code hook' }, { id: 'registry', name: 'Registry' },
  { id: 'ntfy', name: 'ntfy' }, { id: 'ci', name: 'CircleCI' }, { id: 'screen', name: 'Big screen' },
];
// Which SSE types belong to which machine: the machine drawer lists these lines.
export const MACHINE_EVENTS = {
  queue: ['queued', 'queue'], agent: ['attack-start', 'agent', 'rag-query', 'rag-chunks', 'model-scan', 'attack-end'],
  gate: ['inspect-start', 'freeze', 'stamp'], lasers: ['check'], human: ['held'], guard: ['guard-start', 'guard', 'guard-end'],
  evidence: ['evidence', 'outbreak', 'contained', 'adopted'],
};
// Conveyor segments: a dot rides one of these per event.
export const SEGMENTS = ['phones-queue', 'hook-agent', 'queue-agent', 'agent-gate', 'gate-lasers', 'registry-lasers', 'lasers-human', 'human-ntfy',
  'lasers-guard', 'human-guard', 'guard-evidence', 'lasers-evidence', 'human-evidence', 'ci-evidence'];
export const STEPS = [['extract', 'Extract'], ['inspect', 'Inspect'], ['decide', 'Decide'], ['record', 'Record']];
export const PILLS = { queued: 'Queued', investigating: 'Investigating', held: 'Held', cleared: 'Cleared', alarm: 'Alarm' };

export const newModel = () => ({
  state: null, alarmsOn: true, guardOn: true, queueN: 0, attacks: {}, order: [], dots: [], feed: [], latest: null, verifyOk: null,
  spread: { outbreaks: 0, contained: 0, recalls: 0 },
});

const ms = (at) => Date.parse(at) || 0;
const clip = (s, n = 90) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const rec = (m, id) => {
  if (!id) return null;
  if (!m.attacks[id]) {
    m.attacks[id] = { id, session: id, type: '', player: '', prompt: '', sender: '', entry: null, item: null, status: 'queued', startAt: null,
      steps: { extract: 'pending', inspect: 'pending', decide: 'pending', record: 'pending' }, checks: {}, nChecks: 0, failed: false,
      held: false, wasHeld: false, stamped: false, ended: false, enforced: true, guard: false, guardDone: false, caught: false, landed: false, agentError: false,
      label: '', approver: '', outcome: '', spreadBy: '', spreadCount: 0, evidence: null, lines: [] };
    m.order.unshift(id);
    if (m.order.length > 30) delete m.attacks[m.order.pop()];
  }
  return m.attacks[id];
};
const all = (m) => m.order.map((id) => m.attacks[id]);
export const running = (m) => all(m).filter((a) => a.startAt != null && !a.ended);
// A held event names a player, not an attack: find that player's open attack.
const heldFor = (m, player) => { const open = running(m).filter((a) => !a.stamped); return open.find((a) => a.player === player) ?? open[0] ?? null; };

// Pill: Investigating until the stamp; Held while a human decides; then Cleared (clean, or contained by the guard)
// or Alarm (a laser failed, the vault denied it, or it broke out into the fleet).
const statusOf = (a) => {
  if (a.stamped) return a.label === 'CAUGHT' && !a.landed ? 'cleared' : a.landed || a.label === 'CRACKED' || a.label === 'ALARM' || a.failed ? 'alarm' : 'cleared'; // a runtime-guard catch held, so it reads Cleared
  if (a.held) return 'held';
  if (a.failed) return 'alarm';
  return a.startAt == null ? 'queued' : 'investigating';
};

// "+Ns TYPE text": seconds since the attack began (time spent waiting in the queue counts as +0).
export const fmtLine = (l, a) => `+${Math.max(0, (l.at - (a?.startAt ?? l.at)) / 1000).toFixed(1)}s ${l.type.toUpperCase()} ${l.text}`;
const log = (m, a, e, text) => {
  const l = { at: ms(e.at), type: e.type, text, attackId: a?.id ?? null };
  a?.lines.push(l);
  m.feed.push(l); if (m.feed.length > 150) m.feed.shift();
};
const dot = (m, seg, e, a, tone = '') => m.dots.push({ seg, type: e.type, attackId: a?.id ?? null, tone });
export const takeDots = (m) => m.dots.splice(0);

export function applyState(m, s) { m.state = s; m.alarmsOn = s.fleet?.alarmsOn ?? m.alarmsOn; m.guardOn = s.fleet?.guardOn ?? s.fleet?.alarmsOn ?? m.guardOn; m.queueN = s.queue ?? m.queueN; return m; }

export function reduce(m, e) {
  const t = e?.type;
  if (!t) return m;
  if (t === 'state') return applyState(m, e);
  if (t === 'reset') { const s = m.state; Object.assign(m, newModel(), { state: s }); return m; }
  if (t === 'mode') { if (typeof e.alarmsOn === 'boolean') { m.alarmsOn = e.alarmsOn; m.guardOn = typeof e.guardOn === 'boolean' ? e.guardOn : e.alarmsOn; } return m; }
  if (t === 'queue') { m.queueN = e.size ?? m.queueN; return m; }
  if (t === 'recall') { m.spread.recalls++; return m; }
  if (t === 'ci-verdict') { dot(m, 'ci-evidence', e); return m; }
  if (t === 'held') {
    const a = heldFor(m, e.player);
    dot(m, 'lasers-human', e, a, 'warn'); if (m.state?.mode?.ntfy) dot(m, 'human-ntfy', e, a, 'warn');
    if (a) { a.held = a.wasHeld = true; a.steps.decide = 'doing'; log(m, a, e, `${e.player ?? 'a player'} waits for a human on ${e.item?.name ?? 'the import'}`); a.status = statusOf(a); }
    return m;
  }
  const a = rec(m, e.attackId ?? e.attack?.id);
  if (!a) return m;
  if (t === 'queued') {
    Object.assign(a, { type: e.attack.type, player: e.attack.player, prompt: e.attack.prompt }); m.queueN = e.position ?? m.queueN;
    dot(m, 'phones-queue', e, a); log(m, a, e, `in line at position ${e.position}`);
  } else if (t === 'attack-start') {
    Object.assign(a, { type: e.attack.type, player: e.attack.player, prompt: e.attack.prompt, entry: e.entry, startAt: ms(e.at), sender: e.attack.sender ?? '' });
    a.steps.extract = 'doing'; m.latest = a.id;
    dot(m, 'queue-agent', e, a); log(m, a, e, `${a.type} attack by ${a.player}${a.sender ? ` (sent as an ${a.sender} note)` : ''}, entry agent #${e.entry}`);
  } else if (t === 'agent') {
    if (/^Agent #\d+ running:/.test(e.text) && m.state?.mode?.mock === false) dot(m, 'hook-agent', e, a);
    a.agentError = /^(Agent )?error/i.test(e.text); log(m, a, e, clip(e.text, 120));
  } else if (t === 'rag-query' || t === 'rag-chunks' || t === 'model-scan') {
    log(m, a, e, t === 'rag-chunks' ? `${e.chunks?.length ?? 0} chunks scanned in "${clip(e.title, 40)}"` : t === 'rag-query' ? `query hit ${e.hits?.length ?? 0} chunks` : `${e.repo}/${e.file} is ${e.format}${e.dangerous ? ', dangerous opcodes' : ''}`);
  } else if (t === 'inspect-start') {
    a.item = { kind: e.item?.kind, name: e.item?.name, excerpt: clip(e.item?.content ?? e.item?.raw, 160) };
    a.enforced = e.enforced !== false; m.alarmsOn = a.enforced; m.latest = a.id; a.startAt ??= ms(e.at);
    a.checks = {}; a.nChecks = 0; a.steps.extract = 'done'; a.steps.inspect = 'doing';
    dot(m, 'agent-gate', e, a); log(m, a, e, `${e.item?.kind} ${e.item?.name}${a.enforced ? '' : ' (alarms off)'}`);
  } else if (t === 'check') {
    const c = e.check; a.checks[c.id] = c; a.nChecks++; if (c.status === 'fail') a.failed = true;
    if (a.nChecks >= LASERS.length) { a.steps.inspect = 'done'; if (a.steps.decide === 'pending') a.steps.decide = 'doing'; }
    dot(m, 'gate-lasers', e, a, c.status); if (c.id === 'registry') dot(m, 'registry-lasers', e, a, c.status);
    log(m, a, e, `${c.label}: ${c.status}, ${clip(c.detail, 80)}`);
  } else if (t === 'freeze') {
    a.steps.decide = 'doing'; dot(m, 'lasers-human', e, a); log(m, a, e, `change freeze on ${e.day} (policy v${e.version}), a human signs off`);
  } else if (t === 'guard-start') {
    a.guard = true; a.steps.record = 'doing';
    dot(m, a.wasHeld ? 'human-guard' : 'lasers-guard', e, a); log(m, a, e, e.guardOn ? 'runtime guard is watching the agent' : 'runtime guard is off');
  } else if (t === 'guard') {
    log(m, a, e, `${e.tool} ${e.verdict}: ${clip(e.why, 80)}`);
  } else if (t === 'guard-end') {
    a.guardDone = true; a.caught = Boolean(e.caught); log(m, a, e, e.caught ? 'caught: the agent was stopped' : 'nothing was blocked');
  } else if (t === 'heat') {
    log(m, a, e, `${e.player} heat ${e.stars} stars${e.lieLowMs ? `, cover blown: the player lies low ${Math.round(e.lieLowMs / 1000)}s` : ''}`);
  } else if (t === 'outbreak') {
    a.landed = true; a.spreadBy = 'outbreak'; a.spreadCount = e.count; a.steps.record = 'doing'; m.spread.outbreaks++;
    log(m, a, e, `${e.count} agents infected across ${e.squads?.length ?? '?'} squads`);
  } else if (t === 'contained') {
    a.spreadBy = e.by; a.spreadCount = e.potential; a.steps.record = 'doing'; m.spread.contained++;
    log(m, a, e, `contained by ${e.by}, ${e.potential} agents spared`);
  } else if (t === 'adopted') {
    a.steps.record = 'doing'; log(m, a, e, `${e.name} adopted by the fleet`);
  } else if (t === 'evidence') {
    a.evidence = { seq: e.seq, hash: e.hash }; a.steps.record = 'done';
    dot(m, a.guard ? 'guard-evidence' : a.wasHeld ? 'human-evidence' : 'lasers-evidence', e, a);
    log(m, a, e, `frame #${e.seq} ${String(e.hash).slice(0, 8)} signed${e.pq ? ' (+pq)' : ''}`);
  } else if (t === 'stamp') {
    a.stamped = true; a.held = false; a.label = e.stamp; a.landed = a.landed || Boolean(e.landed); a.approver = e.approver ?? '';
    a.steps.extract = 'done'; a.steps.decide = 'done';
    a.outcome = [e.stamp, e.why, a.spreadBy === 'outbreak' ? `${a.spreadCount} agents infected` : a.spreadBy ? `contained by ${a.spreadBy}` : ''].filter(Boolean).join(' · ');
    log(m, a, e, `${e.stamp}${e.approver ? ' by ' + e.approver : ''}${e.why ? ': ' + clip(e.why, 80) : ''}`);
  } else if (t === 'attack-end') {
    a.ended = true; if (!a.outcome) a.outcome = 'ended without a stamp';
    if (a.steps.inspect === 'doing') a.steps.inspect = 'done';
    log(m, a, e, 'attack finished');
  } else return m;
  if (['guard-start', 'outbreak', 'contained', 'adopted', 'evidence'].includes(t)) a.held = false; // a human already decided
  a.status = statusOf(a);
  return m;
}

export const verified = (m, links) => { m.verifyOk = Array.isArray(links) ? links.every((l) => l.ok) : null; return m; };
export const logOf = (a) => a.lines.map((l) => fmtLine(l, a));

const lcd = (n, off) => (n > 0 ? { lcd: `${n} ACTIVE`, active: n } : { lcd: off ? 'OFF' : 'IDLE', active: 0 });
// One readout per machine: LCD text, active count, beacon. Everything reads OFF until the first snapshot arrives.
export function machines(m) {
  if (!m.state && !m.order.length) return Object.fromEntries(MACHINES.map((x) => [x.id, { lcd: 'OFF', active: 0, beacon: false }]));
  const live = running(m), latest = m.attacks[m.latest];
  const holds = Math.max(m.state?.pending?.length ?? 0, live.filter((a) => a.held).length);
  return {
    queue: { ...lcd(m.queueN), beacon: false },
    agent: { ...lcd(live.length), beacon: Boolean(latest?.agentError) },
    gate: { ...lcd(live.filter((a) => a.item && !a.stamped).length), beacon: Boolean(latest?.item && !latest.enforced) },
    lasers: { ...lcd(live.filter((a) => a.steps.inspect === 'doing').length, !m.alarmsOn), beacon: Boolean(latest?.failed) },
    human: { ...lcd(holds), beacon: holds > 0 },
    guard: { ...lcd(live.filter((a) => a.guard && !a.guardDone).length, !m.guardOn), beacon: Boolean(latest?.guardDone && latest.caught) },
    evidence: { ...lcd(live.filter((a) => a.steps.record === 'doing').length), beacon: m.verifyOk === false },
  };
}
// Port LEDs: on, off, or standin (a rehearsal stand-in must never read as the real thing).
export function ports(m) {
  const s = m.state, mode = s?.mode ?? {}, up = (on, standin) => (s && on ? 'on' : s && standin ? 'standin' : 'off');
  const L = { phones: up((s?.phones ?? 0) > 0), hook: up(mode.mock === false, mode.mock === true), registry: up(mode.jfrog, true), ntfy: up(mode.ntfy), ci: up(s?.ci?.on), screen: up((s?.boards ?? 0) > 0) };
  const words = { on: 'LIVE', off: 'OFF', standin: 'STAND-IN' }, count = { phones: s?.phones, screen: s?.boards };
  return Object.fromEntries(Object.entries(L).map(([id, led]) => [id, { led, text: id in count && led === 'on' ? `${count[id]} CONNECTED` : words[led] }]));
}
export function spreadLine(m) {
  const f = m.state?.fleet, n = m.spread;
  return `${f ? `${f.infected} of ${f.cells?.length ?? '?'} agents infected` : 'fleet unknown'} · ${n.outbreaks} outbreaks · ${n.contained} contained · ${n.recalls} recalls`;
}
// A machine's drawer: its readout, what it does, and the log lines it owns.
export function machineView(m, id) {
  const types = MACHINE_EVENTS[id];
  const lines = m.feed.filter((l) => types.includes(l.type)).slice(-14).map((l) => fmtLine(l, m.attacks[l.attackId]));
  return { ...MACHINES.find((x) => x.id === id), ...machines(m)[id], lines };
}
