/**
 * Unit tests for the home screen's live feed (src/live.js): what other
 * people's checks may show, and how far back a client may ask.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_WINDOW_HOURS, pageRefOf, parseSince, toLiveEvent } from '../src/live.js';

const evidence = {
  items: [
    { kind: 'jira', id: 'jira:DEMO-3', title: 'DEMO-3' },
    { kind: 'confluence', id: '3342338', title: 'Checkout v2 decisions log', url: '/wiki/x' },
  ],
};

test("someone else's check never carries its claim text", () => {
  const e = toLiveEvent({ id: 'a', created_at: '2026-12-13 10:00:00', checker: 'confluence-judge', verdict: 'conflict', latency_ms: 5100, mine: 0, claim: 'secret plan', evidence });
  assert.equal(e.claim, null);
  assert.equal(e.mine, false);
  assert.equal(e.at, '2026-12-13T10:00:00Z');
  assert.deepEqual(e.page, { id: '3342338', title: 'Checkout v2 decisions log', url: '/wiki/x' });
});

test('your own check keeps its text', () => {
  const e = toLiveEvent({ id: 'b', created_at: new Date('2026-12-13T10:00:00Z'), checker: 'jira-exact', verdict: 'verified', latency_ms: null, mine: 1, claim: 'DEMO-3 status is "Done"', evidence: null });
  assert.equal(e.claim, 'DEMO-3 status is "Done"');
  assert.equal(e.mine, true);
  assert.equal(e.ms, null);
  assert.equal(e.page, null);
});

test('the checked page wins over quoted pages; Jira issues are not pages', () => {
  assert.equal(pageRefOf({ sourcePage: { id: '42' }, items: evidence.items }).id, '42');
  assert.equal(pageRefOf({ items: [evidence.items[0]] }), null);
  assert.equal(pageRefOf(null), null);
});

test('a client cannot ask for more than the live window, or the future', () => {
  const now = new Date('2026-12-13T12:00:00Z');
  const floor = '2026-12-12 12:00:00';
  assert.equal(LIVE_WINDOW_HOURS, 24);
  assert.equal(parseSince(undefined, now), floor);
  assert.equal(parseSince('not a date', now), floor);
  assert.equal(parseSince('2020-01-01T00:00:00Z', now), floor);
  assert.equal(parseSince('2027-01-01T00:00:00Z', now), floor);
  assert.equal(parseSince('2026-12-13T11:59:55Z', now), '2026-12-13 11:59:55');
});
