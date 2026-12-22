import test from 'node:test';
import assert from 'node:assert/strict';
import { answerFromSite, matchClaims, splitSentences, worstVerdict } from '../static/app/src/annotate.js';

const ANSWER =
  'Checkout v2 launches to all customers on 1 November 2025. Ryan Lee owns rollback. ' +
  'DEMO-8 is assigned to Jennifer Evans and DEMO-9 is Done. The vendor’s fee is 1.9% per card payment. ' +
  'Apple Pay ships before Google Pay. Max Taylor is on Team Nova.';

test('sentences: a decimal point does not end a sentence', () => {
  const s = splitSentences(ANSWER);
  assert.equal(s.length, 6);
  assert.equal(s[3], 'The vendor’s fee is 1.9% per card payment.');
});

test('claims find their sentence, reworded or not, and two can share one', () => {
  const got = matchClaims(splitSentences(ANSWER), [
    'Checkout v2 launches to all customers on 1 November 2025',
    'Ryan Lee owns rollback',
    'DEMO-8 assignee is "Jennifer Evans"',
    'DEMO-9 status is "Done"',
    'Apple Pay ships before Google Pay',
    'Max Taylor is on Team Nova',
  ]);
  assert.deepEqual(got, [0, 1, 2, 2, 4, 5]);
});

test('an unrelated claim matches no sentence', () => {
  assert.deepEqual(matchClaims(['Ryan Lee owns rollback.'], ['The marketing budget doubled']), [-1]);
});

test('a sentence shows its most serious verdict', () => {
  assert.equal(worstVerdict(['verified', 'contradicted']), 'contradicted');
  assert.equal(worstVerdict(['verified', 'not_recorded']), 'not_recorded');
  assert.equal(worstVerdict([]), null);
});

test('an answer made from the site uses each issue once and names what it changed', () => {
  const jira = (key, value, ok) => ({
    checker: 'jira', input: { issueKey: key }, claim: `${key} status is "${value}"`, accept: [ok ? 'verified' : 'contradicted'],
  });
  const { text, planted } = answerFromSite([
    jira('A-1', 'Done', true), jira('A-1', 'To Do', false), jira('A-2', 'Done', true), jira('A-2', 'To Do', false),
    { checker: 'doc', claim: 'Fees are 1.9%.', accept: ['verified', 'conflict'] },
    { checker: 'doc', claim: 'Fees are 2.9%.', accept: ['contradicted', 'conflict'] },
  ]);
  assert.equal(text, 'A-1 status is "Done".\nA-2 status is "To Do".\nFees are 2.9%.');
  assert.deepEqual(planted, ['A-2 status is "To Do".', 'Fees are 2.9%.']);
  assert.deepEqual(answerFromSite([]), { text: '', planted: [] });
});
