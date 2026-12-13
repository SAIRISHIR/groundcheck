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
 * @param {Array<{verdict: string, createdAt?: string, evidence?: {items?: Array}}>} receipts
 *   receipts with verdict "conflict" (others are ignored)
 * @returns {Array<{id: string, title: string, url: string|null, archived: boolean,
 *   vsJira: number, vsPages: number, total: number, lastSeen: string|null}>}
 *   most disagreements with live Jira first
 */
export function stalePages(receipts) {
  const pages = new Map();
  for (const r of receipts ?? []) {
    if (r?.verdict !== 'conflict') continue;
    const items = Array.isArray(r?.evidence?.items) ? r.evidence.items : [];
    // Count each page at most once per receipt, even if it was quoted twice.
    const seen = new Set();
    for (const page of items) {
      if (!page || page.kind === 'jira' || !page.id || seen.has(page.id)) continue;
      // The records on the other side of this page's quote.
      const opposite = items.filter((i) => i && i.id !== page.id && i.stance && i.stance !== page.stance);
      if (opposite.length === 0) continue;
      seen.add(page.id);

      const entry = pages.get(page.id) ?? {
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
      const at = r.createdAt ? String(r.createdAt) : null;
      if (at && (!entry.lastSeen || at > entry.lastSeen)) entry.lastSeen = at;
      pages.set(page.id, entry);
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
