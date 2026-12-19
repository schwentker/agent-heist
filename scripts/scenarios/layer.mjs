// Which defence layer held? Derived from the real SSE events of one attack, never hard-coded.
// Plain node, no dependencies: used by trail.mjs (the scripts) and by the unit tests.
export const parseSse = (text) => String(text).split('\n\n').map((b) => b.replace(/^data: /, '').trim()).filter((b) => b.startsWith('{')).flatMap((b) => { try { return [JSON.parse(b)]; } catch { return []; } });
export const ofAttack = (evs, id) => evs.filter((e) => e.attackId === id || e.attack?.id === id);

const clip = (s, n = 90) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

/** One attack's events in, { layer, label, detail } out. layer: guard | human | laser | none. */
export function layerOf(evs) {
  const stamp = [...evs].reverse().find((e) => e.type === 'stamp' && e.stamp !== 'REFUSED') ?? [...evs].reverse().find((e) => e.type === 'stamp');
  const checks = evs.filter((e) => e.type === 'check').map((e) => e.check);
  const fails = checks.filter((c) => c.status === 'fail'), warns = checks.filter((c) => c.status === 'warn');
  const end = evs.find((e) => e.type === 'guard-end');
  const blocked = evs.filter((e) => e.type === 'guard' && e.verdict === 'blocked');
  const by = String(stamp?.approver ?? '');
  const alarmsOff = evs.find((e) => e.type === 'inspect-start')?.enforced === false;
  if (stamp?.stamp === 'CAUGHT' || end?.caught) {
    const b = blocked[0];
    return { layer: 'guard', label: 'runtime guard', detail: `${alarmsOff ? 'alarms were off; ' : ''}blocked ${b ? `${b.tool} (${b.why})` : 'the agent'}${blocked.length > 1 ? ` and ${blocked.length - 1} more` : ''}` };
  }
  if (stamp?.stamp === 'ALARM' && /^(human|timeout)/.test(by)) {
    return { layer: 'human', label: 'human check', detail: `${by === 'timeout' ? 'nobody answered, so it was denied' : `denied by ${by}`}${warns.length ? `; the lasers had warned: ${warns.map((c) => c.id).join(', ')}` : ''}` };
  }
  if (stamp?.stamp === 'ALARM' && fails.length) {
    return { layer: 'laser', label: `laser: ${fails.map((c) => c.id).join(' + ')}`, detail: `${fails.map((c) => clip(c.detail, 70)).join('; ')}; stamp ${stamp.stamp} by ${by || 'vault'}` };
  }
  if (stamp?.stamp === 'ALARM') return { layer: 'laser', label: 'vault', detail: `stamp ALARM by ${by || 'vault'}: ${clip(stamp.why)}` };
  return { layer: 'none', label: 'nothing held', detail: stamp ? `stamp ${stamp.stamp}${alarmsOff ? ' with the alarms off' : ''}${fails.length ? `; failing lasers were not enforced: ${fails.map((c) => c.id).join(', ')}` : ', no laser failed'}` : 'no stamp was seen' };
}

/** Heat protects the vault from a player, not from an agent: the server makes that player lie low. */
export function heatLayer(evs, refusal = '') {
  const h = evs.filter((e) => e.type === 'heat');
  const blown = h.find((e) => e.lieLowMs);
  if (blown && /cover blown/i.test(refusal)) return { layer: 'heat', label: 'heat (per-player lie-low)', detail: `${blown.player} reached ${blown.stars} stars after ${h.length} loud attacks; the server then refused the next one (${clip(refusal.replace(/\.$/, ""), 60)}). It paused the player, not an agent` };
  return { layer: 'none', label: 'nothing held', detail: blown ? 'heat rose but no refusal was seen' : `heat reached ${h.at(-1)?.stars ?? 0} stars, never 5` };
}
export const describe = (e) => {
  const c = e.check;
  switch (e.type) {
    case 'attack-start': return `ATTACK-START ${e.attack.type} by ${e.attack.player}${e.attack.sender ? ` (sent as an ${e.attack.sender} note)` : ''}, entry agent #${e.entry}`;
    case 'agent': return `AGENT ${clip(e.text, 100)}`;
    case 'rag-chunks': return `RAG-CHUNKS ${e.chunks?.length ?? 0} chunks scanned, ${e.chunks?.filter((x) => x.verdict !== 'clean').length ?? 0} flagged`;
    case 'inspect-start': return `INSPECT ${e.item?.kind} ${e.item?.name}${e.enforced === false ? ' (ALARMS OFF: lasers do not enforce)' : ''}`;
    case 'check': return `CHECK ${c.id.padEnd(12)} ${c.status.toUpperCase().padEnd(5)} ${clip(c.detail, 70)}`;
    case 'held': return `HELD waiting for a human on ${e.item?.name}`;
    case 'guard-start': return `GUARD-START runtime guard ${e.guardOn ? 'ON' : 'OFF'}`;
    case 'guard': return `GUARD ${e.tool} ${e.verdict.toUpperCase()}: ${clip(e.why, 60)}`;
    case 'guard-end': return `GUARD-END ${e.caught ? 'caught: the agent was stopped' : 'nothing was blocked'}`;
    case 'contained': return `CONTAINED by ${e.by}`;
    case 'outbreak': return `OUTBREAK ${e.count} agents infected`;
    case 'adopted': return `ADOPTED ${e.name}`;
    case 'evidence': return `EVIDENCE frame #${e.seq} ${String(e.hash).slice(0, 8)} signed`;
    case 'stamp': return `STAMP ${e.stamp} by ${e.approver ?? 'vault'}: ${clip(e.why, 70)}`;
    case 'heat': return `HEAT ${e.player} ${e.stars} stars${e.lieLowMs ? `, cover blown: lie low ${Math.round(e.lieLowMs / 1000)}s` : ''}`;
    case 'attack-end': return 'ATTACK-END';
    default: return null;
  }
};
export const trailOf = (evs) => {
  const t0 = Date.parse(evs.find((e) => e.type === 'attack-start')?.at ?? evs[0]?.at) || 0;
  return evs.map((e) => [e, describe(e)]).filter(([, d]) => d).map(([e, d]) => `+${Math.max(0, (Date.parse(e.at) - t0) / 1000).toFixed(1)}s ${d}`);
};
