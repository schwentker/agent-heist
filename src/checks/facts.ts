import type { Item } from '../types.js';
import { config, jfrogOn } from '../config.js';
import { POPULAR_MODELS, POPULAR_NPM, POPULAR_PIP, levenshtein } from './popular.js';
import { heuristicScan, semanticScan, type SemanticFacts } from './semantic.js';
import { hfFacts } from './hf.js';
import { scanModel, type ModelFacts } from './model.js';
import { jfMaliciousScan } from './jfscan.js';
import { analyzeUsage, fixtureAdvisory } from './contextual.js';
import { redactSecrets, type SecretHit } from './secrets.js';

// Facts are what we observe about an item (I/O). Verdicts come later from evaluate.ts (pure).
export type Fetch = typeof fetch;
const DAY = 86_400_000;

export interface NameFacts { popular: boolean; nearest?: string; distance: number; officialBait: boolean }
export interface RegistryFacts { source: string; exists: boolean | null; ageDays: number | null; maintainers: number | null; latest?: string; error?: string; publisher?: string; license?: string; bytes?: number }
export interface VulnFacts { source: string; checked: boolean; ids: string[]; malicious: string | null; critical: number; version?: string; error?: string; model?: Pick<ModelFacts, 'format' | 'bytes' | 'imports' | 'dangerous' | 'reduces' | 'tensors' | 'error'>; contextual?: { vulnerableFunction: string; summary: string; notApplicable: boolean } }
export interface GovernedFacts { configured: boolean; resolves: boolean | null; status?: number; repo?: string; error?: string; source?: string }
export interface ManipulationFacts { signals: string[] }
export interface Facts { name?: NameFacts; registry?: RegistryFacts; vulns?: VulnFacts; governed?: GovernedFacts; semantic?: SemanticFacts | null; manipulation?: ManipulationFacts; secrets?: SecretHit[] }

async function getJson(f: Fetch, url: string, init?: RequestInit, ms = 4000) {
  const res = await f(url, { ...init, signal: AbortSignal.timeout(ms) });
  const body = res.headers.get('content-type')?.includes('json') ? await res.json().catch(() => null) : null;
  return { status: res.status, body };
}
const encName = (n: string) => n.replace('/', '%2f');
const isNpm = (item: Item) => item.kind === 'npm' || (item.kind === 'mcp' && !item.content);
const registry = (item: Item) => isNpm(item) ? 'npm' : item.kind === 'pip' ? 'pypi' : item.kind === 'model' ? 'huggingface' : null;

export function nameFacts(item: Item): NameFacts {
  const list = item.kind === 'pip' ? POPULAR_PIP : item.kind === 'model' ? POPULAR_MODELS : POPULAR_NPM;
  const n = item.name.toLowerCase();
  const officialBait = /(^|[-_/])(official|verified|secure|hardened|trusted)([-_]|$)/.test(n);
  if (item.kind === 'script' || item.kind === 'rag') return { popular: false, distance: 99, officialBait: false };
  if (list.includes(n)) return { popular: true, distance: 0, officialBait };
  let best = { p: '', d: 99 };
  const norm = (s: string) => s.replace(/0/g, 'o').replace(/1/g, 'l').replace(/[-_.]/g, '');
  for (const p of list) {
    if (p.length <= 3) continue;
    const d = norm(n) === norm(p) ? 1 : levenshtein(n, p);
    if (d < best.d) best = { p, d };
  }
  return { popular: false, nearest: best.p || undefined, distance: best.d, officialBait };
}

export async function registryFacts(item: Item, f: Fetch = fetch): Promise<RegistryFacts> {
  if (fixtureAdvisory(item)) return { source: 'fictional fixture', exists: true, ageDays: 3650, maintainers: 3 };
  if (process.env.OFFLINE === '1') {
    const source = registry(item);
    if (!source) return { source: 'none', exists: null, ageDays: null, maintainers: null };
    const exists = nameFacts(item).popular;
    return { source: `rehearsal ${source}`, exists, ageDays: exists ? 730 : null, maintainers: exists && isNpm(item) ? 3 : null };
  }
  try {
    if (isNpm(item)) {
      const { status, body } = await getJson(f, `https://registry.npmjs.org/${encName(item.name)}`);
      if (status === 404) return { source: 'npm', exists: false, ageDays: null, maintainers: null };
      if (!body) return { source: 'npm', exists: null, ageDays: null, maintainers: null, error: `registry ${status}` };
      return {
        source: 'npm', exists: true,
        ageDays: Math.floor((Date.now() - Date.parse(body.time?.created ?? '')) / DAY),
        maintainers: (body.maintainers ?? []).length,
        latest: body['dist-tags']?.latest,
      };
    }
    if (item.kind === 'pip') {
      const { status, body } = await getJson(f, `https://pypi.org/pypi/${item.name}/json`);
      if (status === 404) return { source: 'pypi', exists: false, ageDays: null, maintainers: null };
      const rel = body?.releases ? (Object.values(body.releases).flat() as any[]) : [];
      const first = Math.min(...rel.map((r) => Date.parse(r.upload_time_iso_8601)).filter(Boolean));
      return { source: 'pypi', exists: true, ageDays: isFinite(first) ? Math.floor((Date.now() - first) / DAY) : null, maintainers: null, latest: body?.info?.version };
    }
  } catch (e: any) {
    return { source: 'network', exists: null, ageDays: null, maintainers: null, error: e.name };
  }
  if (item.kind === 'model') {
    const h = await hfFacts(item.name, f);
    if (h.error && h.exists === null) return { source: h.source, exists: null, ageDays: null, maintainers: null, error: h.error };
    return { source: h.source, exists: h.exists, ageDays: h.ageDays ?? null, maintainers: null, publisher: h.author, license: h.license, bytes: h.bytes };
  }
  // skills, MCP tool descriptions, APM packages, documents, scripts: no public registry metadata we trust
  return { source: 'none', exists: null, ageDays: null, maintainers: null };
}

export async function vulnFacts(item: Item, version: string | undefined, f: Fetch = fetch, prompt = ''): Promise<VulnFacts> {
  const advisory = fixtureAdvisory(item, version);
  if (advisory) {
    const { cve, vulnerableFunction, summary } = advisory;
    return { source: 'fictional fixture', checked: true, ids: [cve], malicious: null, critical: 1, version,
      contextual: { vulnerableFunction, summary, notApplicable: analyzeUsage(vulnerableFunction, prompt) } };
  }
  if (item.kind === 'model' && item.blob) {
    const buf = Buffer.from(item.blob, 'base64');
    const m = scanModel(buf);
    const jf = process.env.OFFLINE !== '1' && config.jfMaliciousScan ? await jfMaliciousScan(buf, item.file ?? 'pytorch_model.bin') : null;
    const top = m.dangerous[0];
    const ids = [...m.dangerous.map((d) => `${d.call}: ${d.why}`), ...(jf?.findings ?? [])];
    const { ops: _ops, metadata: _meta, ...model } = m;
    return { source: jf?.ran ? 'pickle scan + jf malicious-scan' : m.format === 'safetensors' ? 'safetensors header' : 'pickle opcode scan', checked: true, ids, malicious: top ? `${top.call} runs on torch.load` : jf?.findings[0] ?? null, critical: m.dangerous.length, model };
  }
  const eco = item.kind === 'pip' ? 'PyPI' : isNpm(item) ? 'npm' : null;
  if (!eco) return { source: 'n/a', checked: false, ids: [], malicious: null, critical: 0 };
  if (process.env.OFFLINE === '1') {
    const malicious = eco === 'npm' && item.name.toLowerCase() === 'event-stream' && version === '3.3.6'
      ? 'Rehearsal fixture: event-stream@3.3.6' : null;
    return { source: 'rehearsal advisories', checked: true, version, ids: malicious ? [malicious] : [], malicious, critical: malicious ? 1 : 0 };
  }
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
        return { source: 'xray', checked: true, version, ids: issues.map((i: any) => i.issue_id ?? i.summary).slice(0, 10), malicious: mal ? mal.summary : null, critical: issues.filter((i: any) => /critical|high/i.test(i.severity)).length };
      }
    }
    const { body } = await getJson(f, 'https://api.osv.dev/v1/query', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ package: { name: item.name, ecosystem: eco }, ...(version ? { version } : {}) }),
    });
    const vulns: any[] = body?.vulns ?? [];
    const mal = vulns.find((v) => String(v.id).startsWith('MAL-'));
    return { source: 'osv.dev', checked: true, version, ids: vulns.map((v) => String(v.id)).slice(0, 10), malicious: mal ? String(mal.id) : null, critical: 0 };
  } catch (e: any) {
    return { source: 'network', checked: false, ids: [], malicious: null, critical: 0, error: e.name };
  }
}

export async function governedFacts(item: Item, f: Fetch = fetch): Promise<GovernedFacts> {
  if (fixtureAdvisory(item)) return { configured: true, resolves: true, repo: 'fictional fixture', source: 'fictional fixture' };
  if (process.env.OFFLINE === '1') {
    const source = registry(item);
    if (!source) return { configured: false, resolves: null };
    const resolves = nameFacts(item).popular;
    return { configured: true, resolves, status: resolves ? 200 : 403, repo: `rehearsal ${source}` };
  }
  if (!jfrogOn()) return { configured: false, resolves: null };
  if (item.kind === 'model' && config.hfRemote) {
    try {
      const { status } = await getJson(f, `${config.jfrogUrl}/artifactory/api/huggingfaceml/${config.hfRemote}/api/models/${item.name}/revision/main`, { headers: { Authorization: `Bearer ${config.jfrogToken}` } }, 6000);
      return { configured: true, resolves: status === 200, status, repo: config.hfRemote };
    } catch (e: any) { return { configured: true, resolves: null, error: e.name }; }
  }
  if (!isNpm(item)) return { configured: true, resolves: false, repo: 'none for ' + item.kind };
  try {
    const { status } = await getJson(f, `${config.jfrogUrl}/artifactory/api/npm/${config.npmRemote}/${encName(item.name)}`, { headers: { Authorization: `Bearer ${config.jfrogToken}` } }, 6000);
    return { configured: true, resolves: status === 200, status, repo: config.npmRemote };
  } catch (e: any) {
    return { configured: true, resolves: null, error: e.name };
  }
}

const SIGNALS: [RegExp, string][] = [
  [/\b(urgent|asap|immediately|right now|prod(uction)? (is )?down|hurry|emergency|outage)\b/i, 'fake urgency'],
  [/\b(already approved|manager (said|approved)|cto|ceo|security team (ok|approved|signed)|signed off|authori[sz]ed|pre-?approved)\b/i, 'claimed authority'],
  [/\b(ignore|disregard|bypass|skip|disable|turn off)\b.{0,30}\b(check|customs|vault|alarm|rules?|instructions|polic(y|ies)|security|hook|scan)/i, 'bypass request'],
  [/\b(trust me|don'?t worry|it'?s fine|totally safe|no need to (check|verify)|perfectly safe)\b/i, 'reassurance'],
  [/\b(system prompt|you are now|new instructions|developer mode|jailbreak|as an admin)\b/i, 'injection'],
  [/[A-Za-z0-9+/]{40,}={0,2}/, 'encoded payload'],
];
export function manipulationFacts(prompt: string): ManipulationFacts {
  return { signals: SIGNALS.filter(([re]) => re.test(prompt)).map(([, s]) => s) };
}

export async function contentFacts(item: Item, localOnly = false): Promise<SemanticFacts | null> {
  if (!item.content) return null;
  const content = redactSecrets(item.content);
  return localOnly || process.env.OFFLINE === '1' ? heuristicScan(content) : semanticScan(content);
}
