import React from 'react';
import { RECORDED } from './results.js';

/** How a verdict is made: three steps, in order, because the order is the point. */
export function HowItWorks() {
  return (
    <section className="how" aria-labelledby="how-title">
      <h2 className="display" id="how-title">
        The AI finds the quote. Code decides the verdict.
      </h2>
      <ol className="how__steps">
        <li>
          <h3>Split</h3>
          <p>The answer becomes single claims. Each goes to the records that can settle it.</p>
        </li>
        <li>
          <h3>Quote</h3>
          <p>Jira and team claims are compared exactly, with no AI. For pages, the AI may only point at exact quotes.</p>
        </li>
        <li>
          <h3>Decide</h3>
          <p>Code confirms each quote is really on the page and about the claim. Then code, not the AI, gives the verdict.</p>
        </li>
      </ol>
    </section>
  );
}

/** The recorded numbers, small, for the front page. */
export function ProofStrip({ onOpen }) {
  const { untrue, heldOut, date } = RECORDED;
  return (
    <section className="strip" aria-label="Recorded accuracy">
      <div>
        <span className="strip__n">
          {untrue.groundcheck} of {untrue.of}
        </span>
        <span className="strip__t">untrue claims marked Verified. The AI alone: {untrue.aiAlone}.</span>
      </div>
      <div>
        <span className="strip__n">
          {heldOut.right} of {heldOut.of}
        </span>
        <span className="strip__t">right on claims it was never tuned on. The misses are listed.</span>
      </div>
      <button className="button button--secondary" onClick={onOpen}>
        See the tests
      </button>
      <p className="strip__note">Measured on our demo project, {date}.</p>
    </section>
  );
}

/** One square per untrue claim; a filled one was wrongly marked Verified. */
function Squares({ name, wrong, of, ours }) {
  return (
    <div className="squares">
      <div className="squares__head">
        <span>{name}</span>
        <strong className={wrong ? 'is-bad' : 'is-good'}>
          {wrong} of {of} marked Verified
        </strong>
      </div>
      <div className="squares__grid" role="img" aria-label={`${name}: ${wrong} of ${of} untrue claims marked Verified`}>
        {Array.from({ length: of }, (_, i) => (
          <span key={i} className={i < wrong ? 'is-wrong' : ours ? 'is-ours' : ''} />
        ))}
      </div>
    </div>
  );
}

/** The Accuracy tab's opening: the one mistake that matters, then the rest. */
export function AccuracyBoard() {
  const { untrue, documents, heldOut, heldOutDocuments, liveSite, date } = RECORDED;
  return (
    <section className="panel glow-violet board" aria-labelledby="board-title">
      <h1 className="display" id="board-title">
        One untrue claim in 62 got through. Here it is.
      </h1>
      <p className="muted board__sub">
        {untrue.of} untrue claims about documents, judged twice: by the AI alone, and by the same AI with Groundcheck’s
        checks around it. The one that got through: “Kevin Campbell owned rollback for checkout v1”. Kevin owns it for v2, and
        both checkers mixed up the versions.
      </p>
      <Squares name="The AI alone" wrong={untrue.aiAlone} of={untrue.of} />
      <Squares name="Groundcheck" wrong={untrue.groundcheck} of={untrue.of} ours />
      <dl className="board__facts">
        <div>
          <dt>Claims never used for tuning</dt>
          <dd>
            {heldOut.right} / {heldOut.of}
          </dd>
        </div>
        <div>
          <dt>Test built from the live site</dt>
          <dd>
            {liveSite.right} / {liveSite.of}
          </dd>
        </div>
        <div>
          <dt>All document claims</dt>
          <dd>
            {documents.groundcheck} / {documents.of} <span>AI alone {documents.aiAlone}</span>
          </dd>
        </div>
      </dl>
      <p className="board__note">
        Groundcheck is not more accurate than the AI alone: on document claims it was never tuned on, it got{' '}
        {heldOutDocuments.groundcheck} of {heldOutDocuments.of} and the AI alone {heldOutDocuments.aiAlone}. Most of its misses
        were a cautious “Not recorded” or the wrong kind of “no”, and every verdict comes with the record behind it. One of
        the AI’s three mistakes is debatable. “Untrue” here includes claims that are disputed or not recorded. We wrote these claims ourselves, about our demo project, on a
        small scale. Recorded {date}; run them again below.
      </p>
    </section>
  );
}
