import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { invoke } from '@forge/bridge';
import { CHECKERS, Mark, VERDICTS, timeAgo } from './ui.jsx';
import { CountUp, useNow, useReducedMotion } from './motion.jsx';

/**
 * The home screen's opening: Groundcheck working, live.
 *
 * Every check anyone runs on the site appears as a dot that flows from the
 * source it was checked against (Jira, Confluence, Teamwork Graph), through
 * Groundcheck, into its verdict, and the verdict's counter ticks up as it
 * lands. Beside it, the same checks as a running list.
 *
 * Where the data comes from: the getLiveFeed resolver, asked every few
 * seconds for what is new (Forge has no push to the browser that we rely on,
 * so this is polling; it pauses while the tab is hidden). Other people's
 * checks carry no claim text, and a page name only if you can read the page.
 * The dots are real checks: on first load the latest few are replayed, and
 * the list says so.
 */

const POLL_MS = 10000;
const MAX_EVENTS = 30;
const MAX_IN_FLIGHT = 8;
const LAUNCH_GAP_MS = 420;

// Drawing coordinates (viewBox 760 x 320).
const SOURCES = [
  { key: 'jira-exact', label: 'Jira', sub: 'Status, assignee, dates', y: 70 },
  { key: 'confluence-judge', label: 'Confluence', sub: 'Pages, checked with Jira', y: 160 },
  { key: 'teamwork-graph', label: 'Teamwork Graph', sub: 'People and teams', y: 250 },
];
const BINS = [
  { verdict: 'verified', y: 46 },
  { verdict: 'contradicted', y: 122 },
  { verdict: 'conflict', y: 198 },
  { verdict: 'not_recorded', y: 274 },
];
const CORE = { x: 380, y: 160, r: 50 };
const SRC_RIGHT = 182;
const BIN_LEFT = 582;
const inLane = (y) => `M${SRC_RIGHT} ${y} C ${SRC_RIGHT + 90} ${y}, ${CORE.x - CORE.r - 70} ${CORE.y}, ${CORE.x - CORE.r} ${CORE.y}`;
const outLane = (y) => `M${CORE.x + CORE.r} ${CORE.y} C ${CORE.x + CORE.r + 70} ${CORE.y}, ${BIN_LEFT - 90} ${y}, ${BIN_LEFT} ${y}`;

// ---------------------------------------------------------------------------
// Data: poll the live feed.
// ---------------------------------------------------------------------------

/**
 * @param {(fresh: Array, initial: boolean) => void} onNew called with events
 *   not seen before, newest first
 * @returns {{events: Array, counts: Array|null, status: string, at: string|null, refresh: () => void}}
 */
function useLiveFeed(onNew) {
  const [events, setEvents] = useState([]);
  const [counts, setCounts] = useState(null);
  const [status, setStatus] = useState('connecting'); // connecting | live | paused | error
  const [at, setAt] = useState(null);

  const seen = useRef(new Set());
  const next = useRef(null);
  const first = useRef(true);
  const timer = useRef(null);
  const busy = useRef(false);
  const onNewRef = useRef(onNew);
  onNewRef.current = onNew;

  const poll = useCallback(async () => {
    clearTimeout(timer.current);
    if (typeof document !== 'undefined' && document.hidden) {
      setStatus('paused');
      return; // the visibility listener polls again when the tab is back
    }
    if (busy.current) return;
    busy.current = true;
    try {
      const res = await invoke('getLiveFeed', { since: next.current });
      next.current = res.next;
      setCounts(res.counts ?? []);
      setAt(res.at);
      setStatus('live');
      const fresh = (res.events ?? []).filter((e) => !seen.current.has(e.id));
      fresh.forEach((e) => seen.current.add(e.id));
      if (fresh.length > 0) {
        setEvents((list) => [...fresh, ...list].slice(0, MAX_EVENTS));
        onNewRef.current?.(fresh, first.current);
      }
      first.current = false;
    } catch {
      setStatus('error');
    } finally {
      busy.current = false;
      timer.current = setTimeout(poll, POLL_MS);
    }
  }, []);

  useEffect(() => {
    poll();
    const onVisible = () => {
      if (!document.hidden) poll();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [poll]);

  return { events, counts, status, at, refresh: poll };
}

// ---------------------------------------------------------------------------
// The hero.
// ---------------------------------------------------------------------------

/**
 * @param {object} props
 * @param {React.ReactNode} props.finding one-sentence summary under the title
 * @param {() => void} props.onActivity new checks arrived (reload the rest)
 * @param {React.MutableRefObject} props.refreshRef set to a function that polls now
 */
export default function LiveHero({ finding, onActivity, refreshRef }) {
  const reduced = useReducedMotion();
  const [incoming, setIncoming] = useState([]);
  const [replayed, setReplayed] = useState(false);

  const live = useLiveFeed((fresh, initial) => {
    // Oldest first, so dots arrive in the order the checks happened.
    const batch = (initial ? fresh.slice(0, 6) : fresh).slice().reverse();
    if (!reduced) setIncoming((q) => [...q, ...batch].slice(-24));
    if (initial && batch.length > 0) setReplayed(true);
    if (!initial) onActivity?.();
  });

  useEffect(() => {
    if (refreshRef) refreshRef.current = live.refresh;
  }, [refreshRef, live.refresh]);

  // Site-wide totals per verdict, last 30 days.
  const totals = useMemo(() => {
    const t = { verified: 0, contradicted: 0, conflict: 0, not_recorded: 0 };
    for (const c of live.counts ?? []) if (c.verdict in t) t[c.verdict] += c.count;
    return t;
  }, [live.counts]);

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero__top">
        <LiveBadge status={live.status} at={live.at} />
      </div>
      <h1 className="hero__title" id="hero-title">
        Every AI answer, checked against <em>what’s really happening</em>.
      </h1>
      <p className="hero__sub">{finding}</p>
      <div className="hero__stage">
        <River incoming={incoming} totals={live.counts ? totals : null} reduced={reduced} />
        <Feed events={live.events} replayed={replayed} loading={live.counts === null && live.status !== 'error'} />
      </div>
    </section>
  );
}

function LiveBadge({ status, at }) {
  useNow(5000);
  const text = {
    connecting: 'Connecting to your site…',
    live: `Live · whole site${at ? ` · updated ${secondsAgo(at)}` : ''}`,
    paused: 'Paused while this tab is hidden',
    error: 'Reconnecting…',
  }[status];
  return (
    <span className={`live-badge live-badge--${status}`} role="status">
      <span className="live-badge__dot" aria-hidden="true" />
      {text}
    </span>
  );
}

function secondsAgo(iso) {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  return s < 5 ? 'just now' : s < 60 ? `${s} s ago` : timeAgo(iso);
}

// ---------------------------------------------------------------------------
// The river: sources -> Groundcheck -> verdicts, with real checks as dots.
// ---------------------------------------------------------------------------

function River({ incoming, totals, reduced }) {
  const inPaths = useRef({});
  const outPaths = useRef({});
  const queue = useRef([]);
  const launched = useRef(new Set());
  const [flights, setFlights] = useState([]); // dots in the air
  const flightsRef = useRef(flights);
  flightsRef.current = flights;
  const [flash, setFlash] = useState({}); // key -> counter, restarts a flash
  const [, setQueued] = useState(0); // re-render when the queue changes
  const bump = (key) => setFlash((f) => ({ ...f, [key]: (f[key] ?? 0) + 1 }));

  // New checks join the queue once each.
  useEffect(() => {
    let added = 0;
    for (const e of incoming) {
      if (launched.current.has(e.id)) continue;
      if (!inPaths.current[e.checker] || !(e.verdict in BIN_VERDICTS)) continue;
      launched.current.add(e.id);
      queue.current.push(e);
      added += 1;
    }
    if (added) setQueued((n) => n + added);
  }, [incoming]);

  // Launch one dot at a time, a beat apart, so a burst reads as a stream.
  useEffect(() => {
    if (reduced) return undefined;
    const id = setInterval(() => {
      if (flightsRef.current.length >= MAX_IN_FLIGHT || queue.current.length === 0) return;
      const e = queue.current.shift();
      bump(`src:${e.checker}`);
      setFlights((list) => [...list, e]);
    }, LAUNCH_GAP_MS);
    return () => clearInterval(id);
  }, [reduced]);

  const land = useCallback((e) => {
    setFlights((list) => list.filter((f) => f.id !== e.id));
    bump(`bin:${e.verdict}`);
  }, []);

  // A verdict's counter excludes dots still travelling (and still queued),
  // so it ticks up exactly when each dot lands.
  const pending = (verdict) =>
    flights.filter((f) => f.verdict === verdict).length + queue.current.filter((q) => q.verdict === verdict).length;

  return (
    <div className="river-wrap">
      <svg className="river" viewBox="0 0 760 320" role="img" aria-label="Live checks flowing from each source through Groundcheck into a verdict">
        <defs>
          <pattern id="river-dots" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" className="river__grid" />
          </pattern>
          {/* Light behind the boxes: a wide blur of a coloured copy of each box. */}
          <filter id="river-glow" x="-40%" y="-80%" width="180%" height="260%">
            <feGaussianBlur stdDeviation="12" />
          </filter>
          {/* Light around each moving dot: its own blur under the sharp dot. */}
          <filter id="dot-glow" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <rect x="0" y="0" width="760" height="320" fill="url(#river-dots)" />

        {/* Lanes: a quiet track with a slow dashed current on top. */}
        {SOURCES.map((s) => (
          <g key={s.key}>
            <path d={inLane(s.y)} className="lane" ref={(el) => (inPaths.current[s.key] = el)} />
            <path d={inLane(s.y)} className="lane-flow" />
          </g>
        ))}
        {BINS.map((b) => (
          <g key={b.verdict}>
            <path d={outLane(b.y)} className="lane" ref={(el) => (outPaths.current[b.verdict] = el)} />
            <path d={outLane(b.y)} className="lane-flow" style={{ stroke: VERDICTS[b.verdict].mark }} />
          </g>
        ))}

        {/* Sources. */}
        {SOURCES.map((s) => (
          <g key={s.key} className="node node--source" transform={`translate(18 ${s.y - 24})`}>
            <rect width="164" height="48" rx="6" className="node__halo node__halo--source" filter="url(#river-glow)" />
            <rect width="164" height="48" rx="6" className="node__box" />
            <text x="14" y="21" className="node__label">
              {s.label}
            </text>
            <text x="14" y="37" className="node__sub">
              {s.sub}
            </text>
            {flash[`src:${s.key}`] ? <rect key={flash[`src:${s.key}`]} width="164" height="48" rx="6" className="flash" /> : null}
          </g>
        ))}

        {/* Groundcheck in the middle: a slow scanning ring, a pulse per check. */}
        <g className="core">
          <circle cx={CORE.x} cy={CORE.y} r={CORE.r + 6} className="core__halo" filter="url(#river-glow)" />
          <circle cx={CORE.x} cy={CORE.y} r={CORE.r + 12} className="core__ring" />
          <circle cx={CORE.x} cy={CORE.y} r={CORE.r} className="core__disc" />
          <g transform={`translate(${CORE.x - 15} ${CORE.y - 26}) scale(1.5)`}>
            <MarkPaths />
          </g>
          <text x={CORE.x} y={CORE.y + 22} textAnchor="middle" className="core__label">
            Groundcheck
          </text>
          {Object.keys(flash)
            .filter((k) => k.startsWith('bin:'))
            .map((k) => (
              <circle key={`${k}${flash[k]}`} cx={CORE.x} cy={CORE.y} r={CORE.r} className="core__pulse" />
            ))}
        </g>

        {/* Verdicts, each with its live 30-day count. */}
        {BINS.map((b) => {
          const v = VERDICTS[b.verdict];
          const n = totals ? Math.max(0, totals[b.verdict] - pending(b.verdict)) : null;
          return (
            <g key={b.verdict} className="node bin" transform={`translate(${BIN_LEFT} ${b.y - 24})`}>
              <rect width="160" height="48" rx="6" className="node__halo" filter="url(#river-glow)" style={{ fill: v.mark }} />
              <rect width="160" height="48" rx="6" className="node__box" />
              <rect width="3" height="48" className="bin__stripe" style={{ fill: v.mark }} />
              <text x="16" y="29" className="node__label">
                {v.label}
              </text>
              <text x="146" y="30" textAnchor="end" className="bin__count">
                {n == null ? '–' : <CountUp value={n} duration={500} />}
              </text>
              {flash[`bin:${b.verdict}`] ? (
                <rect key={flash[`bin:${b.verdict}`]} width="160" height="48" rx="6" className="flash" style={{ stroke: v.mark }} />
              ) : null}
            </g>
          );
        })}

        {/* Dots in the air. */}
        {flights.map((e) => (
          <Particle
            key={e.id}
            from={inPaths.current[e.checker]}
            to={outPaths.current[e.verdict]}
            color={VERDICTS[e.verdict]?.mark}
            onLand={() => land(e)}
          />
        ))}
      </svg>
      <div className="river__caption">
        <span>Sources</span>
        <span>Checked in code</span>
        <span>Verdicts · last 30 days</span>
      </div>
    </div>
  );
}

const BIN_VERDICTS = { verified: 0, contradicted: 0, conflict: 0, not_recorded: 0 };

/** The product mark's strokes, for drawing inside the SVG. */
function MarkPaths() {
  return (
    <>
      <rect x="0.5" y="0.5" width="19" height="19" rx="3" fill="none" stroke="var(--accent)" />
      <path d="M5 9.5 8.4 12.8 15 5.6" fill="none" stroke="var(--accent)" strokeWidth="1.6" strokeLinecap="square" />
      <path d="M4 15.5h12" stroke="var(--accent)" strokeWidth="1.6" />
    </>
  );
}

/**
 * One check travelling: along its source lane into Groundcheck, a short
 * pause while it is checked, then out along its verdict lane in the
 * verdict's colour. Drawn as a dot with a short fading trail. Positions are
 * written straight to the SVG each frame (no React re-render per frame).
 */
function Particle({ from, to, color, onLand }) {
  const group = useRef(null);
  const landRef = useRef(onLand);
  landRef.current = onLand;

  useEffect(() => {
    if (!from || !to) {
      landRef.current?.();
      return undefined;
    }
    const lenIn = from.getTotalLength();
    const lenOut = to.getTotalLength();
    const IN = 1100;
    const HOLD = 280;
    const OUT = 1100;
    const TRAIL = [0, 0.04, 0.08, 0.12];
    const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    // s runs 0..1 on the source lane and 1..2 on the verdict lane.
    const at = (s) => (s <= 1 ? from.getPointAtLength(lenIn * s) : to.getPointAtLength(lenOut * (s - 1)));
    const t0 = performance.now();
    let raf;

    const frame = (now) => {
      const t = now - t0;
      let s;
      if (t < IN) s = ease(t / IN);
      else if (t < IN + HOLD) s = 1;
      else if (t < IN + HOLD + OUT) s = 1 + ease((t - IN - HOLD) / OUT);
      else {
        landRef.current?.();
        return;
      }
      const g = group.current;
      if (g) {
        g.setAttribute('data-phase', s > 1 ? 'out' : 'in');
        [...g.children].forEach((dot, i) => {
          const p = at(Math.max(0, s - TRAIL[i]));
          dot.setAttribute('cx', p.x);
          dot.setAttribute('cy', p.y);
        });
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [from, to]);

  return (
    <g ref={group} className="particle" style={{ '--p-color': color ?? 'var(--text)' }} aria-hidden="true">
      {[4.5, 3.4, 2.5, 1.7].map((r, i) => (
        <circle key={i} r={r} cx={-20} cy={-20} opacity={1 - i * 0.24} />
      ))}
    </g>
  );
}

// ---------------------------------------------------------------------------
// The running list.
// ---------------------------------------------------------------------------

const FEED_ROWS = 7;

function Feed({ events, replayed, loading }) {
  useNow(15000);
  // Rows that arrive after the first load slide in; the first load does not.
  const known = useRef(null);
  if (known.current === null && events.length > 0) known.current = new Set(events.map((e) => e.id));
  const rows = events.slice(0, FEED_ROWS);

  return (
    <aside className="feed" aria-label="Latest checks on this site">
      <div className="feed__head">
        <span>Latest checks</span>
        <span className="faint">{replayed ? 'Replaying the latest, then live' : 'Live'}</span>
      </div>
      {loading ? (
        <div className="feed__empty">Connecting…</div>
      ) : rows.length === 0 ? (
        <div className="feed__empty">Nothing checked in the last 24 hours. Checks appear here the moment anyone runs one.</div>
      ) : (
        <ol className="feed__list">
          {rows.map((e) => {
            const v = VERDICTS[e.verdict] ?? { label: e.verdict, mark: null };
            const isNew = known.current && !known.current.has(e.id);
            return (
              <li key={e.id} className={`feed__row${isNew ? ' is-new' : ''}`}>
                <span className="feed__dot" style={{ background: v.mark ?? 'var(--faint)', color: v.mark ?? 'var(--faint)' }} aria-hidden="true" />
                <div className="feed__main">
                  <div className="feed__line">
                    <span className="feed__verdict">{v.label}</span>
                    <span className="faint"> · {CHECKERS[e.checker] ?? e.checker}</span>
                    {e.mine && <span className="tag feed__you">You</span>}
                  </div>
                  <div className="feed__what" title={e.claim ?? e.page?.title ?? undefined}>
                    {e.mine && e.claim ? `“${e.claim}”` : e.page?.title ?? (e.mine ? 'Your check' : 'A teammate’s check')}
                  </div>
                </div>
                <span className="feed__time">{timeAgo(e.at)}</span>
              </li>
            );
          })}
        </ol>
      )}
      <div className="feed__foot">Other people’s checks show the verdict and page only, never what they typed.</div>
    </aside>
  );
}
