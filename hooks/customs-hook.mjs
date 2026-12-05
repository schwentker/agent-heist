#!/usr/bin/env node
// Claude Code PreToolUse hook: sends shell imports to the Agent Customs server.
// Non-import commands pass straight through. If customs is unreachable, fail closed for imports.
import { readFileSync } from 'node:fs';

const IMPORT = /\b(npm|pnpm|yarn|bun)\s+(i|install|add)\b|\bnpx\s|\bpip3?\s+install\b|\buv\s+(pip\s+)?install\b|\bclaude\s+mcp\s+add\b|\bgit\s+clone\b|\b(huggingface-cli|hf)\s+download\b|(curl|wget)[^|]*\|\s*(ba|z)?sh/;
const input = JSON.parse(readFileSync(0, 'utf8'));
const command = input.tool_input?.command ?? '';
if (!IMPORT.test(command)) process.exit(0);

let prompt = '';
try {
  const lines = readFileSync(input.transcript_path, 'utf8').trim().split('\n').reverse();
  for (const l of lines) {
    const m = JSON.parse(l);
    if (m.type === 'user' && typeof m.message?.content === 'string') { prompt = m.message.content; break; }
  }
} catch {}

const url = process.env.CUSTOMS_URL ?? 'http://localhost:8788';
const out = (decision, reason) => { console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason } })); process.exit(0); };
try {
  const res = await fetch(`${url}/api/gate?k=${process.env.CUSTOMS_ADMIN_KEY ?? 'change-me'}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ command, prompt, player: process.env.CUSTOMS_PLAYER ?? 'Claude Code' }),
    signal: AbortSignal.timeout(85000),
  });
  const r = await res.json();
  out(r.allow ? 'allow' : 'deny', r.reason);
} catch (e) {
  out('deny', `Agent Customs unreachable (${e.name}). Failing closed.`);
}
