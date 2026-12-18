import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

test('quoted .env values tolerate trailing spaces and Windows line endings', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'heist-env-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const src = join(root, 'src');
  const loader = join(src, 'env.mts');
  await mkdir(src);
  await copyFile(new URL('../src/env.ts', import.meta.url), loader);
  await writeFile(join(root, '.env'), 'PORT="8788"   \r\nHEIST_QUOTED=\' two words \'\t\r\nHEIST_OVERRIDE=file\r\n');

  const output = execFileSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', `
    await import(process.argv[1]);
    process.stdout.write(JSON.stringify([Number(process.env.PORT), process.env.HEIST_QUOTED, process.env.HEIST_OVERRIDE]));
  `, pathToFileURL(loader).href], { env: { HOME: root, HEIST_OVERRIDE: 'shell' }, encoding: 'utf8' });

  assert.deepEqual(JSON.parse(output), [8788, ' two words ', 'shell']);
});
