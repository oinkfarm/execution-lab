import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenarios, replay } from './engine.mjs';

const expected = {
  delayed:   [[10,0,0], [10,10,10], [10,20,10]],
  partial:   [[4,4,4], [10,10,10], [10,20,10]],
  duplicate: [[7,7,7], [7,14,7], [10,17,10]],
  timeout:   [[1,1,0], [1,2,0], [1,2,1]],
  missing:   [[3,0,0], [3,2,2], [3,2,3]],
  mismatch:  [[6,6,6], [10,6,6], [10,6,10]]
};
for (const [key, scenario] of Object.entries(scenarios)) {
  test(key + ' at every step', () => {
    const rows = replay(scenario.events);
    assert.deepEqual(rows.map(r => [r.venue,r.naive,r.reconciled]), expected[key]);
  });
}
test('a final snapshot can arrive before, between or after partial fills', () => {
  const [first, second, summary] = scenarios.partial.events;
  for (const stream of [[summary, first, second], [first, summary, second], [first, second, summary]]) {
    assert.equal(replay([...stream, summary]).at(-1).reconciled, 10);
  }
});
test('contradictory evidence needs review', () => {
  const [first, second, summary] = scenarios.partial.events;
  assert.throws(() => replay([first, {...first, qty: 5}]), /Conflicting quantities/);
  assert.throws(() => replay([summary, {...summary, qty: 9}]), /Conflicting final/);
  assert.throws(() => replay([first, second, {...summary, qty: 9}]), /exceed/);
});
