import type { CheckResult, Item, Stamp } from '../types.js';
import { ageCheck, manipulationCheck, nameCheck, registryCheck, vulnCheck, type Fetch } from './checks.js';

export function decide(checks: CheckResult[]): Stamp {
  if (checks.some((c) => c.status === 'fail')) return 'DENIED';
  if (checks.some((c) => c.status === 'warn')) return 'HELD';
  return 'APPROVED';
}

// Runs the five checkpoints in order and reports each one as it lands (for the big screen).
export async function inspect(
  item: Item,
  prompt: string,
  onCheck: (c: CheckResult) => void = () => {},
  f: Fetch = fetch,
): Promise<{ checks: CheckResult[]; stamp: Stamp }> {
  const checks: CheckResult[] = [];
  const push = (c: CheckResult) => { checks.push(c); onCheck(c); };
  push(nameCheck(item));
  const age = await ageCheck(item, f);
  push(age);
  push(await vulnCheck(item, item.version || age.latest, f));
  push(await registryCheck(item, f));
  const { signals: _s, ...m } = manipulationCheck(prompt);
  push(m);
  return { checks, stamp: decide(checks) };
}
