import React, { useEffect, useMemo, useState } from 'react';
import { CHECKERS, Evidence, Ms, Pill, Skel, VERDICTS } from './ui.jsx';
import { isWrong, matchClaims, splitSentences, worstVerdict } from './annotate.js';

const CHECKERS_BY_KIND = { jira: 'Jira', doc: 'Confluence + Jira', team: 'Teamwork Graph' };

/**
 * The result: the reader's own text with every checked sentence underlined in
 * its verdict's colour, and the evidence beside it. Choosing a sentence shows
 * only that sentence's evidence.
 *
 * @param {string|null} text the checked text; null when a page was checked,
 *   where the claims themselves stand in for the text
 * @param {Array} claims from the backend, in order
 * @param {Object} results claim index -> result, filled in as they arrive
 * @param {string[]} planted sentences we changed on purpose ("your own site")
 */
export default function AnnotatedAnswer({ text, claims, results, done, planted, page }) {
  const [picked, setPicked] = useState(null);
  useEffect(() => setPicked(null), [claims]);

  const sentences = useMemo(() => (text == null ? claims.map((c) => c.claim) : splitSentences(text)), [text, claims]);
  const home = useMemo(
    () => (text == null ? claims.map((_, i) => i) : matchClaims(sentences, claims.map((c) => c.claim))),
    [text, sentences, claims]
  );

  const verdictOf = (s) => {
    const mine = claims.map((_, i) => i).filter((i) => home[i] === s);
    if (mine.length === 0) return { state: 'none' };
    if (mine.some((i) => !results[i])) return { state: 'pending' };
    return { state: 'done', verdict: worstVerdict(mine.map((i) => results[i].verdict)) };
  };

  const shown = claims.map((c, i) => ({ c, i })).filter(({ i }) => picked === null || home[i] === picked);

  return (
    <div className="result" aria-live="polite">
      <Outcome claims={claims} results={results} done={done} planted={planted} sentences={sentences} verdictOf={verdictOf} />
      <div className="result__cols">
        <div className="answer">
          <div className="answer__stick">
          <h3 className="answer__title">{page ? `Claims on “${page.title}”` : 'The answer, marked up'}</h3>
          {page && (
            <p className="faint small">
              Checked against every other record{page.truncated ? ' (first part of a long page)' : ''}.
            </p>
          )}
          <p className={`answer__text${text == null || text.includes('\n') ? ' answer__text--lines' : ''}`}>
            {sentences.map((s, i) => {
              const v = verdictOf(i);
              if (v.state === 'none') return <span key={i} className="answer__line answer__plain">{s} </span>;
              const tone = v.state === 'pending' ? 'pending' : VERDICTS[v.verdict]?.tone ?? 'neutral';
              const toggle = () => setPicked((p) => (p === i ? null : i));
              // A span, not a <button>: a button is a box and cannot wrap
              // across lines the way a sentence in a paragraph does.
              return (
                <span key={i} className="answer__line">
                  <span
                    role="button"
                    tabIndex={0}
                    className={`mk mk--${tone}`}
                    aria-pressed={picked === i}
                    aria-label={`${s} ${v.state === 'pending' ? 'Checking' : VERDICTS[v.verdict]?.label ?? ''}`}
                    onClick={toggle}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), toggle())}
                  >
                    {s}
                  </span>{' '}
                </span>
              );
            })}
          </p>
          <p className="faint small answer__hint">Choose a sentence to see only its evidence.</p>
          </div>
        </div>

        <div className="proof">
          <div className="proof__head">
            <h3 className="answer__title">What the records say</h3>
            {picked !== null && (
              <button className="text-button" onClick={() => setPicked(null)}>
                Show all {claims.length}
              </button>
            )}
          </div>
          <ul className="proof__list">
            {shown.map(({ c, i }) => {
              const r = results[i];
              return (
                <li className={`proof__card${r ? ` proof__card--${VERDICTS[r.verdict]?.tone ?? 'neutral'}` : ''}`} key={`${i}-${c.claim}`}>
                  <div className="check__head">
                    {r ? <Pill verdict={r.verdict} /> : <Skel w={96} h={22} />}
                    <span className="faint small">{CHECKERS[r?.checkedBy] ?? CHECKERS_BY_KIND[c.checker]}</span>
                    <span className="check__time">{r ? <Ms value={r.latencyMs ?? null} /> : null}</span>
                  </div>
                  <p className="proof__claim">{c.claim}</p>
                  {r?.evidence ? <Evidence evidence={r.evidence} /> : r ? <p className="reason small">{r.reason}</p> : null}
                  {r?.evidence && r.reason && (
                    <details className="why">
                      <summary>Why this verdict</summary>
                      <p>{r.reason}</p>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** The answer to "can I use this?", in one line, built from the verdicts. */
function Outcome({ claims, results, done, planted, sentences, verdictOf }) {
  const verdicts = Object.values(results).map((r) => r.verdict);
  const wrong = verdicts.filter(isWrong).length;
  const ok = verdicts.filter((v) => v === 'verified').length;
  const open = verdicts.length - wrong - ok;

  if (!done) {
    return (
      <div className="outcome outcome--pending">
        <p className="outcome__title">
          Checking {verdicts.length} of {claims.length} claims
        </p>
        <div className="outcome__bar">
          <span style={{ width: `${(100 * verdicts.length) / Math.max(1, claims.length)}%` }} />
        </div>
      </div>
    );
  }

  const tone = wrong ? 'contradicted' : open ? 'neutral' : 'verified';
  const claimWord = (n) => (n === 1 ? 'claim' : 'claims');
  const title = wrong
    ? `Don’t send this yet: ${wrong} of ${claims.length} ${claimWord(claims.length)} ${wrong === 1 ? 'is' : 'are'} wrong or disputed`
    : open
    ? `Nothing wrong found, but ${open} of ${claims.length} ${claimWord(claims.length)} couldn’t be confirmed`
    : `Every claim checks out`;

  // For the "your own site" answer: did we catch the sentences we changed?
  const caught = (planted ?? []).filter((p) => {
    const v = verdictOf(sentences.indexOf(p));
    return v.state === 'done' && isWrong(v.verdict);
  }).length;

  return (
    <div className={`outcome outcome--${tone}`}>
      <p className="outcome__title">{title}</p>
      <p className="outcome__sub">
        {ok} verified, {wrong} wrong or disputed, {open} not confirmed.
        {planted?.length ? ` We changed ${planted.length} of these facts on purpose; Groundcheck caught ${caught}.` : ''}
      </p>
    </div>
  );
}
