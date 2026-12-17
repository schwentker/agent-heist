import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Item } from '../src/types.js';

test('offline inspection clears known names and denies lookalikes, missing names, and the pinned advisory', async () => {
  process.env.OFFLINE = '1';
  process.env.JFROG_URL = 'https://rehearsal.invalid';
  process.env.JFROG_TOKEN = 'test';
  process.env.USE_XRAY = '1';
  const { inspect } = await import('../src/checks/inspect.js');
  const { DEFAULT_POLICY } = await import('../src/policy.js');
  let calls = 0;
  const noFetch: typeof fetch = async () => {
    calls++;
    throw new Error('Unexpected network lookup');
  };
  const check = (kind: Item['kind'], name: string, version?: string) =>
    inspect({ kind, name, version, raw: '' }, '', DEFAULT_POLICY, undefined, noFetch);

  for (const [kind, name] of [['npm', 'lodash'], ['pip', 'requests'], ['model', 'openai-community/gpt2']] as const) {
    const known = await check(kind, name);
    assert.equal(known.stamp, 'APPROVED');
    assert.equal(known.facts.registry?.exists, true);
    assert.equal(known.facts.governed?.resolves, true);
  }
  const typo = await check('npm', 'expresss');
  assert.equal(typo.stamp, 'DENIED');
  assert.equal(typo.checks.find((c) => c.id === 'name')?.status, 'fail');

  const missing = await check('npm', 'missing-rehearsal-package');
  assert.equal(missing.stamp, 'DENIED');
  assert.equal(missing.checks.find((c) => c.id === 'age')?.status, 'fail');

  const pinned = await check('npm', 'event-stream', '3.3.6');
  assert.equal(pinned.stamp, 'DENIED');
  assert.equal(pinned.checks.find((c) => c.id === 'vulns')?.status, 'fail');
  assert.equal(calls, 0);
});

test('evidence verifies and appends after reboot, and archives when either key is absent', async (t) => {
  const data = await mkdtemp(join(tmpdir(), 'heist-evidence-'));
  t.after(() => rm(data, { recursive: true, force: true }));
  const { privateKey } = generateKeyPairSync('ed25519');
  const env = {
    ...process.env, DATA_DIR: data, JFROG_URL: '', JFROG_TOKEN: '',
    EVIDENCE_KEY_PEM: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    EVIDENCE_PQ_SEED: randomBytes(32).toString('hex'),
  };
  const boot = `
    import { record, verifyChain } from './src/evidence.ts';
    import { getPolicy, setPolicy } from './src/policy.ts';
    setPolicy({ ...getPolicy(), pqSignatures: true });
    const id = process.argv[1];
    if (id) await record({
      id, player: 'Test', item: { kind: 'npm', name: 'lodash' },
      stamp: 'APPROVED', enforced: true,
    });
    console.log(JSON.stringify(verifyChain()));
  `;
  const run = (id: string, overrides: Partial<typeof env> = {}) => JSON.parse(execFileSync(process.execPath,
    ['--import', 'tsx', '--input-type=module', '-e', boot, id], { env: { ...env, ...overrides }, encoding: 'utf8' }));

  const [first] = run('first');
  assert.equal(first.ok, true);
  assert.equal(first.pq, true);
  const [reloaded, appended] = run('second');
  assert.deepEqual(reloaded, { ...first, uploaded: 'local' });
  assert.equal(appended.ok, true);
  assert.equal(appended.seq, 2);
  assert.equal(appended.prevHash, first.hash);

  const file = join(data, 'evidence.jsonl');
  const original = await readFile(file, 'utf8');
  const wrongKey = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', boot], {
    env: { ...env, EVIDENCE_PQ_SEED: randomBytes(32).toString('hex') }, encoding: 'utf8',
  });
  assert.equal(wrongKey.status, 1);
  assert.match(wrongKey.stderr, /Evidence verification failed at record 1/);
  assert.equal(await readFile(file, 'utf8'), original);

  for (const key of ['EVIDENCE_KEY_PEM', 'EVIDENCE_PQ_SEED'] as const) {
    const previous = await readFile(file, 'utf8');
    const fresh = run('fresh', { [key]: '' });
    assert.equal(fresh.length, 1);
    assert.equal(fresh[0].ok, true);
    assert.equal(fresh[0].prevHash, '0'.repeat(64));
    const archives = (await readdir(data)).filter((name) => name.startsWith('evidence.jsonl.'));
    const archivedContents = await Promise.all(archives.map((name) => readFile(join(data, name), 'utf8')));
    assert.ok(archivedContents.includes(previous));
  }
});
