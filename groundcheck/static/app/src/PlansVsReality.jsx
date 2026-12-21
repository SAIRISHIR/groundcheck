import React, { useEffect, useState } from 'react';
import { invoke, router } from '@forge/bridge';
import { Skel, shortTime } from './ui.jsx';

/**
 * Plans vs reality: Confluence pages that keep disagreeing with live Jira
 * (or with other pages), last 30 days: in "Sources disagree" verdicts, and
 * in claims found wrong when the page itself was checked.
 * Built from everyone's checks, but each person only sees pages they can
 * read, and never anyone's claim text.
 */
export default function PlansVsReality({ reloadKey }) {
  const [data, setData] = useState(undefined); // undefined = loading
  const [error, setError] = useState(null);
  const [retries, setRetries] = useState(0);

  useEffect(() => {
    setError(null);
    invoke('getPlansVsReality')
      .then(setData)
      .catch((e) => setError(e.message ?? String(e)));
  }, [reloadKey, retries]);

  const pages = data?.pages ?? [];

  return (
    <section className="panel glow-rose" aria-labelledby="plans-title">
      <div className="panel__head">
        <h2 className="panel__title" id="plans-title">
          Plans vs reality
        </h2>
        <span className="panel__meta">Pages that disagree with live work · last 30 days · pages you can read</span>
      </div>
      <div className="panel__body" style={{ paddingTop: 0 }}>
        <p className="muted small" style={{ marginBottom: 12 }}>
          Built from every <em>Sources disagree</em> verdict, and every claim found wrong when a page was checked with{' '}
          <em>Confluence page</em> above. Jira changes as work happens and plans don’t, so these pages are the ones to
          update before the next AI answer repeats them.
        </p>
        {error ? (
          <div className="error-line">
            {error}{' '}
            <button className="text-button" onClick={() => setRetries((n) => n + 1)}>
              Retry
            </button>
          </div>
        ) : data === undefined ? (
          <Skel w="100%" h={72} />
        ) : pages.length === 0 ? (
          <div className="empty">No page has disagreed with Jira in the last 30 days.</div>
        ) : (
          <div className="scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Page</th>
                  <th className="r">vs Jira</th>
                  <th className="r">vs other pages</th>
                  <th className="r hide-phone">Last seen</th>
                </tr>
              </thead>
              <tbody>
                {pages.map((p) => (
                  <tr key={p.id}>
                    <td className="claim">
                      {p.url ? (
                        <button className="text-button claim__text" title={p.title} onClick={() => router.open(p.url)}>
                          {p.title}
                        </button>
                      ) : (
                        <span className="claim__text">{p.title}</span>
                      )}
                      {p.archived && <span className="claim__text faint small">archived</span>}
                    </td>
                    <td className="r num">{p.vsJira || <span className="dash">0</span>}</td>
                    <td className="r num">{p.vsPages || <span className="dash">0</span>}</td>
                    <td className="r hide-phone faint small">{p.lastSeen ? shortTime(p.lastSeen) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
