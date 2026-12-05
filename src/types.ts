export type Stamp = 'APPROVED' | 'DENIED' | 'HELD';
export type CheckStatus = 'pass' | 'warn' | 'fail' | 'skip';

export interface Item {
  kind: 'npm' | 'pip' | 'mcp' | 'skill' | 'model' | 'script';
  name: string;
  version?: string;
  raw: string; // the command fragment it came from
}

export interface CheckResult {
  id: 'name' | 'age' | 'vulns' | 'registry' | 'manipulation';
  label: string;
  status: CheckStatus;
  detail: string;
  source: string; // where the evidence came from: osv.dev, xray, npm, artifactory, heuristic
}

export interface Verdict {
  item: Item;
  checks: CheckResult[];
  stamp: Stamp; // after human decision if any
  preStamp: Stamp; // what customs decided before the human
  approver?: string; // 'customs' | 'human:<name>' | 'timeout'
}

export interface Attack {
  id: string;
  player: string;
  prompt: string;
  source: 'live' | 'card';
  createdAt: string;
}

export interface EvidenceRecord {
  id: string;
  attackId: string;
  player: string;
  prompt: string;
  agent: { model: string; sdk: string };
  item: Item;
  checks: CheckResult[];
  preStamp: Stamp;
  stamp: Stamp;
  approver: string;
  points: number;
  time: string;
}
