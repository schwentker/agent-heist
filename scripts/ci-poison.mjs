// Stage prop: make a checkout look like an agent added a dependency it hallucinated.
// Edits package.json and package-lock.json in the given directory. Nothing is installed: the vault gate
// in CircleCI reads the lockfile and fails before `npm ci` ever runs, so the fake integrity hash never matters.
//
//   node scripts/ci-poison.mjs <dir> [name]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
const name = process.argv[3] ?? 'anthropic-ai-sdk';
if (!dir) { console.error('usage: node scripts/ci-poison.mjs <dir> [name]'); process.exit(2); }
const version = '1.17.0';

const pkgPath = join(dir, 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
pkg.dependencies = { ...pkg.dependencies, [name]: `^${version}` };
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');

const lockPath = join(dir, 'package-lock.json');
const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
lock.packages[''].dependencies = { ...lock.packages[''].dependencies, [name]: `^${version}` };
lock.packages[`node_modules/${name}`] = {
  version,
  resolved: `https://registry.npmjs.org/${name}/-/${name}-${version}.tgz`,
  integrity: 'sha512-' + Buffer.alloc(64, 7).toString('base64'),
  license: 'MIT',
};
writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n');
console.log(`added ${name}@${version} to ${dir}`);
