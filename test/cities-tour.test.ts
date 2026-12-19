import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CITIES, publicCity, slots, validateCity } from '../src/cities.js';

test('the tour has five cities in order', () => {
  assert.deepEqual(CITIES.map((c) => c.id), ['sf', 'ubud', 'marrakech', 'rio', 'ahmedabad']);
  for (const c of CITIES) assert.deepEqual(validateCity(c), [], c.id);
});

test('every city places 1,000 distinct agents', () => {
  for (const c of CITIES) {
    const s = slots(c.id);
    assert.equal(s.filter(Boolean).length, 1000, c.id);
    assert.equal(new Set(s.map((p) => p.join(','))).size, 1000, c.id);
  }
});

test('public city data carries no card answers, tells or deck paths', () => {
  for (const c of CITIES) {
    const text = JSON.stringify(publicCity(c.id));
    for (const key of ['"answer"', '"tell"', '"decks"', '"request"']) assert.ok(!text.includes(key), `${c.id} leaks ${key}`);
  }
});

test('mission ids are namespaced by city', () => {
  for (const c of CITIES) for (const m of c.missions) assert.ok(m.startsWith(c.id + ':'), m);
});
