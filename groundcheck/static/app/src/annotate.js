/**
 * Marking up an answer: which sentence does each checked claim come from,
 * and what is the verdict for that sentence?
 *
 * The backend splits an answer into claims and may reword them ("DEMO-9 is
 * Done" becomes 'DEMO-9 status is "Done"'), so there is no exact position to
 * use. Instead each claim is matched to the sentence that shares the most of
 * its words. This is display only: it never affects a verdict, and a claim
 * that matches no sentence is still listed with its evidence.
 *
 * Plain functions with no React, so test/annotate.test.js can cover them.
 */

/** Split text into sentences. A full stop inside "1.9%" or "v2.1" is not an end. */
export function splitSentences(text) {
  return String(text ?? '')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// Words that carry no meaning for matching, plus the field names the backend adds.
const SKIP = new Set(
  'a an the is are was were be been to of on in at for by and or it its that this with as from has have status assignee'.split(' ')
);

/** The words of a text that say what it is about, lower case. */
function words(text) {
  const found = String(text ?? '').toLowerCase().match(/[\p{L}\p{N}]+(?:[-.][\p{L}\p{N}]+)*/gu) ?? [];
  return found.filter((w) => !SKIP.has(w));
}

/**
 * For each claim, the index of the sentence it came from, or -1.
 * An issue key counts triple: two sentences may both say "Done", but only one
 * says DEMO-9.
 */
export function matchClaims(sentences, claims) {
  const bags = sentences.map((s) => new Set(words(s)));
  return claims.map((claim) => {
    const wanted = [...new Set(words(claim))];
    const weight = (w) => (/^[a-z][a-z0-9]*-\d+$/.test(w) ? 3 : 1);
    const total = wanted.reduce((sum, w) => sum + weight(w), 0);
    let best = -1;
    let bestScore = 0;
    bags.forEach((bag, i) => {
      const score = wanted.reduce((sum, w) => sum + (bag.has(w) ? weight(w) : 0), 0);
      if (score > bestScore) {
        best = i;
        bestScore = score;
      }
    });
    // Less than half the words in common is a guess, not a match.
    return total > 0 && bestScore / total >= 0.5 ? best : -1;
  });
}

// The verdict a reader must see first, when one sentence holds several claims.
const WORST_FIRST = ['contradicted', 'conflict', 'error', 'not_recorded', 'not_checked', 'invalid_input', 'verified'];

/** The most serious of several verdicts, or null when there are none. */
export function worstVerdict(verdicts) {
  return WORST_FIRST.find((v) => verdicts.includes(v)) ?? null;
}

export const isWrong = (verdict) => verdict === 'contradicted' || verdict === 'conflict';

/**
 * Write a short "AI answer" about the current site from its self-test cases:
 * true facts, some with one value changed. Each issue is used once, so the
 * text never contradicts itself.
 * @returns {{text: string, planted: string[]}} planted = the changed sentences
 */
export function answerFromSite(cases) {
  const picked = [];
  const issues = new Set();
  let wantWrong = false; // alternate true, changed, true, changed
  const wrong = (c) => !c.accept.includes('verified');

  for (const c of cases ?? []) {
    if (c.checker !== 'jira' || issues.size >= 4) continue;
    const key = c.input?.issueKey ?? c.claim.split(' ')[0];
    if (issues.has(key) || wrong(c) !== wantWrong) continue;
    issues.add(key);
    picked.push(c);
    wantWrong = !wantWrong;
  }
  const doc = (cases ?? []).find((c) => c.checker === 'doc' && wrong(c));
  const team = (cases ?? []).find((c) => c.checker === 'team' && !wrong(c));
  if (doc) picked.push(doc);
  if (team) picked.push(team);

  const sentence = (c) => (/[.!?]$/.test(c.claim) ? c.claim : `${c.claim}.`);
  return { text: picked.map(sentence).join('\n'), planted: picked.filter(wrong).map(sentence) };
}
