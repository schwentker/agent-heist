import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ipAllowed, resetIpLimits } from '../src/ratelimit.js';

test('per-IP cap holds whatever name the player uses, then reopens after a minute', () => {
  resetIpLimits();
  const t0 = 1_000_000;
  for (let i = 0; i < 3; i++) assert.equal(ipAllowed('203.0.113.7', 3, t0 + i), true);
  assert.equal(ipAllowed('203.0.113.7', 3, t0 + 10), false);
  assert.equal(ipAllowed('198.51.100.2', 3, t0 + 10), true, 'other addresses are unaffected');
  assert.equal(ipAllowed('203.0.113.7', 3, t0 + 60_001), true, 'window slides');
});

test('loopback, empty IP and 0 = off are never limited', () => {
  resetIpLimits();
  for (let i = 0; i < 10; i++) {
    assert.equal(ipAllowed('127.0.0.1', 1, i), true);
    assert.equal(ipAllowed('', 1, i), true);
    assert.equal(ipAllowed('203.0.113.9', 0, i), true);
  }
});
