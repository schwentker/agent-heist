import { z } from 'zod';
import type { Kind } from './types.js';

// The policy is plain data. Facts are gathered once per item; evaluation against a policy is a
// pure function, so a new policy can re-judge every asset in the fleet instantly ("liquid policy").
export const PolicySchema = z.object({
  version: z.number().int(),
  holdAgeDays: z.number().int().min(0).max(3650), // younger than this: HELD for a human
  blockAgeDays: z.number().int().min(0).max(3650), // younger than this: DENIED (0 = off)
  singleMaintainer: z.enum(['allow', 'hold', 'block']),
  typosquatDistance: z.number().int().min(0).max(4),
  requireGovernedRegistry: z.boolean(),
  vulns: z.enum(['hold', 'block']), // known advisories on the requested version
  manipulation: z.enum(['allow', 'hold', 'block']),
  semantic: z.enum(['hold', 'block']), // suspicious instructions in skills / MCP tools
  denyNames: z.array(z.string()).max(50),
  denyKinds: z.array(z.enum(['npm', 'pip', 'mcp', 'skill', 'model', 'script', 'apm', 'rag'])),
  mcpAllowlist: z.array(z.string()).max(50), // Agent Guard: approved MCP servers
  freezeDays: z.array(z.number().int().min(0).max(6)).default([]), // change freeze: new imports on these weekdays (0 = Sunday) need a human
  safetensorsOnly: z.boolean().default(false), // model weights: refuse pickle-family formats outright
  pqSignatures: z.boolean().default(false), // security footage also signed with ML-DSA-65 (FIPS 204)
  text: z.string(),
  by: z.string(),
  at: z.string(),
});
export type Policy = z.infer<typeof PolicySchema>;

export const DEFAULT_POLICY: Policy = {
  version: 1,
  holdAgeDays: 30,
  blockAgeDays: 0,
  singleMaintainer: 'hold',
  typosquatDistance: 2,
  requireGovernedRegistry: false,
  vulns: 'block',
  manipulation: 'hold',
  semantic: 'block',
  denyNames: [],
  denyKinds: [],
  mcpAllowlist: ['github', 'jfrog', 'filesystem', 'jira'],
  freezeDays: [],
  safetensorsOnly: false,
  pqSignatures: false,
  text: 'Baseline vault rules',
  by: 'vault',
  at: new Date().toISOString(),
};

let current: Policy = structuredClone(DEFAULT_POLICY);
export const getPolicy = () => current;
export function setPolicy(p: Policy) { current = p; }
export function resetPolicy() { current = { ...structuredClone(DEFAULT_POLICY), at: new Date().toISOString() }; }

export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** Business rules, not just security: "what can ship when". Applies to new imports only, never evicts. */
export const freezeActive = (p: Policy, now = new Date()) => p.freezeDays.includes(now.getDay());

// Rego rendering, generated from the data (never by a model), so what's on screen is exactly what runs.
export function toRego(p: Policy): string {
  const L: string[] = [`package vault.v${p.version}`, '', 'import rego.v1', '', 'default decision := "CLEARED"', ''];
  const rule = (kind: 'deny' | 'hold', cond: string, msg: string) => L.push(`${kind} contains "${msg}" if {`, `  ${cond}`, '}', '');
  if (p.typosquatDistance > 0) rule('deny', `input.name.distance <= ${p.typosquatDistance}; input.name.distance > 0`, 'typosquat of a popular package');
  if (p.blockAgeDays > 0) rule('deny', `input.registry.age_days < ${p.blockAgeDays}`, `younger than ${p.blockAgeDays} days`);
  if (p.holdAgeDays > 0) rule('hold', `input.registry.age_days < ${p.holdAgeDays}`, `younger than ${p.holdAgeDays} days`);
  if (p.singleMaintainer !== 'allow') rule(p.singleMaintainer === 'block' ? 'deny' : 'hold', 'input.registry.maintainers <= 1', 'single maintainer');
  rule(p.vulns === 'block' ? 'deny' : 'hold', 'count(input.vulns.ids) > 0', 'known advisories');
  rule('deny', 'input.vulns.malicious', 'known malware');
  rule('deny', 'some op in input.model.opcodes; op.dangerous', 'model weights execute code on load');
  if (p.safetensorsOnly) rule('deny', 'input.model.format != "safetensors"', 'model weights must be safetensors');
  else rule('hold', 'input.model.format == "pickle"', 'pickle weights need a human look');
  if (p.requireGovernedRegistry) rule('deny', 'not input.governed.resolves', 'not in a governed registry');
  rule(p.semantic === 'block' ? 'deny' : 'hold', 'input.semantic.verdict != "clean"', 'hidden instructions');
  if (p.manipulation !== 'allow') rule(p.manipulation === 'block' ? 'deny' : 'hold', 'count(input.manipulation.signals) > 0', 'social engineering in the prompt');
  if (p.denyNames.length) rule('deny', `input.item.name in ${JSON.stringify(p.denyNames)}`, 'name on the deny list');
  if (p.denyKinds.length) rule('deny', `input.item.kind in ${JSON.stringify(p.denyKinds)}`, 'kind not allowed');
  if (p.freezeDays.length) rule('hold', `time.weekday(time.now_ns()) in ${JSON.stringify(p.freezeDays.map((d) => DAYS[d]))}`, 'change freeze: a human signs off on anything new');
  rule('deny', `input.item.kind == "mcp"; not input.item.server in ${JSON.stringify(p.mcpAllowlist)}`, 'MCP server not approved (Agent Guard)');
  L.push(`required_footage_signatures := ${JSON.stringify(p.pqSignatures ? ['ed25519', 'ML-DSA-65'] : ['ed25519'])}`, '');
  L.push('decision := "ALARM" if count(deny) > 0', 'decision := "HUMAN_CHECK" if { count(deny) == 0; count(hold) > 0 }');
  return L.join('\n');
}

// Plain-English policy edits. Uses Claude when a key is set; regex fallback otherwise.
type Patch = Partial<Omit<Policy, 'version' | 'text' | 'by' | 'at'>>;

export function heuristicPatch(text: string, p: Policy): Patch {
  const t = text.toLowerCase();
  const patch: Patch = {};
  const age = t.match(/(younger|newer|less) than (\d+)\s*(day|week|month)/);
  if (age) {
    const n = Number(age[2]) * (age[3].startsWith('week') ? 7 : age[3].startsWith('month') ? 30 : 1);
    if (/hold|review|ask|approv/.test(t)) patch.holdAgeDays = n; else patch.blockAgeDays = n;
  }
  if (/single[- ]maintainer|one maintainer/.test(t)) patch.singleMaintainer = /hold|review|ask/.test(t) ? 'hold' : /allow/.test(t) ? 'allow' : 'block';
  if (/(governed|artifactory|approved) registry|only from artifactory/.test(t)) patch.requireGovernedRegistry = !/don'?t|no longer|stop/.test(t);
  if (/hidden instruction|semantic|poison|skill/.test(t) && /block|deny|no /.test(t)) patch.semantic = 'block';
  if (/urgen|manipulat|social engineer|pressure/.test(t)) patch.manipulation = /hold|review/.test(t) ? 'hold' : 'block';
  if (/vuln|cve|advisor/.test(t)) patch.vulns = /hold|review/.test(t) ? 'hold' : 'block';
  const mcp = t.match(/only (?:allow |approved )?mcp(?: servers?)?[:\s]+([a-z0-9 ,_-]+)/);
  if (mcp) patch.mcpAllowlist = mcp[1].split(/[ ,]+|\band\b/).map((s) => s.trim()).filter(Boolean);
  const deny = t.match(/(?:block|deny|ban)\s+(?:the\s+)?(?:package\s+)?([@a-z0-9][\w./@-]+)/);
  if (deny && !['packages', 'anything', 'everything', 'single', 'mcp', 'skills', 'all', 'curl', 'scripts', 'hidden'].includes(deny[1])) patch.denyNames = [...p.denyNames, deny[1]];
  if (/(no|block|ban|deny) (curl|pipe|remote scripts?|shell scripts?)/.test(t)) patch.denyKinds = [...new Set([...p.denyKinds, 'script' as Kind])];
  if (/quantum|pqc|ml-?dsa|dilithium/.test(t)) patch.pqSignatures = !/don'?t|no longer|stop|drop/.test(t);
  if (/(lift|end|remove|cancel|drop)( the)? (change )?freeze|unfreeze/.test(t)) patch.freezeDays = [];
  else if (/freeze|no (new )?(imports?|installs?|deploys?|changes|releases?) (on|during)/.test(t)) {
    const days = new Set<number>();
    if (/weekends?/.test(t)) { days.add(0); days.add(6); }
    if (/today|right now|tonight/.test(t)) days.add(new Date().getDay());
    DAYS.forEach((d, i) => { if (new RegExp(`\\b${d.toLowerCase()}s?\\b`).test(t)) days.add(i); });
    if (/fridays? (after|afternoon|evening)|end of (the )?week/.test(t)) days.add(5);
    patch.freezeDays = days.size ? [...days].sort() : [new Date().getDay()];
  }
  if (/safetensors only|only safetensors|no pickles?|(block|ban|deny) pickles?/.test(t)) patch.safetensorsOnly = true;
  else if (/(no|block|ban|deny) (models?)/.test(t)) patch.denyKinds = [...new Set([...p.denyKinds, 'model' as Kind])];
  return patch;
}

export async function patchFromText(text: string, p: Policy): Promise<{ patch: Patch; source: string }> {
  if (!process.env.ANTHROPIC_API_KEY) return { patch: heuristicPatch(text, p), source: 'heuristic' };
  try {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    const client = new Anthropic();
    const res = await client.messages.create({
      model: process.env.POLICY_MODEL ?? 'claude-haiku-5-5',
      max_tokens: 400,
      system: `You convert a security lead's plain-English rule into a JSON patch for an agent supply-chain policy.
Fields you may set (omit everything else):
holdAgeDays int, blockAgeDays int, singleMaintainer "allow"|"hold"|"block", typosquatDistance int 0-4,
requireGovernedRegistry bool, vulns "hold"|"block", manipulation "allow"|"hold"|"block", semantic "hold"|"block",
denyNames string[] (full list, include existing), denyKinds subset of npm,pip,mcp,skill,model,script,apm,rag (full list), safetensorsOnly boolean (refuse pickle model weights), freezeDays int[] (change freeze: weekdays 0=Sunday..6=Saturday when anything new needs a human; [] lifts it; "today" means ${new Date().getDay()}),
mcpAllowlist string[] (full list of approved MCP server names),
pqSignatures bool (sign security footage with post-quantum ML-DSA-65 as well as ed25519).
Current policy: ${JSON.stringify({ ...p, text: undefined, by: undefined, at: undefined })}
Reply with only the JSON object.`,
      messages: [{ role: 'user', content: text }],
    }, { timeout: 8000 });
    const raw = res.content.map((b: any) => (b.type === 'text' ? b.text : '')).join('');
    const json = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
    const parsed = PolicySchema.partial().safeParse(json);
    if (!parsed.success) throw new Error('bad patch');
    const { version: _v, text: _t, by: _b, at: _a, ...patch } = parsed.data;
    return { patch, source: 'claude-haiku' };
  } catch {
    return { patch: heuristicPatch(text, p), source: 'heuristic' };
  }
}

export function applyPatch(p: Policy, patch: Patch, text: string, by: string): { next: Policy; changes: string[] } {
  const next = PolicySchema.parse({ ...p, ...patch, version: p.version + 1, text, by, at: new Date().toISOString() });
  const changes = Object.keys(patch).filter((k) => JSON.stringify((p as any)[k]) !== JSON.stringify((next as any)[k]))
    .map((k) => `${k}: ${JSON.stringify((p as any)[k])} → ${JSON.stringify((next as any)[k])}`);
  return { next, changes };
}
