import React from 'react';
import { Pill, VERDICTS } from './ui.jsx';
import { EXPECTED_ORDER, GOT_ORDER, pct, scoreRun } from './metrics.js';

const SPLITS = [
  { key: 'dev', label: 'Development set' },
  { key: 'holdout', label: 'Held-out set' },
];

const byId = (run) => Object.fromEntries((run?.results ?? []).map((r) => [r.id, r]));

/**
 * Groundcheck vs "the AI alone" on document claims (the only claims an AI
 * judges), for the development and held-out sets. Both use the same search
 * and documents; the AI alone trusts the model's verdict with no checks.
 */
export function Comparison({ cases, lastRuns }) {
  const docCases = (cases ?? []).filter((c) => c.checker === 'doc');
  const judges = [
    { key: 'groundcheck', label: 'Groundcheck', run: lastRuns?.groundcheck },
    { key: 'baseline', label: 'AI alone', run: lastRuns?.baseline },
  ];
  const rows = SPLITS.map((s) => {
    const mine = docCases.filter((c) => c.split === s.key);
    return { ...s, total: mine.length, scores: judges.map((j) => scoreRun(mine, byId(j.run))) };
  });
  const anyRun = rows.some((r) => r.scores.some((sc) => sc.n > 0));

  return (
    <div className="panel__body">
      <h3 className="panel__title" style={{ marginBottom: 6 }}>
        What the checks add
      </h3>
      <p className="muted small" style={{ marginBottom: 12 }}>
        Document claims only. Same search, same pages, same model. The AI alone trusts the model's verdict; Groundcheck
        only accepts word-for-word quotes whose values and negation it checks in code. <strong>False Verified</strong>{' '}
        is the share of untrue claims that came back Verified, the mistake that makes people stop checking.
      </p>
      {!anyRun ? (
        <div className="empty">Run the demo test with each judge to compare them.</div>
      ) : (
        <div className="scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Set</th>
                {judges.map((j) => (
                  <th key={j.key} className="r" colSpan={2}>
                    {j.label}
                  </th>
                ))}
              </tr>
              <tr>
                <th />
                {judges.map((j) => (
                  <React.Fragment key={j.key}>
                    <th className="r">Correct</th>
                    <th className="r">False Verified</th>
                  </React.Fragment>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  <td>
                    {r.label} <span className="faint num">({r.total})</span>
                  </td>
                  {r.scores.map((sc, i) => (
                    <React.Fragment key={judges[i].key}>
                      <td className="r num">
                        {sc.n ? `${sc.correct}/${sc.n} · ${pct(sc.accuracy)}` : <span className="dash">—</span>}
                      </td>
                      <td className="r num">
                        {sc.falseVerified.of ? (
                          `${sc.falseVerified.count}/${sc.falseVerified.of} · ${pct(sc.falseVerified.rate)}`
                        ) : (
                          <span className="dash">—</span>
                        )}
                      </td>
                    </React.Fragment>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Confusion matrix and per-verdict precision/recall for one run. */
export function Matrix({ cases, results }) {
  const s = scoreRun(cases, results);
  if (!s.n) return null;
  const expectedRows = EXPECTED_ORDER.filter((v) => s.matrix[v]);
  const gotCols = GOT_ORDER.filter((v) => expectedRows.some((e) => s.matrix[e][v]));
  const label = (v) => VERDICTS[v]?.label ?? v.replace('_', ' ');

  return (
    <div className="panel__body">
      <h3 className="panel__title" style={{ marginBottom: 6 }}>
        Where the misses go
      </h3>
      <p className="muted small" style={{ marginBottom: 12 }}>
        Rows are the right verdict, columns the verdict given; the diagonal is correct. Precision: when it gives a verdict,
        how often it is right. Recall: of the claims that deserve a verdict, how many get it.
      </p>
      <div className="scroll">
        <table className="table">
          <thead>
            <tr>
              <th>Right verdict</th>
              {gotCols.map((g) => (
                <th key={g} className="r">
                  {label(g)}
                </th>
              ))}
              <th className="r">Precision</th>
              <th className="r">Recall</th>
            </tr>
          </thead>
          <tbody>
            {expectedRows.map((e) => (
              <tr key={e}>
                <td>
                  <Pill verdict={e} />
                </td>
                {gotCols.map((g) => {
                  const n = s.matrix[e][g] ?? 0;
                  return (
                    <td key={g} className={`r num${n && g !== e ? '' : ' faint'}`} style={n && g !== e ? { color: 'var(--contradicted-ink)' } : undefined}>
                      {n || '·'}
                    </td>
                  );
                })}
                <td className="r num">{pct(s.perVerdict[e]?.precision ?? null)}</td>
                <td className="r num">{pct(s.perVerdict[e]?.recall ?? null)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
