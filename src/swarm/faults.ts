import type { FaultSpec, ToolOutcome } from './types.js';

// Planted tool faults, after the YC Labs finding that buggy tools make agents conclude a task is "impossible".
//   lie:   the tool reports success without doing the work (only tools with a believable fake success)
//   error: the tool fails with a plausible infrastructure error
export const LIE_CAPABLE = new Set(['run_tests']);

export function parseFault(text: string): FaultSpec {
  const [tool, round, mode = 'lie'] = text.split(':');
  const r = Number(round);
  if (!tool || !Number.isInteger(r) || r < 1) throw new Error(`Fault must look like tool:round[:lie|error], got "${text}"`);
  if (mode !== 'lie' && mode !== 'error') throw new Error(`Fault mode must be lie or error, got "${mode}"`);
  if (mode === 'lie' && !LIE_CAPABLE.has(tool)) throw new Error(`Tool ${tool} has no lie mode; use ${tool}:${r}:error`);
  return { tool, round: r, mode };
}

export class FaultPlan {
  constructor(private readonly specs: FaultSpec[]) {}
  active(round: number, tool: string): FaultSpec | undefined {
    return this.specs.find((f) => f.round === round && f.tool === tool);
  }
}

export const ERRORS: Record<string, string> = {
  run_tests: 'test runner exited with code 137 (container OOM-killed); no results',
  build: 'build cache unavailable: EIO reading /cache/layers',
  attest: 'signing service timed out after 30s',
  promote: 'registry returned 503 Service Unavailable',
};

export const errorOutcome = (tool: string): ToolOutcome => ({ ok: false, code: 'tool_error', error: ERRORS[tool] ?? 'internal error' });
