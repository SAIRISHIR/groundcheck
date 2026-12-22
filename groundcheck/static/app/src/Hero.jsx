import React from 'react';
import { Pill } from './ui.jsx';
import { RECORDED } from './results.js';

/**
 * The front page's opening: what is wrong with AI answers, in one sentence,
 * next to one real case of it.
 *
 * The case is eval claim D26, run on the demo site: the same model with the
 * same search results marked it Verified, Groundcheck marked it Contradicted.
 * It is labelled as a recording because it is about the demo project, not
 * about the site the reader is on.
 */
export default function Hero({ onTry, onPaste, busy }) {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero__copy">
        <p className="eyebrow">For anyone about to act on an AI answer</p>
        <h1 className="hero__title" id="hero-title">
          AI answers sound right. One sentence is wrong. <em>Find it first.</em>
        </h1>
        <p className="hero__sub">
          Paste an AI answer about your work. Groundcheck checks every claim against Jira, Confluence and Teamwork Graph,
          and shows you the record that proves it.
        </p>
        <div className="hero__actions">
          <button className="button button--big" onClick={onTry} disabled={busy}>
            Check a sample answer
          </button>
          <button className="button button--secondary button--big" onClick={onPaste}>
            Paste your own
          </button>
        </div>
      </div>

      <figure className="exhibit glow-violet">
        <blockquote className="exhibit__claim">
          “<mark className="mk mk--contradicted">Ryan Lee owns rollback.</mark>”
        </blockquote>
        <div className="exhibit__row">
          <span className="exhibit__who">The AI alone</span>
          <Pill verdict="verified" />
          <p>It trusted last year’s plan, which is archived.</p>
        </div>
        <div className="exhibit__row exhibit__row--ours">
          <span className="exhibit__who">Groundcheck</span>
          <Pill verdict="contradicted" />
          <p>
            “Kevin Campbell owns rollback.” <span className="faint">Checkout v2 rollout plan</span>
          </p>
        </div>
        <figcaption>Same model, same pages. Recorded on our demo site, {RECORDED.date}.</figcaption>
      </figure>
    </section>
  );
}
