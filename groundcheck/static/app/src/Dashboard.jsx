import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { invoke } from '@forge/bridge';
import {
  CHECKERS,
  Evidence,
  Mark,
  Ms,
  Pill,
  RefreshIcon,
  Skel,
  Swatch,
  VERDICTS,
  VERDICT_ORDER,
  evidenceSummary,
  openLink,
  pct,
  shortTime,
  timeAgo,
} from './ui.jsx';
import { Composition, DailyVerdicts } from './charts.jsx';
import Eval from './Eval.jsx';
import CheckAnswer from './CheckAnswer.jsx';
import { AccuracyBoard, HowItWorks, ProofStrip } from './Proof.jsx';
import PlansVsReality from './PlansVsReality.jsx';
import { FlowPane, TapePane, useLive } from './LiveHero.jsx';
import { CountUp, useNow } from './motion.jsx';

/**
 * Groundcheck's Jira page: a terminal with four numbered screens.
 *
 *  - Check: the command line, the menu, the marked-up answer and the live tape.
 *  - Your site: how often checked claims are wrong, and which plans are stale.
 *  - Receipts: the current user's own past checks.
 *  - Accuracy: the recorded results, and the tests to run them again.
 *
 * Site-wide blocks are counts only. The receipts are the current user's own,
 * because a receipt can quote a page only its author may read.
 */
const TABS = [
  ['check', 'Check'],
  ['site', 'Your site'],
  ['receipts', 'Receipts'],
  ['accuracy', 'Accuracy'],
];

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  // useLive puts its "poll now" function here, so a finished check shows up
  // in the live view at once instead of at the next poll.
  const refreshLive = useRef(null);
  const [tab, setTab] = useState('check');
  const open = (key) => {
    setTab(key);
    window.scrollTo(0, 0);
  };

  // `quiet` reloads (new live activity) keep the refresh button still.
  const load = useCallback((quiet = false) => {
    if (quiet !== true) setLoading(true);
    setError(null);
    // The dashboard and the source probes load independently: a slow source
    // must not hold back the numbers.
    invoke('getDashboard')
      .then(setData)
      .catch((e) => setError(e.message ?? String(e)))
      .finally(() => setLoading(false));
    invoke('getSystemStatus')
      .then(setStatus)
      .catch(() => setStatus({ failed: true }));
  }, []);

  useEffect(() => load(), [load]);
  const reloadQuietly = useCallback(() => load(true), [load]);
  const afterCheck = useCallback(() => {
    load(true);
    refreshLive.current?.();
  }, [load]);

  const live = useLive(reloadQuietly, refreshLive);

  const totals = useMemo(() => {
    const t = Object.fromEntries(VERDICT_ORDER.map((v) => [v, 0]));
    for (const c of data?.counts ?? []) if (c.verdict in t) t[c.verdict] += c.count;
    return t;
  }, [data]);
  const checked = VERDICT_ORDER.reduce((s, v) => s + totals[v], 0);
  const wrong = totals.contradicted + totals.conflict;

  const failed = error && (
    <section className="panel panel__body glow-rose">
      <div className="error-line">
        Couldn’t load the ledger: {error}.{' '}
        <button className="text-button" onClick={() => load()}>
          Retry
        </button>
      </div>
    </section>
  );

  return (
    <div className="term">
      <TermBar status={status} onRefresh={() => load()} loading={loading} at={data?.at} tab={tab} onTab={open} />

      {/* Kept mounted while hidden, so a running check and its result survive a look at another tab. */}
      <main className="canvas" hidden={tab !== 'check'}>
        <CheckAnswer
          onChecked={afterCheck}
          onScreen={(n) => {
            const screen = TABS[Number(n) - 1];
            if (screen) open(screen[0]);
            return Boolean(screen);
          }}
          monitor={<Monitor data={data} totals={totals} checked={checked} />}
          tape={<TapePane live={live} />}
        />
        <div className="lower">
          <FlowPane live={live} finding={data ? finding(totals, checked, data.sources) : <Skel w={360} h={14} />} />
          <div className="lower__side">
            <HowItWorks />
            <ProofStrip onOpen={() => open('accuracy')} />
          </div>
        </div>
      </main>

      {tab === 'site' && (
        <main className="canvas">
          <PageTitle title="How often are the answers wrong?">
            Every claim checked on this site in the last 30 days. Counts only: nobody sees what others typed.
          </PageTitle>
          {failed || (
            <>
              <Lead data={data} totals={totals} checked={checked} wrong={wrong} />
              <PlansVsReality reloadKey={data?.at} />
              <div className="grid">
                <section className="panel span-8 stretch" aria-labelledby="daily-title">
                  <div className="panel__head">
                    <h2 className="panel__title" id="daily-title">
                      Verdicts per day
                    </h2>
                    <Legend />
                    <span className="panel__meta">Last 14 days</span>
                  </div>
                  <div className="panel__body">
                    {data ? <DailyVerdicts days={data.timeline} /> : <Skel w="100%" h={190} />}
                  </div>
                </section>
                <Sources data={data} />
              </div>
            </>
          )}
        </main>
      )}

      {tab === 'receipts' && (
        <main className="canvas">
          <PageTitle title="Everything you’ve checked">
            Each check leaves a receipt with its evidence. Only you can see yours.
          </PageTitle>
          {failed || <Receipts data={data} />}
        </main>
      )}

      {tab === 'accuracy' && (
        <main className="canvas">
          <AccuracyBoard />
          <Eval />
        </main>
      )}
    </div>
  );
}

const PageTitle = ({ title, children }) => (
  <div className="page-title">
    <h1>{title}</h1>
    <p>{children}</p>
  </div>
);

/** The strip under the command line: the site's last 30 days, one cell per verdict. */
function Monitor({ data, totals, checked }) {
  return (
    <dl className="monitor" aria-label="Last 30 days, whole site">
      <div>
        <dt>30 days</dt>
        <dd>{data ? <CountUp value={checked} /> : <Skel w={24} />} <span>checked</span></dd>
      </div>
      {['verified', 'contradicted', 'conflict', 'not_recorded'].map((v) => (
        <div key={v}>
          <dt>{VERDICTS[v].label}</dt>
          <dd style={{ color: `var(--${VERDICTS[v].tone}-ink)` }}>
            {data ? <CountUp value={totals[v]} /> : <Skel w={24} />} <span>{data ? pct(totals[v], checked) : ''}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Local time, to the second. */
function Clock() {
  const now = useNow(1000);
  return <span className="clock">{new Date(now).toLocaleTimeString([], { hour12: false })}</span>;
}

/** The screen's finding, in one sentence built from the same numbers as the lead. */
function finding(totals, checked, sources) {
  if (checked === 0) return 'No claims checked in the last 30 days. Check an answer and it shows up here.';
  const wrong = totals.contradicted + totals.conflict;
  const worst = [...(sources ?? [])].sort((a, b) => b.wrong - a.wrong)[0];
  const where = worst && worst.wrong > 0 ? `, most often in ${CHECKERS[worst.checker] ?? worst.checker} claims` : '';
  return `${wrong} of ${checked} claims checked in the last 30 days were wrong or disputed${where}.`;
}

// ---------------------------------------------------------------------------

function TermBar({ status, onRefresh, loading, at, tab, onTab }) {
  const items = [
    ['jira', 'Jira'],
    ['confluence', 'Confluence'],
    ['graph', 'Teamwork Graph'],
    ['ai', 'AI judge'],
  ];
  return (
    <header className="term-bar">
      <div className="brand">
        <Mark />
        <span className="brand__name">Groundcheck</span>
      </div>
      <nav className="tabs" aria-label="Groundcheck">
        {TABS.map(([key, label], i) => (
          <button key={key} aria-current={tab === key ? 'page' : undefined} onClick={() => onTab(key)}>
            <span className="tabs__n">{i + 1}</span> {label}
          </button>
        ))}
      </nav>
      <ul className="sources" aria-label="Sources">
        {items.map(([key, label]) => {
          const s = status?.[key];
          const up = status && !status.failed && s?.ok;
          return (
            <li key={key}>
              <span className={`dot${!status ? '' : up ? ' dot--ok' : ' dot--down'}`} aria-hidden="true" />
              {label} <span className="faint">{s ? up ? <Ms value={s.ms} /> : 'down' : ''}</span>
            </li>
          );
        })}
      </ul>
      {/* The same four sources as one line, where the bar is too narrow for them. */}
      <details className="status">
        <summary>
          <span className={`dot${!status ? '' : allUp(status) ? ' dot--ok' : ' dot--down'}`} aria-hidden="true" />
          <span className="status__text">
            {!status ? 'Checking sources' : allUp(status) ? 'All sources online' : `${downCount(status)} source(s) down`}
          </span>
        </summary>
        <ul className="status__list">
          {items.map(([key, label]) => {
            const s = status?.[key];
            const state = !status ? '' : status.failed || !s?.ok ? ' dot--down' : ' dot--ok';
            return (
              <li key={key}>
                <span className={`dot${state}`} aria-hidden="true" />
                {key === 'ai' && s?.detail ? modelName(s.detail) : label}
                <span className="faint">{s ? <Ms value={s.ms} /> : <Skel w={36} h={10} />}</span>
              </li>
            );
          })}
          <li className="faint">{at ? `Updated ${shortTime(at)}` : ''}</li>
        </ul>
      </details>
      <Clock />
      <button className="icon-button" onClick={onRefresh} aria-label="Refresh" aria-busy={loading} title="Refresh">
        <RefreshIcon />
      </button>
    </header>
  );
}

const SOURCE_KEYS = ['jira', 'confluence', 'graph', 'ai'];
const downCount = (status) => (status.failed ? SOURCE_KEYS.length : SOURCE_KEYS.filter((k) => !status[k]?.ok).length);
const allUp = (status) => downCount(status) === 0;

/** "claude-haiku-4-5-20251001" -> "AI judge · Haiku 4.5". */
function modelName(id) {
  const m = /claude-(\w+)-(\d+)-(\d+)/.exec(id ?? '');
  return m ? `AI judge · ${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2]}.${m[3]}` : 'AI judge';
}

function Legend() {
  return (
    <span className="legend">
      {['verified', 'contradicted', 'conflict', 'not_recorded'].map((v) => (
        <span className="legend__item" key={v}>
          <Swatch verdict={v} />
          {VERDICTS[v].label}
        </span>
      ))}
    </span>
  );
}

// ---------------------------------------------------------------------------

function Lead({ data, totals, checked, wrong }) {
  const cells = [
    { key: 'verified' },
    { key: 'contradicted' },
    { key: 'conflict' },
    { key: 'not_recorded' },
  ];
  return (
    <section className="panel lead" aria-label="Last 30 days, whole site">
      <div className="lead__answer">
        <div className="lead__label">Wrong or disputed</div>
        <div className="lead__figure lead__figure--accent">
          {data ? (
            checked > 0 ? <CountUp value={(100 * wrong) / checked} format={(n) => `${n.toFixed(1)}%`} /> : pct(wrong, checked)
          ) : (
            <Skel w={140} h={34} />
          )}
        </div>
        <div className="lead__sub">
          {data ? (
            <>
              <span className="num">{wrong}</span> of <span className="num">{checked}</span> claims · last 30 days
            </>
          ) : (
            <Skel w={180} />
          )}
        </div>
      </div>
      <div className="lead__strip">
        <div className="kpis">
          <div className="kpi">
            <div className="kpi__label">Claims checked</div>
            <div className="kpi__value">{data ? <CountUp value={checked} /> : <Skel w={40} h={20} />}</div>
            <div className="kpi__sub kpi__sub--text">whole site</div>
          </div>
          {cells.map(({ key }) => (
            <div className="kpi" key={key}>
              <div className="kpi__label">
                <Swatch verdict={key} />
                {VERDICTS[key].label}
              </div>
              <div className="kpi__value">{data ? <CountUp value={totals[key]} /> : <Skel w={40} h={20} />}</div>
              <div className="kpi__sub">{data ? pct(totals[key], checked) : ''}</div>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 'auto' }}>{data ? <Composition totals={totals} /> : null}</div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------

function Sources({ data }) {
  // Every checker gets a row, with honest zeros when it has not run.
  const rows = Object.keys(CHECKERS).map(
    (checker) => data?.sources?.find((s) => s.checker === checker) ?? { checker, total: 0, wrong: 0, avgMs: null }
  );
  const usage = data?.usage;
  return (
    <section className="panel span-4 stretch" aria-labelledby="sources-title" style={{ display: 'flex', flexDirection: 'column' }}>
      <div className="panel__head">
        <h2 className="panel__title" id="sources-title">
          Sources
        </h2>
        <span className="panel__meta">Last 30 days</span>
      </div>
      <div style={{ paddingTop: 6 }}>
        <table className="table">
          <thead>
            <tr>
              <th>Checker</th>
              <th className="r">Checks</th>
              <th className="r">Caught</th>
              <th className="r">Avg time</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.checker}>
                <td>{CHECKERS[r.checker]}</td>
                <td className="r num">{data ? r.total : <Skel w={20} />}</td>
                <td className="r num">{data ? r.wrong : <Skel w={20} />}</td>
                <td className="r">{data ? <Ms value={r.avgMs} /> : <Skel w={40} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="panel__body" style={{ marginTop: 'auto' }}>
        <div className="meter" aria-label="AI judge calls today">
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span className="muted">AI judge calls today</span>
            <span className="num">{usage ? `${usage.used} / ${usage.cap}` : <Skel w={50} />}</span>
          </div>
          <div className="meter__track">
            <div className="meter__fill" style={{ width: usage ? `${Math.min(100, (100 * usage.used) / usage.cap)}%` : 0 }} />
          </div>
          <div className="meter__ends">
            <span className="num">0</span>
            <span>
              Daily cap <span className="num">{usage?.cap ?? ''}</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------

const FILTERS = {
  all: { label: 'All', test: () => true },
  wrong: { label: 'Wrong or disputed', test: (r) => r.verdict === 'contradicted' || r.verdict === 'conflict' },
  verified: { label: 'Verified', test: (r) => r.verdict === 'verified' },
  open: { label: 'Not recorded', test: (r) => r.verdict === 'not_recorded' || r.verdict === 'not_checked' },
};
const CAP = 8;

function Receipts({ data }) {
  const [filter, setFilter] = useState('all');
  const [openId, setOpenId] = useState(null);
  const [showAll, setShowAll] = useState(false);

  const mine = data?.mine ?? [];
  const visible = mine.filter(FILTERS[filter].test);
  const rows = showAll ? visible : visible.slice(0, CAP);
  const tape = [...mine].reverse(); // oldest on the left, newest on the right

  const toggle = (id) => setOpenId((cur) => (cur === id ? null : id));
  const openFromTape = (r) => {
    setFilter('all');
    const index = mine.findIndex((m) => m.id === r.id);
    if (index >= CAP) setShowAll(true);
    setOpenId(r.id);
  };

  return (
    <section className="panel" aria-labelledby="receipts-title">
      <div className="panel__head">
        <h2 className="panel__title" id="receipts-title">
          Your receipts
        </h2>
        <div className="segments" role="group" aria-label="Filter receipts">
          {Object.entries(FILTERS).map(([key, f]) => (
            <button
              key={key}
              aria-pressed={filter === key}
              onClick={() => {
                setFilter(key);
                setShowAll(false);
              }}
            >
              {f.label} <span className="num">{mine.filter(f.test).length}</span>
            </button>
          ))}
        </div>
        <span className="panel__meta">Private to you · kept {data?.retentionDays ?? 90} days</span>
      </div>

      <div className="panel__body" style={{ paddingBottom: 6 }}>
        {data && mine.length > 0 ? (
          <div className="tape" role="group" aria-label="Your checks in order, newest on the right">
            {tape.map((r) => {
              const mark = VERDICTS[r.verdict]?.mark;
              return (
                <button
                  key={r.id}
                  className={`tape__mark${mark ? '' : ' tape__mark--outline'}${openId === r.id ? ' is-active' : ''}`}
                  style={{ background: mark ?? undefined }}
                  title={`${VERDICTS[r.verdict]?.label ?? r.verdict}: ${r.claim}`}
                  aria-label={`${VERDICTS[r.verdict]?.label ?? r.verdict}: ${r.claim}`}
                  onClick={() => openFromTape(r)}
                />
              );
            })}
          </div>
        ) : null}
      </div>

      {!data ? (
        <div className="panel__body">
          {[0, 1, 2].map((i) => (
            <div key={i} style={{ height: 42, display: 'flex', alignItems: 'center', gap: 16 }}>
              <Skel w={40} />
              <Skel w={90} h={20} />
              <Skel w="40%" />
            </div>
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="panel__body">
          <div className="empty">
            {mine.length === 0
              ? 'You haven’t checked anything yet. Paste an AI answer under Check, or give it to the Groundcheck agent in Rovo.'
              : 'No receipts match this filter.'}
          </div>
        </div>
      ) : (
        <>
          <table className="table table--stack">
            <thead>
              <tr>
                <th>When</th>
                <th>Verdict</th>
                <th>Claim</th>
                <th className="hide-phone">Checked in</th>
                <th className="hide-phone">Evidence</th>
                <th className="r">Took</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <ReceiptRow key={r.id} r={r} open={openId === r.id} onToggle={() => toggle(r.id)} />
              ))}
            </tbody>
          </table>
          {visible.length > CAP && (
            <div className="panel__foot">
              <span className="num">
                {rows.length} of {visible.length}
              </span>
              <button className="text-button" onClick={() => setShowAll((v) => !v)}>
                {showAll ? 'Show fewer' : `Show all ${visible.length}`}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function ReceiptRow({ r, open, onToggle }) {
  const summary = evidenceSummary(r.evidence);
  return (
    <>
      <tr
        className={`is-clickable${open ? ' is-open' : ''}`}
        onClick={onToggle}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onToggle())}
        tabIndex={0}
        aria-expanded={open}
      >
        <td className="num faint" title={timeAgo(r.createdAt)}>
          {shortTime(r.createdAt)}
        </td>
        <td>
          <Pill verdict={r.verdict} />
        </td>
        <td className="claim">
          <span className="claim__text" title={r.claim}>
            {r.claim}
          </span>
        </td>
        <td className="hide-phone muted nowrap">{CHECKERS[r.checker] ?? r.checker}</td>
        <td className="hide-phone muted" style={{ maxWidth: 0, width: '22%' }}>
          <span className="claim__text">{summary ?? <span className="dash">—</span>}</span>
        </td>
        <td className="r">
          <Ms value={r.latencyMs} />
        </td>
      </tr>
      {open && (
        <tr className="detail">
          <td colSpan={6}>
            <Evidence evidence={r.evidence} />
            {r.issueKey && (
              <p className="reason small">
                Asked about{' '}
                <a className="mono" href={`/browse/${r.issueKey}`} onClick={(e) => openLink(e, `/browse/${r.issueKey}`)}>
                  {r.issueKey}
                </a>{' '}
                · {timeAgo(r.createdAt)} · {CHECKERS[r.checker] ?? r.checker}
              </p>
            )}
          </td>
        </tr>
      )}
    </>
  );
}
