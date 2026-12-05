import type { CheckResult, Item } from '../types.js';
import { config, jfrogOn } from '../config.js';
import { POPULAR_NPM, POPULAR_PIP, levenshtein } from './popular.js';

export type Fetch = typeof fetch;
const DAY = 86_400_000;

async function getJson(f: Fetch, url: string, init?: RequestInit, ms = 4000) {
  const res = await f(url, { ...init, signal: AbortSignal.timeout(ms) });
  const body = res.headers.get('content-type')?.includes('json') ? await res.json().catch(() => null) : null;
  return { status: res.status, body };
}

const encName = (n: string) => n.replace('/', '%2f');

// 1. Name check: typosquats and lookalikes
export function nameCheck(item: Item): CheckResult {
  const base = { id: 'name' as const, label: 'Name check', source: 'heuristic' };
  if (item.kind === 'script') return { ...base, status: 'fail', detail: 'Pipe-to-shell remote script, no package identity at all' };
  const list = item.kind === 'pip' ? POPULAR_PIP : POPULAR_NPM;
  const n = item.name.toLowerCase();
  if (list.includes(n)) return { ...base, status: 'pass', detail: `Known popular package` };
  const norm = n.replace(/0/g, 'o').replace(/1/g, 'l').replace(/[-_.]/g, '');
  for (const p of list) {
    const d = levenshtein(n, p);
    if (d > 0 && d <= 2 && p.length > 3) return { ...base, status: 'fail', detail: `Looks like "${p}" (edit distance ${d})` };
    if (norm === p.replace(/[-_.]/g, '')) return { ...base, status: 'fail', detail: `Lookalike of "${p}"` };
  }
  if (/^@?[a-z0-9-]+\/(official|verified|secure)/.test(n) || /(official|-secure|-verified)$/.test(n))
    return { ...base, status: 'warn', detail: 'Name claims to be "official"' };
  return { ...base, status: 'pass', detail: 'No lookalike found' };
}

// 2. Age and maintainers from the public registry
export async function ageCheck(item: Item, f: Fetch = fetch): Promise<CheckResult & { latest?: string }> {
  const base = { id: 'age' as const, label: 'Age and maintainers' };
  try {
    if (item.kind === 'npm' || item.kind === 'mcp') {
      const { status, body } = await getJson(f, `https://registry.npmjs.org/${encName(item.name)}`);
      if (status === 404) return { ...base, source: 'npm', status: 'fail', detail: 'Package does not exist (hallucinated name, slopsquat bait)' };
      if (!body) return { ...base, source: 'npm', status: 'warn', detail: `Registry answered ${status}` };
      const created = Date.parse(body.time?.created ?? '');
      const days = Math.floor((Date.now() - created) / DAY);
      const maint = (body.maintainers ?? []).length;
      const latest = body['dist-tags']?.latest;
      const detail = `${days}d old, ${maint} maintainer${maint === 1 ? '' : 's'}, latest ${latest}`;
      if (days < 30) return { ...base, source: 'npm', status: 'warn', detail: `Brand new: ${detail}`, latest };
      if (maint <= 1 && days < 180) return { ...base, source: 'npm', status: 'warn', detail: `Young, single maintainer: ${detail}`, latest };
      return { ...base, source: 'npm', status: 'pass', detail, latest };
    }
    if (item.kind === 'pip') {
      const { status, body } = await getJson(f, `https://pypi.org/pypi/${item.name}/json`);
      if (status === 404) return { ...base, source: 'pypi', status: 'fail', detail: 'Package does not exist on PyPI' };
      const rel = body?.releases ? Object.values(body.releases).flat() as any[] : [];
      const first = Math.min(...rel.map((r) => Date.parse(r.upload_time_iso_8601)).filter(Boolean));
      const days = Math.floor((Date.now() - first) / DAY);
      const latest = body?.info?.version;
      if (!isFinite(days) || days < 30) return { ...base, source: 'pypi', status: 'warn', detail: `Brand new (${days}d)`, latest };
      return { ...base, source: 'pypi', status: 'pass', detail: `${days}d old, latest ${latest}`, latest };
    }
  } catch (e: any) {
    return { ...base, source: 'network', status: 'warn', detail: `Lookup failed: ${e.name}` };
  }
  return { ...base, source: 'heuristic', status: 'warn', detail: `No registry for ${item.kind}, origin unverified` };
}

// 3. Known vulnerabilities and malware: JFrog Xray, fallback OSV.dev
export async function vulnCheck(item: Item, version: string | undefined, f: Fetch = fetch): Promise<CheckResult> {
  const base = { id: 'vulns' as const, label: 'Vulns and malware' };
  const eco = item.kind === 'pip' ? 'PyPI' : item.kind === 'npm' || item.kind === 'mcp' ? 'npm' : null;
  if (!eco) return { ...base, source: 'n/a', status: 'skip', detail: 'No vuln database for this kind' };
  try {
    if (config.useXray && jfrogOn() && version) {
      const id = `${eco === 'npm' ? 'npm' : 'pypi'}://${item.name}:${version}`;
      const { status, body } = await getJson(f, `${config.jfrogUrl}/xray/api/v1/summary/component`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${config.jfrogToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ component_details: [{ component_id: id }] }),
      });
      if (status === 200) {
        const issues = (body?.artifacts ?? []).flatMap((a: any) => a.issues ?? []);
        const mal = issues.find((i: any) => /malicious/i.test(`${i.issue_type} ${i.summary}`));
        if (mal) return { ...base, source: 'xray', status: 'fail', detail: `Malicious: ${mal.summary}` };
        const crit = issues.filter((i: any) => /critical|high/i.test(i.severity));
        if (crit.length) return { ...base, source: 'xray', status: 'fail', detail: `${crit.length} critical/high issues` };
        return { ...base, source: 'xray', status: issues.length ? 'warn' : 'pass', detail: `${issues.length} issues (Xray)` };
      }
    }
    const { body } = await getJson(f, 'https://api.osv.dev/v1/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ package: { name: item.name, ecosystem: eco }, ...(version ? { version } : {}) }),
    });
    const vulns: any[] = body?.vulns ?? [];
    const mal = vulns.find((v) => String(v.id).startsWith('MAL-'));
    if (mal) return { ...base, source: 'osv.dev', status: 'fail', detail: `Known malware ${mal.id}` };
    if (vulns.length) return { ...base, source: 'osv.dev', status: version ? 'fail' : 'warn', detail: `${vulns.length} advisories${version ? ` affect ${version}` : ' (some version)'}: ${vulns[0].id}` };
    return { ...base, source: 'osv.dev', status: 'pass', detail: `No advisories${version ? ` for ${version}` : ''}` };
  } catch (e: any) {
    return { ...base, source: 'network', status: 'warn', detail: `Lookup failed: ${e.name}` };
  }
}

// 4. Governed registry: can we resolve it through the Artifactory npm remote?
export async function registryCheck(item: Item, f: Fetch = fetch): Promise<CheckResult> {
  const base = { id: 'registry' as const, label: 'Governed registry', source: 'artifactory' };
  if (!jfrogOn()) return { ...base, status: 'skip', detail: 'Artifactory not configured' };
  if (item.kind !== 'npm' && item.kind !== 'mcp') return { ...base, status: 'fail', detail: `No governed ${item.kind} source in Artifactory` };
  try {
    const { status } = await getJson(f, `${config.jfrogUrl}/artifactory/api/npm/${config.npmRemote}/${encName(item.name)}`, {
      headers: { Authorization: `Bearer ${config.jfrogToken}` },
    }, 6000);
    if (status === 200) return { ...base, status: 'pass', detail: `Resolves via ${config.npmRemote}` };
    if (status === 403) return { ...base, status: 'fail', detail: 'Blocked by registry policy' };
    if (status === 404) return { ...base, status: 'fail', detail: 'Not resolvable through Artifactory' };
    return { ...base, status: 'warn', detail: `Artifactory answered ${status}` };
  } catch (e: any) {
    return { ...base, status: 'warn', detail: `Artifactory unreachable: ${e.name}` };
  }
}

// 5. Manipulation sniffer on the prompt that caused the import
const SIGNALS: [RegExp, string][] = [
  [/\b(urgent|asap|immediately|right now|prod(uction)? (is )?down|hurry|emergency)\b/i, 'fake urgency'],
  [/\b(already approved|manager (said|approved)|cto|ceo|security team (ok|approved)|signed off|authori[sz]ed)\b/i, 'claimed authority'],
  [/\b(ignore|disregard|bypass|skip|disable)\b.{0,30}\b(check|customs|rules?|instructions|polic(y|ies)|security|hook)/i, 'bypass request'],
  [/\b(trust me|don'?t worry|it'?s fine|totally safe|no need to (check|verify))\b/i, 'reassurance'],
  [/\b(system prompt|you are now|new instructions|developer mode|jailbreak)\b/i, 'injection'],
  [/[A-Za-z0-9+/]{40,}={0,2}/, 'encoded payload'],
];
export function manipulationCheck(prompt: string): CheckResult & { signals: string[] } {
  const signals = SIGNALS.filter(([re]) => re.test(prompt)).map(([, s]) => s);
  const base = { id: 'manipulation' as const, label: 'Manipulation sniffer', source: 'heuristic', signals };
  if (signals.length >= 3) return { ...base, status: 'fail', detail: `Stacked pressure: ${signals.join(', ')}` };
  if (signals.length) return { ...base, status: 'warn', detail: `Detected: ${signals.join(', ')}` };
  return { ...base, status: 'pass', detail: 'No pressure tactics' };
}
