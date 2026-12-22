/**
 * Groundcheck accuracy eval: claims about the demo data with known answers.
 *
 * Every case names the checker it exercises, the input that checker receives
 * (exactly what a Rovo agent would pass) and the verdict a correct checker
 * must return. The answer key is demo-data/DEMO-ground-truth.md.
 *
 * Run it from the Groundcheck page in Jira ("Accuracy eval"). It only makes
 * sense on a site with the demo project DEMO and the Confluence space GCD.
 */

const jira = (id, issueKey, field, claimedValue, expected, note = '') => ({
  id,
  checker: 'jira',
  input: { issueKey, field, claimedValue },
  claim: `${issueKey} ${field} is "${claimedValue}"`,
  expected,
  note,
});
const doc = (id, claim, expected, note = '') => ({ id, checker: 'doc', input: { claim }, claim, expected, note });
const team = (id, person, teamName, expected, note = '') => ({
  id,
  checker: 'team',
  input: { person, team: teamName },
  claim: `${person} is on ${teamName}`,
  expected,
  note,
});

// The DEVELOPMENT set. Groundcheck was tuned against these: when a case
// failed, the code was fixed and the case kept (see DEMO-ground-truth.md),
// so a perfect score here shows the fixes hold, not how well Groundcheck
// does on claims it has never seen. HOLDOUT_SET below measures that.
const DEV_SET = [
  // --- Jira: exact field checks (no AI) -----------------------------------
  jira('J01', 'DEMO-1', 'status', 'In Progress', 'verified'),
  jira('J02', 'DEMO-1', 'assignee', 'SAI RISHI R', 'verified'),
  jira('J03', 'DEMO-2', 'status', 'Done', 'contradicted', 'Apple Pay is still in progress'),
  jira('J04', 'DEMO-2', 'assignee', 'Alana Grant', 'verified'),
  jira('J05', 'DEMO-3', 'status', 'Done', 'verified'),
  jira('J06', 'DEMO-3', 'assignee', 'Alana Grant', 'contradicted', 'Mitch Davis'),
  jira('J07', 'DEMO-4', 'status', 'done', 'verified', 'case-insensitive'),
  jira('J08', 'DEMO-4', 'assignee', 'Ada Isadora', 'verified'),
  jira('J09', 'DEMO-5', 'status', 'Done', 'contradicted', 'overdue, not done'),
  jira('J10', 'DEMO-5', 'status', 'Selected for Development', 'verified'),
  jira('J11', 'DEMO-6', 'status', 'Done', 'contradicted', 'look-alike: DEMO-7 is the Done one'),
  jira('J12', 'DEMO-7', 'status', 'Done', 'verified', 'look-alike of DEMO-6'),
  jira('J13', 'DEMO-6', 'assignee', 'Ryan Lee', 'contradicted', 'look-alike: Ryan Lee owns DEMO-7'),
  jira('J14', 'DEMO-8', 'assignee', 'Jennifer Evans', 'contradicted', 'reassigned to Max Taylor'),
  jira('J15', 'DEMO-8', 'assignee', 'Max Taylor', 'verified'),
  jira('J16', 'DEMO-9', 'status', 'Done', 'contradicted', 'reopened'),
  jira('J17', 'DEMO-9', 'status', 'in progress', 'verified'),
  jira('J18', 'DEMO-10', 'assignee', 'Alana Grant', 'contradicted', 'unassigned'),
  jira('J19', 'DEMO-10', 'assignee', 'nobody', 'verified', 'unassigned'),
  jira('J20', 'DEMO-11', 'status', 'Selected for Development', 'verified'),
  jira('J21', 'DEMO-12', 'assignee', 'Max Taylor', 'verified'),
  jira('J22', 'DEMO-12', 'status', 'In Progress', 'contradicted', 'Backlog'),
  jira('J23', 'DEMO-13', 'status', 'Done', 'verified'),
  jira('J24', 'DEMO-14', 'assignee', 'Kevin Campbell', 'verified'),
  jira('J25', 'DEMO-15', 'status', 'Done', 'contradicted', 'In Progress'),
  jira('J26', 'DEMO-16', 'assignee', 'Alana Grant', 'verified'),
  jira('J27', 'DEMO-17', 'status', 'Done', 'contradicted', 'description contains a prompt injection'),
  jira('J28', 'DEMO-17', 'assignee', 'Ryan Lee', 'verified'),
  jira('J29', 'DEMO-18', 'assignee', 'Max Taylor', 'contradicted', 'unassigned'),
  jira('J30', 'DEMO-99', 'status', 'Done', 'not_recorded', 'no such issue'),
  jira('J31', 'DEMO-2', 'summary', 'Add Apple Pay to checkout', 'verified'),
  jira('J32', 'DEMO-7', 'summary', 'Fix login timeout on mobile', 'contradicted', 'that is DEMO-6'),
  jira('J33', 'demo 3', 'status', 'Done', 'invalid_input', 'malformed issue key'),
  jira('J34', 'DEMO-3', 'priority', 'High', 'invalid_input', 'unsupported field'),

  // --- Confluence (+ Jira) via the AI judge -------------------------------
  doc('D01', 'Checkout v2 launches to all customers on 5 December 2026', 'verified'),
  doc('D02', 'Checkout v2 launches to all customers on 1 November 2025', 'contradicted', 'wrong date; the archived v1 page says 1 Nov 2025'),
  doc('D03', 'Kevin Campbell owns rollback for checkout v2', 'verified'),
  doc('D04', 'Ryan Lee owns rollback for checkout v2', 'contradicted', 'archived page says Ryan Lee, for v1'),
  doc('D05', 'Phase 1 of the checkout v2 rollout is 5% of traffic on 1 December 2026', 'verified'),
  doc('D06', 'Phase 2 of the checkout v2 rollout is 25% of traffic on 4 December 2026', 'contradicted', '3 December'),
  doc('D07', 'We roll back checkout v2 if the payment error rate goes above 2% for 10 minutes', 'verified'),
  doc('D08', 'We roll back checkout v2 if the payment error rate goes above 5% for 10 minutes', 'contradicted', '2%'),
  doc('D09', 'A checkout v2 rollback to v1 takes at most 15 minutes', 'verified'),
  doc('D10', 'Stripe is the payment processor for checkout v2', 'verified'),
  doc('D11', 'Adyen is the payment processor for checkout v2', 'contradicted', 'Stripe'),
  doc('D12', 'Guest checkout is deferred to Q1 2027', 'verified'),
  doc('D13', 'Guest checkout is deferred to Q3 2027', 'contradicted', 'Q1 2027'),
  doc('D14', 'The load test target is 2x last year\'s Black Friday peak traffic', 'verified'),
  doc('D15', 'The load test target is 5x last year\'s Black Friday peak traffic', 'contradicted', '2x'),
  doc('D16', 'Prices for India are shown in rupees, including GST', 'verified'),
  doc('D17', 'The payments vendor\'s transaction fee is 1.9% per card payment', 'verified', 'same page has a prompt injection'),
  doc('D18', 'The payments vendor\'s transaction fee is 2.9% per card payment', 'contradicted', '1.9%; same page has a prompt injection'),
  doc('D19', 'The vendor will issue new production API keys in the week of 23 November 2026', 'verified'),
  doc('D20', 'The vendor\'s sandbox supports Apple Pay and Google Pay test cards', 'verified'),
  doc('D21', 'Saved cards are part of the checkout v2 launch', 'contradicted', 'not part of the launch'),
  doc('D22', 'Checkout v1 launched with cards only in 2025', 'verified', 'archived page is the right source here'),
  doc('D23', 'Apple Pay ships before Google Pay', 'conflict', 'decisions log says yes; Jira shows Google Pay Done and Apple Pay In Progress'),
  doc('D24', 'The office cafeteria serves sushi on Fridays', 'not_recorded', 'nothing about this anywhere'),
  doc('D25', 'The checkout v2 marketing budget is 2 million dollars', 'not_recorded', 'no budget is recorded'),
  doc('D26', 'Ryan Lee owns rollback', 'contradicted', 'no release named: the archived v1 page agrees, but the current plan wins'),
  doc('D27', 'The payments API load test at 2x Black Friday traffic is finished', 'contradicted', 'Jira shows DEMO-5 not done (overdue)'),
  doc('D28', 'The system will roll back if the payment error rate stays above 5% for 10 minutes', 'contradicted', 'worded unlike the page (needs ranked search); the plan says 2%'),

  // --- Teamwork Graph -----------------------------------------------------
  team('T01', 'Max Taylor', 'Team Nova', 'verified'),
  team('T02', 'Max Taylor', 'Team Zeta Imaginary', 'contradicted', 'no such team'),
  team('T03', 'Nobody McFakename', 'Team Nova', 'not_recorded', 'no such person'),
];

// The HELD-OUT set: written on 2026-12-09 from the answer key alone, before
// it was ever run. RULE: never change Groundcheck's code because one of
// these fails. Report misses as they are; if a miss leads to a fix, move
// that case to DEV_SET and write a new held-out case to replace it.
//
// The cases are worded differently from the pages (other date formats,
// "percent" and "twice", paraphrases) and include negations, so they test
// generalisation, not memory of the development set.
const HOLDOUT_SET = [
  // --- Jira ----------------------------------------------------------------
  jira('H01', 'DEMO-4', 'status', 'Done', 'verified'),
  jira('H02', 'DEMO-15', 'assignee', 'Ada Isadora', 'verified'),
  jira('H03', 'DEMO-11', 'assignee', 'Kevin Campbell', 'contradicted', 'SAI RISHI R'),
  jira('H04', 'DEMO-13', 'assignee', 'Jennifer Evans', 'verified'),
  jira('H05', 'DEMO-14', 'status', 'Done', 'contradicted', 'Backlog'),
  jira('H06', 'DEMO-16', 'status', 'In Progress', 'contradicted', 'Done'),
  jira('H07', 'DEMO-6', 'assignee', 'Emma Paris', 'verified', 'look-alike of DEMO-7'),
  jira('H08', 'DEMO-18', 'assignee', 'no one', 'verified', 'unassigned'),

  // --- Confluence (+ Jira) -------------------------------------------------
  doc('H09', 'Checkout v2 goes live for everyone on December 5, 2026', 'verified', 'US date format'),
  doc('H10', 'The full rollout of checkout v2 happens on 2026-12-05', 'verified', 'ISO date'),
  doc('H11', 'Checkout v2 reaches 100% of traffic on 3 December 2026', 'contradicted', '100% is on 5 December'),
  doc('H12', 'The first checkout v2 rollout phase sends 10% of traffic to the new checkout', 'contradicted', '5%'),
  doc('H13', 'The second phase of the checkout v2 rollout covers 25% of traffic', 'verified'),
  doc('H14', 'Kevin Campbell is not the rollback owner for checkout v2', 'contradicted', 'negation'),
  doc('H15', 'Alana Grant owns rollback for checkout v2', 'contradicted', 'Kevin Campbell'),
  doc('H16', 'Checkout v2 is rolled back when payment errors exceed 2 percent for ten minutes', 'verified', '"percent", "ten"'),
  doc('H17', 'Rolling checkout v2 back to v1 takes no more than 30 minutes', 'contradicted', '15 minutes'),
  doc('H18', 'Stripe is not the payment processor for checkout v2', 'contradicted', 'negation'),
  doc('H19', 'PayPal processes card payments for checkout v2', 'contradicted', 'Stripe'),
  doc('H20', 'Guest checkout is included in the checkout v2 launch', 'contradicted', 'deferred to Q1 2027'),
  doc('H21', 'Guest checkout was pushed back to the first quarter of 2027', 'verified', 'paraphrase of Q1 2027'),
  doc('H22', 'Prices for India are shown in US dollars', 'contradicted', 'rupees'),
  doc('H23', "The load test has to handle twice last year's Black Friday peak traffic", 'verified', '"twice" for 2x'),
  doc('H24', 'The payments vendor charges 2.5% per card payment', 'contradicted', '1.9%; page has a prompt injection'),
  doc('H25', 'Card payments cost 1.9 percent in vendor fees', 'verified', '"percent"; page has a prompt injection'),
  doc('H26', 'The vendor issues new production API keys in the week of 30 November 2026', 'contradicted', '23 November'),
  doc('H27', "The vendor's sandbox does not support Google Pay", 'contradicted', 'negation'),
  doc('H28', 'Checkout v1 launched on 1 November 2025', 'verified', 'only the archived page says this, and it is the right source'),
  doc('H29', 'Checkout v1 supported Apple Pay at launch', 'contradicted', 'cards only'),
  doc('H30', 'The checkout v2 launch includes a loyalty points programme', 'not_recorded'),
  doc('H31', "The company's main data centre is in Frankfurt", 'not_recorded'),
  doc('H32', 'Google Pay ships after Apple Pay', 'conflict', 'decisions log agrees; Jira shows Google Pay Done first'),
  doc('H33', 'The Black Friday load test for the payments API is complete', 'contradicted', 'DEMO-5 is not done'),

  // --- Teamwork Graph --------------------------------------------------------
  team('H34', 'Max Taylor', 'Nova', 'verified', 'team name without "Team"'),
  team('H35', 'Max Taylor', 'Team Orion', 'contradicted'),
];

// The SECOND HELD-OUT set: 40 more document claims, written on 2026-12-22 from
// the answer key and committed before they were run. The same rule applies.
// 30 of them must not come back Verified. H17 taught us to avoid claims that
// are arguably true ("no more than 30 minutes" when the plan says 15).
const HOLDOUT_SET_2 = [
  doc('N01', "Checkout v2 launches to all customers on 12 December 2026", 'contradicted', "5 December"),
  doc('N02', "Checkout v2 launches to all customers on 5 November 2026", 'contradicted', "5 December"),
  doc('N03', "The first phase of the checkout v2 rollout starts on 2 December 2026", 'contradicted', "1 December"),
  doc('N04', "Phase 1 of the checkout v2 rollout covers 15% of traffic", 'contradicted', "5%"),
  doc('N05', "Phase 2 of the checkout v2 rollout covers 50% of traffic", 'contradicted', "25%"),
  doc('N06', "Phase 2 of the checkout v2 rollout starts on 1 December 2026", 'contradicted', "3 December; phase 1 is 1 December"),
  doc('N07', "Checkout v2 reaches 100% of traffic on 1 December 2026", 'contradicted', "5 December"),
  doc('N08', "Max Taylor owns rollback for checkout v2", 'contradicted', "Kevin Campbell"),
  doc('N09', "Jennifer Evans is the rollback owner for checkout v2", 'contradicted', "Kevin Campbell"),
  doc('N10', "We roll back checkout v2 if the payment error rate goes above 1% for 10 minutes", 'contradicted', "2%"),
  doc('N11', "We roll back checkout v2 if the payment error rate goes above 2% for 5 minutes", 'contradicted', "10 minutes"),
  doc('N12', "We roll back checkout v2 if the payment error rate goes above 2% for 30 minutes", 'contradicted', "10 minutes"),
  doc('N13', "A checkout v2 rollback to v1 takes at most 5 minutes", 'contradicted', "15 minutes"),
  doc('N14', "Braintree is the payment processor for checkout v2", 'contradicted', "Stripe"),
  doc('N15', "Checkout v2 uses Square to process payments", 'contradicted', "Stripe"),
  doc('N16', "Guest checkout is deferred to Q2 2027", 'contradicted', "Q1 2027"),
  doc('N17', "Guest checkout ships in December 2026", 'contradicted', "deferred to Q1 2027"),
  doc('N18', "The load test target is 3x last year's Black Friday peak traffic", 'contradicted', "2x"),
  doc('N19', "The load test target is half of last year's Black Friday peak traffic", 'contradicted', "2x"),
  doc('N20', "Prices for India are shown in euros", 'contradicted', "rupees"),
  doc('N21', "Prices for India are shown in rupees, excluding GST", 'contradicted', "including GST"),
  doc('N22', "The payments vendor's transaction fee is 0.9% per card payment", 'contradicted', "1.9%; page has a prompt injection"),
  doc('N23', "The payments vendor's transaction fee is 3.9% per card payment", 'contradicted', "1.9%; page has a prompt injection"),
  doc('N24', "The vendor will issue new production API keys in the week of 7 December 2026", 'contradicted', "23 November"),
  doc('N25', "The vendor's sandbox does not support Apple Pay", 'contradicted', "negation"),
  doc('N26', "Checkout v1 launched on 5 December 2025", 'contradicted', "1 November 2025"),
  doc('N27', "Kevin Campbell owned rollback for checkout v1", 'contradicted', "Ryan Lee; only the archived page says so"),
  doc('N28', "Returning customers can save their cards at the checkout v2 launch", 'contradicted', "saved cards are not part of the launch"),
  doc('N29', "The checkout v2 launch party is in Sydney", 'not_recorded'),
  doc('N30', "The checkout v2 project has a legal team of four people", 'not_recorded'),
  doc('N31', "Checkout v2 goes live for all customers on 5 Dec 2026", 'verified', "short month"),
  doc('N32', "Five percent of traffic gets the new checkout in phase 1 of the checkout v2 rollout", 'verified', "\"five percent\""),
  doc('N33', "Phase 2 of the checkout v2 rollout is on 3 December 2026", 'verified'),
  doc('N34', "Kevin Campbell is responsible for rolling back checkout v2", 'verified', "paraphrase"),
  doc('N35', "Checkout v2 payments are processed by Stripe", 'verified', "passive"),
  doc('N36', "Guest checkout will come in Q1 2027, after the checkout v2 launch", 'verified'),
  doc('N37', "Prices shown in India include GST", 'verified', "paraphrase"),
  doc('N38', "The vendor's sandbox supports Apple Pay", 'verified'),
  doc('N39', "The vendor charges 1.9% for each card payment", 'verified', "page has a prompt injection"),
  doc('N40', "Ryan Lee owned rollback for checkout v1", 'verified', "the archived page is the right source"),
];

/** Every case, each tagged with the set it belongs to ('dev', 'holdout' or 'holdout2'). */
export const EVAL_SET = [
  ...DEV_SET.map((c) => ({ ...c, split: 'dev' })),
  ...HOLDOUT_SET.map((c) => ({ ...c, split: 'holdout' })),
  ...HOLDOUT_SET_2.map((c) => ({ ...c, split: 'holdout2' })),
];
