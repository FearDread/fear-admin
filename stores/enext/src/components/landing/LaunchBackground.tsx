'use client';

import { useEffect, useRef } from 'react';

/**
 * Animated halftone background for /launch.
 *
 * WHY THIS WAS REBUILT
 * The first version used `position: fixed` + `clip-path` on <main>. That only
 * works when no ancestor has a transform/filter/will-change/contain, and the
 * site's layout wrappers are free to have one — in which case a "fixed" canvas
 * silently becomes absolute to that ancestor and gets stretched or misplaced.
 *
 * This version has no dependency on fixed/sticky positioning:
 *   - <div class="ln-bg"> is absolutely positioned to cover the page area.
 *   - The canvas is only ever one viewport tall. On scroll we translate it so
 *     it always sits under the visible part of the page (clamped to the page
 *     bounds), so the field never paints outside <main> and never gets scaled.
 *   - A ResizeObserver re-measures when content loads and the page grows.
 *
 * Cost control: capped DPR, ~30fps, paused when the tab is hidden or the page
 * area is off screen. Visitors who prefer reduced motion get one still frame.
 */

const STOPS: [number, number, number][] = [
  [179, 14, 28], // red
  [97, 32, 217], // violet
  [42, 157, 143], // teal
];
const BUCKETS = 32;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const PALETTE = Array.from({ length: BUCKETS }, (_, i) => {
  const c = Math.min(i / (BUCKETS - 1), 0.9999) * (STOPS.length - 1);
  const k = Math.floor(c);
  const f = c - k;
  const a = STOPS[k];
  const b = STOPS[k + 1];
  return `rgb(${lerp(a[0], b[0], f) | 0},${lerp(a[1], b[1], f) | 0},${lerp(a[2], b[2], f) | 0})`;
});

export default function LaunchBackground() {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!host || !canvas || !ctx) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let w = 0;
    let h = 0;
    let spacing = 22;
    let hostLeft = 0;
    let canvasTop = 0; // viewport-y of the canvas' top edge
    let raf = 0;
    let scrollRaf = 0;
    let last = 0;
    let visible = true;
    const pointer = { x: -9999, y: -9999, sx: -9999, sy: -9999 };

    const draw = (t: number) => {
      if (!w || !h) return;
      const tx = pointer.x - hostLeft;
      const ty = pointer.y - canvasTop;
      pointer.sx += (tx - pointer.sx) * 0.14;
      pointer.sy += (ty - pointer.sy) * 0.14;

      ctx.clearRect(0, 0, w, h);
      const scroll = window.scrollY;
      const half = spacing / 2;
      const maxR = spacing * 0.5;
      let row = 0;

      for (let y = half; y < h + spacing; y += spacing, row++) {
        const xOff = row % 2 ? half : 0;
        for (let x = half + xOff; x < w + spacing; x += spacing) {
          const wave =
            Math.sin(x * 0.011 + t * 0.0006 + scroll * 0.0016) +
            Math.sin((y + scroll * 0.4) * 0.014 - t * 0.0005) +
            Math.sin((x + y) * 0.0075 + t * 0.0004);
          const n = (wave + 3) / 6; // 0..1

          const boost = Math.max(0, 1 - Math.hypot(x - pointer.sx, y - pointer.sy) / 200);
          const r = maxR * (0.1 + 0.7 * n * n) + boost * 5;
          if (r < 0.8) continue;

          const hue = x / w + Math.sin(t * 0.0002 + y * 0.002) * 0.12;
          const bucket = Math.min(BUCKETS - 1, Math.max(0, Math.round(hue * (BUCKETS - 1))));

          ctx.globalAlpha = Math.min(0.7, 0.1 + 0.3 * n + boost * 0.35);
          ctx.fillStyle = PALETTE[bucket];
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };

    /** Measure the page area, size the canvas, and park it under the viewport. */
    const layout = () => {
      const rect = host.getBoundingClientRect();
      const nextW = Math.round(rect.width);
      const nextH = Math.min(window.innerHeight, Math.round(rect.height));
      if (nextW <= 0 || nextH <= 0) return;

      if (nextW !== w || nextH !== h) {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        w = nextW;
        h = nextH;
        spacing = w < 700 ? 28 : 22;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      const offset = Math.min(Math.max(-rect.top, 0), Math.max(rect.height - h, 0));
      canvas.style.transform = `translate3d(0, ${offset}px, 0)`;
      hostLeft = rect.left;
      canvasTop = rect.top + offset;
    };

    const relayout = () => {
      layout();
      draw(performance.now()); // keeps the still frame correct after resize
    };

    const onScroll = () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        layout();
      });
    };

    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || t - last < 33) return; // ~30fps
      last = t;
      draw(t);
    };

    const onPointer = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !reduceMotion) raf = requestAnimationFrame(loop);
    };

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(host);
    const ro = new ResizeObserver(relayout);
    ro.observe(host);

    relayout();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', relayout);

    if (!reduceMotion) {
      window.addEventListener('pointermove', onPointer, { passive: true });
      document.addEventListener('visibilitychange', onVisibility);
      raf = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(scrollRaf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', relayout);
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <div ref={hostRef} className="ln-bg" aria-hidden="true">
      <canvas ref={canvasRef} className="ln-canvas" />
    </div>
  );
}