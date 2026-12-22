import React from 'react';
import Backstage from './Backstage.jsx';

/**
 * The front page's opening: the problem in three short lines, and a beam of
 * light that lands on the checker right below it, so the eye goes from the
 * headline to the tool. The beam brightens while a check is running.
 *
 * Moving the pointer over it shows the engine at work (Backstage.jsx).
 */
export default function Hero({ onTry, onPaste, busy, receipts }) {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <Backstage receipts={receipts} />
      <Beam busy={busy} />
      <div className="hero__copy">
        <h1 className="hero__title" id="hero-title">
          <span>AI answers sound right.</span> <span>One sentence is wrong.</span> <em>Find it first.</em>
        </h1>
        <p className="hero__sub">
          Groundcheck checks every claim against Jira, Confluence and Teamwork Graph, and shows you the record that proves
          it.
        </p>
        <div className="hero__actions">
          <button className="button button--big button--light" onClick={onTry} disabled={busy}>
            Check a sample answer <span aria-hidden="true">→</span>
          </button>
          <button className="button button--secondary button--big" onClick={onPaste}>
            Paste your own
          </button>
        </div>
      </div>
    </section>
  );
}

/** Three copies of one flared shape, from wide and soft to thin and white. */
function Beam({ busy }) {
  return (
    <div className={`beam${busy ? ' beam--busy' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 1000 600" preserveAspectRatio="none">
        <defs>
          {[
            ['far', '#5a1fd6', 0.25],
            ['near', '#9a62ff', 0.45],
            ['core', '#f4edff', 0.7],
          ].map(([id, color, top]) => (
            <linearGradient key={id} id={`beam-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity={top} />
              <stop offset="1" stopColor={color} />
            </linearGradient>
          ))}
        </defs>
        <path className="beam__far" fill="url(#beam-far)" d="M476 0H524L530 380C536 520 640 592 960 600H40C360 592 464 520 470 380Z" />
        <path className="beam__near" fill="url(#beam-near)" d="M495 0H505L507 420C509 560 560 594 860 600H140C440 594 491 560 493 420Z" />
        <path className="beam__core" fill="url(#beam-core)" d="M498.7 0H501.3L502 470C503 580 520 597 700 600H300C480 597 497 580 498 470Z" />
      </svg>
      <span className="beam__pulse" />
    </div>
  );
}
