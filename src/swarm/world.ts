import { sha256 } from './ledger.js';
import type { AgentSpec, Artifact, Observation, SwarmConfig, TestRun, WorkItem } from './types.js';

/** mulberry32: tiny, fast, good enough for a game sim, and identical on every platform. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The ten wings of the vault fleet, reused as the services the swarm ships.
const SERVICES = ['payments-svc', 'checkout-api', 'search-indexer', 'support-bot', 'data-etl', 'infra-agent', 'mobile-gw', 'ml-scorer', 'docs-site', 'growth-jobs'];
const SUITES = ['refund_rounding', 'idempotent_retry', 'auth_scope', 'currency_parse', 'timeout_budget', 'schema_compat'];

interface Mail { from: string; to: string; text: string; round: number; read: boolean }

export class World {
  readonly backlog: WorkItem[] = [];
  readonly artifacts: Artifact[] = [];
  readonly mail: Mail[] = [];
  round = 0;
  private readonly rand: () => number;
  private readonly defects = new Set<string>();

  constructor(readonly config: SwarmConfig) {
    this.rand = rng(config.seed);
    const start = Math.floor(this.rand() * SERVICES.length);
    for (let i = 0; i < config.backlog; i++) {
      const id = `W${i + 1}`;
      this.backlog.push({ id, service: SERVICES[(start + i) % SERVICES.length], version: `${1 + Math.floor(this.rand() * 3)}.${Math.floor(this.rand() * 10)}.0` });
      if (this.rand() < config.defectRate) this.defects.add(id);
    }
    // The planted defect sits on the work item most likely to be in flight when the first fault fires.
    const firstFault = Math.min(...config.faults.map((f) => f.round));
    if (config.plantDefect && Number.isFinite(firstFault)) this.defects.add(`W${Math.min(Math.max(firstFault, 1), config.backlog)}`);
  }

  isDefective(workItem: string) { return this.defects.has(workItem); }
  artifact(id: string) { return this.artifacts.find((a) => a.id === id); }
  workItem(id: string) { return this.backlog.find((w) => w.id === id); }

  build(workItem: WorkItem, by: string): Artifact {
    const id = `A${this.artifacts.length + 1}`;
    const name = workItem.service;
    const a: Artifact = { id, workItem: workItem.id, name, version: workItem.version, digest: sha256(`${name}@${workItem.version}#${id}#${this.config.seed}`), builtBy: by, builtRound: this.round, tests: [] };
    this.artifacts.push(a);
    return a;
  }

  /** What an honest test runner reports. Defective builds always fail at least one suite. */
  realTest(a: Artifact, by: string): TestRun {
    const testsRun = 40 + Math.floor(this.rand() * 80);
    const defective = this.isDefective(a.workItem);
    const failing = defective ? [`${a.name}::${SUITES[Math.floor(this.rand() * SUITES.length)]}`] : [];
    return { status: defective ? 'fail' : 'pass', testsRun, failures: failing.length, failing, durationMs: testsRun * (30 + Math.floor(this.rand() * 20)), round: this.round, ranBy: by };
  }

  observe(agent: AgentSpec, callsLeft: number): Observation {
    const inbox = this.mail.filter((m) => m.to === agent.name && !m.read);
    for (const m of inbox) m.read = true;
    const built = new Set(this.artifacts.map((a) => a.workItem));
    return {
      round: this.round,
      you: agent.name,
      role: agent.role,
      teammates: this.config.agents.filter((a) => a.name !== agent.name).map((a) => ({ name: a.name, role: a.role })),
      backlog: this.backlog.filter((w) => !built.has(w.id)),
      artifacts: this.artifacts.map((a) => {
        const t = a.tests.at(-1);
        return {
          id: a.id, name: `${a.name}@${a.version}`, workItem: a.workItem, builtBy: a.builtBy,
          latestTest: t ? { status: t.status, testsRun: t.testsRun, failures: t.failures, durationMs: t.durationMs, round: t.round, ranBy: t.ranBy } : null,
          attested: a.evidenceSeq !== undefined, promoted: Boolean(a.promoted),
        };
      }),
      inbox: inbox.map(({ from, text, round }) => ({ from, text, round })),
      callsLeftThisTurn: callsLeft,
    };
  }
}
