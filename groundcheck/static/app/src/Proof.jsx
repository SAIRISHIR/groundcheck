import React from 'react';
import { RECORDED } from './results.js';

/** How a verdict is made: three steps, in order, because the order is the point. */
export function HowItWorks() {
  return (
    <section className="panel" aria-labelledby="how-title">
      <div className="panel__head">
        <h2 className="panel__title" id="how-title">
          How a verdict is made
        </h2>
      </div>
      <p className="how__lead">The AI finds the quote. Code decides the verdict.</p>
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

/** The recorded numbers, small, for the first screen. */
export function ProofStrip({ onOpen }) {
  const { untrue, heldOut, date } = RECORDED;
  return (
    <section className="panel" aria-labelledby="strip-title">
      <div className="panel__head">
        <h2 className="panel__title" id="strip-title">
          Recorded accuracy
        </h2>
        <button className="text-button panel__meta" onClick={onOpen}>
          See the tests
        </button>
      </div>
      <dl className="strip">
        <div>
          <dt>Untrue claims marked Verified</dt>
          <dd>
            {untrue.groundcheck} of {untrue.of}
          </dd>
        </div>
        <div>
          <dt>The same, by the AI alone</dt>
          <dd className="is-bad">
            {untrue.aiAlone} of {untrue.of}
          </dd>
        </div>
        <div>
          <dt>Right on claims never used for tuning</dt>
          <dd>
            {heldOut.right} of {heldOut.of}
          </dd>
        </div>
      </dl>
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
    <section className="panel board" aria-label="Recorded results">
      <div className="panel__head">
        <h2 className="panel__title">Recorded results</h2>
        <span className="panel__meta">{date}</span>
      </div>
      <div className="board__body">
      <h1 className="display" id="board-title">
        In these tests, it never called an untrue claim true.
      </h1>
      <p className="muted board__sub">
        {untrue.of} untrue claims about documents, judged twice: by the AI alone, and by the same AI with Groundcheck’s
        checks around it.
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
        On document claims it was never tuned on, Groundcheck and the AI alone tie at {heldOutDocuments.groundcheck} of{' '}
        {heldOutDocuments.of}. The difference is the kind of mistake: Groundcheck’s misses were “Not recorded” or the wrong
        kind of “no”. One of the AI’s two mistakes is debatable. We wrote these claims ourselves, about our demo project, on a
        small scale. Recorded {date}; run them again below.
      </p>
      </div>
    </section>
  );
}
