// Per-IP sliding window for audience submissions. The tries limit is keyed by name + IP, so a script that
// rotates names could still flood the queue; this cap counts every live submission from one address.
// Venue Wi-Fi and phone carriers put many players behind one IP, so keep it generous: it stops floods, not crews.
const WINDOW_MS = 60_000;
const MAX_TRACKED = 10_000;
const hits = new Map<string, number[]>();

const exempt = (ip: string) => !ip || /^(::1|127\.|::ffff:127\.)/.test(ip);

export function ipAllowed(ip: string, perMin: number, now = Date.now()): boolean {
  if (perMin <= 0 || exempt(ip)) return true;
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= perMin) { hits.set(ip, recent); return false; }
  recent.push(now);
  hits.delete(ip);
  hits.set(ip, recent);
  if (hits.size > MAX_TRACKED) hits.delete(hits.keys().next().value!);
  return true;
}

export function resetIpLimits() { hits.clear(); }
