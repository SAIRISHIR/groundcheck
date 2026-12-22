import React, { useEffect, useMemo, useRef } from 'react';
import { CHECKERS, VERDICTS } from './ui.jsx';

/**
 * What is running behind the page. In the dark behind the headline, the
 * reader's own past checks scroll by as the engine saw them: the claim, where
 * it looked, and the verdict. They show only in a pool of light around the
 * pointer, plus one slow pass when the page opens so people find it.
 *
 * Only the reader's own receipts are drawn, and only for them. With none yet,
 * it shows the steps every check goes through. Decoration: hidden from screen
 * readers, absent on touch screens, and still when reduced motion is on.
 */

const STEPS = [
  { where: 'Split', claim: 'One answer becomes single claims', end: 'each checked on its own' },
  { where: 'Jira', claim: 'Status, assignee, dates', end: 'compared exactly, no AI' },
  { where: 'Confluence', claim: 'The AI points at a quote', end: 'code confirms it is on the page' },
  { where: 'Teamwork Graph', claim: 'Who is on which team', end: 'read as you' },
  { where: 'Archived pages', claim: 'Last year’s plan', end: 'loses to the current one' },
  { where: 'Decide', claim: 'Code gives the verdict', end: 'never the AI' },
];
const COLUMNS = 5;
const PER_COLUMN = 6;

export default function Backstage({ receipts }) {
  const layer = useRef(null);

  const columns = useMemo(() => {
    const own = (receipts ?? []).slice(0, 30).map((r) => ({
      where: CHECKERS[r.checker] ?? r.checker,
      claim: r.claim,
      end: VERDICTS[r.verdict]?.label ?? r.verdict,
      mark: VERDICTS[r.verdict]?.mark,
      ms: r.latencyMs,
    }));
    const cards = own.length >= 4 ? own : STEPS;
    return Array.from({ length: COLUMNS }, (_, c) =>
      Array.from({ length: PER_COLUMN }, (_, i) => cards[(c * PER_COLUMN + i + c) % cards.length])
    );
  }, [receipts]);

  useEffect(() => {
    const el = layer.current;
    if (!el || !window.matchMedia('(hover: hover)').matches) return undefined;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let moved = false;
    const light = (x, y, on) => {
      el.style.setProperty('--mx', `${x}px`);
      el.style.setProperty('--my', `${y}px`);
      el.classList.toggle('is-lit', on);
    };

    // One slow pass from left to right, given up as soon as the pointer moves.
    const start = performance.now() + 900;
    const pass = (now) => {
      if (moved) return;
      const t = (now - start) / 3200;
      const box = el.getBoundingClientRect();
      if (t >= 0) light(box.width * (0.35 + 0.55 * t), box.height * (0.5 - 0.16 * Math.sin(t * Math.PI)), t < 0.92);
      if (t < 1) frame = requestAnimationFrame(pass);
    };
    if (!still) frame = requestAnimationFrame(pass);

    const move = (event) => {
      moved = true;
      cancelAnimationFrame(frame);
      const { clientX, clientY } = event;
      frame = requestAnimationFrame(() => {
        const box = el.getBoundingClientRect();
        light(clientX - box.left, clientY - box.top, clientY < box.bottom && clientY > box.top);
      });
    };
    const leave = () => el.classList.remove('is-lit');
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, []);

  return (
    <div className="backstage" ref={layer} aria-hidden="true">
      <div className="backstage__cols">
        {columns.map((cards, c) => (
          <div className="backstage__col" key={c}>
            {/* Twice over, so the scroll loops without a seam. */}
            {[...cards, ...cards].map((k, i) => (
              <div className="ghost" key={i} style={k.mark ? { '--ghost': k.mark } : undefined}>
                <span className="ghost__where">
                  {k.where}
                  {k.ms != null && <span>{k.ms} ms</span>}
                </span>
                <span className="ghost__claim">{k.claim}</span>
                <span className="ghost__end">{k.end}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
