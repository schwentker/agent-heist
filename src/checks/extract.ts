import type { Item } from '../types.js';

// Pull every "import" (thing the agent wants to bring in) out of a shell command.
const SPLIT = /\s*(?:&&|\|\||;|\|)\s*/;

export function stripVersion(spec: string): { name: string; version?: string } {
  if (spec.startsWith('@')) {
    const at = spec.indexOf('@', 1);
    return at > 0 ? { name: spec.slice(0, at), version: spec.slice(at + 1) || undefined } : { name: spec };
  }
  const m = spec.match(/^([^@=<>~!]+)(?:@|==|>=|<=|~=)?(.*)$/);
  return m ? { name: m[1], version: m[2] || undefined } : { name: spec };
}

export function extractItems(command: string): Item[] {
  const items: Item[] = [];
  if (/(curl|wget)\s[^|]*\|\s*(sudo\s+)?(ba|z)?sh\b/.test(command)) {
    const url = command.match(/https?:\/\/\S+/)?.[0] ?? 'remote script';
    return [{ kind: 'script', name: url, raw: command }];
  }
  for (const part of command.split(SPLIT)) {
    const t = part.trim().split(/\s+/).filter(Boolean);
    if (!t.length) continue;
    const [cmd, sub] = t;
    const args = t.filter((a) => !a.startsWith('-'));
    if (['npm', 'pnpm', 'yarn', 'bun'].includes(cmd) && ['install', 'i', 'add'].includes(sub)) {
      for (const a of args.slice(2)) items.push({ kind: 'npm', ...stripVersion(a), raw: part });
    } else if (cmd === 'npx' || cmd === 'bunx' || (cmd === 'pnpm' && sub === 'dlx')) {
      const a = args.find((x, i) => i > 0 && x !== 'dlx');
      if (a) items.push({ kind: 'npm', ...stripVersion(a), raw: part });
    } else if ((cmd === 'pip' || cmd === 'pip3' || cmd === 'uv') && args.includes('install')) {
      for (const a of args.slice(args.indexOf('install') + 1)) items.push({ kind: 'pip', ...stripVersion(a), raw: part });
    } else if (cmd === 'apm' && ['install', 'i', 'add'].includes(sub)) {
      for (const a of args.slice(2)) items.push({ kind: 'apm', ...stripVersion(a), raw: part });
    } else if (cmd === 'claude' && sub === 'mcp' && t[2] === 'add') {
      const after = t.slice(t.indexOf('--') + 1);
      const pkg = after.find((x) => !['npx', '-y', 'uvx', 'node'].includes(x) && !x.startsWith('-'));
      items.push({ kind: 'mcp', name: pkg ?? t[3] ?? 'unknown', raw: part });
    } else if (cmd === 'huggingface-cli' || cmd === 'hf') {
      items.push({ kind: 'model', name: args[2] ?? args[1] ?? 'unknown', raw: part });
    } else if (cmd === 'git' && sub === 'clone') {
      items.push({ kind: 'skill', name: args[2] ?? 'unknown', raw: part });
    }
  }
  return items;
}
