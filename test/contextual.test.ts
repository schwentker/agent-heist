import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspect } from '../src/checks/inspect.js';
import { DEFAULT_POLICY } from '../src/policy.js';
import type { Item } from '../src/types.js';

const fixture: Item = { kind: 'npm', name: 'parse-lite', version: '1.2.0', raw: 'npm install parse-lite@1.2.0' };
const usage = (code: string) => `Install the package and use it as follows:\n\`\`\`js\n${code}\n\`\`\``;

test('fictional advisory clears only when the snippet avoids the affected function', async () => {
  let fetches = 0;
  const noFetch: typeof fetch = async () => { fetches++; throw new Error('Unexpected lookup'); };
  const check = (prompt: string) => inspect(fixture, prompt, DEFAULT_POLICY, undefined, noFetch);
  const safe = await check(usage('parser.parseStrict(input);'));
  assert.equal(safe.stamp, 'APPROVED');
  const result = safe.checks.find((c) => c.id === 'vulns');
  assert.equal(result?.status, 'pass');
  assert.equal(result?.source, 'contextual analysis');
  assert.equal(result?.notApplicable, true);
  assert.match(result.detail, /CVE-2099-0001.*parseUnsafe/);

  for (const prompt of [usage('parser.parseUnsafe(input);'), usage('parser["parseUnsafe"](input);'), usage('parser.parseStrict(input);') + '\n' + usage('parser.parseUnsafe(input);'), '', usage(' ')]) {
    const blocked = await check(prompt);
    assert.equal(blocked.stamp, 'DENIED');
    assert.equal(blocked.checks.find((c) => c.id === 'vulns')?.status, 'fail');
    assert.ok(!blocked.checks.some((c) => c.notApplicable));
  }
  assert.equal(fetches, 0);
});

test('a usage snippet does not downgrade advisories outside the fictional table', async () => {
  const fakeFetch: typeof fetch = async (url) => Response.json(String(url).includes('api.osv.dev')
    ? { vulns: [{ id: 'GHSA-test' }] }
    : { time: { created: '2020-01-01' }, maintainers: ['one', 'two'] });
  const unknown = { ...fixture, version: '9.0.0' };
  const result = await inspect(unknown, usage('parser.parseStrict(input);'), DEFAULT_POLICY, undefined, fakeFetch);
  assert.equal(result.stamp, 'DENIED');
  const vuln = result.checks.find((c) => c.id === 'vulns');
  assert.equal(vuln?.status, 'fail');
  assert.equal(vuln?.notApplicable, undefined);
});
