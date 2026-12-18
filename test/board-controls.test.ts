import assert from 'node:assert/strict';
import { test } from 'node:test';
import { board } from './board-harness.js';

test('V and focus changes never open a microphone or send actions', async () => {
  const b = board();
  b.state([{ id: 'current' }]);
  await b.key('v');
  await b.key('V', { repeat: true });
  await b.fire('blur');
  await b.fire('focus');
  await b.key('y', { repeat: true });
  await b.key('p', { isTrusted: false });
  await b.key('o', { target: { closest: () => true } });
  assert.equal(b.captures(), 0);
  assert.deepEqual(b.requests, []);
});

test('presenter keys operate the game and rule edits require explicit submit', async () => {
  const b = board();
  b.state();
  await b.key('p');
  assert.deepEqual(b.requests, []);
  b.node('divform').onsubmit({ preventDefault() {} });
  for (const key of ['o', 'r', 'd', 'e', 'q']) await b.key(key);
  await b.key('Q', { shiftKey: true });
  assert.deepEqual(b.opened, ['/evidence']);
  assert.deepEqual(b.requests, ['policy', 'alarms', 'replay', 'ci', 'qday', 'pq'].map(x => '/api/admin/' + x));
});

test('only a deliberate decision addresses the current human check', async () => {
  const b = board();
  b.state();
  await b.key('y');
  b.state([{ id: 'first' }]);
  await b.key('n');
  b.state([{ id: 'second' }]);
  await b.key('y');
  assert.deepEqual(b.requests, ['/api/approve/first?d=deny', '/api/approve/second?d=approve']);
});

test('the remote click targets its own item even with two holds', async () => {
  const { readFileSync } = await import('node:fs');
  const { runInNewContext } = await import('node:vm');
  const source = readFileSync('public/control.html', 'utf8');
  const rows: any[] = [], requests: string[] = [];
  runInNewContext(source.slice(source.indexOf('function renderPend('), source.indexOf('const log=')) +
    "renderPend([{id:'one'}, {id:'two'}])", {
    document: { createElement: () => ({ buttons: [{}, {}], querySelectorAll() { return this.buttons; }, remove() {} }) },
    $: () => ({ append: (row: any) => rows.push(row) }), esc: String, K: 'test', buzz() {},
    fetch: async (url: string) => requests.push(url),
  });
  assert.deepEqual(requests, []);
  await rows[1].buttons[0].onclick();
  await rows[0].buttons[1].onclick();
  assert.deepEqual(requests, ['/api/approve/two?d=approve', '/api/approve/one?d=deny']);
});
