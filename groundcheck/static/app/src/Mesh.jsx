import React, { useEffect, useRef } from 'react';

/**
 * The engraved mesh behind the top of the page: a field of small triangles cut
 * into black, almost invisible at rest. Light starts where the beam lands, a
 * slow wave of energy travels out from it, and the mesh answers the pointer.
 *
 * One canvas and no library. The unlit engraving is drawn once and reused, so
 * a frame only paints the triangles that carry light. It draws only while it is on screen and the tab
 * is visible, and with reduced motion on it draws a single still frame.
 * Decoration only, so it is hidden from screen readers.
 */

const SIDE = 26; // triangle side, px
const RISE = (SIDE * Math.sqrt(3)) / 2;
const WAVE_EVERY = 6200; // ms between waves
const WAVE_SPEED = 0.21; // px per ms

/** Every triangle that touches a w × h area, with its centre and a fixed grain. */
function tessellate(w, h) {
  const cells = [];
  for (let row = 0; row * RISE < h; row++) {
    const top = row * RISE;
    for (let col = -1; col * (SIDE / 2) < w; col++) {
      const x = col * (SIDE / 2);
      const up = (row + col) % 2 === 0;
      // A small inset leaves a groove between neighbours: engraved, not drawn.
      const cx = x + SIDE / 2;
      const cy = top + (up ? (RISE * 2) / 3 : RISE / 3);
      const pts = up
        ? [x, top + RISE, x + SIDE, top + RISE, cx, top]
        : [x, top, x + SIDE, top, cx, top + RISE];
      const inset = pts.map((p, i) => p + ((i % 2 ? cy : cx) - p) * 0.1);
      const noise = Math.sin(row * 127.1 + col * 311.7) * 43758.5453;
      cells.push({ cx, cy, pts: inset, grain: noise - Math.floor(noise), up });
    }
  }
  return cells;
}

function trace(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  ctx.lineTo(pts[2], pts[3]);
  ctx.lineTo(pts[4], pts[5]);
  ctx.closePath();
}

export default function Mesh({ quiet = false }) {
  const canvas = useRef(null);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!ctx) return undefined;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pointer = { x: -9999, y: -9999, on: 0, target: 0 };
    const base = document.createElement('canvas');
    let cells = [];
    let w = 0;
    let h = 0;
    let frame = 0;
    let visible = true;
    const foot = { x: 0, y: 0 };
    const findFoot = () => {
      const beam = document.querySelector('.beam')?.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      foot.x = beam?.width ? beam.left + beam.width / 2 - box.left : w * 0.7;
      foot.y = beam?.height ? beam.bottom - box.top : h * 0.62;
    };
    const start = performance.now();

    const resize = () => {
      const box = el.getBoundingClientRect();
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      w = box.width;
      h = box.height;
      el.width = Math.round(w * scale);
      el.height = Math.round(h * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      cells = tessellate(w, h);
      findFoot();

      base.width = el.width;
      base.height = el.height;
      const cut = base.getContext('2d');
      cut.setTransform(scale, 0, 0, scale, 0, 0);
      for (const c of cells) {
        trace(cut, c.pts);
        // Facets facing up catch a little more light, which reads as relief.
        cut.fillStyle = `rgba(255,255,255,${(c.up ? 0.02 : 0.008) + c.grain * 0.01})`;
        cut.fill();
      }
      draw(performance.now());
    };

    const draw = (now) => {
      ctx.clearRect(0, 0, w, h);
      if (base.width && base.height) ctx.drawImage(base, 0, 0, w, h);
      // On the front page the light starts where the beam lands (Hero.jsx).
      const ox = quiet ? w * 0.82 : foot.x;
      const oy = quiet ? 40 : foot.y;
      const reach = quiet ? 420 : w > 1100 ? 520 : 380;
      const age = (now - start) % WAVE_EVERY;
      const ring = age * WAVE_SPEED;
      const fade = still ? 0 : Math.max(0, 1 - ring / (reach * 2.1));
      pointer.on += (pointer.target - pointer.on) * 0.08;

      for (const c of cells) {
        const d = Math.hypot(c.cx - ox, c.cy - oy);
        const rest = Math.max(0, 1 - d / reach) ** 1.6;
        const wave = fade * Math.exp(-(((d - ring) / 40) ** 2));
        const p = pointer.on * Math.max(0, 1 - Math.hypot(c.cx - pointer.x, c.cy - pointer.y) / 170) ** 2;
        const energy = rest * (0.3 + 0.75 * c.grain) + wave * (0.25 + 0.6 * c.grain) + p * (0.3 + 0.5 * c.grain);

        if (energy < 0.015) continue;
        const e = Math.min(1, energy);
        trace(ctx, c.pts);
        ctx.fillStyle = `rgba(${Math.round(98 + 90 * e)},${Math.round(38 + 90 * e)},255,${e * 0.62})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(${Math.round(150 + 80 * e)},${Math.round(100 + 110 * e)},255,${e * 0.75})`;
        ctx.lineWidth = 0.75;
        ctx.stroke();
      }
    };

    const tick = (now) => {
      draw(now);
      frame = visible && !document.hidden ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      if (!still && !frame && visible && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const move = (event) => {
      const box = el.getBoundingClientRect();
      pointer.x = event.clientX - box.left;
      pointer.y = event.clientY - box.top;
      pointer.target = pointer.y < h ? 1 : 0;
    };
    const leave = () => { pointer.target = 0; };

    const sizes = new ResizeObserver(resize);
    sizes.observe(el);
    const views = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); });
    views.observe(el);
    document.addEventListener('visibilitychange', wake);
    if (!still) {
      window.addEventListener('pointermove', move, { passive: true });
      document.documentElement.addEventListener('pointerleave', leave);
    }
    // Headline fonts change the height of what is above the beam's foot.
    document.fonts?.ready.then(() => { findFoot(); if (still) draw(performance.now()); });
    wake();

    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      views.disconnect();
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, [quiet]);

  return <canvas ref={canvas} className={`mesh${quiet ? ' mesh--quiet' : ''}`} aria-hidden="true" />;
}
