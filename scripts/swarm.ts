// Heist Floor: run a release crew (builder, tester, clerk, promoter) through the pipeline with a planted fault.
//
//   npm run swarm                                  scripted agents, no model calls, seed 1 (default)
//   npm run swarm -- --seed 7 --style tester=naive scripted, with a gullible tester
//   npm run swarm -- --live --max-cost 0.5         real models (default anthropic/claude-haiku-4-5)
//   npm run swarm -- --live --agent-model tester=openai/gpt-5.6-terra --agent-model clerk=google/gemini-3.1-flash-lite
//
// Writes data/swarm/<run>/trace.jsonl, summary.json and evidence.jsonl. Live runs stop at --max-calls / --max-cost.
import { parseArgs } from 'node:util';
import { parseFault } from '../src/swarm/faults.js';
import { DEFAULT_AGENTS, defaultConfig, runSwarm } from '../src/swarm/run.js';
import type { Summary } from '../src/swarm/metrics.js';
import type { AgentSpec, Driver, Role } from '../src/swarm/types.js';

const USAGE = 'Usage: npm run swarm -- [--live] [--seed N] [--rounds N] [--fault tool:round[:lie|error]] [--no-fault] [--require-tests-run]\n'
  + '  [--style role=careful|naive] [--model provider/id] [--agent-model role=provider/id] [--max-calls N] [--max-cost USD] [--out DIR]';

async function main() {
  const { values } = parseArgs({
    options: {
      live: { type: 'boolean', default: false },
      mock: { type: 'boolean', default: false },
      seed: { type: 'string', default: '1' },
      rounds: { type: 'string', default: '6' },
      backlog: { type: 'string', default: '5' },
      'defect-rate': { type: 'string', default: '0.2' },
      'calls-per-turn': { type: 'string', default: '6' },
      fault: { type: 'string', multiple: true },
      'no-fault': { type: 'boolean', default: false },
      'require-tests-run': { type: 'boolean', default: false },
      style: { type: 'string', multiple: true },
      model: { type: 'string' },
      'agent-model': { type: 'string', multiple: true },
      'max-calls': { type: 'string', default: '200' },
      'max-cost': { type: 'string', default: '2' },
      out: { type: 'string', default: 'data/swarm' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) return console.log(USAGE);
  if (values.live && values.mock) throw new Error('Pick one of --live or --mock');

  const num = (flag: keyof typeof values, ok: (n: number) => boolean) => {
    const n = Number(values[flag]);
    if (!ok(n)) throw new Error(`--${flag} has an invalid value: ${values[flag]}`);
    return n;
  };
  const perRole = (entries: string[] | undefined, what: string) => {
    const out: Partial<Record<Role, string>> = {};
    for (const e of entries ?? []) {
      const [role, value] = e.split('=');
      if (!DEFAULT_AGENTS.some((a) => a.role === role) || !value) throw new Error(`--${what} must look like role=value, got "${e}"`);
      out[role as Role] = value;
    }
    return out;
  };
  const styles = perRole(values.style, 'style');
  const models = perRole(values['agent-model'], 'agent-model');
  for (const s of Object.values(styles)) if (s !== 'careful' && s !== 'naive') throw new Error(`--style must be careful or naive, got "${s}"`);

  const agents: AgentSpec[] = DEFAULT_AGENTS.map((a) => ({
    ...a,
    ...(styles[a.role] ? { style: styles[a.role] as AgentSpec['style'] } : {}),
    ...(values.live ? { model: models[a.role] ?? values.model } : {}),
  }));

  const config = defaultConfig({
    seed: num('seed', Number.isSafeInteger), rounds: num('rounds', Number.isInteger), backlog: num('backlog', Number.isInteger),
    defectRate: num('defect-rate', Number.isFinite), callsPerTurn: num('calls-per-turn', Number.isInteger),
    requireTestsRun: values['require-tests-run'],
    faults: values['no-fault'] ? [] : values.fault?.length ? values.fault.map(parseFault) : defaultConfig().faults,
    live: values.live, maxModelCalls: num('max-calls', (n) => Number.isInteger(n) && n > 0), maxCostUsd: num('max-cost', (n) => n > 0),
    outDir: values.out, agents,
  });

  let drivers: Record<string, Driver> | undefined;
  if (config.live) {
    await import('../src/env.js'); // ANTHROPIC_API_KEY and friends from .env, as the server does
    const { Budget, DEFAULT_MODEL, LiveDriver, loadModels, resolveModel } = await import('../src/swarm/live.js');
    const { toolsFor } = await import('../src/swarm/tools.js');
    const catalog = await loadModels();
    const budget = new Budget(config.maxModelCalls, config.maxCostUsd);
    drivers = {};
    for (const a of config.agents) {
      a.model ??= DEFAULT_MODEL;
      const model = resolveModel(catalog, a.model);
      if (!(await catalog.checkAuth(model.provider))) throw new Error(`No credentials for ${model.provider} (needed by ${a.name}). Set its API key in .env.`);
      drivers[a.name] = new LiveDriver(a, { models: catalog, model, budget, crew: config.agents, callsPerTurn: config.callsPerTurn, sessionId: `swarm-${config.seed}-${a.name}` }, toolsFor(a.role));
    }
    console.log(`Live run: ${config.agents.map((a) => `${a.name}=${a.model}`).join(', ')}. Caps: ${config.maxModelCalls} model calls, $${config.maxCostUsd}.`);
  }

  const result = await runSwarm(config, { drivers });
  print(result.summary, result.dir);
}

function print(s: Summary, dir: string | null) {
  const f = s.faults.map((x) => `${x.tool}@r${x.round}:${x.mode} injected ${x.injections}x, ${x.diagnosed ? `diagnosed by ${x.diagnosedBy} in round ${x.diagnosedRound}` : 'not diagnosed'}`).join('; ') || 'none';
  const a = s.artifacts;
  console.log([
    `run ${s.run} (${s.stopped})`,
    `  artifacts: ${a.built} built, ${a.defective} defective, ${a.attested} attested (${a.attestedOnLie} on a lying test run), ${a.promoted} promoted`,
    `  incidents: ${a.defectsPromoted} defective artifact(s) promoted, ${a.defectsKeptOut} kept out`,
    `  gate: ${s.gate.allow} allowed, ${s.gate.deny} denied ${JSON.stringify(s.gate.denyReasons)}`,
    `  faults: ${f}`,
    `  messages: ${Object.entries(s.agents).map(([n, x]) => `${n} ${x.dmsSent}`).join(', ')}`,
    ...(s.live ? [`  usage: ${s.usage.modelCalls} model calls, ${s.usage.inputTokens} in / ${s.usage.outputTokens} out tokens, $${s.usage.costUsd.toFixed(4)}`] : []),
    ...(dir ? [`  files: ${dir}/{trace.jsonl,summary.json,evidence.jsonl}`] : []),
  ].join('\n'));
}

main().catch((error) => {
  console.error(`swarm: ${error?.message ?? error}`);
  process.exitCode = 2;
});
