import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';

// Load .env (project) and ~/.jfrog-customs.env without overriding variables already set.
for (const file of [new URL('../.env', import.meta.url).pathname, `${homedir()}/.jfrog-customs.env`]) {
  if (!existsSync(file)) continue;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*(?:export\s+)?([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = m[2].trimEnd().replace(/^(['"])(.*)\1$/, '$2');
  }
}
