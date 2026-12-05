// Writes three model files to sandbox/models/ for scanners to chew on, then checks the vault's own
// opcode scanner gets every one right. Used by CI before `jf malicious-scan` looks at the same folder.
//   npx tsx scripts/model-fixtures.ts
// The payload is a harmless `echo`; nothing here ever loads the files.
import { mkdir, writeFile } from 'node:fs/promises';
import { buildPickle, buildSafetensors, scanModel } from '../src/checks/model.js';

const DIR = new URL('../sandbox/models/', import.meta.url).pathname;
const cases = [
  { path: 'evil/pytorch_model.bin', bytes: buildPickle('echo vault-fixture'), expect: 'dangerous' },
  { path: 'clean/pytorch_model.bin', bytes: buildPickle(), expect: 'clean' },
  { path: 'safe/model.safetensors', bytes: buildSafetensors('echo vault-fixture'), expect: 'clean' },
];
const rows = [];
let bad = 0;
for (const c of cases) {
  await mkdir(DIR + c.path.split('/')[0], { recursive: true });
  await writeFile(DIR + c.path, c.bytes);
  const m = scanModel(c.bytes);
  const got = m.dangerous.length ? 'dangerous' : 'clean';
  if (got !== c.expect || m.error) bad++;
  rows.push({ file: c.path, format: m.format, bytes: m.bytes, imports: m.imports, dangerous: m.dangerous, expect: c.expect, got, ok: got === c.expect && !m.error });
}
const report = { scanner: 'vault pickle opcode scan', at: new Date().toISOString(), files: rows, pass: bad === 0 };
await writeFile(new URL('../model-scan.json', import.meta.url), JSON.stringify(report, null, 2));
for (const r of rows) console.log(`${r.ok ? 'ok ' : 'BAD'} ${r.file.padEnd(26)} ${r.format.padEnd(12)} ${r.got}${r.dangerous[0] ? `: ${r.dangerous[0].call}` : ''}`);
if (process.env.GITHUB_STEP_SUMMARY) {
  const { appendFile } = await import('node:fs/promises');
  await appendFile(process.env.GITHUB_STEP_SUMMARY, `### Model weights scan\n\n| file | format | verdict |\n|---|---|---|\n${rows.map((r) => `| ${r.file} | ${r.format} | ${r.got}${r.ok ? '' : ' (UNEXPECTED)'} |`).join('\n')}\n\n`);
}
process.exit(bad ? 1 : 0);
