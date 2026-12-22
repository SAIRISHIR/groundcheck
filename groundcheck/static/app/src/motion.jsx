import React, { useEffect, useRef, useState } from 'react';

/**
 * Motion helpers for the home screen. Every one of them respects the
 * "reduce motion" setting of the operating system: numbers jump straight to
 * their value and nothing loops.
 */

const reduceQuery = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

/** True when the person has asked their system for less motion. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => reduceQuery()?.matches ?? false);
  useEffect(() => {
    const q = reduceQuery();
    if (!q?.addEventListener) return undefined;
    const onChange = (e) => setReduced(e.matches);
    q.addEventListener('change', onChange);
    return () => q.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

/** Re-render every `ms` milliseconds, so "2 min ago" labels stay true. */
export function useNow(ms = 15000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/**
 * A number that counts from its last value to its new one (about 0.8 s,
 * easing out). `format` turns the in-between number into text.
 */
export function CountUp({ value, format = (n) => String(Math.round(n)), duration = 800 }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);
  const from = useRef(reduced ? value : 0);

  useEffect(() => {
    const target = Number(value) || 0;
    if (reduced) {
      from.current = target;
      setShown(target);
      return undefined;
    }
    const start = from.current;
    const t0 = performance.now();
    let raf;
    const step = (now) => {
      const t = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const n = start + (target - start) * eased;
      from.current = n;
      setShown(n);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced, duration]);

  return <>{format(shown)}</>;
}
