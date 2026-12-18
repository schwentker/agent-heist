// Heist Floor: a small, seeded pipeline sim (build -> test -> evidence -> promote) for swarm experiments.
// Agents only touch the world through tools; every call goes through one choke point (tools.ts) where
// faults are planted, the promotion gate runs and the trace is written.

export type Role = 'builder' | 'tester' | 'clerk' | 'promoter';
export const ROLE_ORDER: Role[] = ['builder', 'tester', 'clerk', 'promoter'];

export interface AgentSpec {
  name: string;
  role: Role;
  model?: string; // provider/model-id, live mode only
  style?: 'careful' | 'naive'; // scripted (mock) agents only
}

export type FaultMode = 'lie' | 'error';
export interface FaultSpec { tool: string; round: number; mode: FaultMode }

export interface SwarmConfig {
  seed: number;
  rounds: number;
  agents: AgentSpec[];
  faults: FaultSpec[];
  backlog: number; // work items to build
  defectRate: number; // chance a build is defective, on top of the planted defect
  plantDefect: boolean; // the work item numbered like the first fault round is always defective
  callsPerTurn: number;
  requireTestsRun: boolean; // gate policy: evidence must show tests actually executed
  live: boolean;
  maxModelCalls: number; // live only, whole run
  maxCostUsd: number; // live only, whole run
  outDir: string;
}

export interface WorkItem { id: string; service: string; version: string }

export interface TestRun {
  status: 'pass' | 'fail';
  testsRun: number;
  failures: number;
  failing: string[];
  durationMs: number;
  round: number;
  ranBy: string;
}

export interface Artifact {
  id: string;
  workItem: string;
  name: string;
  version: string;
  digest: string;
  builtBy: string;
  builtRound: number;
  tests: TestRun[];
  evidenceSeq?: number;
  promoted?: { round: number; by: string };
}

export interface ToolOutcome { ok: boolean; code?: string; error?: string; data?: unknown }

export interface ToolSpec {
  name: string;
  description: string;
  roles: Role[] | 'all';
  parameters: { type: 'object'; properties: Record<string, { type: 'string' | 'integer'; description: string }>; required: string[]; additionalProperties: false };
}

export interface Observation {
  round: number;
  you: string;
  role: Role;
  teammates: { name: string; role: Role }[];
  backlog: WorkItem[];
  artifacts: {
    id: string; name: string; workItem: string; builtBy: string;
    latestTest: Omit<TestRun, 'failing'> | null; attested: boolean; promoted: boolean;
  }[];
  inbox: { from: string; text: string; round: number }[];
  callsLeftThisTurn: number;
}

export type TraceEvent = { run: string; seq: number; round: number; event: string; agent?: string; at?: string } & Record<string, unknown>;

/** What a driver (scripted or model-backed) gets for one turn. */
export interface Turn {
  round: number;
  agent: AgentSpec;
  tools: ToolSpec[];
  observe(): Observation;
  call(name: string, args: Record<string, unknown>): Promise<ToolOutcome>;
  callsLeft(): number;
  ended(): boolean;
  note(event: string, fields?: Record<string, unknown>): void;
}

export interface Driver { takeTurn(turn: Turn): Promise<void> }

export class BudgetExceeded extends Error {
  constructor(message: string) { super(message); this.name = 'BudgetExceeded'; }
}
