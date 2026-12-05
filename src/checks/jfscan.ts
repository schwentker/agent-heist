import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Optional second opinion from JFrog: `jf malicious-scan` (beta, needs an AI Catalog licence and a configured
// `jf` server). The file is written to a temp dir and scanned there; nothing is loaded. Any failure is a no-op.
export async function jfMaliciousScan(buf: Uint8Array, name: string): Promise<{ ran: boolean; findings: string[]; error?: string }> {
  const dir = await mkdtemp(join(tmpdir(), 'vault-model-'));
  try {
    await writeFile(join(dir, name.replace(/[^\w.-]/g, '_')), buf);
    const out = await new Promise<string>((ok, bad) => execFile('jf', ['malicious-scan', `--working-dirs=${dir}`, '--format=simple-json'], { timeout: 25000, maxBuffer: 4e6 }, (e, so) => (e && !so ? bad(e) : ok(so))));
    const j = JSON.parse(out.slice(out.indexOf('{')));
    const rows: any[] = j.maliciousCode ?? j.malicious ?? j.vulnerabilities ?? [];
    return { ran: true, findings: rows.map((r) => `jf: ${r.ruleId ?? r.issueId ?? r.summary ?? r.name ?? 'malicious model'}`).slice(0, 5) };
  } catch (e: any) {
    return { ran: false, findings: [], error: String(e.message ?? e).slice(0, 120) };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
