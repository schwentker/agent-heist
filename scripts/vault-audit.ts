// The vault guards its own repo: every dependency in package-lock.json goes through the same tripwires
// the fleet uses. Writes vault-audit.json (an in-toto predicate for `jf evd create`) and a markdown summary.
//
//   npx tsx scripts/vault-audit.ts            direct dependencies
//   npx tsx scripts/vault-audit.ts --all      the whole lockfile
//
// Exits 1 on any ALARM (DENIED). HUMAN CHECK (HELD) items are listed but do not fail the build.
import { readFile, writeFile, appendFile } from 'node:fs/promises';
import { inspect } from '../src/checks/inspect.js';
import { getPolicy, toRego } from '../src/policy.js';
import type { Item } from '../src/types.js';

const ALL = process.argv.includes('--all');
const lock = JSON.parse(await readFile(new URL('../package-lock.json', import.meta.url), 'utf8'));
const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const direct = new Set([...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})]);

const deps: { name: string; version: string }[] = [];
for (const [path, meta] of Object.entries<any>(lock.packages ?? {})) {
  if (!path.startsWith('node_modules/')) continue;
  const name = path.slice(path.lastIndexOf('node_modules/') + 13);
  if (!ALL && (path.split('node_modules/').length > 2 || !direct.has(name))) continue;
  deps.push({ name, version: meta.version });
}

const policy = getPolicy();
const rows: { name: string; version: string; stamp: string; issues: string[] }[] = [];
const queue = [...deps];
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let d = queue.shift(); d; d = queue.shift()) {
    const item: Item = { kind: 'npm', name: d.name, version: d.version, raw: `npm install ${d.name}@${d.version}` };
    const { checks, stamp } = await inspect(item, '', policy);
    rows.push({ name: d.name, version: d.version, stamp, issues: checks.filter((c) => c.status === 'fail' || c.status === 'warn').map((c) => `${c.id}: ${c.detail}`) });
  }
}));
rows.sort((a, b) => a.name.localeCompare(b.name));

const count = (s: string) => rows.filter((r) => r.stamp === s).length;
const predicate = {
  scope: ALL ? 'lockfile' : 'direct',
  policy: { version: policy.version, text: policy.text, rego: toRego(policy) },
  totals: { packages: rows.length, cleared: count('APPROVED'), humanCheck: count('HELD'), alarm: count('DENIED') },
  packages: rows,
  time: new Date().toISOString(),
};
await writeFile('vault-audit.json', JSON.stringify(predicate, null, 2));

const word = { APPROVED: 'CLEARED', HELD: 'HUMAN CHECK', DENIED: 'ALARM' } as Record<string, string>;
const md = [
  `### Vault audit: ${rows.length} ${ALL ? 'packages in the lockfile' : 'direct dependencies'}`,
  '',
  `${count('APPROVED')} cleared · ${count('HELD')} human check · ${count('DENIED')} alarm · lock code v${policy.version}`,
  '',
  '| Package | Version | Verdict | Why |',
  '| --- | --- | --- | --- |',
  ...rows.filter((r) => r.stamp !== 'APPROVED' || !ALL).map((r) => `| ${r.name} | ${r.version} | ${word[r.stamp]} | ${r.issues.join('; ').replace(/\|/g, '/') || ''} |`),
  '',
].join('\n');
console.log(md);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, md + '\n');
if (count('DENIED')) { console.error(`${count('DENIED')} dependenc${count('DENIED') === 1 ? 'y' : 'ies'} tripped the alarm.`); process.exit(1); }
