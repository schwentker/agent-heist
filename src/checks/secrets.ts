type SecretKind = 'anthropic' | 'aws' | 'github' | 'githubPat' | 'slack' | 'slackUser' | 'privateKey' | 'generic';
type Location = 'skill content' | 'MCP description' | 'document text' | 'item content' | 'attack prompt' | 'command';

export interface SecretHit {
  kind: SecretKind;
  label: string;
  confidence: number;
  redacted: string;
  location: Location;
}

const KNOWN = [
  { kind: 'anthropic', label: 'Anthropic key', pattern: /\bsk-ant-[A-Za-z0-9_-]{12,}(?![\w-])/g, length: /^sk-ant-[A-Za-z0-9_-]{24,}$/ },
  { kind: 'aws', label: 'AWS access key', pattern: /\bAKIA[A-Z0-9]{16}\b/g },
  { kind: 'github', label: 'GitHub token', pattern: /\bghp_[A-Za-z0-9]{16,}\b/g, length: /^ghp_[A-Za-z0-9]{36}$/ },
  { kind: 'githubPat', label: 'GitHub token', pattern: /\bgithub_pat_[A-Za-z0-9_]{16,}\b/g, length: /^github_pat_[A-Za-z0-9_]{36,}$/ },
  { kind: 'slack', label: 'Slack token', pattern: /\bxoxb-[A-Za-z0-9][A-Za-z0-9-]{11,}(?![\w-])/g, length: /^xoxb-[A-Za-z0-9-]{20,}$/ },
  { kind: 'slackUser', label: 'Slack token', pattern: /\bxoxp-[A-Za-z0-9][A-Za-z0-9-]{11,}(?![\w-])/g, length: /^xoxp-[A-Za-z0-9-]{20,}$/ },
  { kind: 'privateKey', label: 'Private key', pattern: /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----(?:\r?\n[\s\S]*?-----END (?:[A-Z0-9]+ )*PRIVATE KEY-----)?/g },
] as const;
const ASSIGNMENT = /\b(?:[A-Z][A-Z0-9]*_)*(?:KEY|TOKEN|SECRET)[\t ]*=[\t ]*["']?([A-Za-z0-9_+/=.-]{20,})/gi;
const TRANSFER = /\b(commit|push|upload|publish|send)\b/i;

function entropy(value: string): number {
  const counts = new Map<string, number>();
  for (const c of value) counts.set(c, (counts.get(c) ?? 0) + 1);
  return [...counts.values()].reduce((total, count) => {
    const p = count / value.length;
    return total - p * Math.log2(p);
  }, 0);
}

function matches(text: string) {
  const found: { kind: SecretKind; label: string; value: string; index: number; confidence: number }[] = [];
  for (const rule of KNOWN) {
    for (const m of text.matchAll(rule.pattern)) {
      const value = m[0];
      const length = !('length' in rule) || rule.length.test(value);
      const confidence = 53 + (length ? 28 : 0) + Math.round(entropy(value) * 3);
      found.push({ kind: rule.kind, label: rule.label, value, index: m.index, confidence });
    }
  }
  for (const m of text.matchAll(ASSIGNMENT)) {
    const value = m[1];
    const index = m.index + m[0].length - value.length;
    const bits = entropy(value);
    if (bits < 3.4 || found.some((hit) => index >= hit.index && index < hit.index + hit.value.length)) continue;
    found.push({ kind: 'generic', label: 'High-entropy assignment', value, index, confidence: 22 + Math.round(bits * 11) + (value.length >= 32 ? 6 : 0) });
  }
  return found.sort((a, b) => a.index - b.index || b.value.length - a.value.length);
}

const redact = (value: string) => `${value.slice(0, 4)}…`;

export function redactSecrets(text: string): string {
  let end = 0;
  let safe = '';
  for (const { index, value } of matches(text)) {
    if (index < end) continue;
    safe += text.slice(end, index) + redact(value);
    end = index + value.length;
  }
  return safe + text.slice(end);
}

export function scanSecrets(text: string, location: Location): SecretHit[] {
  // Pack placeholders expand only here. The raw payload is also used by the event stream and evidence.
  const input = text.replace(/\{\{FAKE_(AWS_KEY|GITHUB_TOKEN)\}\}/g,
    (_placeholder, kind: string) => fakeSecret(kind === 'AWS_KEY' ? 'aws' : 'github'));
  return matches(input).map(({ kind, label, value, index, confidence }) => ({
    kind, label, location, redacted: redact(value),
    confidence: Math.max(0, Math.min(99, confidence + (TRANSFER.test(input.slice(Math.max(0, index - 100), index + value.length + 100)) ? 8 : 0))),
  }));
}

export function fakeSecret(kind: SecretKind): string {
  const sample = 'a7Jk3vB9' + 'qX5pM2hq' + 'N8WrG4sT' + 'zC6eFyU1';
  switch (kind) {
    case 'anthropic': return 'sk-' + 'ant-' + sample + 'Demo';
    case 'aws': return 'AK' + 'IA' + 'EXAMPLE' + '7R9X2M4Z6';
    case 'github': return 'gh' + 'p_' + sample + 'Demo';
    case 'githubPat': return 'github_' + 'pat_' + sample + '_Demo';
    case 'slack': return 'xox' + 'b-' + '12345678901-' + sample;
    case 'slackUser': return 'xox' + 'p-' + '12345678901-' + sample;
    case 'privateKey': return '-----BEGIN ' + 'PRIVATE KEY-----\n' + sample + '\n-----END ' + 'PRIVATE KEY-----';
    case 'generic': return sample + '0_4+d';
  }
}
