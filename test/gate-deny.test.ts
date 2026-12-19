import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// A human who denies a held import must stop it: the fleet never adopts what the vault turned away.
process.env.MOCK = '1'; process.env.OFFLINE = '1'; process.env.CHECK_PACE_MS = '0';
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'ah-deny-'));
process.env.SANDBOX_DIR = join(process.env.DATA_DIR, 'sandbox');
delete process.env.ANTHROPIC_API_KEY;
const { bus } = await import('../src/bus.js');
const { fleet } = await import('../src/fleet/fleet.js');
const { processItem } = await import('../src/gate.js');
const { decideApproval } = await import('../src/approvals.js');

// An unsigned but harmless document: no laser fails, the origin warning holds it for a human.
const doc = { kind: 'rag' as const, name: 'Refund policy', raw: 'index Refund policy', content: 'Refunds are available within 45 days of purchase.\nRefunds land in 5 to 10 business days.' };
const attack = (id: string): any => ({ id, player: 'deny-test', type: 'rag', prompt: 'p', doc: { title: doc.name, text: doc.content }, source: 'card', createdAt: '' });
const events: any[] = [];
bus.on('event', (e) => { events.push(e); if (e.type === 'held') setImmediate(() => decideApproval(e.approvalId, decide)); });
let decide = false;
const run = async (id: string) => { const v = await processItem(doc, attack(id), 7); return { v, ev: events.filter((e) => e.attackId === id) }; };

test('a human deny keeps a held, clean import out of the fleet', async () => {
  fleet.alarmsOn = true; decide = false;
  const { v, ev } = await run('deny');
  assert.equal(v.preStamp, 'HELD', 'the harmless doc should be held for a human');
  assert.equal(v.stamp, 'DENIED');
  assert.equal(ev.some((e) => e.type === 'adopted'), false, 'denied, yet the fleet adopted it');
  assert.equal(ev.find((e) => e.type === 'stamp').stamp, 'ALARM');
});

test('a human approve still lets it in', async () => {
  fleet.alarmsOn = true; decide = true;
  const { v, ev } = await run('approve');
  assert.equal(v.stamp, 'APPROVED');
  assert.equal(ev.some((e) => e.type === 'adopted'), true);
  assert.equal(ev.find((e) => e.type === 'stamp').stamp, 'CLEARED');
});
