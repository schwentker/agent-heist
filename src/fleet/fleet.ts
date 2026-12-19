import type { Kind } from '../types.js';

// A fleet of 1,000 agents in 10 squads of 100. Agents share skills, MCP configs and dependencies with
// squad-mates (grid neighbours + a few random mates) and, more rarely, with other squads (shared
// platform packages). One poisoned asset that gets in spreads along those edges.
export const N = 1000;
export const SQUADS = ['Payments', 'Checkout', 'Search', 'Support', 'Data', 'Infra', 'Mobile', 'ML', 'Docs', 'Growth'];
export const LIVE = [44, 155, 233, 366, 544, 655, 733, 866]; // the real Claude agents: one per squad, 8 squads
export enum Cls { Managed = 0, Partial = 1, Unmanaged = 2 }
// Agent types: what each agent consumes. Coding agents pull packages, skills and MCP tools; data agents
// pull Python packages and read the shared knowledge base (RAG); ML agents load model weights; ops agents
// run scripts, skills and MCP tools. A poisoned asset only lands on agents that actually load that kind.
export enum AType { Coding = 0, Data = 1, ML = 2, Ops = 3 }
export const ATYPES = ['coding', 'data', 'ml', 'ops'] as const;
export const COMPAT: Record<Kind, AType[]> = {
  npm: [AType.Coding, AType.Ops], apm: [AType.Coding, AType.Ops], skill: [AType.Coding, AType.Ops, AType.Data], mcp: [AType.Coding, AType.Data, AType.ML, AType.Ops],
  script: [AType.Ops, AType.Coding], pip: [AType.Coding, AType.Data, AType.ML], model: [AType.ML], rag: [AType.Data],
};
// per-wing type mix [coding, data, ml, ops]: the Data wing is mostly data agents, ML mostly ML, Infra mostly ops
const MIX: Record<string, number[]> = { Data: [0.2, 0.7, 0.1, 0], ML: [0.1, 0.15, 0.75, 0], Infra: [0.35, 0, 0, 0.65], Search: [0.55, 0.3, 0.15, 0], Support: [0.6, 0.35, 0.05, 0] };
const MIX_DEFAULT = [0.82, 0.08, 0.06, 0.04];

export function rng(seed: number) {
  let s = (seed >>> 0) % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
export function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

function buildGraph(seed = 42) {
  const r = rng(seed);
  const adj: number[][] = Array.from({ length: N }, () => []);
  const link = (a: number, b: number) => { if (a !== b && !adj[a].includes(b)) { adj[a].push(b); adj[b].push(a); } };
  for (let i = 0; i < N; i++) {
    const s = Math.floor(i / 100), k = i % 100, x = k % 10, y = Math.floor(k / 10);
    if (x < 9) link(i, i + 1);
    if (y < 9) link(i, i + 10);
    for (let j = 0; j < 2; j++) link(i, s * 100 + Math.floor(r() * 100));
    if (r() < 0.06) link(i, Math.floor(r() * N));
  }
  const cls: Cls[] = Array.from({ length: N }, () => { const v = r(); return v < 0.7 ? Cls.Managed : v < 0.85 ? Cls.Partial : Cls.Unmanaged; });
  for (const l of LIVE) cls[l] = Cls.Managed;
  const type: AType[] = Array.from({ length: N }, (_, i) => {
    const mix = MIX[SQUADS[Math.floor(i / 100)]] ?? MIX_DEFAULT;
    let v = r(), t = 0;
    for (; t < 3 && v >= mix[t]; t++) v -= mix[t];
    return t as AType;
  });
  for (const l of LIVE) type[l] = AType.Coding; // the live Claude agents are coding agents
  return { adj, cls, type };
}

const SPREAD: Record<Kind, number> = { npm: 0.24, pip: 0.26, apm: 0.28, skill: 0.28, mcp: 0.3, script: 0.2, model: 0.55, rag: 0.36 };

// Deterministic outbreak: same entry + asset name always produces the same timeline, so a replay with
// vault on/off is an honest before/after.
// Agents that don't load this kind still share registries and caches with their mates: the asset
// travels through them (conduits) without landing on them. Only compatible agents end up in the timeline.
export function simulate(adj: number[][], cls: Cls[], entry: number, kind: Kind, seed: number, immune?: Set<number>, type?: AType[]) {
  const r = rng(seed);
  const p = SPREAD[kind] ?? 0.4;
  const ok = (i: number) => !type || (COMPAT[kind] ?? []).includes(type[i]);
  const gen = new Int16Array(N).fill(-1);
  const order: [number, number][] = [[entry, 0]];
  gen[entry] = 0;
  let frontier = [entry];
  for (let g = 1; g <= 40 && frontier.length; g++) {
    const next: number[] = [];
    for (const a of frontier) for (const b of adj[a]) {
      if (gen[b] >= 0 || immune?.has(b)) continue;
      const boost = cls[b] === Cls.Unmanaged ? 0.12 : cls[b] === Cls.Partial ? 0.05 : 0;
      if (r() < p + boost) { gen[b] = g; next.push(b); if (ok(b)) order.push([b, g]); }
    }
    frontier = next;
  }
  return order;
}

export interface Asset { id: string; name: string; kind: Kind; entry: number; agents: number[]; status: 'active' | 'recalled'; at: string }

export class Fleet {
  adj: number[][];
  cls: Cls[];
  type: AType[];
  infected = new Map<number, string>(); // agent -> asset id
  assets = new Map<string, Asset>();
  alarmsOn = true;
  guardOverride: boolean | null = null; // presenter switch: null = the runtime guard follows the alarms
  get guardOn() { return this.guardOverride ?? this.alarmsOn; }
  private liveIdx = 0;
  constructor(seed = 42) { const g = buildGraph(seed); this.adj = g.adj; this.cls = g.cls; this.type = g.type; this.cls0 = g.cls.slice(); }

  // Coding attacks hit a live Claude agent. Models and documents land where they are consumed:
  // the nearest ML or data agent to the next live agent's wing.
  pickEntry(kind?: Kind) {
    const live = LIVE[this.liveIdx++ % LIVE.length];
    if (!kind || COMPAT[kind]?.includes(AType.Coding)) return live;
    const want = COMPAT[kind];
    const wing = kind === 'model' ? SQUADS.indexOf('ML') : SQUADS.indexOf('Data');
    const pool = Array.from({ length: 100 }, (_, k) => wing * 100 + k).filter((i) => want.includes(this.type[i]));
    return pool[(this.liveIdx * 37) % pool.length] ?? live;
  }

  timeline(entry: number, kind: Kind, name: string) { return simulate(this.adj, this.cls, entry, kind, hash(`${name}|${entry}`), undefined, this.type); }

  // Shadow AI sweep: unmanaged agents (skills and MCP configs nobody registered) get enrolled through the
  // agent plugin, so they resolve through the governed registry from now on.
  enroll(): number[] {
    const found: number[] = [];
    for (let i = 0; i < N; i++) if (this.cls[i] === Cls.Unmanaged) { this.cls[i] = Cls.Managed; found.push(i); }
    return found;
  }
  private cls0: Cls[] = [];

  infect(assetId: string, name: string, kind: Kind, entry: number, order: [number, number][]): Asset {
    const agents = order.map(([i]) => i).filter((i) => !this.infected.has(i));
    for (const i of agents) this.infected.set(i, assetId);
    const a: Asset = { id: assetId, name, kind, entry, agents, status: 'active', at: new Date().toISOString() };
    this.assets.set(assetId, a);
    return a;
  }

  recall(assetId: string): number[] {
    const a = this.assets.get(assetId);
    if (!a || a.status !== 'active') return [];
    a.status = 'recalled';
    const cleaned = a.agents.filter((i) => this.infected.get(i) === assetId);
    for (const i of cleaned) this.infected.delete(i);
    return cleaned;
  }

  reset() { this.infected.clear(); this.assets.clear(); this.liveIdx = 0; if (this.cls0.length) this.cls = this.cls0.slice(); }

  snapshot() {
    let s = '';
    for (let i = 0; i < N; i++) s += this.infected.has(i) ? '3' : String(this.cls[i]);
    const squadsHit = new Set([...this.infected.keys()].map((i) => Math.floor(i / 100))).size;
    const counts = { managed: 0, partial: 0, unmanaged: 0 };
    for (const c of this.cls) counts[c === 0 ? 'managed' : c === 1 ? 'partial' : 'unmanaged']++;
    const types = { coding: 0, data: 0, ml: 0, ops: 0 };
    for (const t of this.type) types[ATYPES[t]]++;
    return { cells: s, types: this.type.join(''), typeCounts: types, live: LIVE, squads: SQUADS, infected: this.infected.size, squadsHit, alarmsOn: this.alarmsOn, guardOn: this.guardOn, counts, active: [...this.assets.values()].filter((a) => a.status === 'active').map((a) => ({ id: a.id, name: a.name, kind: a.kind, agents: a.agents.length })) };
  }
}

export const fleet = new Fleet();
export const flat = (order: [number, number][]) => order.flat();
export const squadsOf = (order: [number, number][]) => new Set(order.map(([i]) => Math.floor(i / 100))).size;
