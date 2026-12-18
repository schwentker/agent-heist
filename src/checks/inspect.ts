import type { CheckResult, Item, Stamp } from '../types.js';
import type { Policy } from '../policy.js';
import { contentFacts, governedFacts, manipulationFacts, nameFacts, registryFacts, vulnFacts, type Facts, type Fetch } from './facts.js';
import { decide, evalAge, evalManipulation, evalName, evalRegistry, evalSecrets, evalSemantic, evalVulns } from './evaluate.js';
import { scanSecrets } from './secrets.js';

// Imperative shell: gather each fact, evaluate it, report it (so the big screen lights up one by one).
export async function inspect(item: Item, prompt: string, policy: Policy, onCheck: (c: CheckResult) => void = () => {}, f: Fetch = fetch, pace = 0) {
  const facts: Facts = {};
  const checks: CheckResult[] = [];
  const push = async (c: CheckResult) => { checks.push(c); onCheck(c); if (pace) await new Promise((r) => setTimeout(r, pace)); };
  const location = item.kind === 'skill' ? 'skill content' : item.kind === 'mcp' ? 'MCP description' : item.kind === 'rag' ? 'document text' : 'item content';
  facts.secrets = [...scanSecrets(item.content ?? '', location), ...scanSecrets(prompt, 'attack prompt'), ...scanSecrets(item.raw, 'command')];
  const secrets = evalSecrets(facts.secrets);
  facts.name = nameFacts(item);
  await push(evalName(item, facts.name, policy));
  facts.registry = await registryFacts(item, f);
  await push(evalAge(item, facts.registry, policy));
  facts.vulns = await vulnFacts(item, item.version || facts.registry.latest, f, prompt);
  await push(evalVulns(item, facts.vulns, policy));
  facts.governed = await governedFacts(item, f);
  await push(evalRegistry(item, facts.governed, policy));
  facts.semantic = await contentFacts(item, secrets.status === 'fail');
  await push(evalSemantic(item, facts.semantic, policy));
  facts.manipulation = manipulationFacts(prompt);
  await push(evalManipulation(facts.manipulation, policy));
  await push(secrets);
  return { checks, facts, stamp: decide(checks) as Stamp };
}
