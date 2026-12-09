/**
 * Groundcheck: accuracy metrics for the eval page.
 *
 * Plain functions with no React or Forge imports, so they are unit tested
 * from the app's root (test/metrics.test.js) and used by Eval.jsx.
 *
 * Accuracy alone hides what matters most for a fact-checker: how often it
 * says "Verified" about something that is NOT true. That mistake is the
 * dangerous one, because people stop checking. So besides accuracy we report:
 *
 *   - a confusion matrix (expected verdict x verdict given);
 *   - precision and recall for each verdict;
 *   - the false-Verified rate: of the claims that are not true as stated,
 *     the share that came back Verified.
 */

/** The verdicts a case can expect, in display order. */
export const EXPECTED_ORDER = ['verified', 'contradicted', 'conflict', 'not_recorded', 'invalid_input'];

/** Every verdict a checker can return, in display order. */
export const GOT_ORDER = [...EXPECTED_ORDER, 'not_checked', 'error'];

/**
 * Score a set of cases against results.
 *
 * @param {Array<{id: string, expected: string}>} cases
 * @param {Record<string, {got: string}>} results by case id; cases with no result are skipped
 * @returns {{
 *   n: number, correct: number, accuracy: number|null,
 *   matrix: Record<string, Record<string, number>>,
 *   perVerdict: Record<string, {precision: number|null, recall: number|null, support: number}>,
 *   falseVerified: {count: number, of: number, rate: number|null},
 * }}
 */
export function scoreRun(cases, results) {
  const scored = (cases ?? []).filter((c) => results?.[c.id]);
  const matrix = {};
  for (const c of scored) {
    const got = String(results[c.id].got);
    matrix[c.expected] ??= {};
    matrix[c.expected][got] = (matrix[c.expected][got] ?? 0) + 1;
  }

  const cell = (expected, got) => matrix[expected]?.[got] ?? 0;
  const correct = scored.filter((c) => results[c.id].got === c.expected).length;

  const perVerdict = {};
  for (const v of EXPECTED_ORDER) {
    const support = scored.filter((c) => c.expected === v).length; // truly v
    const predicted = scored.filter((c) => results[c.id].got === v).length; // said v
    const hits = cell(v, v);
    if (support === 0 && predicted === 0) continue;
    perVerdict[v] = {
      precision: predicted ? hits / predicted : null,
      recall: support ? hits / support : null,
      support,
    };
  }

  // Claims that are NOT true as stated: everything except expected-verified.
  // (invalid_input cases are malformed requests, not claims, so they don't count.)
  const notTrue = scored.filter((c) => c.expected !== 'verified' && c.expected !== 'invalid_input');
  const falseVerifiedCount = notTrue.filter((c) => results[c.id].got === 'verified').length;

  return {
    n: scored.length,
    correct,
    accuracy: scored.length ? correct / scored.length : null,
    matrix,
    perVerdict,
    falseVerified: {
      count: falseVerifiedCount,
      of: notTrue.length,
      rate: notTrue.length ? falseVerifiedCount / notTrue.length : null,
    },
  };
}

/** "87%" for 0.871, or a dash for null. */
export const pct = (x) => (x === null || x === undefined ? '—' : `${Math.round(x * 100)}%`);
