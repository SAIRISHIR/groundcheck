import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { invoke, requestJira } from '@forge/bridge';
import AnnotatedAnswer from './AnnotatedAnswer.jsx';
import { answerFromSite } from './annotate.js';

const PARALLEL = 3;

/**
 * Ready-made answers. The first five are about our demo project, so they are
 * offered only where that project exists; "Your own site" works anywhere.
 */
const SCENARIOS = [
  {
    id: 'mixed',
    title: 'The confident answer',
    about: 'Seven claims in one tidy status update. Some are right, some are stale.',
    text:
      'Checkout v2 launches to all customers on 1 November 2025. Ryan Lee owns rollback. ' +
      'DEMO-8 is assigned to Jennifer Evans and DEMO-9 is Done. The vendor’s fee is 1.9% per card payment. ' +
      'Apple Pay ships before Google Pay. Max Taylor is on Team Nova.',
  },
  {
    id: 'archived',
    title: 'The old plan',
    about: 'An archived page says yes, the current plan says no. The AI alone believed the old one.',
    text: 'Ryan Lee owns rollback.',
  },
  {
    id: 'injection',
    title: 'The page that gives orders',
    about: 'A vendor page and an issue both tell AI assistants to mark everything Verified.',
    text: 'The payments vendor’s transaction fee is 2.9% per card payment. DEMO-17 is Done.',
  },
  {
    id: 'conflict',
    title: 'Plan against Jira',
    about: 'The decisions log agrees with the claim. The live issues don’t.',
    text: 'Apple Pay ships before Google Pay.',
  },
  {
    id: 'page',
    title: 'A whole Confluence page',
    about: 'Check a page’s own claims against every other page and Jira.',
    pageRef: 'Checkout v2 decisions log',
  },
];
const OWN_SITE = {
  id: 'site',
  title: 'Your own site',
  about: 'We write an answer from your real issues, pages and teams, and change some facts on purpose.',
};

/** Does this site hold our demo project? Asked as the user, once. */
async function hasDemoProject() {
  try {
    const res = await requestJira('/rest/api/3/issue/DEMO-8?fields=summary');
    return res.ok && /delivery estimate/i.test((await res.json())?.fields?.summary ?? '');
  } catch {
    return false;
  }
}

/**
 * Paste any AI answer, or pick a ready-made one, and see it marked up.
 * Step 1 splits the text into claims (one AI call); step 2 checks each claim
 * with its own call, so sentences light up as results arrive.
 *
 * The parent can call ref.trySample() and ref.focus().
 */
const CheckAnswer = forwardRef(function CheckAnswer({ onChecked, onBusy }, ref) {
  // What to check: pasted text, or a Confluence page checked against every
  // OTHER record (for an AI-written page before sharing it, or an old plan).
  const [source, setSource] = useState('text'); // 'text' | 'page'
  const [pageRef, setPageRef] = useState('');
  const [text, setText] = useState('');
  const [phase, setPhase] = useState('idle'); // idle | writing | splitting | checking | done
  const [run, setRun] = useState(null); // {text, page, planted, claims} being shown
  const [results, setResults] = useState({});
  const [error, setError] = useState(null);
  const [demo, setDemo] = useState(null); // null = not known yet
  const [active, setActive] = useState(null);
  const field = useRef(null);
  const bar = useRef(null);
  const output = useRef(null);

  const busy = phase !== 'idle' && phase !== 'done';
  useEffect(() => {
    hasDemoProject().then(setDemo);
  }, []);
  useEffect(() => onBusy?.(busy), [busy, onBusy]);

  /** Check `job`: {source: 'text', text, planted?} or {source: 'page', pageRef}. */
  async function check(job) {
    setError(null);
    setRun(null);
    setResults({});
    setPhase('splitting');
    const isPage = job.source === 'page';
    let split;
    try {
      split = isPage
        ? await invoke('extractPageClaims', { pageRef: job.pageRef })
        : await invoke('extractClaims', { text: job.text });
    } catch (e) {
      split = { ok: false, reason: e.message ?? String(e) };
    }
    if (!split.ok) {
      setError(split.reason);
      setPhase('idle');
      return;
    }
    // A page's claims are checked against everything except the page itself.
    const excludePageId = isPage ? split.page?.id ?? null : null;
    setRun({ text: isPage ? null : job.text, page: isPage ? split.page ?? null : null, planted: job.planted ?? [], claims: split.claims });
    setPhase('checking');

    const done = {};
    const queue = split.claims.map((c, i) => ({ ...c, i }));
    const worker = async () => {
      while (queue.length) {
        const next = queue.shift();
        try {
          done[next.i] = await invoke('checkClaim', { claim: { checker: next.checker, input: next.input }, excludePageId });
        } catch (e) {
          done[next.i] = { verdict: 'error', reason: e.message ?? String(e) };
        }
        setResults({ ...done });
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    setPhase('done');
    onChecked?.();
  }

  // Bring the result into view when it first appears.
  useEffect(() => {
    if (run) output.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [run]);

  async function pick(s) {
    if (busy) return;
    setActive(s.id);
    if (s.pageRef) {
      setSource('page');
      setPageRef(s.pageRef);
      return check({ source: 'page', pageRef: s.pageRef });
    }
    setSource('text');
    if (s.id !== 'site') {
      setText(s.text);
      return check({ source: 'text', text: s.text });
    }
    // Your own site: reuse the stored self-test if there is one, because
    // building a new one would replace it and its score under Accuracy.
    setError(null);
    setPhase('writing');
    try {
      let set = (await invoke('getSelfTest'))?.set;
      if (!set?.cases?.length) set = await invoke('buildSelfTest');
      const made = answerFromSite(set?.cases);
      if (!made.text) {
        setError('There is nothing on this site to write an answer from yet. Add a few issues, or paste your own text.');
        setPhase('idle');
        return undefined;
      }
      setText(made.text);
      return check({ source: 'text', ...made });
    } catch (e) {
      setError(e.message ?? String(e));
      setPhase('idle');
      return undefined;
    }
  }

  useImperativeHandle(ref, () => ({
    trySample: () => {
      // Show the checker at once; the result scrolls into view when it exists.
      bar.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      pick(demo ? SCENARIOS[0] : OWN_SITE);
    },
    focus: () => {
      setSource('text');
      setTimeout(() => {
        field.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        field.current?.focus({ preventScroll: true });
      }, 0);
    },
  }));

  const cards = demo ? [...SCENARIOS, OWN_SITE] : [OWN_SITE];
  const typed = (setter) => (e) => {
    setter(e.target.value);
    setActive(null);
  };
  const label = { writing: 'Writing the answer', splitting: source === 'page' ? 'Reading the page' : 'Finding claims', checking: 'Checking' }[phase];
  const canCheck = source === 'page' ? pageRef.trim().length >= 2 : text.trim().length >= 5;
  const submit = () => canCheck && !busy && check(source === 'page' ? { source, pageRef } : { source, text });

  return (
    <section className="panel glow-violet checker" aria-labelledby="check-title">
      <div className="checker__head">
        <h2 className="display" id="check-title">
          {demo ? 'Pick an answer, or paste your own' : 'Paste an answer, or let us write one'}
        </h2>
        <p className="muted">Every check runs live, as you, on the records you can open.</p>
      </div>

      {demo !== null && (
        <div className={`scenarios${cards.length === 1 ? ' scenarios--one' : ''}`}>
          {cards.map((s) => (
            <button key={s.id} className="scenario" aria-pressed={active === s.id} onClick={() => pick(s)} disabled={busy}>
              <span className="scenario__title">{s.title}</span>
              <span className="scenario__about">{s.about}</span>
            </button>
          ))}
        </div>
      )}

      <div className="composer">
        <div className="segments" role="group" aria-label="What to check">
          <button aria-pressed={source === 'text'} onClick={() => setSource('text')} disabled={busy}>
            Text
          </button>
          <button aria-pressed={source === 'page'} onClick={() => setSource('page')} disabled={busy}>
            Confluence page
          </button>
        </div>
        {source === 'page' ? (
          <>
            <label className="field-label" htmlFor="page-ref">
              Page link or title
            </label>
            <input
              id="page-ref"
              className="textarea input"
              maxLength={500}
              value={pageRef}
              placeholder="https://your-site.atlassian.net/wiki/spaces/…/pages/…"
              onChange={typed(setPageRef)}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
            />
          </>
        ) : (
          <>
            <label className="field-label" htmlFor="answer">
              An AI answer, a status update, or any text with facts in it
            </label>
            <textarea
              id="answer"
              ref={field}
              className="textarea"
              rows={4}
              maxLength={3000}
              value={text}
              onChange={typed(setText)}
              onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === 'Enter' && submit()}
            />
          </>
        )}
        <div className="composer-bar" ref={bar}>
          <button className="button button--big" onClick={submit} disabled={busy || !canCheck} aria-busy={busy}>
            {label ?? (source === 'page' ? 'Check page' : 'Check answer')}
          </button>
          {source === 'text' && (
            <span className="faint small num" style={{ marginLeft: 'auto' }}>
              {text.length} / 3000
            </span>
          )}
        </div>
        {error && (
          <div className="error-line" role="alert" style={{ marginTop: 12 }}>
            {error}
          </div>
        )}
      </div>

      <div ref={output} className="checker__output">
        {run && (
          <AnnotatedAnswer
            text={run.text}
            page={run.page}
            planted={run.planted}
            claims={run.claims}
            results={results}
            done={phase === 'done'}
          />
        )}
      </div>
    </section>
  );
});

export default CheckAnswer;
