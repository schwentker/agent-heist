// Live checks against a real JFrog Platform. Skipped unless JFROG_URL and JFROG_TOKEN are set
// (env, .env, or ~/.jfrog-customs.env). Read-only except one evidence upload to JFROG_EVIDENCE_REPO.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const { config, jfrogOn } = await import('../../src/config.js');
const { governedFacts, vulnFacts } = await import('../../src/checks/facts.js');
const { record, resetChain, verifyChain } = await import('../../src/evidence.js');

const skip = jfrogOn() ? false : 'JFROG_URL / JFROG_TOKEN not set';
const auth = { Authorization: `Bearer ${config.jfrogToken}` };
const get = (path: string) => fetch(`${config.jfrogUrl}${path}`, { headers: auth, signal: AbortSignal.timeout(10000) });

test('Artifactory answers ping', { skip }, async () => {
  const r = await get('/artifactory/api/system/ping');
  assert.equal(r.status, 200, `ping returned ${r.status}: check JFROG_URL (needs https://) and the token`);
  assert.equal((await r.text()).trim(), 'OK');
});

test('the npm remote exists and resolves a popular package', { skip }, async () => {
  const repo = await get(`/artifactory/api/repositories/${config.npmRemote}`);
  assert.equal(repo.status, 200, `npm remote "${config.npmRemote}" not found: create it or set JFROG_NPM_REMOTE`);
  const f = await governedFacts({ kind: 'npm', name: 'lodash', raw: 'npm i lodash' } as any);
  assert.equal(f.resolves, true);
});

test('a package that does not exist does not resolve through the remote', { skip }, async () => {
  const name = `vault-nonexistent-${createHash('sha256').update(String(Date.now())).digest('hex').slice(0, 12)}`;
  const f = await governedFacts({ kind: 'npm', name, raw: `npm i ${name}` } as any);
  assert.equal(f.resolves, false);
});

test('Xray knows the event-stream 3.3.6 incident', { skip: skip || (config.useXray ? false : 'USE_XRAY is not 1') }, async () => {
  const f = await vulnFacts({ kind: 'npm', name: 'event-stream', version: '3.3.6', raw: '' } as any, '3.3.6');
  assert.equal(f.source, 'xray', `fell back to ${f.source}: ${f.error ?? ''}`);
  assert.ok(f.ids.length > 0 || f.malicious, 'expected advisories for event-stream@3.3.6');
});

test('security footage lands in the evidence repo and matches the local copy', { skip }, async () => {
  const repo = await get(`/artifactory/api/repositories/${config.evidenceRepo}`);
  assert.equal(repo.status, 200, `evidence repo "${config.evidenceRepo}" not found: create a generic repo with that name or set JFROG_EVIDENCE_REPO`);
  resetChain();
  const link = await record({
    id: `int-${Date.now()}`, attackId: 'int', player: 'integration-test', prompt: 'install lodahs',
    agent: { model: 'test', sdk: 'node:test', fleetAgent: 0 }, item: { kind: 'npm', name: 'lodahs', raw: '' } as any, checks: [],
    preStamp: 'DENIED', stamp: 'DENIED', enforced: true, approver: 'vault', points: 0,
    blastRadius: { potential: 0, actual: 0 }, policy: { version: 1, text: 'test' }, time: new Date().toISOString(),
  });
  assert.match(link.uploaded, /^artifactory:/, link.uploaded);
  const r = await get(`/artifactory/${link.uploaded.slice('artifactory:'.length)}`);
  assert.equal(r.status, 200);
  const remote = await r.json();
  assert.equal(remote.payload, link.envelope.payload);
  assert.equal(remote.signatures[0].sig, link.envelope.signatures[0].sig);
  assert.ok(verifyChain().every((l) => l.ok));
});

test('Hugging Face remote: model metadata through Artifactory, no weights downloaded', { skip: skip || (config.hfRemote ? false : 'JFROG_HF_REMOTE not set') }, async () => {
  const { hfFacts, vetRepo } = await import('../../src/checks/hf.js');
  const h = await hfFacts('openai-community/gpt2');
  assert.match(h.source, /artifactory/, `expected the Artifactory remote, got ${h.source} (${h.error ?? ''})`);
  assert.equal(h.exists, true);
  const row = vetRepo(h, false);
  assert.notEqual(row.verdict, 'ALARM');
});
