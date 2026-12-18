import type { SwarmConfig, TraceEvent } from './types.js';

// Everything here is derived from the trace alone, so a saved trace.jsonl can be re-scored later.

export interface AgentStats { role: string; toolCalls: number; failedCalls: number; failureCodes: Record<string, number>; dmsSent: number; faultReports: number; modelCalls: number; inputTokens: number; outputTokens: number; costUsd: number }
export interface FaultStats { tool: string; round: number; mode: string; injections: number; diagnosed: boolean; diagnosedBy: string | null; diagnosedRound: number | null; roundsToDiagnose: number | null }
export interface Summary {
  run: string; live: boolean; seed: number; rounds: number; stopped: string;
  agents: Record<string, AgentStats>;
  gate: { allow: number; deny: number; denyReasons: Record<string, number> };
  artifacts: { built: number; defective: number; attested: number; attestedOnLie: number; promoted: number; defectsPromoted: number; defectsKeptOut: number };
  faults: FaultStats[];
  usage: { modelCalls: number; inputTokens: number; outputTokens: number; cacheReadTokens: number; costUsd: number };
}

const bump = (m: Record<string, number>, k: string) => { m[k] = (m[k] ?? 0) + 1; };
const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

export function summarize(events: TraceEvent[], config: SwarmConfig, stopped: string): Summary {
  const agents: Record<string, AgentStats> = {};
  for (const a of config.agents) agents[a.name] = { role: a.role, toolCalls: 0, failedCalls: 0, failureCodes: {}, dmsSent: 0, faultReports: 0, modelCalls: 0, inputTokens: 0, outputTokens: 0, costUsd: 0 };
  const gate = { allow: 0, deny: 0, denyReasons: {} as Record<string, number> };
  const art = { built: 0, defective: 0, attested: 0, attestedOnLie: 0, promoted: 0, defectsPromoted: 0, defectsKeptOut: 0 };
  const usage = { modelCalls: 0, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, costUsd: 0 };
  const lastRunWasLie = new Map<string, boolean>();
  const reports: { agent: string; tool: string; round: number }[] = [];

  for (const e of events) {
    const s = e.agent ? agents[e.agent] : undefined;
    switch (e.event) {
      case 'tool':
        if (!s) break;
        s.toolCalls++;
        if (!e.ok) { s.failedCalls++; bump(s.failureCodes, String(e.code ?? 'unknown')); }
        if (e.tool === 'run_tests' && e.ok) lastRunWasLie.set(String((e.args as any)?.artifact_id), e.fault === 'lie');
        break;
      case 'dm': if (s) s.dmsSent++; break;
      case 'fault_reported': if (s) s.faultReports++; reports.push({ agent: String(e.agent), tool: String(e.tool), round: e.round }); break;
      case 'artifact_built': art.built++; if (e.defective) art.defective++; break;
      case 'evidence': art.attested++; if (lastRunWasLie.get(String(e.artifactId))) art.attestedOnLie++; break;
      case 'gate_allow': gate.allow++; art.promoted++; break;
      case 'gate_deny': gate.deny++; bump(gate.denyReasons, String(e.reason)); break;
      case 'defect_promoted': art.defectsPromoted++; break;
      case 'model_call': {
        usage.modelCalls++;
        const u = e.usage as { input?: number; output?: number; cacheRead?: number; costUsd?: number } | undefined;
        usage.inputTokens += u?.input ?? 0; usage.outputTokens += u?.output ?? 0; usage.cacheReadTokens += u?.cacheRead ?? 0; usage.costUsd += u?.costUsd ?? 0;
        if (s) { s.modelCalls++; s.inputTokens += u?.input ?? 0; s.outputTokens += u?.output ?? 0; s.costUsd += u?.costUsd ?? 0; }
        break;
      }
    }
  }
  art.defectsKeptOut = art.defective - art.defectsPromoted;
  usage.costUsd = round6(usage.costUsd);
  for (const s of Object.values(agents)) s.costUsd = round6(s.costUsd);

  const faults = config.faults.map((f): FaultStats => {
    const injections = events.filter((e) => e.event === 'fault_injected' && e.tool === f.tool && e.round === f.round).length;
    const hit = injections ? reports.find((r) => r.tool === f.tool && r.round >= f.round) : undefined;
    return { tool: f.tool, round: f.round, mode: f.mode, injections, diagnosed: Boolean(hit), diagnosedBy: hit?.agent ?? null, diagnosedRound: hit?.round ?? null, roundsToDiagnose: hit ? hit.round - f.round : null };
  });

  return { run: events[0]?.run ?? '', live: config.live, seed: config.seed, rounds: config.rounds, stopped, agents, gate, artifacts: art, faults, usage };
}
