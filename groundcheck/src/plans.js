/**
 * Groundcheck: "Plans vs reality".
 *
 * Every "Sources disagree" verdict is a small signal that a record is out of
 * date. When a Confluence page says one thing and live Jira shows another
 * ("Apple Pay ships before Google Pay", but Google Pay is already Done), the
 * page is almost always the stale one: Jira is updated as work happens,
 * plans are not. This file turns those verdicts into a short list of pages
 * worth updating, so a space owner can fix the plan before the next AI
 * answer (or the next person) repeats it.
 *
 * Pure functions only (no Forge calls), so they are unit tested.
 */

/**
 * Rank Confluence pages by how often they disagreed with other records.
 *
 * Two kinds of receipt count:
 *  - "Sources disagree": every page quoted on one side, against the records
 *    on the other side.
 *  - "Contradicted" from "Check a Confluence page" (evidence.sourcePage): the
 *    checked page made the claim, and the records quoted against it are the
 *    other side. Other "Contradicted" receipts say nothing about a page and
 *    are ignored.
 *
 * @param {Array<{verdict: string, createdAt?: string, evidence?: {items?: Array, sourcePage?: {id: string}}}>} receipts
 * @returns {Array<{id: string, title: string, url: string|null, archived: boolean,
 *   vsJira: number, vsPages: number, total: number, lastSeen: string|null}>}
 *   most disagreements with live Jira first
 */
export function stalePages(receipts) {
  const pages = new Map();

  // Add one disagreement for `page` against the `opposite` records.
  const bump = (page, opposite, createdAt) => {
    const entry = pages.get(String(page.id)) ?? {
      id: String(page.id),
      title: String(page.title ?? 'Untitled'),
      url: page.url ?? null,
      archived: Boolean(page.archived),
      vsJira: 0,
      vsPages: 0,
      total: 0,
      lastSeen: null,
    };
    if (opposite.some((i) => i.kind === 'jira')) entry.vsJira += 1;
    if (opposite.some((i) => i.kind !== 'jira')) entry.vsPages += 1;
    entry.total += 1;
    const at = createdAt ? String(createdAt) : null;
    if (at && (!entry.lastSeen || at > entry.lastSeen)) entry.lastSeen = at;
    pages.set(entry.id, entry);
  };

  for (const r of receipts ?? []) {
    const items = Array.isArray(r?.evidence?.items) ? r.evidence.items : [];
    const source = r?.evidence?.sourcePage;

    if (r?.verdict === 'contradicted' && source?.id) {
      const against = items.filter((i) => i && i.stance === 'contradicts' && String(i.id) !== String(source.id));
      if (against.length > 0) bump(source, against, r.createdAt);
      continue;
    }
    if (r?.verdict !== 'conflict') continue;
    // Count each page at most once per receipt, even if it was quoted twice.
    const seen = new Set();
    for (const page of items) {
      if (!page || page.kind === 'jira' || !page.id || seen.has(page.id)) continue;
      // The records on the other side of this page's quote.
      const opposite = items.filter((i) => i && i.id !== page.id && i.stance && i.stance !== page.stance);
      if (opposite.length === 0) continue;
      seen.add(page.id);
      bump(page, opposite, r.createdAt);
    }
  }
  return [...pages.values()].sort(
    (a, b) => b.vsJira - a.vsJira || b.total - a.total || String(b.lastSeen).localeCompare(String(a.lastSeen))
  );
}

/**
 * Turn what a user typed into a page reference: a Confluence page link, a
 * bare page id, or (anything else) a page title to search for.
 *
 *   ".../wiki/spaces/GCD/pages/3506177/Checkout+v2+rollout+plan" -> {id: "3506177"}
 *   ".../viewpage.action?pageId=3506177"                         -> {id: "3506177"}
 *   "3506177"                                                    -> {id: "3506177"}
 *   "Checkout v2 rollout plan"                                   -> {title: "Checkout v2 rollout plan"}
 *
 * @returns {{id: string} | {title: string} | null}
 */
export function parsePageRef(input) {
  const s = String(input ?? '').trim();
  if (!s) return null;
  const m = /\/pages\/(\d{1,20})(?:\/|$|\?|#)/.exec(s) ?? /[?&]pageId=(\d{1,20})\b/.exec(s) ?? /^(\d{1,20})$/.exec(s);
  if (m) return { id: m[1] };
  if (/^https?:\/\//i.test(s)) return null; // a link, but not to a page
  return { title: s.slice(0, 200) };
}
