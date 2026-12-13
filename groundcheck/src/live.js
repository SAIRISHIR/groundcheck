/**
 * Groundcheck: the live feed on the home screen.
 *
 * The home screen shows checks as they happen anywhere on the site, as dots
 * flowing from a source (Jira, Confluence, Teamwork Graph) into a verdict.
 * Receipts can quote pages that only their author may read, so for other
 * people's checks the feed carries only:
 *   - when, which checker, the verdict and how long it took, and
 *   - the page involved, which the resolver keeps only if the viewer can
 *     read that page.
 * Claim text is included only for the viewer's own checks.
 *
 * Pure functions only (no Forge calls), so they are unit tested.
 */

/** How far back the feed looks on first load, and the most a poll may ask for. */
export const LIVE_WINDOW_HOURS = 24;

/** Most events returned by one request. */
export const LIVE_LIMIT = 30;

/** MySQL DATETIME text for a JS date (UTC). */
export const toSqlDate = (d) => d.toISOString().slice(0, 19).replace('T', ' ');

/**
 * The "since" a client sent back, as SQL date text. Anything missing,
 * unreadable, in the future or older than the window falls back to the start
 * of the window, so a client can never make the server scan the whole table.
 */
export function parseSince(value, now = new Date()) {
  const floor = new Date(now.getTime() - LIVE_WINDOW_HOURS * 3600 * 1000);
  const t = value ? new Date(String(value)) : null;
  if (!t || Number.isNaN(t.getTime()) || t < floor || t > now) return toSqlDate(floor);
  return toSqlDate(t);
}

/**
 * The page a check was about, if any: the page whose own claims were being
 * checked ("Check a Confluence page"), otherwise the first Confluence page
 * quoted in the evidence. Jira issues are not pages.
 * @returns {{id: string, title: string|null, url: string|null} | null}
 */
export function pageRefOf(evidence) {
  if (evidence?.sourcePage?.id) {
    return { id: String(evidence.sourcePage.id), title: evidence.sourcePage.title ?? null, url: null };
  }
  const items = Array.isArray(evidence?.items) ? evidence.items : [];
  const page = items.find((i) => i && i.kind !== 'jira' && i.id);
  return page ? { id: String(page.id), title: page.title ?? null, url: page.url ?? null } : null;
}

/** SQL DATETIME text or a Date, as an ISO string the browser can parse. */
function isoOf(value) {
  if (value instanceof Date) return value.toISOString();
  const s = String(value ?? '');
  return s.includes('T') ? s : `${s.replace(' ', 'T')}Z`;
}

/**
 * One receipt row as a feed event. Claim text is kept only when the row is
 * the viewer's own; the evidence is reduced to a page reference.
 */
export function toLiveEvent(row) {
  const mine = Number(row.mine) === 1 || row.mine === true;
  return {
    id: String(row.id),
    at: isoOf(row.created_at),
    checker: row.checker,
    verdict: row.verdict,
    ms: row.latency_ms == null ? null : Number(row.latency_ms),
    mine,
    claim: mine && row.claim ? String(row.claim) : null,
    page: pageRefOf(row.evidence),
  };
}
