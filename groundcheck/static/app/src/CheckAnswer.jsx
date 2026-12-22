import React, { useEffect, useRef, useState } from 'react';
import { invoke, requestJira } from '@forge/bridge';
import AnnotatedAnswer from './AnnotatedAnswer.jsx';
import { answerFromSite } from './annotate.js';
import { Pill, Skel } from './ui.jsx';
import { RECORDED } from './results.js';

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

const FIRST_CODE = 11; // menu numbers start here; 1 to 4 are the four screens

/**
 * The check desk: a command line, the numbered menu, and the marked-up answer.
 *
 * The command line takes an AI answer, or a number from the menu followed by
 * Enter. Step 1 splits the text into claims (one AI call); step 2 checks each
 * claim with its own call, so sentences light up as results arrive.
 *
 * @param {(n: string) => boolean} props.onScreen open screen 1 to 4 by number;
 *   returns false when there is no such screen
 * @param {React.ReactNode} props.monitor the strip under the command line
 * @param {React.ReactNode} props.tape the pane on the right
 */
export default function CheckAnswer({ onChecked, onScreen, monitor, tape }) {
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
  const output = useRef(null);
  const line = useRef(null);

  const busy = phase !== 'idle' && phase !== 'done';
  useEffect(() => {
    hasDemoProject().then(setDemo);
  }, []);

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

  // Where the panes are stacked, bring the result into view when it starts.
  useEffect(() => {
    if (run && window.innerWidth < 1100) output.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [run]);

  // After a menu item, the line holds that item's text. Select it, so the next
  // command can be typed straight over it.
  useEffect(() => {
    if (phase === 'done' && active && document.activeElement === line.current) line.current.select();
  }, [phase, active]);
  const onFocus = (e) => active && e.target.select();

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

  const menu = demo === null ? [] : (demo ? [...SCENARIOS, OWN_SITE] : [OWN_SITE]).map((s, i) => ({ ...s, code: FIRST_CODE + i }));
  const typed = (setter) => (e) => {
    setter(e.target.value);
    setActive(null);
  };
  const label = { writing: 'Writing the answer', splitting: source === 'page' ? 'Reading the page' : 'Finding claims', checking: 'Checking' }[phase];
  const code = source === 'text' && /^\d{1,2}$/.test(text.trim()) ? text.trim() : null;
  const canCheck = code || (source === 'page' ? pageRef.trim().length >= 2 : text.trim().length >= 5);

  function submit() {
    if (!canCheck || busy) return undefined;
    if (!code) return check(source === 'page' ? { source, pageRef } : { source, text });
    const choice = menu.find((s) => String(s.code) === code);
    if (choice) return pick(choice);
    if (onScreen(code)) setText('');
    else setError(`There is no ${code} on the menu.`);
    return undefined;
  }
  // Enter runs the command, as on a terminal; Shift+Enter starts a new line.
  const onEnter = (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    submit();
  };

  return (
    <>
      <section className="cmd" aria-label="Command line">
        <div className="segments" role="group" aria-label="What to check">
          <button aria-pressed={source === 'text'} onClick={() => setSource('text')} disabled={busy}>
            Text
          </button>
          <button aria-pressed={source === 'page'} onClick={() => setSource('page')} disabled={busy}>
            Page
          </button>
        </div>
        <span className="cmd__prompt" aria-hidden="true">
          &gt;
        </span>
        {source === 'page' ? (
          <input
            className="cmd__field"
            aria-label="Confluence page link or title"
            maxLength={500}
            value={pageRef}
            placeholder="Confluence page link or title"
            onChange={typed(setPageRef)}
            onKeyDown={onEnter}
            onFocus={onFocus}
            ref={line}
          />
        ) : (
          <textarea
            className="cmd__field"
            aria-label="An AI answer to check, or a number from the menu"
            rows={1}
            maxLength={3000}
            value={text}
            placeholder="Paste an AI answer, or type a menu number"
            onChange={typed(setText)}
            onKeyDown={onEnter}
            onFocus={onFocus}
            ref={line}
          />
        )}
        <button className="button cmd__go" onClick={submit} disabled={busy || !canCheck} aria-busy={busy} aria-label={label ?? 'Check'}>
          {busy ? 'Wait' : 'Go'}
        </button>
      </section>
      {error && (
        <div className="error-line cmd__error" role="alert">
          {error}
        </div>
      )}

      {monitor}

      <div className="desk">
        <section className="panel desk__menu" aria-labelledby="menu-title">
          <div className="panel__head">
            <h2 className="panel__title" id="menu-title">
              Try an answer
            </h2>
          </div>
          {demo === null ? (
            <div className="panel__body">
              <Skel w="80%" />
            </div>
          ) : (
            <ol className="menu">
              {menu.map((s) => (
                <li key={s.id}>
                  <button className="menu__item" aria-pressed={active === s.id} onClick={() => pick(s)} disabled={busy}>
                    <span className="menu__code">{s.code}</span>
                    <span className="menu__title">{s.title}</span>
                    <span className="menu__about">{s.about}</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="panel desk__main" ref={output} aria-label="Result">
          {run ? (
            <AnnotatedAnswer
              text={run.text}
              page={run.page}
              planted={run.planted}
              claims={run.claims}
              results={results}
              done={phase === 'done'}
            />
          ) : busy ? (
            <div className="outcome outcome--pending" role="status">
              <p className="outcome__title">{label}</p>
              <div className="outcome__bar outcome__bar--open">
                <span />
              </div>
            </div>
          ) : (
            <Intro first={menu[0]} onTry={() => pick(menu[0])} />
          )}
        </section>

        {tape}
      </div>
    </>
  );
}

/**
 * What the main pane shows before the first check: the problem in one
 * sentence, and one real case of it.
 *
 * The case is eval claim D26, run on the demo site: the same model with the
 * same search results marked it Verified, Groundcheck marked it Contradicted.
 * It is labelled as a recording because it is about the demo project, not
 * about the site the reader is on.
 */
function Intro({ first, onTry }) {
  return (
    <>
      <div className="panel__head">
        <h2 className="panel__title">Start here</h2>
        <span className="panel__meta">Runs live, as you, on records you can open</span>
      </div>
      <div className="intro">
        <h1 className="intro__title">
          AI answers sound right.{' '}
          <br />
          One sentence is wrong. <em>Find it first.</em>
        </h1>
        <p className="intro__sub">
          Paste an AI answer about your work. Groundcheck checks every claim against Jira, Confluence and Teamwork Graph, and
          shows you the record that proves it.
        </p>
        <div className="intro__go">
          <button className="button button--big" onClick={onTry} disabled={!first}>
            Check a sample answer
          </button>
          {first && (
            <span className="faint">
              or type <kbd>{first.code}</kbd> and press <kbd>Enter</kbd>
            </span>
          )}
        </div>
        <table className="case">
          <caption>
            One real case: <mark className="mk mk--contradicted">Ryan Lee owns rollback.</mark>
          </caption>
          <tbody>
            <tr>
              <th scope="row">The AI alone</th>
              <td>
                <Pill verdict="verified" />
              </td>
              <td className="muted">It trusted last year’s plan, which is archived.</td>
            </tr>
            <tr>
              <th scope="row">Groundcheck</th>
              <td>
                <Pill verdict="contradicted" />
              </td>
              <td>
                “Kevin Campbell owns rollback.” <span className="faint">Checkout v2 rollout plan</span>
              </td>
            </tr>
          </tbody>
        </table>
        <p className="faint small">Same model, same pages. Recorded on our demo site, {RECORDED.date}.</p>
      </div>
    </>
  );
}
