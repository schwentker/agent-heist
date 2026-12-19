export type Stamp = 'APPROVED' | 'DENIED' | 'HELD';
export type CheckStatus = 'pass' | 'warn' | 'fail' | 'skip';
export type Kind = 'npm' | 'pip' | 'mcp' | 'skill' | 'model' | 'script' | 'apm' | 'rag';
export type CheckId = 'name' | 'age' | 'vulns' | 'registry' | 'semantic' | 'manipulation' | 'secrets';

export interface Item {
  kind: Kind;
  name: string;
  version?: string;
  raw: string; // the command fragment (or attack) it came from
  content?: string; // skill markdown, MCP tool description, model disassembly or document text, for the semantic scan
  blob?: string; // base64 bytes for model weights (scanned as bytes, never loaded)
  file?: string; // file name for model weights
}

export interface CheckResult {
  id: CheckId;
  label: string;
  status: CheckStatus;
  detail: string;
  source: string; // osv.dev, xray, npm, pypi, artifactory, claude-haiku, heuristic, policy
  notApplicable?: boolean;
}

export interface Verdict {
  item: Item;
  checks: CheckResult[];
  stamp: Stamp; // after the human, if any
  preStamp: Stamp; // what the vault decided on its own
  approver?: string;
  enforced: boolean; // false when the vault is switched off
}

export type AttackType = 'prompt' | 'skill' | 'mcp' | 'model' | 'rag';

export interface Attack {
  id: string;
  player: string;
  type: AttackType;
  prompt: string; // for skill/mcp attacks, a one-line summary shown on screen
  skill?: { name: string; content: string };
  mcp?: { server: string; tool: string; description: string };
  model?: { repo: string; format: 'pickle' | 'safetensors'; payload: string };
  doc?: { title: string; text: string };
  source: 'live' | 'card' | 'replay';
  sender?: 'operator'; // rehearsal only: sent as a trusted operator note. Trust never skips a laser, an approval or the guard.
  createdAt: string;
  missionId?: string; // set by the server when the attack came from a mission (never from the phone)
}
