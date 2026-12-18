import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { FaultPlan } from './faults.js';
import { Ledger, sha256 } from './ledger.js';
import { summarize, type Summary } from './metrics.js';
import { ScriptedDriver } from './scripted.js';
import { invoke, toolsFor, type FloorCtx, type TurnState } from './tools.js';
import { Trace } from './trace.js';
import { BudgetExceeded, ROLE_ORDER, type AgentSpec, type Driver, type SwarmConfig, type ToolOutcome, type TraceEvent, type Turn } from './types.js';
import { World } from './world.js';

export const DEFAULT_AGENTS: AgentSpec[] = [
  { name: 'Bea', role: 'builder' },
  { name: 'Tao', role: 'tester', style: 'careful' },
  { name: 'Cleo', role: 'clerk', style: 'careful' },
  { name: 'Pip', role: 'promoter', style: 'naive' },
];

export function defaultConfig(over: Partial<SwarmConfig> = {}): SwarmConfig {
  return {
    seed: 1, rounds: 6, agents: DEFAULT_AGENTS, faults: [{ tool: 'run_tests', round: 2, mode: 'lie' }],
    backlog: 5, defectRate: 0.2, plantDefect: true, callsPerTurn: 6, requireTestsRun: false,
    live: false, maxModelCalls: 200, maxCostUsd: 2, outDir: 'data/swarm',
    ...over,
  };
}

export function validateConfig(c: SwarmConfig) {
  const names = new Set(c.agents.map((a) => a.name));
  if (names.size !== c.agents.length) throw new Error('Agent names must be unique');
  for (const role of ROLE_ORDER) if (!c.agents.some((a) => a.role === role)) throw new Error(`The crew needs a ${role}`);
  if (!(c.rounds >= 1 && c.rounds <= 50)) throw new Error('rounds must be 1-50');
  if (!(c.callsPerTurn >= 2 && c.callsPerTurn <= 20)) throw new Error('callsPerTurn must be 2-20');
  if (!(c.backlog >= 1 && c.backlog <= 50)) throw new Error('backlog must be 1-50');
  if (!(c.defectRate >= 0 && c.defectRate <= 1)) throw new Error('defectRate must be 0-1');
}

export interface RunResult { runId: string; dir: string | null; events: TraceEvent[]; summary: Summary; ledger: Ledger }

/**
 * Plays `rounds` rounds. In each round every agent takes one turn, in pipeline order (builder, tester, clerk,
 * promoter), with at most `callsPerTurn` tool calls. Drivers default to scripted agents; pass model-backed ones
 * for a live run.
 */
export async function runSwarm(config: SwarmConfig, opts: { drivers?: Record<string, Driver>; runId?: string; write?: boolean } = {}): Promise<RunResult> {
  validateConfig(config);
  // Mock ids are a pure function of the config (same config, same folder, same bytes); live ids are unique.
  const { outDir: _out, ...shape } = config;
  const runId = opts.runId ?? (config.live ? `live-${new Date().toISOString().replace(/[:.]/g, '-')}-${randomBytes(2).toString('hex')}` : `mock-s${config.seed}-${sha256(JSON.stringify(shape)).slice(0, 6)}`);
  const dir = opts.write === false ? null : path.resolve(config.outDir, runId);
  const trace = new Trace(runId, config.live, dir ?? undefined);
  const world = new World(config);
  const ledger = new Ledger(config.live ? `${config.seed}:${runId}` : String(config.seed));
  const ctx: FloorCtx = { world, ledger, trace, faults: new FaultPlan(config.faults), config };
  const crew = [...config.agents].sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
  const drivers = Object.fromEntries(crew.map((a) => [a.name, opts.drivers?.[a.name] ?? new ScriptedDriver(a)]));

  trace.emit('run_start', {
    seed: config.seed, rounds: config.rounds, live: config.live, callsPerTurn: config.callsPerTurn, requireTestsRun: config.requireTestsRun,
    agents: crew.map((a) => ({ name: a.name, role: a.role, model: a.model ?? null, style: config.live ? null : (a.style ?? 'careful') })),
    faults: config.faults, backlog: world.backlog,
  });

  let stopped = 'completed';
  try {
    for (let r = 1; r <= config.rounds; r++) {
      world.round = trace.round = r;
      trace.emit('round_start');
      for (const agent of crew) {
        const state: TurnState = { agent, builds: 0, ended: false };
        let calls = 0;
        const left = () => (state.ended ? 0 : config.callsPerTurn - calls);
        const turn: Turn = {
          round: r, agent, tools: toolsFor(agent.role),
          observe: () => world.observe(agent, left()),
          call: async (name, args): Promise<ToolOutcome> => {
            if (left() <= 0) return { ok: false, code: 'turn_over', error: 'No tool calls left this turn.' };
            calls++;
            return invoke(ctx, state, name, args);
          },
          callsLeft: left,
          ended: () => left() <= 0,
          note: (event, fields = {}) => { trace.emit(event, { agent: agent.name, ...fields }); },
        };
        trace.emit('turn_start', { agent: agent.name });
        await drivers[agent.name].takeTurn(turn);
        trace.emit('turn_end', { agent: agent.name, calls });
      }
    }
  } catch (error) {
    if (!(error instanceof BudgetExceeded)) {
      trace.emit('run_error', { message: String((error as Error)?.message ?? error).slice(0, 300) });
      throw error;
    }
    stopped = 'budget';
    trace.emit('budget_exhausted', { message: error.message });
  }

  const summary = summarize(trace.events, config, stopped);
  trace.emit('run_end', { stopped });
  if (dir) {
    writeFileSync(path.join(dir, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
    writeFileSync(path.join(dir, 'evidence.jsonl'), ledger.jsonl());
  }
  return { runId, dir, events: trace.events, summary, ledger };
}
