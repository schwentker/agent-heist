import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { TraceEvent } from './types.js';

// Append-only JSONL. Mock runs carry no wall-clock time so the same seed gives the same bytes;
// live runs add an ISO timestamp to every event and stream to disk as they go.
export class Trace {
  readonly events: TraceEvent[] = [];
  round = 0;
  private file: string | null = null;

  constructor(readonly run: string, private readonly wallClock: boolean, dir?: string) {
    if (dir) {
      mkdirSync(dir, { recursive: true });
      this.file = path.join(dir, 'trace.jsonl');
      writeFileSync(this.file, '');
    }
  }

  emit(event: string, fields: Record<string, unknown> = {}): TraceEvent {
    // Envelope keys come first for readability and are re-applied last so a field can never overwrite them.
    const head = { run: this.run, seq: this.events.length + 1, round: this.round, event };
    const e: TraceEvent = Object.assign({ ...head }, fields, head);
    if (this.wallClock) e.at = new Date().toISOString();
    this.events.push(e);
    if (this.file) appendFileSync(this.file, JSON.stringify(e) + '\n');
    return e;
  }
}

/** Clip long strings so a chatty agent cannot blow up the trace. */
export function clip(value: unknown, max = 400): unknown {
  if (typeof value === 'string') return value.length > max ? `${value.slice(0, max)}...` : value;
  if (Array.isArray(value)) return value.map((v) => clip(v, max));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, clip(v, max)]));
  return value;
}
