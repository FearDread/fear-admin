/* fleet-health.js — Animated Fleet Health + Orbit module (vanilla ES module) */

const WIDE = { w: 1000, h: 620, rx: 390, ry: 225 };
const TALL = { w: 600, h: 660, rx: 225, ry: 255 };

const STATUS_META = {
    active: { label: 'Active', color: 'var(--color-success)', glow: 'color-mix(in srgb, var(--color-success) 35%, transparent)' },
    healthy: { label: 'Active', color: 'var(--color-success)', glow: 'color-mix(in srgb, var(--color-success) 35%, transparent)' },
    degraded: { label: 'Degraded', color: 'var(--color-warning)', glow: 'color-mix(in srgb, var(--color-warning) 35%, transparent)' },
    paused: { label: 'Paused', color: 'var(--color-ink-3)', glow: 'color-mix(in srgb, var(--color-ink-3) 35%, transparent)' },
    offline: { label: 'Offline', color: 'var(--color-danger)', glow: 'color-mix(in srgb, var(--color-danger) 35%, transparent)' },
};

const CALENDAR_SVG = `
  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M8 2v4" />
    <path d="M16 2v4" />
    <rect width="18" height="18" x="3" y="4" rx="2" />
    <path d="M3 10h18" />
  </svg>`;

const cogSvg = (spin) => `
  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="${spin ? 'fh-spin' : ''}" aria-hidden="true">
    <path d="M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z" />
    <path d="M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" />
    <path d="M12 2v2" />
    <path d="M12 22v-2" />
    <path d="m17 20.66-1-1.73" />
    <path d="M11 10.27 7 3.34" />
    <path d="m20.66 17-1.73-1" />
    <path d="m3.34 7 1.73 1" />
    <path d="M14 12h8" />
    <path d="M2 12h2" />
    <path d="m20.66 7-1.73 1" />
    <path d="m3.34 17 1.73-1" />
    <path d="m17 3.34-1 1.73" />
    <path d="m11 13.73-4 6.93" />
  </svg>`;

const STYLE_ID = 'fh-orbit-styles';
const STYLES = `
  .fh-stage[data-dense="true"] .fh-node:not([data-lit="true"]) .fh-node-label { display: none; }
  .fh-shell {
    color: var(--color-ink);
    padding: 18px;
    display: grid;
    gap: 16px;
    width: 100%;
  }
  .fh-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 14px;
  }
  .fh-title-group {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .fh-ring { transform: rotate(-90deg); flex-shrink: 0; }
  .fh-ring-progress {
    transition: stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1), stroke 300ms ease;
  }
  .fh-score { font-family: var(--font-display); font-size: 16px; font-weight: 700; }
  .fh-sub { font-size: 12px; color: var(--color-ink-3); }
  .fh-filters { display: flex; flex-wrap: wrap; gap: 6px; }
  .fh-chip[data-active="true"] { border-color: var(--color-primary); background: var(--color-primary-soft); color: var(--color-primary-ink); }
  .fh-stage {
    position: relative;
    width: 100%;
    overflow: hidden;
    border-radius: var(--radius-lg);
    background: radial-gradient(circle at center, color-mix(in srgb, var(--color-primary) 9%, transparent), transparent 62%), var(--color-sunken);
    border: 1px solid var(--color-line);
  }
  .fh-stage > svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
  }
  .fh-spin-cw { transform-box: fill-box; transform-origin: center; animation: fh-cw 28s linear infinite; }
  .fh-spin-ccw { transform-box: fill-box; transform-origin: center; animation: fh-ccw 38s linear infinite; }
  .fh-hub {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    width: 96px;
    height: 96px;
    border-radius: 999px;
    background: var(--color-surface);
    border: 1px solid var(--color-line-strong);
    box-shadow: 0 0 0 8px color-mix(in srgb, var(--color-primary) 8%, transparent);
    display: grid;
    place-content: center;
    text-align: center;
    z-index: 2;
  }
  .fh-hub-val { font-family: var(--font-mono); font-size: 20px; font-weight: 700; }
  .fh-hub-lbl { font-size: 11px; color: var(--color-ink-3); }
  .fh-node {
    position: absolute;
    transform: translate(-50%, -50%);
    background: transparent;
    border: 0;
    color: inherit;
    padding: 0;
    cursor: pointer;
    display: grid;
    justify-items: center;
    gap: 5px;
    z-index: 3;
  }
  .fh-tile {
    width: 46px;
    height: 46px;
    border-radius: var(--radius-lg);
    background: var(--color-surface-2);
    border: 1px solid var(--color-line-strong);
    display: grid;
    place-items: center;
    position: relative;
    transition: transform 200ms ease, box-shadow 200ms ease, border-color 200ms ease;
  }
  .fh-node[data-lit="true"] .fh-tile {
    transform: scale(1.1);
    border-color: var(--color-primary);
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--color-primary) 25%, transparent);
  }
  .fh-tile.node-flash { animation: fh-flash 650ms ease; }
  .fh-dot {
    width: 9px;
    height: 9px;
    border-radius: 999px;
    animation: fh-pulse 2s ease-in-out infinite;
  }
  .fh-badge {
    position: absolute;
    top: -6px;
    right: -6px;
    min-width: 18px;
    height: 18px;
    border-radius: 999px;
    padding: 0 5px;
    background: var(--color-warning);
    color: var(--color-canvas);
    font-size: 10px;
    font-weight: 700;
    display: grid;
    place-items: center;
  }
  .fh-node-label {
    font-size: 11px;
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--color-surface);
    border: 1px solid var(--color-line);
    color: var(--color-ink-2);
    white-space: nowrap;
  }
  .fh-node[data-lit="true"] .fh-node-label {
    border-color: color-mix(in srgb, var(--color-primary) 45%, transparent);
    color: var(--color-primary-ink);
  }
  .fh-list { display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); max-height: 360px; overflow-y: auto; }
  .fh-row {
    background: var(--color-surface-2);
    border: 1px solid var(--color-line);
    border-radius: var(--radius-md);
    padding: 12px;
    display: grid;
    gap: 8px;
    transition: border-color 180ms ease;
  }
  .fh-row[data-lit="true"] { border-color: color-mix(in srgb, var(--color-primary) 55%, transparent); }
  .fh-row-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .fh-name { display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 14px; }
  .fh-role { font-size: 12px; color: var(--color-ink-3); font-weight: 400; }
  .fh-track { height: 6px; border-radius: 999px; background: var(--color-line); overflow: hidden; }
  .fh-fill { height: 100%; border-radius: 999px; transition: width 550ms cubic-bezier(0.22, 1, 0.36, 1), background-color 300ms ease; }
  .fh-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-size: 12px;
    color: var(--color-ink-3);
  }
  .fh-inline { display: inline-flex; align-items: center; gap: 5px; }
  .fh-spin { animation: fh-cw 6s linear infinite; }
  @keyframes fh-cw { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
  @keyframes fh-ccw { from { transform: rotate(360deg); } to { transform: rotate(0deg); } }
  @keyframes fh-pulse {
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(1.25); opacity: 0.7; }
  }
  @keyframes fh-flash {
    0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--color-primary) 70%, transparent); }
    100% { box-shadow: 0 0 0 14px color-mix(in srgb, var(--color-primary) 0%, transparent); }
  }
  @media (prefers-reduced-motion: reduce) {
    .fh-spin-cw, .fh-spin-ccw, .fh-dot, .fh-spin, .fh-tile.node-flash { animation: none; }
    .fh-ring-progress, .fh-fill, .fh-tile { transition: none; }
  }
`;

function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = STYLES;
    document.head.appendChild(style);
}

function metaFor(status) {
    return STATUS_META[status] || STATUS_META.offline;
}

function svgEl(tag, attrs = {}) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) {
        if (String(v).startsWith('var(')) el.style.setProperty(k, v);
        else el.setAttribute(k, String(v));
    }
    return el;
}

export function createFleetHealthModule(container, initialFleet = [], options = {}) {
    injectStyles();

    const onConfigure = options.onConfigure;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wideMq = window.matchMedia('(min-width: 640px)');
    const ringRadius = 26;
    const circumference = 2 * Math.PI * ringRadius;

    let fleet = Array.isArray(initialFleet) ? initialFleet.map((m) => ({ ...m })) : [];
    let filter = 'all';
    let hovered = null;
    let highlight = null;
    let orbitKey = null;

    const root = document.createElement('section');
    root.className = 'card card-quiet fh-shell';
    root.setAttribute('aria-label', 'Fleet Health');
    root.innerHTML = `
    <header class="fh-header">
      <div class="fh-title-group">
        <svg width="64" height="64" viewBox="0 0 64 64" class="fh-ring" aria-hidden="true">
          <circle cx="32" cy="32" r="${ringRadius}" fill="none" style="stroke: var(--color-line)" stroke-width="6"></circle>
          <circle class="fh-ring-progress" cx="32" cy="32" r="${ringRadius}" fill="none" style="stroke: var(--color-success)" stroke-width="6" stroke-linecap="round" stroke-dasharray="${circumference}" stroke-dashoffset="${circumference}"></circle>
        </svg>
        <div>
          <div class="fh-score"></div>
          <div class="fh-sub"></div>
        </div>
      </div>
      <div class="fh-filters" role="group" aria-label="Filter fleet by status"></div>
    </header>
    <div class="fh-stage">
      <svg aria-hidden="true"></svg>
      <div class="fh-hub">
        <div class="fh-hub-val"></div>
        <div class="fh-hub-lbl">working</div>
      </div>
    </div>
    <div class="fh-list"></div>
  `;

    const ringProgress = root.querySelector('.fh-ring-progress');
    const scoreEl = root.querySelector('.fh-score');
    const subEl = root.querySelector('.fh-sub');
    const filtersEl = root.querySelector('.fh-filters');
    const stage = root.querySelector('.fh-stage');
    const orbitSvg = stage.querySelector('svg');
    const hubVal = root.querySelector('.fh-hub-val');
    const listEl = root.querySelector('.fh-list');

    const nodeButtons = new Map();
    const spokeGroups = new Map();
    const rowNodes = new Map();

    // Paused members (stopped services, unscored sites) don't count for or against health.
    function computeSummary() {
        const counted = fleet.filter((m) => m.status !== 'paused');
        const total = counted.length;
        const idle = fleet.length - total;
        const isUp = (s) => s === 'active' || s === 'healthy';
        const up = fleet.filter((m) => isUp(m.status)).length;
        const degraded = fleet.filter((m) => m.status === 'degraded').length;
        const down = total - up - degraded;
        const waiting = fleet.reduce((sum, m) => sum + (Number(m.pending) || 0), 0);
        const score = total ? Math.round(((up + degraded * 0.5) / total) * 100) : 0;
        return { total, up, degraded, down, idle, waiting, score };
    }

    function paintFocus() {
        const focus = hovered || highlight;
        fleet.forEach((m) => {
            const lit = focus === m.id;
            const isUp = m.status === 'active' || m.status === 'healthy';
            const waiting = (Number(m.pending) || 0) > 0;
            const grp = spokeGroups.get(m.id);
            if (grp) {
                const path = grp.querySelector('path');
                path.setAttribute('stroke-opacity', lit ? '0.9' : waiting ? '0.6' : isUp ? '0.38' : '0.14');
                path.setAttribute('stroke-width', lit ? '2.5' : '1.25');
                grp.querySelectorAll('circle.orbit-flow').forEach((c) => {
                    c.setAttribute('r', lit ? '5' : waiting ? '4' : '3.5');
                });
            }
            const btn = nodeButtons.get(m.id);
            if (btn) btn.dataset.lit = String(lit);
            const row = rowNodes.get(m.id);
            if (row) row.dataset.lit = String(lit);
        });
    }

    function rebuildOrbit() {
        const wide = wideMq.matches;
        const g = wide ? WIDE : TALL;
        const cx = g.w / 2;
        const cy = g.h / 2;

        stage.style.aspectRatio = `${g.w} / ${g.h}`;
        orbitSvg.setAttribute('viewBox', `0 0 ${g.w} ${g.h}`);
        orbitSvg.innerHTML = '';
        spokeGroups.clear();

        orbitSvg.appendChild(svgEl('circle', {
            cx, cy, r: wide ? 240 : 200, fill: 'none', stroke: 'var(--color-line)', 'stroke-width': 1,
        }));
        orbitSvg.appendChild(svgEl('ellipse', {
            cx, cy, rx: g.rx, ry: g.ry, fill: 'none', stroke: 'var(--color-line)', 'stroke-dasharray': '4 6',
        }));
        orbitSvg.appendChild(svgEl('ellipse', {
            cx, cy, rx: g.rx * 0.62, ry: g.ry * 0.62, fill: 'none', stroke: 'var(--color-line)', 'stroke-opacity': 0.55,
        }));

        const spinCw = svgEl('g', { class: 'fh-spin-cw' });
        spinCw.appendChild(svgEl('circle', {
            cx, cy, r: wide ? 118 : 104, fill: 'none', stroke: 'var(--color-primary)', 'stroke-opacity': 0.35, 'stroke-dasharray': '18 14',
        }));
        orbitSvg.appendChild(spinCw);

        const spinCcw = svgEl('g', { class: 'fh-spin-ccw' });
        spinCcw.appendChild(svgEl('circle', {
            cx, cy, r: wide ? 142 : 126, fill: 'none', stroke: 'var(--color-ai)', 'stroke-opacity': 0.28, 'stroke-dasharray': '8 18',
        }));
        orbitSvg.appendChild(spinCcw);

        const activeIds = new Set(fleet.map((m) => m.id));
        for (const [id, btn] of nodeButtons.entries()) {
            if (!activeIds.has(id)) {
                btn.remove();
                nodeButtons.delete(id);
            }
        }

        fleet.forEach((m, i) => {
            const meta = metaFor(m.status);
            const angle = (-90 + (i * 360) / Math.max(fleet.length, 1)) * (Math.PI / 180);
            const x = cx + g.rx * Math.cos(angle);
            const y = cy + g.ry * Math.sin(angle);
            const d = `M ${x} ${y} L ${cx} ${cy}`;

            const grp = svgEl('g');
            grp.appendChild(svgEl('path', { d, fill: 'none', stroke: meta.color, 'stroke-width': 1.25 }));

            if (!reduced && (m.status === 'active' || m.status === 'healthy' || m.pending > 0)) {
                const dot = svgEl('circle', { class: 'orbit-flow', r: 3.5, fill: meta.color });
                const motion = svgEl('animateMotion', {
                    dur: m.pending > 0 ? '2.4s' : '3.8s',
                    repeatCount: 'indefinite',
                    path: d,
                });
                dot.appendChild(motion);
                grp.appendChild(dot);
            }

            orbitSvg.appendChild(grp);
            spokeGroups.set(m.id, grp);

            let btn = nodeButtons.get(m.id);
            if (!btn) {
                btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'fh-node';
                btn.innerHTML = `
          <span class="fh-tile">
            <span class="fh-dot"></span>
            <span class="fh-badge" hidden></span>
          </span>
          <span class="fh-node-label"></span>
        `;
                btn.addEventListener('pointerenter', () => { hovered = m.id; paintFocus(); });
                btn.addEventListener('pointerleave', () => { hovered = null; paintFocus(); });
                btn.addEventListener('focus', () => { hovered = m.id; paintFocus(); });
                btn.addEventListener('blur', () => { hovered = null; paintFocus(); });
                nodeButtons.set(m.id, btn);
                stage.appendChild(btn);
            }

            btn.style.left = `${(x / g.w) * 100}%`;
            btn.style.top = `${(y / g.h) * 100}%`;
            const dotEl = btn.querySelector('.fh-dot');
            dotEl.style.background = meta.color;
            dotEl.style.boxShadow = `0 0 10px ${meta.glow}`;

            const badge = btn.querySelector('.fh-badge');
            const pendingCount = Number(m.pending) || 0;
            badge.hidden = pendingCount <= 0;
            badge.textContent = String(pendingCount);
            btn.querySelector('.fh-node-label').textContent = m.name;
        });

        paintFocus();
    }

    function render() {
        const s = computeSummary();
        ringProgress.style.strokeDashoffset = String(circumference - (s.score / 100) * circumference);
        ringProgress.style.stroke = s.score >= 80 ? 'var(--color-success)' : s.score >= 50 ? 'var(--color-warning)' : 'var(--color-danger)';
        scoreEl.textContent = `Fleet health · ${s.total ? `${s.score}%` : 'no data'}`;
        subEl.textContent = `${s.up}/${s.total} working · ${s.waiting} need setup`;
        hubVal.textContent = `${s.up}/${s.total}`;

        filtersEl.innerHTML = [
            ['all', `All (${fleet.length})`],
            ['active', `Active (${s.up})`],
            ['degraded', `Degraded (${s.degraded})`],
            ['offline', `Down/Paused (${s.down + s.idle})`],
        ]
            .map(([k, label]) => `<button type="button" class="chip fh-chip" data-filter="${k}" data-active="${filter === k}">${label}</button>`)
            .join('');

        const visible = fleet.filter((m) => {
            if (filter === 'all') return true;
            if (filter === 'active') return m.status === 'active' || m.status === 'healthy';
            if (filter === 'degraded') return m.status === 'degraded';
            return m.status === 'offline' || m.status === 'paused';
        });
        const visibleIds = new Set(visible.map((m) => m.id));

        for (const [id, row] of rowNodes.entries()) {
            if (!visibleIds.has(id)) {
                row.remove();
                rowNodes.delete(id);
            }
        }

        visible.forEach((m) => {
            const meta = metaFor(m.status);
            const load = Math.max(0, Math.min(100, Number(m.load) || 0));

            let row = rowNodes.get(m.id);
            if (!row) {
                row = document.createElement('article');
                row.className = 'fh-row';
                row.innerHTML = `
          <div class="fh-row-top">
            <div class="fh-name">
              <span class="fh-dot"></span>
              <span class="fh-mod-name"></span>
              <span class="fh-role"></span>
            </div>
            <span class="fh-status" style="font-size:12px;font-weight:600"></span>
          </div>
          <div class="fh-track"><div class="fh-fill" style="width:0%"></div></div>
          <div class="fh-meta">
            <span class="fh-inline">${CALENDAR_SVG}<span class="fh-last-check"></span></span>
            <span class="fh-load"></span>
            <button type="button" class="btn btn-sm btn-ghost fh-cfg-btn">
              <span class="fh-cog-slot"></span>
              Configure
            </button>
          </div>
        `;
                row.addEventListener('pointerenter', () => { hovered = m.id; paintFocus(); });
                row.addEventListener('pointerleave', () => { hovered = null; paintFocus(); });
                rowNodes.set(m.id, row);
            }
            listEl.appendChild(row); // keeps fleet order after filtering

            const dot = row.querySelector('.fh-dot');
            dot.style.background = meta.color;
            dot.style.boxShadow = `0 0 10px ${meta.glow}`;
            row.querySelector('.fh-mod-name').textContent = m.name;
            row.querySelector('.fh-role').textContent = m.role || '';

            const statusEl = row.querySelector('.fh-status');
            statusEl.style.color = meta.color;
            statusEl.textContent = m.statusLabel || meta.label;

            const hasLoad = m.load != null;
            row.querySelector('.fh-track').hidden = !hasLoad;
            row.querySelector('.fh-load').hidden = !hasLoad;
            const fill = row.querySelector('.fh-fill');
            fill.style.backgroundColor = meta.color;
            requestAnimationFrame(() => { fill.style.width = `${load}%`; });

            row.querySelector('.fh-last-check').textContent = `Last check: ${m.lastCheck || '—'}`;
            row.querySelector('.fh-load').textContent = `Load: ${load}%`;
            row.querySelector('.fh-cog-slot').innerHTML = cogSvg(m.status === 'active' || m.status === 'healthy');
            row.querySelector('.fh-cfg-btn').dataset.modId = m.id;
        });

        // Rebuild the orbit only when something it draws changed, so animations don't restart every poll.
        const key = JSON.stringify(fleet.map((m) => [m.id, m.name, m.status, m.pending]));
        if (key !== orbitKey) {
            orbitKey = key;
            stage.dataset.dense = String(fleet.length > 10);
            rebuildOrbit();
        } else {
            paintFocus();
        }
        return s;
    }

    filtersEl.addEventListener('click', (e) => {
        const chip = e.target.closest('.fh-chip');
        if (!chip) return;
        filter = chip.dataset.filter;
        render();
    });

    listEl.addEventListener('click', (e) => {
        const btn = e.target.closest('.fh-cfg-btn');
        if (!btn || !onConfigure) return;
        const found = fleet.find((m) => String(m.id) === btn.dataset.modId);
        if (found) onConfigure(found);
    });

    wideMq.addEventListener('change', rebuildOrbit);
    container.replaceChildren(root);
    render();

    return {
        update(nextFleet) {
            fleet = Array.isArray(nextFleet) ? nextFleet.map((m) => ({ ...m })) : [];
            return render();
        },
        pulse(id) {
            const btn = nodeButtons.get(id);
            const tile = btn && btn.querySelector('.fh-tile');
            if (!tile) return;
            tile.classList.remove('node-flash');
            void tile.offsetWidth;
            tile.classList.add('node-flash');
        },
        setHighlight(id) {
            highlight = id || null;
            paintFocus();
        },
        destroy() {
            wideMq.removeEventListener('change', rebuildOrbit);
            root.remove();
        },
    };
}