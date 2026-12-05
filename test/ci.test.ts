import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, cpSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
process.env.MOCK = '1';
delete process.env.ANTHROPIC_API_KEY;
process.env.CIRCLECI_TOKEN = 'test-token';
process.env.CIRCLECI_PROJECT = 'gh/acme/agent-heist';
const { summarize, alarmsFrom, why, pollOnce, stopCiWatch } = await import('../src/ci.js');
const { bus } = await import('../src/bus.js');

const AUDIT = { packages: [
  { name: 'zod', version: '4.6.7', stamp: 'HELD', issues: ['vulns: Lookup failed (TypeError)'] },
  { name: 'anthropic-ai-sdk', version: '1.17.0', stamp: 'DENIED', issues: ['name: Looks like "@anthropic-ai/sdk" (edit distance 2)', 'age: Package does not exist: hallucinated name, slopsquat bait', 'vulns: Lookup failed (TypeError)'] },
] };

test('summarize: worst workflow status wins, app URL from the slug', () => {
  const r = summarize({ number: 42, vcs: { branch: 'stage/x', commit: { subject: 'agent: add dep' } } }, [{ status: 'success' }, { status: 'failed' }], [{ name: 'vault-gate', status: 'failed', number: 7 }], 'gh/acme/agent-heist');
  assert.equal(r.status, 'failed');
  assert.equal(r.url, 'https://app.circleci.com/pipelines/github/acme/agent-heist/42');
  assert.equal(r.subject, 'agent: add dep');
});

test('alarmsFrom + why: only DENIED packages, lookup noise dropped, plain words for Oz', () => {
  const a = alarmsFrom(AUDIT);
  assert.equal(a.length, 1);
  assert.equal(a[0].name, 'anthropic-ai-sdk');
  assert.equal(a[0].issues.length, 2);
  assert.match(why(a[0]), /Looks like "@anthropic-ai\/sdk".*the agent made it up/);
});

test('pollOnce: failed vault gate reads the artifact and emits the verdict once', async () => {
  const seen: string[] = [];
  const fake = (async (url: string, init: any) => {
    seen.push(url);
    assert.equal(init.headers['Circle-Token'], 'test-token');
    const body = url.endsWith('/pipeline') ? { items: [{ id: 'p1', number: 9, vcs: { branch: 'stage/agent-dep-1', commit: { subject: 'agent: add anthropic-ai-sdk' } } }] }
      : url.endsWith('/p1/workflow') ? { items: [{ id: 'w1', status: 'failed' }] }
      : url.endsWith('/w1/job') ? { items: [{ name: 'vault-gate', status: 'failed', job_number: 31 }, { name: 'test', status: 'blocked' }] }
      : url.endsWith('/31/artifacts') ? { items: [{ path: 'vault-audit.json', url: 'https://output.circle-artifacts.com/x/vault-audit.json' }] }
      : url.endsWith('vault-audit.json') ? AUDIT : {};
    return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
  }) as unknown as typeof fetch;
  const events: any[] = [];
  const on = (e: any) => events.push(e);
  bus.on('event', on);
  const run = await pollOnce(fake);
  await pollOnce(fake);
  bus.off('event', on);
  stopCiWatch();
  assert.equal(run?.status, 'failed');
  assert.ok(seen[0].startsWith('https://circleci.com/api/v2/project/gh/acme/agent-heist/pipeline'));
  const verdicts = events.filter((e) => e.type === 'ci-verdict');
  assert.equal(verdicts.length, 1, 'explained once per pipeline');
  assert.equal(verdicts[0].alarms[0].name, 'anthropic-ai-sdk');
  assert.ok(events.some((e) => e.type === 'oz' && e.kind === 'CI_RED'));
  assert.equal(seen.filter((u) => u.endsWith('/artifacts')).length, 1);
});

test('ci-poison: adds the dependency to package.json and the lockfile only', () => {
  const dir = mkdtempSync(join(tmpdir(), 'poison-'));
  cpSync('package.json', join(dir, 'package.json'));
  cpSync('package-lock.json', join(dir, 'package-lock.json'));
  execFileSync('node', ['scripts/ci-poison.mjs', dir, 'anthropic-ai-sdk']);
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const lock = JSON.parse(readFileSync(join(dir, 'package-lock.json'), 'utf8'));
  assert.equal(pkg.dependencies['anthropic-ai-sdk'], '^1.17.0');
  assert.equal(lock.packages['node_modules/anthropic-ai-sdk'].version, '1.17.0');
  assert.equal(lock.packages[''].dependencies['anthropic-ai-sdk'], '^1.17.0');
  writeFileSync(join(dir, '.done'), '');
});
