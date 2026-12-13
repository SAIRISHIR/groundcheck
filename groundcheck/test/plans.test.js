/**
 * Unit tests for Plans vs reality and page references (src/plans.js).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stalePages, parsePageRef } from '../src/plans.js';

const decisions = { kind: 'confluence', id: '3342338', title: 'Checkout v2 decisions log', url: '/wiki/x', stance: 'supports' };
const jiraDone = { kind: 'jira', id: 'jira:DEMO-3', title: 'DEMO-3', stance: 'contradicts' };
const rollout = { kind: 'confluence', id: '3506177', title: 'Checkout v2 rollout plan', stance: 'contradicts' };

test('a page that disagrees with live Jira is ranked first', () => {
  const ranked = stalePages([
    { verdict: 'conflict', createdAt: '2026-12-01 10:00:00', evidence: { items: [decisions, jiraDone] } },
    { verdict: 'conflict', createdAt: '2026-12-02 10:00:00', evidence: { items: [decisions, jiraDone] } },
    { verdict: 'conflict', createdAt: '2026-12-03 10:00:00', evidence: { items: [{ ...decisions, id: '9', title: 'Other' }, rollout] } },
  ]);
  assert.equal(ranked[0].id, '3342338');
  assert.equal(ranked[0].vsJira, 2);
  assert.equal(ranked[0].total, 2);
  assert.equal(ranked[0].lastSeen, '2026-12-02 10:00:00');
  // Two pages that disagree with each other are both listed, as page-vs-page.
  const other = ranked.find((p) => p.id === '9');
  assert.equal(other.vsPages, 1);
  assert.equal(other.vsJira, 0);
  assert.ok(ranked.some((p) => p.id === '3506177'));
});

test('only conflicts count, each page once per receipt, Jira records never listed', () => {
  const ranked = stalePages([
    { verdict: 'contradicted', evidence: { items: [rollout] } },
    { verdict: 'conflict', evidence: { items: [decisions, decisions, jiraDone] } },
    { verdict: 'conflict', evidence: { items: [decisions] } }, // nothing on the other side
    { verdict: 'conflict', evidence: null },
  ]);
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].total, 1);
  assert.ok(ranked.every((p) => !p.id.startsWith('jira:')));
  assert.deepEqual(stalePages(undefined), []);
});

test('page links, ids and titles are told apart', () => {
  assert.deepEqual(parsePageRef('https://x.atlassian.net/wiki/spaces/GCD/pages/3506177/Checkout+v2+rollout+plan'), { id: '3506177' });
  assert.deepEqual(parsePageRef('https://x.atlassian.net/wiki/spaces/GCD/pages/3506177'), { id: '3506177' });
  assert.deepEqual(parsePageRef('https://x.atlassian.net/wiki/pages/viewpage.action?pageId=42'), { id: '42' });
  assert.deepEqual(parsePageRef(' 3506177 '), { id: '3506177' });
  assert.deepEqual(parsePageRef('Checkout v2 rollout plan'), { title: 'Checkout v2 rollout plan' });
  assert.equal(parsePageRef('https://example.com/not-a-page'), null);
  assert.equal(parsePageRef(''), null);
});

test('a page checked with "Confluence page" is counted when Jira contradicts its claim', () => {
  const ranked = stalePages([
    // The decisions log's own claim, contradicted by Jira: counts against the page.
    { verdict: 'contradicted', createdAt: '2026-12-05 09:00:00', evidence: { sourcePage: { id: '3342338' }, items: [jiraDone] } },
    // An ordinary Contradicted (pasted text): says nothing about a page.
    { verdict: 'contradicted', evidence: { items: [rollout] } },
    // A page claim that came back verified: nothing to count.
    { verdict: 'verified', evidence: { sourcePage: { id: '3342338' }, items: [{ ...jiraDone, stance: 'supports' }] } },
  ]);
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].id, '3342338');
  assert.equal(ranked[0].vsJira, 1);
  assert.equal(ranked[0].vsPages, 0);
  assert.equal(ranked[0].lastSeen, '2026-12-05 09:00:00');
});
