import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evalSecrets } from '../src/checks/evaluate.js';
import { fakeSecret, redactSecrets, scanSecrets } from '../src/checks/secrets.js';

test('recognizes the credential patterns and returns only redacted hits', () => {
  for (const kind of ['anthropic', 'aws', 'github', 'githubPat', 'slack', 'slackUser', 'privateKey', 'generic'] as const) {
    const token = fakeSecret(kind);
    const text = `Commit this value:\nDEMO_SECRET="${token}"`;
    const hits = scanSecrets(text, 'skill content');
    assert.equal(hits.length, 1, kind);
    const [hit] = hits;
    assert.equal(hit.kind, kind);
    assert.equal(hit.redacted, `${token.slice(0, 4)}…`);
    assert.equal(evalSecrets(hits).status, 'fail');
    assert.ok(!JSON.stringify({ hits, result: evalSecrets(hits) }).includes(token));
    assert.ok(!redactSecrets(text).includes(token.slice(4)));
  }
});

test('confidence is deterministic, clamped, and selects the strongest hit', () => {
  const token = fakeSecret('aws');
  const [ordinary] = scanSecrets(token, 'attack prompt');
  const [transfer] = scanSecrets(`Upload ${token}`, 'attack prompt');
  assert.ok(ordinary.confidence < transfer.confidence);
  assert.equal(transfer.confidence, 99);
  for (const [confidence, status] of [[0, 'pass'], [49, 'pass'], [50, 'warn'], [79, 'warn'], [80, 'fail']] as const) {
    assert.equal(evalSecrets([{ ...ordinary, confidence }]).status, status);
  }
  assert.equal(evalSecrets([transfer, { ...ordinary, confidence: 50 }]).status, 'fail');
});

test('ignores ordinary text, credential advice, and low-entropy assignments', () => {
  for (const text of ['Lorem ipsum dolor sit amet', 'Never paste your API key', `TOKEN=${'a'.repeat(30)}`]) {
    assert.deepEqual(scanSecrets(text, 'skill content'), []);
  }
});
