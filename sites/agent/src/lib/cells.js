// cells:

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Animate the number in `el` from `from` to its data-value (or text). Returns a cancel function. */
export function countUp(el, { from = 0, duration = 900 } = {}) {
    if (el._cancelCount) el._cancelCount();
    const finalText = el.dataset.value != null ? String(el.dataset.value) : el.textContent;
    const to = parseFloat(String(finalText).replace(/,/g, ''));
    if (!Number.isFinite(to) || reduced() || from === to) { el.textContent = finalText; return () => { }; }

    const decimals = (String(finalText).split('.')[1] || '').length;
    const commas = String(finalText).includes(',') || Math.abs(to) >= 10000;
    const fmt = (v) => {
        const s = decimals ? v.toFixed(decimals) : String(Math.round(v));
        return commas ? Number(s).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : s;
    };

    let t0 = 0;
    let frame = 0;
    const tick = (t) => {
        if (!t0) t0 = t;
        const p = Math.min(1, (t - t0) / duration);
        const eased = 1 - Math.pow(1 - p, 3); // ease-out cubic, as in faivra
        el.textContent = fmt(from + (to - from) * eased);
        if (p < 1) frame = requestAnimationFrame(tick);
        else el.textContent = finalText;
    };
    el.textContent = fmt(from);
    frame = requestAnimationFrame(tick);
    el._cancelCount = () => cancelAnimationFrame(frame);
    return el._cancelCount;
}

/** Sweep a ring's stroke from one percentage to another. The <circle> needs data-c (circumference). */
export function sweepRing(el, fromPct, toPct) {
    const c = Number(el.dataset.c);
    if (!c) return;
    const set = (p) => { el.style.strokeDasharray = `${((c * p) / 100).toFixed(1)} ${c.toFixed(1)}`; };
    if (reduced() || fromPct === toPct) { el.style.transition = 'none'; set(toPct); return; }
    el.style.transition = 'none';
    set(fromPct);
    void el.getBoundingClientRect(); // commit the starting state so the next change transitions
    el.style.transition = 'stroke-dasharray 0.9s cubic-bezier(0.2, 0.7, 0.2, 1)';
    set(toPct);
}

/**
 * Wire up everything marked in `root`:
 *   .count-up[data-key][data-value]   number that counts to data-value
 *   .js-ring[data-key][data-pct][data-c]   SVG circle that sweeps to data-pct
 * `shown` remembers the last value per key, so a re-render animates only what actually changed.
 */
export function enhance(root, shown) {
    root.querySelectorAll('.count-up[data-key]').forEach((el) => {
        const to = parseFloat(el.dataset.value);
        if (!Number.isFinite(to)) return;
        const from = shown.has(`n:${el.dataset.key}`) ? shown.get(`n:${el.dataset.key}`) : 0;
        shown.set(`n:${el.dataset.key}`, to);
        countUp(el, { from });
    });
    root.querySelectorAll('.js-ring[data-key]').forEach((el) => {
        const to = Number(el.dataset.pct) || 0;
        const from = shown.has(`r:${el.dataset.key}`) ? shown.get(`r:${el.dataset.key}`) : 0;
        shown.set(`r:${el.dataset.key}`, to);
        sweepRing(el, from, to);
    });
}

/** Pointer light on .cell elements: sets --mx / --my for the radial highlight. Returns an off() function. */
export function glassPointer(root) {
    if (!window.matchMedia('(hover: hover)').matches) return () => { };
    let frame = 0;
    let last = null;
    const onMove = (e) => {
        last = e;
        if (frame) return;
        frame = requestAnimationFrame(() => {
            frame = 0;
            const t = last && last.target;
            const cell = t instanceof Element ? t.closest('.cell') : null;
            if (!cell) return;
            const r = cell.getBoundingClientRect();
            cell.style.setProperty('--mx', `${last.clientX - r.left}px`);
            cell.style.setProperty('--my', `${last.clientY - r.top}px`);
        });
    };
    root.addEventListener('pointermove', onMove, { passive: true });
    return () => { root.removeEventListener('pointermove', onMove); cancelAnimationFrame(frame); };
}

/** "just now", "5m ago", "3h ago", "2d ago" */
export function ago(ts) {
    const min = Math.round((Date.now() - ts) / 60000);
    if (min < 1) return 'just now';
    if (min < 60) return `${min}m ago`;
    const h = Math.round(min / 60);
    if (h < 24) return `${h}h ago`;
    return `${Math.round(h / 24)}d ago`;
}