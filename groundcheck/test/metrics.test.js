/**
 * Unit tests for the accuracy metrics (static/app/src/metrics.js) and for the
 * shape of the eval set (src/evalSet.js).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreRun, pct } from '../static/app/src/metrics.js';
import { EVAL_SET } from '../src/evalSet.js';

const cases = [
  { id: 'a', expected: 'verified' },
  { id: 'b', expected: 'verified' },
  { id: 'c', expected: 'contradicted' },
  { id: 'd', expected: 'contradicted' },
  { id: 'e', expected: 'not_recorded' },
  { id: 'f', expected: 'invalid_input' },
  { id: 'g', expected: 'conflict' }, // not run
];
const results = {
  a: { got: 'verified' },
  b: { got: 'not_recorded' },
  c: { got: 'contradicted' },
  d: { got: 'verified' }, // the dangerous mistake
  e: { got: 'not_recorded' },
  f: { got: 'invalid_input' },
};

test('accuracy counts only cases that were run', () => {
  const s = scoreRun(cases, results);
  assert.equal(s.n, 6);
  assert.equal(s.correct, 4);
  assert.equal(s.accuracy, 4 / 6);
});

test('confusion matrix is expected x got', () => {
  const s = scoreRun(cases, results);
  assert.equal(s.matrix.verified.verified, 1);
  assert.equal(s.matrix.verified.not_recorded, 1);
  assert.equal(s.matrix.contradicted.verified, 1);
  assert.equal(s.matrix.conflict, undefined);
});

test('precision and recall per verdict', () => {
  const s = scoreRun(cases, results);
  // Said "verified" twice (a, d), right once.
  assert.equal(s.perVerdict.verified.precision, 0.5);
  // Truly verified twice (a, b), found once.
  assert.equal(s.perVerdict.verified.recall, 0.5);
  assert.equal(s.perVerdict.contradicted.precision, 1);
  assert.equal(s.perVerdict.contradicted.recall, 0.5);
  assert.equal(s.perVerdict.conflict, undefined);
});

test('false-Verified rate: untrue claims that came back Verified', () => {
  const s = scoreRun(cases, results);
  // Untrue claims run: c, d, e (f is a malformed request, g was not run).
  assert.deepEqual(s.falseVerified, { count: 1, of: 3, rate: 1 / 3 });
});

test('empty input gives nulls, not NaN', () => {
  const s = scoreRun(cases, {});
  assert.equal(s.accuracy, null);
  assert.equal(s.falseVerified.rate, null);
  assert.equal(pct(null), '—');
  assert.equal(pct(0.871), '87%');
});

test('eval set: unique ids, every case tagged dev or holdout', () => {
  const ids = EVAL_SET.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(EVAL_SET.every((c) => ['dev', 'holdout', 'holdout2'].includes(c.split)));
  const holdout = EVAL_SET.filter((c) => c.split === 'holdout');
  assert.equal(holdout.length, 35);
  assert.ok(holdout.every((c) => c.id.startsWith('H')));
  assert.ok(holdout.filter((c) => c.checker === 'doc').length >= 20, 'held-out set must test the AI judge');
});
