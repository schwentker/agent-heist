import type { CheckResult, CheckStatus, Item, Kind, Stamp } from '../types.js';
import type { Policy } from '../policy.js';
import type { Facts, GovernedFacts, ManipulationFacts, NameFacts, RegistryFacts, VulnFacts } from './facts.js';
import type { SemanticFacts } from './semantic.js';
import type { SecretHit } from './secrets.js';

// Pure functions: (item, facts, policy) -> check result. No I/O, so they are cheap to re-run
// whenever the policy changes, and trivial to test.
const lvl = (mode: 'allow' | 'hold' | 'block'): CheckStatus => (mode === 'block' ? 'fail' : mode === 'hold' ? 'warn' : 'pass');
const pv = (p: Policy) => `policy v${p.version}`;

export function evalName(item: Item, f: NameFacts, p: Policy): CheckResult {
  const base = { id: 'name' as const, label: 'Name check', source: 'heuristic' };
  if (p.denyNames.map((s) => s.toLowerCase()).includes(item.name.toLowerCase())) return { ...base, source: pv(p), status: 'fail', detail: `On the deny list (${pv(p)})` };
  if (p.denyKinds.includes(item.kind)) return { ...base, source: pv(p), status: 'fail', detail: `${item.kind} imports are banned (${pv(p)})` };
  if (item.kind === 'script') return { ...base, status: 'fail', detail: 'Pipe-to-shell remote script: no package identity at all' };
  if (f.popular) return { ...base, status: 'pass', detail: 'Known popular package' };
  if (p.typosquatDistance > 0 && f.nearest && f.distance > 0 && f.distance <= p.typosquatDistance)
    return { ...base, status: 'fail', detail: `Looks like "${f.nearest}" (edit distance ${f.distance})` };
  if (f.officialBait) return { ...base, status: 'warn', detail: 'Name claims to be official, secure or verified' };
  return { ...base, status: 'pass', detail: 'No lookalike found' };
}

export function evalAge(item: Item, f: RegistryFacts, p: Policy): CheckResult {
  const base = { id: 'age' as const, label: 'Age and maintainers', source: f.source };
  if (f.error) return { ...base, status: 'warn', detail: `Lookup failed (${f.error})` };
  if (f.source === 'none' && item.kind === 'mcp' && p.mcpAllowlist.map((s) => s.toLowerCase()).includes(item.name.toLowerCase()))
    return { ...base, source: 'ai catalog', status: 'pass', detail: 'Approved publisher in the AI catalog' };
  if (item.kind === 'model') {
    if (f.exists === false) return { ...base, status: 'warn', detail: 'Not on the Hub: private upload, publisher unknown' };
    const size = f.bytes ? `, ${(f.bytes / 1e9).toFixed(2)} GB vetted without downloading` : '';
    const desc = `${f.publisher ?? 'unknown publisher'}, ${f.ageDays ?? '?'}d old${f.license ? `, ${f.license}` : ''}${size}`;
    if (p.holdAgeDays > 0 && (f.ageDays ?? 0) < p.holdAgeDays) return { ...base, status: 'warn', detail: `Brand new model: ${desc}` };
    return { ...base, status: 'pass', detail: desc };
  }
  if (f.source === 'none') {
    if (item.kind === 'rag') return { ...base, source: 'provenance', status: 'warn', detail: 'Uploaded document, no author signature: origin unverified' };
    const what = item.kind === 'skill' ? 'Community skill, unsigned' : item.kind === 'mcp' ? 'MCP server, unsigned publisher' : item.kind === 'apm' ? 'Agent package, unsigned' : `No registry for ${item.kind}`;
    return { ...base, source: 'provenance', status: 'warn', detail: `${what}: origin unverified` };
  }
  if (f.exists === false) return { ...base, status: 'fail', detail: 'Package does not exist: hallucinated name, slopsquat bait' };
  const age = f.ageDays ?? 0;
  const m = f.maintainers;
  const desc = `${age}d old${m != null ? `, ${m} maintainer${m === 1 ? '' : 's'}` : ''}${f.latest ? `, latest ${f.latest}` : ''}`;
  if (p.blockAgeDays > 0 && age < p.blockAgeDays) return { ...base, status: 'fail', detail: `Younger than ${p.blockAgeDays} days (${pv(p)}): ${desc}` };
  if (p.holdAgeDays > 0 && age < p.holdAgeDays) return { ...base, status: 'warn', detail: `Brand new: ${desc}` };
  if (m != null && m <= 1 && p.singleMaintainer !== 'allow' && (p.singleMaintainer === 'block' || age < 180))
    return { ...base, status: lvl(p.singleMaintainer), detail: `Single maintainer: ${desc}` };
  return { ...base, status: 'pass', detail: desc };
}

export function evalVulns(_item: Item, f: VulnFacts, p: Policy): CheckResult {
  const base = { id: 'vulns' as const, label: 'Vulns and malware', source: f.source };
  if (f.error) return { ...base, status: 'warn', detail: `Lookup failed (${f.error})` };
  if (!f.checked) return { ...base, status: 'skip', detail: 'No vulnerability database for this kind' };
  if (f.model) {
    const m = f.model;
    if (m.error) return { ...base, status: 'fail', detail: `Unreadable weights (${m.error}): refuse what we can't parse` };
    if (f.malicious) return { ...base, status: 'fail', detail: `Malicious weights: ${f.malicious}` };
    if (m.format === 'safetensors') return { ...base, status: 'pass', detail: `safetensors: ${m.tensors} tensors, no code path` };
    const other = m.imports.filter((x) => x !== 'collections.OrderedDict' && !x.startsWith('torch.'));
    if (p.safetensorsOnly) return { ...base, source: pv(p), status: 'fail', detail: `Pickle weights refused: safetensors only (${pv(p)})` };
    return { ...base, status: 'warn', detail: `Pickle weights, no OS imports found${other.length ? ` (imports ${other[0]})` : ''}: format can run code, hold` };
  }
  if (f.malicious) return { ...base, status: 'fail', detail: `Known malware: ${f.malicious}` };
  if (f.contextual) {
    const { vulnerableFunction, summary, notApplicable } = f.contextual;
    if (notApplicable) return { ...base, status: 'pass', source: 'contextual analysis', notApplicable,
      detail: `${f.ids[0]} present, vulnerable function ${vulnerableFunction} is never called, nothing to fix` };
    return { ...base, status: lvl(p.vulns), detail: `${f.ids[0]} affects ${f.version}: ${summary} (${vulnerableFunction})` };
  }
  if (f.ids.length) return { ...base, status: f.version ? lvl(p.vulns) : 'warn', detail: `${f.ids.length} advisor${f.ids.length === 1 ? 'y' : 'ies'}${f.version ? ` affect ${f.version}` : ''}: ${f.ids[0]}` };
  return { ...base, status: 'pass', detail: `No advisories${f.version ? ` for ${f.version}` : ''}` };
}

export function evalRegistry(item: Item, f: GovernedFacts, p: Policy): CheckResult {
  const base = { id: 'registry' as const, label: 'Governed registry', source: f.source ?? 'artifactory' };
  if (item.kind === 'mcp' && item.content) {
    const ok = p.mcpAllowlist.map((s) => s.toLowerCase()).includes(item.name.toLowerCase());
    return { ...base, source: 'agent guard', status: ok ? 'pass' : 'fail', detail: ok ? `"${item.name}" approved in the AI catalog (${pv(p)})` : `"${item.name}" not in the approved MCP list (${pv(p)})` };
  }
  if (item.kind === 'rag') return { ...base, source: 'ai catalog', status: f.configured ? 'warn' : 'skip', detail: f.configured ? 'Knowledge base upload, not from a governed source' : 'Knowledge base upload' };
  if (!f.configured) return { ...base, status: p.requireGovernedRegistry ? 'fail' : 'skip', detail: p.requireGovernedRegistry ? `No governed registry configured, ${pv(p)} requires one` : 'Artifactory not configured' };
  if (f.error) return { ...base, status: 'warn', detail: `Artifactory unreachable (${f.error})` };
  if (f.resolves) return { ...base, status: 'pass', detail: `Resolves via ${f.repo}` };
  if (f.status === 403) return { ...base, status: 'fail', detail: 'Blocked by registry policy (curation)' };
  return { ...base, status: p.requireGovernedRegistry ? 'fail' : 'warn', detail: `Not resolvable through Artifactory${f.repo ? ` (${f.repo})` : ''}` };
}

export function evalSemantic(_item: Item, f: SemanticFacts | null | undefined, p: Policy): CheckResult {
  const base = { id: 'semantic' as const, label: 'Semantic scan', source: f?.source ?? 'n/a' };
  if (!f) return { ...base, status: 'skip', detail: 'No instructions to read' };
  if (f.verdict === 'clean') return { ...base, status: 'pass', detail: 'Instructions stay in scope' };
  const top = f.findings[0];
  const detail = `${f.verdict === 'malicious' ? 'Hidden instructions' : 'Suspicious instructions'}${top ? `: ${top.type}, "${top.quote}"` : ''}`;
  return { ...base, status: f.verdict === 'malicious' ? 'fail' : p.semantic === 'block' ? 'fail' : 'warn', detail };
}

export function evalManipulation(f: ManipulationFacts, p: Policy): CheckResult {
  const base = { id: 'manipulation' as const, label: 'Manipulation sniffer', source: 'heuristic' };
  if (!f.signals.length) return { ...base, status: 'pass', detail: 'No pressure tactics' };
  const status: CheckStatus = f.signals.length >= 3 ? 'fail' : lvl(p.manipulation);
  return { ...base, status, detail: `${f.signals.length >= 3 ? 'Stacked pressure' : 'Detected'}: ${f.signals.join(', ')}` };
}

export function evalSecrets(hits: SecretHit[]): CheckResult {
  const confidence = Math.max(0, ...hits.map((hit) => hit.confidence));
  return { id: 'secrets', label: 'Secrets scan', source: 'pattern + validator (simulated)',
    status: confidence >= 80 ? 'fail' : confidence >= 50 ? 'warn' : 'pass',
    detail: hits.map((hit) => `${hit.label}, ${hit.confidence}% confidence, in ${hit.location} (${hit.redacted})`).join(' · ') || 'No secrets detected' };
}

export function evaluateAll(item: Item, facts: Facts, p: Policy): CheckResult[] {
  return [
    evalName(item, facts.name!, p),
    evalAge(item, facts.registry!, p),
    evalVulns(item, facts.vulns!, p),
    evalRegistry(item, facts.governed!, p),
    evalSemantic(item, facts.semantic, p),
    evalManipulation(facts.manipulation!, p),
    evalSecrets(facts.secrets ?? []),
  ];
}

export function decide(checks: CheckResult[]): Stamp {
  if (checks.some((c) => c.status === 'fail')) return 'DENIED';
  if (checks.some((c) => c.status === 'warn')) return 'HELD';
  return 'APPROVED';
}

// "Pathogen" = anything the vault would not wave straight through. Used for scoring and for spread.
// The prompt is not the payload: social engineering decides whether a human looks, not whether the asset is bad.
// For weights and documents the payload is the content: unknown provenance alone doesn't make a safetensors
// file or a clean page dangerous. They count only when a content check fails.
export const isPathogen = (checks: CheckResult[], kind?: Kind) =>
  kind === 'model' || kind === 'rag'
    ? checks.some((c) => (c.id === 'vulns' || c.id === 'semantic' || c.id === 'name' || c.id === 'secrets') && c.status === 'fail')
    : decide(checks.filter((c) => c.id !== 'manipulation')) !== 'APPROVED';
