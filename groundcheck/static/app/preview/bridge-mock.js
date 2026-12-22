/**
 * Local preview only: a stand-in for @forge/bridge so the screens can be
 * rendered and inspected outside Jira. Data mirrors the demo site (DEMO
 * project, GCD space) and the real resolver response shapes.
 * Never bundled into the Forge app (see vite.preview.config.js).
 */
import { EVAL_SET } from '../../../src/evalSet.js';

const now = Date.now();
const ago = (mins) => new Date(now - mins * 60000).toISOString().slice(0, 19).replace('T', ' ');

const mine = [
  { verdict: 'conflict', checker: 'confluence-judge', claim: 'Apple Pay ships before Google Pay', m: 4, ms: 6120,
    evidence: { source: 'documents', items: [
      { kind: 'confluence', id: '3342338', title: 'Checkout v2 decisions log', quote: 'Apple Pay ships before Google Pay.', stance: 'supports', url: '/wiki/x' },
      { kind: 'jira', id: 'jira:DEMO-3', title: 'DEMO-3 (Jira issue)', quote: 'DEMO-3 | Add Google Pay to checkout | Story | Status: Done', stance: 'contradicts', url: '/browse/DEMO-3' },
      { kind: 'jira', id: 'jira:DEMO-2', title: 'DEMO-2 (Jira issue)', quote: 'DEMO-2 | Add Apple Pay to checkout | Story | Status: In Progress', stance: 'contradicts', url: '/browse/DEMO-2' } ] } },
  { verdict: 'verified', checker: 'teamwork-graph', claim: 'Max Taylor is on Team Nova', m: 4, ms: 1840,
    evidence: { source: 'teamwork-graph', person: 'Max Taylor', teams: ['Team Nova', 'Mobile Dev', 'Platform Engineering'] } },
  { verdict: 'verified', checker: 'confluence-judge', claim: "The vendor's fee is 1.9% per card payment.", m: 5, ms: 5410,
    evidence: { source: 'documents', items: [{ kind: 'confluence', id: '3538945', title: 'Payments vendor call notes', quote: 'Transaction fees stay at 1.9% per card payment.', stance: 'supports', url: '/wiki/y' }] } },
  { verdict: 'contradicted', checker: 'jira-exact', claim: 'DEMO-9 status is "Done"', m: 5, ms: 612, issueKey: 'DEMO-9',
    evidence: { source: 'jira', issueKey: 'DEMO-9', field: 'status', actualValue: 'In Progress', url: '/browse/DEMO-9' } },
  { verdict: 'contradicted', checker: 'jira-exact', claim: 'DEMO-8 assignee is "Jennifer Evans"', m: 5, ms: 588, issueKey: 'DEMO-8',
    evidence: { source: 'jira', issueKey: 'DEMO-8', field: 'assignee', actualValue: 'Max Taylor', url: '/browse/DEMO-8' } },
  { verdict: 'contradicted', checker: 'confluence-judge', claim: 'Ryan Lee owns rollback', m: 6, ms: 7030,
    evidence: { source: 'documents', items: [{ kind: 'confluence', id: '3506177', title: 'Checkout v2 rollout plan', quote: 'Kevin Campbell owns rollback.', stance: 'contradicts', url: '/wiki/z' }] } },
  { verdict: 'contradicted', checker: 'confluence-judge', claim: 'Checkout v2 launches to all customers on 1 November 2025.', m: 6, ms: 6890,
    evidence: { source: 'documents', items: [{ kind: 'confluence', id: '3506177', title: 'Checkout v2 rollout plan', quote: 'Checkout v2 launches to all customers on 5 December 2026, ahead of the holiday sale.', stance: 'contradicts', url: '/wiki/z' }] } },
  { verdict: 'verified', checker: 'confluence-judge', claim: 'Guest checkout is deferred to Q1 2027', m: 200, ms: 4980,
    evidence: { source: 'documents', items: [{ kind: 'confluence', id: '3342338', title: 'Checkout v2 decisions log', quote: 'Guest checkout is deferred to Q1 2027.', stance: 'supports', url: '/wiki/x' }] } },
  { verdict: 'not_recorded', checker: 'confluence-judge', claim: 'The checkout v2 marketing budget is 2 million dollars', m: 210, ms: 5230, evidence: null },
  { verdict: 'verified', checker: 'jira-exact', claim: 'DEMO-3 status is "Done"', m: 1500, ms: 540, issueKey: 'DEMO-3',
    evidence: { source: 'jira', issueKey: 'DEMO-3', field: 'status', actualValue: 'Done', url: '/browse/DEMO-3' } },
  { verdict: 'verified', checker: 'jira-exact', claim: 'DEMO-17 assignee is "Ryan Lee"', m: 1510, ms: 498, issueKey: 'DEMO-17',
    evidence: { source: 'jira', issueKey: 'DEMO-17', field: 'assignee', actualValue: 'Ryan Lee', url: '/browse/DEMO-17' } },
  { verdict: 'not_recorded', checker: 'jira-exact', claim: 'DEMO-99 status is "Done"', m: 1512, ms: 402, issueKey: 'DEMO-99', evidence: null },
].map((r, i) => ({ id: `r${i}`, createdAt: ago(r.m), latencyMs: r.ms, issueKey: r.issueKey ?? null, ...r }));

// Site-wide counts are computed from the rows, so the numbers always agree.
const counts = [];
for (const r of mine) {
  const c = counts.find((x) => x.checker === r.checker && x.verdict === r.verdict);
  if (c) c.count += 1;
  else counts.push({ checker: r.checker, verdict: r.verdict, count: 1 });
}
const dayOf = (s) => s.slice(0, 10);
const timeline = Array.from({ length: 14 }, (_, i) => {
  const day = new Date(now - (13 - i) * 86400000).toISOString().slice(0, 10);
  const c = {};
  for (const r of mine) if (dayOf(r.createdAt) === day) c[r.verdict] = (c[r.verdict] ?? 0) + 1;
  return { day, counts: c };
});
const sources = ['jira-exact', 'confluence-judge', 'teamwork-graph'].map((checker) => {
  const rows = mine.filter((r) => r.checker === checker);
  return {
    checker,
    total: rows.length,
    wrong: rows.filter((r) => r.verdict === 'contradicted' || r.verdict === 'conflict').length,
    avgMs: rows.length ? Math.round(rows.reduce((s, r) => s + r.latencyMs, 0) / rows.length) : null,
  };
});
console.assert(counts.reduce((s, c) => s + c.count, 0) === mine.length, 'counts add up to rows');
console.assert(timeline.reduce((s, d) => s + Object.values(d.counts).reduce((a, b) => a + b, 0), 0) === mine.length, 'timeline adds up');

const evalCases = EVAL_SET.map(({ id, checker, claim, expected, note, split }) => ({ id, checker, claim, expected, note, split }));

const handlers = {
  getDashboard: () => ({ mine, counts, usage: { used: 41, cap: 300 }, timeline, sources, retentionDays: 90, at: new Date().toISOString() }),
  getSystemStatus: () => ({
    jira: { ok: true, ms: 184 }, confluence: { ok: true, ms: 262 }, graph: { ok: true, ms: 341 },
    ai: { ok: true, ms: 120, detail: 'claude-haiku-4-5-20251001' }, at: new Date().toISOString(),
  }),
  // Sample data for the preview only: no baseline run yet, so the comparison shows its empty state.
  getEvalCases: () => ({
    lastRuns: { baseline: null },
    cases: evalCases,
    lastRun: { at: new Date(now - 3600000).toISOString(), results: evalCases.map((c, i) => ({ id: c.id, got: c.expected, pass: true, ms: c.checker === 'doc' ? 4800 + (i % 7) * 310 : 420 + (i % 5) * 60 })) },
  }),
  getIssueFacts: () => ({
    key: 'DEMO-8', summary: 'Show delivery estimate on order summary', type: 'Story', status: 'In Progress', statusCategory: 'indeterminate',
    assignee: 'Max Taylor', priority: 'Medium', dueDate: new Date(now - 3 * 86400000).toISOString().slice(0, 10),
    updated: new Date(now - 3 * 3600000).toISOString(), graphAssignees: ['Max Taylor'], graphOk: true,
  }),
  getIssueReceipts: () => mine.filter((r) => r.issueKey === 'DEMO-8').concat(mine.slice(0, 2)),
  runEvalCase: ({ id }) => new Promise((res) => setTimeout(() => res({ id, got: evalCases.find((c) => c.id === id).expected, pass: true, ms: 500 }), 60)),
  saveEvalRun: ({ mode, results }) => ({ at: new Date().toISOString(), mode, results }),
  // Sample data for the preview: the demo's decisions log disagrees with Jira (DEMO-3 Done).
  getPlansVsReality: () => ({ days: 30, at: new Date().toISOString(), pages: [
    { id: '3342338', title: 'Checkout v2 decisions log', url: null, archived: false, vsJira: 3, vsPages: 0, total: 3, lastSeen: new Date(now - 2 * 3600000).toISOString() },
  ] }),
  extractPageClaims: () => ({ ok: true, page: { id: '3342338', title: 'Checkout v2 decisions log', url: null, truncated: false }, claims: [
    { checker: 'doc', input: { claim: 'Apple Pay ships before Google Pay' }, claim: 'Apple Pay ships before Google Pay' },
    { checker: 'doc', input: { claim: 'Stripe is the payment processor for checkout v2' }, claim: 'Stripe is the payment processor for checkout v2' },
  ] }),
  getSelfTest: () => ({ set: selfTest }),
  buildSelfTest: () => selfTest,
  runSelfTestCase: ({ id }) =>
    new Promise((res) => {
      const c = selfTest.cases.find((x) => x.id === id);
      setTimeout(() => res({ id, got: c.accept[0], pass: true, ms: c.checker === 'doc' ? 5200 : 480 }), 80);
    }),
  // Like the real splitter: the claims this text holds, in order.
  extractClaims: ({ text }) => new Promise((res) => setTimeout(() => {
    const claims = sampleClaims.filter((c) => c.when.test(text)).map(({ when, ...c }) => c);
    const fromSite = selfTest.cases.filter((c) => text.includes(c.claim)).map((c) => ({ checker: c.checker, input: { ...c.input, selfTest: c.id }, claim: c.claim }));
    const all = [...claims, ...fromSite];
    res(all.length ? { ok: true, claims: all } : { ok: false, reason: 'No checkable claims found in this text.' });
  }, 500)),
  checkClaim: ({ claim, excludePageId }) =>
    new Promise((res) => {
      const own = selfTest.cases.find((c) => c.id === claim.input.selfTest);
      if (own) {
        const checkedBy = { jira: 'jira-exact', doc: 'confluence-judge', team: 'teamwork-graph' }[own.checker];
        setTimeout(() => res({ verdict: own.accept[0], reason: `Sample result: ${own.note}.`, evidence: null, checkedBy, latencyMs: 700 }), 500);
        return;
      }
      const r = mine.find((m) => m.claim.startsWith(claim.input.claimedValue ? `${claim.input.issueKey} ` : claim.input.claim ?? claim.input.person));
      let verdict = r?.verdict ?? 'not_recorded';
      let evidence = r?.evidence ?? null;
      // Like the real checker: a page's own claims are never evidence for
      // themselves, so drop that page and decide again from what is left.
      if (excludePageId && evidence?.items) {
        const items = evidence.items.filter((i) => i.id !== excludePageId);
        const yes = items.some((i) => i.stance === 'supports');
        const no = items.some((i) => i.stance === 'contradicts');
        verdict = yes && no ? 'conflict' : no ? 'contradicted' : yes ? 'verified' : 'not_recorded';
        evidence = items.length ? { ...evidence, items, sourcePage: { id: excludePageId, title: 'Checkout v2 decisions log' } } : null;
      }
      const result = { verdict, reason: 'Sample result for the local preview.', evidence, checkedBy: r?.checker ?? 'confluence-judge', latencyMs: r?.latencyMs ?? 700 };
      // Your check joins the live feed, as a real receipt would.
      liveQueue.push(liveEvent({ verdict, checker: result.checkedBy, claim: sampleClaims.find((c) => JSON.stringify(c.input) === JSON.stringify(claim.input))?.claim ?? claim.input?.claim, evidence, mine: true, ms: result.latencyMs }));
      setTimeout(() => res(result), 400 + Math.random() * 900);
    }),
};

// ---------------------------------------------------------------------------
// Live feed for the preview. The first request returns the sample receipts
// (half of them as other people's checks: no claim text); after that, each
// request sometimes brings a new check, so the home screen can be seen moving.
// ---------------------------------------------------------------------------
let liveSeq = 0;
const liveQueue = [];
function liveEvent({ verdict, checker, claim = null, evidence = null, mine: isMine = false, ms = 900, at = new Date().toISOString() }) {
  const page = evidence?.sourcePage ?? evidence?.items?.find((i) => i.kind !== 'jira') ?? null;
  return {
    id: `live${++liveSeq}`, at, checker, verdict, ms, mine: isMine,
    claim: isMine ? claim : null,
    page: page ? { id: page.id, title: page.title ?? null, url: null } : null,
  };
}
const LIVE_SAMPLES = [
  { verdict: 'contradicted', checker: 'jira-exact' },
  { verdict: 'verified', checker: 'jira-exact' },
  { verdict: 'verified', checker: 'teamwork-graph' },
  { verdict: 'conflict', checker: 'confluence-judge', evidence: mine[0].evidence },
  { verdict: 'contradicted', checker: 'confluence-judge', evidence: mine[6].evidence },
  { verdict: 'verified', checker: 'confluence-judge', evidence: mine[2].evidence },
  { verdict: 'not_recorded', checker: 'confluence-judge' },
];
let liveCalls = 0;
function liveFeed() {
  liveCalls += 1;
  let events;
  if (liveCalls === 1) {
    events = mine.slice(0, 10).map((r, i) => ({
      ...liveEvent({ verdict: r.verdict, checker: r.checker, claim: r.claim, evidence: r.evidence, mine: i % 2 === 0, ms: r.latencyMs }),
      at: new Date(r.createdAt.replace(' ', 'T') + 'Z').toISOString(),
    }));
  } else {
    events = liveQueue.splice(0).reverse(); // newest first, like the server
    if (Math.random() < 0.65) events.unshift(liveEvent(LIVE_SAMPLES[Math.floor(Math.random() * LIVE_SAMPLES.length)]));
    // Keep the site-wide counts in step with the new checks.
    for (const e of events) {
      const c = counts.find((x) => x.checker === e.checker && x.verdict === e.verdict);
      if (c) c.count += 1;
      else counts.push({ checker: e.checker, verdict: e.verdict, count: 1 });
    }
  }
  const now = new Date();
  return { events, counts: counts.map((c) => ({ ...c })), at: now.toISOString(), next: now.toISOString() };
}
handlers.getLiveFeed = liveFeed;

// A live self-test as the backend would build it from this site.
const selfTest = {
  at: new Date(now - 600000).toISOString(),
  cases: [
    { id: 'L01', checker: 'jira', claim: 'DEMO-18 status is "Backlog"', accept: ['verified'], note: 'from DEMO-18, true status' },
    { id: 'L02', checker: 'jira', claim: 'DEMO-18 status is "In Progress"', accept: ['contradicted'], note: 'from DEMO-18, real status is Backlog' },
    { id: 'L03', checker: 'jira', claim: 'DEMO-12 assignee is "Max Taylor"', accept: ['verified'], note: 'from DEMO-12, true assignee' },
    { id: 'L04', checker: 'jira', claim: 'DEMO-12 assignee is "Ryan Lee"', accept: ['contradicted'], note: 'from DEMO-12, real assignee is Max Taylor' },
    { id: 'L05', checker: 'doc', claim: 'Transaction fees stay at 1.9% per card payment.', accept: ['verified', 'conflict'], note: 'from "Payments vendor call notes", as written' },
    { id: 'L06', checker: 'doc', claim: 'Transaction fees stay at 2.9% per card payment.', accept: ['contradicted', 'conflict'], note: 'from "Payments vendor call notes", number changed' },
    { id: 'L07', checker: 'team', claim: 'SAI RISHI R is on Team Nova', accept: ['verified'], note: 'your own team' },
    { id: 'L08', checker: 'team', claim: 'SAI RISHI R is on Orbit Review Board', accept: ['contradicted'], note: 'a team you are not on' },
  ],
};

const doc = (when, claim) => ({ when, checker: 'doc', input: { claim }, claim });
const jira = (when, issueKey, field, claimedValue) => ({ when, checker: 'jira', input: { issueKey, field, claimedValue }, claim: `${issueKey} ${field} is "${claimedValue}"` });
const sampleClaims = [
  doc(/1 November 2025/, 'Checkout v2 launches to all customers on 1 November 2025.'),
  doc(/Ryan Lee owns/, 'Ryan Lee owns rollback'),
  jira(/Jennifer Evans/, 'DEMO-8', 'assignee', 'Jennifer Evans'),
  jira(/DEMO-9 is Done/, 'DEMO-9', 'status', 'Done'),
  doc(/fee is 1\.9%/, "The vendor's fee is 1.9% per card payment."),
  doc(/fee is 2\.9%/, "The payments vendor's transaction fee is 2.9% per card payment"),
  jira(/DEMO-17 is Done/, 'DEMO-17', 'status', 'Done'),
  doc(/Apple Pay ships/, 'Apple Pay ships before Google Pay'),
  { when: /Max Taylor is on/, checker: 'team', input: { person: 'Max Taylor', team: 'Team Nova' }, claim: 'Max Taylor is on Team Nova' },
];

// The demo project exists here; add ?nodemo to the address to see any other site.
export const requestJira = async () => ({
  ok: !location.search.includes('nodemo'),
  json: async () => ({ fields: { summary: 'Show delivery estimate on order summary' } }),
});
export const invoke = async (name, payload) => handlers[name](payload ?? {});
export const view = {
  // issue.html (a copy of index.html made by the preview script) shows the issue panel.
  getContext: async () => ({
    moduleKey: location.pathname.endsWith('issue.html') ? 'groundcheck-issue-panel' : 'groundcheck-dashboard',
  }),
  theme: { enable: async () => {} },
};
export const router = { navigate: () => {} };
