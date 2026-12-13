// pagespeed: run PageSpeed Insights audits through the FEAR server and show scores, Core Web Vitals
// and the biggest opportunities. Talks to the server only through api.js ('api:pagespeed').
//
// Server contract (change ROUTE / COMMAND below if yours differ):
//   POST {apiRoot}/pagespeed/run  { url, strategy: 'mobile'|'desktop', categories: [...] }
//   -> either the raw PSI v5 response, or a summary { url, fetchedAt, scores, lab, field, opportunities }
//      (optionally wrapped in { result } / { data }). normalize() accepts both.
import { esc } from '../lib/format.js';
import { icon } from '../lib/icons.js';

const $ = window.jQuery;

const ROUTE = '/run';
const COMMAND = 'pagespeed'; // agent command for the terminal: pagespeed <url> <strategy>
const HISTORY_KEY = 'fear:pagespeed:history';
const HISTORY_MAX = 12;
const REPORT_URL = (url) => `https://pagespeed.web.dev/report?url=${encodeURIComponent(url)}`;

const CATEGORIES = [
    ['performance', 'Performance'],
    ['accessibility', 'Accessibility'],
    ['best-practices', 'Best practices'],
    ['seo', 'SEO'],
];
const STRATEGIES = [['mobile', 'Mobile', 'smartphone'], ['desktop', 'Desktop', 'monitor'], ['both', 'Both', 'layers']];

const LAB = [
    ['largest-contentful-paint', 'Largest Contentful Paint', 'LCP'],
    ['first-contentful-paint', 'First Contentful Paint', 'FCP'],
    ['total-blocking-time', 'Total Blocking Time', 'TBT'],
    ['cumulative-layout-shift', 'Cumulative Layout Shift', 'CLS'],
    ['speed-index', 'Speed Index', 'SI'],
];

const fmtMs = (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`);
// CrUX reports CLS multiplied by 100
const FIELD = [
    ['LARGEST_CONTENTFUL_PAINT_MS', 'Largest Contentful Paint', fmtMs],
    ['INTERACTION_TO_NEXT_PAINT', 'Interaction to Next Paint', fmtMs],
    ['CUMULATIVE_LAYOUT_SHIFT_SCORE', 'Cumulative Layout Shift', (v) => (v / 100).toFixed(2)],
    ['FIRST_CONTENTFUL_PAINT_MS', 'First Contentful Paint', fmtMs],
    ['EXPERIMENTAL_TIME_TO_FIRST_BYTE', 'Time to First Byte', fmtMs],
];

const grade = (score) => (score == null ? '' : score >= 90 ? 'ok' : score >= 50 ? 'warn' : 'bad');
const fieldGrade = (cat) => ({ FAST: 'ok', AVERAGE: 'warn', SLOW: 'bad' }[cat] || '');
const fieldLabel = (cat) => ({ FAST: 'Good', AVERAGE: 'Needs improvement', SLOW: 'Poor' }[cat] || 'No data');

// ----- audit guard -----
// An audit makes Google load the page several times in a real browser (twice over for "both"), which is
// enough to knock over a small self-hosted server. These limits are enforced here, in the browser, and
// persisted in localStorage so a reload or a second tab can't get around them. They are advisory: a
// determined caller can still hit the API directly, so the server route should enforce the same limits.
const GUARD_KEY = 'fear:pagespeed:guard:v1';
const GUARD = {
    cooldownFloorMs: 15e3,   // the cooldown setting can't go below this
    maxPerHourCeil: 20,      // ...and the hourly cap can't go above this
    gapMs: 10e3,             // pause between the mobile and desktop run of one audit
    timeoutMs: 120e3,        // give up on a single run (and stop waiting) after this long
    failLimit: 2,            // this many failures within failWindowMs opens the breaker
    failWindowMs: 10 * 60e3,
    breakerMs: 10 * 60e3,    // how long audits of a failing host stay paused
};
const HOUR = 3600e3;
const TAB_ID = Math.random().toString(36).slice(2);

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, Number(n) || lo));
const fmtWait = (ms) => { const s = Math.max(1, Math.ceil(ms / 1000)); return s <= 90 ? `${s}s` : `${Math.ceil(s / 60)} min`; };
const sleep = (ms, signal) => new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const done = () => { clearTimeout(t); signal.removeEventListener('abort', done); resolve(); };
    const t = setTimeout(done, ms);
    signal.addEventListener('abort', done, { once: true });
});

const PRIVATE_V4 = [/^0\./, /^10\./, /^127\./, /^169\.254\./, /^172\.(1[6-9]|2\d|3[01])\./, /^192\.168\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./];

function blockedHost(hostname) {
    const h = hostname.replace(/^\[|\]$/g, '').toLowerCase();
    if (h === 'localhost' || /\.(local|localhost|internal|lan|home|corp|intranet)$/.test(h)) {
        return 'Local and internal hostnames can\'t be audited. Google has to reach the page from the internet.';
    }
    if (h.includes(':')) return 'IPv6 addresses can\'t be audited. Use the site\'s hostname.';
    if (/^\d+\.\d+\.\d+\.\d+$/.test(h) && PRIVATE_V4.some((r) => r.test(h))) {
        return 'Private IP addresses can\'t be audited. Google has to reach the page from the internet.';
    }
    return '';
}

/** Raw input -> { url, host } or { error }. Rejects anything Google couldn't reach or that shouldn't be probed. */
function parseTarget(raw) {
    const BAD = 'Enter a full public URL, for example https://example.com';
    let v = String(raw || '').trim();
    if (!v) return { error: BAD };
    if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
    let u;
    try { u = new URL(v); } catch { return { error: BAD }; }
    if (!/\./.test(u.hostname) && !u.hostname.includes(':')) return { error: BAD };
    const why = blockedHost(u.hostname);
    if (why) return { error: why };
    if (u.port) return { error: 'Only the standard web ports (80 and 443) can be audited.' };
    if (u.username || u.password) return { error: 'Remove the username and password from the URL.' };
    u.hash = '';
    return { url: u.href, host: u.hostname.toLowerCase() };
}

let memGuard = null; // fallback when localStorage is blocked: limits still hold for this page load
const blankHost = () => ({ runs: [], fails: [], openUntil: 0 });

function loadGuard() {
    let g = null;
    try { g = JSON.parse(localStorage.getItem(GUARD_KEY)); } catch { g = null; }
    if (!g || typeof g !== 'object') g = memGuard || {};
    return { hosts: g.hosts && typeof g.hosts === 'object' ? g.hosts : {}, lock: g.lock || null };
}
function saveGuard(g, now) {
    Object.keys(g.hosts).forEach((k) => {
        const h = g.hosts[k];
        h.runs = (h.runs || []).filter((t) => t > now - HOUR);
        h.fails = (h.fails || []).filter((t) => t > now - GUARD.failWindowMs);
        if (!h.runs.length && !h.fails.length && !(h.openUntil > now)) delete g.hosts[k];
    });
    memGuard = g;
    try { localStorage.setItem(GUARD_KEY, JSON.stringify(g)); } catch { /* private mode */ }
}

/** May `need` more runs against `host` start now? -> { ok, why, wait, left, msg } */
function guardCheck(host, limits, need = 1, now = Date.now()) {
    const g = loadGuard();
    const h = { ...blankHost(), ...g.hosts[host] };
    const runs = (h.runs || []).filter((t) => t > now - HOUR).sort((a, b) => a - b);
    const left = Math.max(0, limits.maxPerHour - runs.length);

    if (g.lock && g.lock.until > now && g.lock.id !== TAB_ID) {
        return { ok: false, why: 'busy', wait: g.lock.until - now, left, msg: 'Another audit is still running in another tab.' };
    }
    if (h.openUntil > now) {
        return { ok: false, why: 'paused', wait: h.openUntil - now, left, msg: `Audits of ${host} are paused after recent failures, so a struggling site isn't hit again.` };
    }
    const last = runs.length ? runs[runs.length - 1] : 0;
    if (last && now - last < limits.cooldownMs) {
        return { ok: false, why: 'cooldown', wait: limits.cooldownMs - (now - last), left, msg: `${host} needs a break before the next audit.` };
    }
    if (runs.length + need > limits.maxPerHour) {
        const idx = clamp(runs.length + need - limits.maxPerHour - 1, 0, Math.max(0, runs.length - 1));
        return { ok: false, why: 'hourly', wait: Math.max(1000, (runs[idx] || now) + HOUR - now), left, msg: `Hourly audit limit reached for ${host}.` };
    }
    return { ok: true, why: '', wait: 0, left };
}

/** Record that a run is starting. Recorded at the start, so cancelling never refunds it. */
function guardStart(host, hold, now = Date.now()) {
    const g = loadGuard();
    const h = (g.hosts[host] = { ...blankHost(), ...g.hosts[host] });
    h.runs.push(now);
    if (hold) g.lock = { id: TAB_ID, until: now + GUARD.timeoutMs + GUARD.gapMs + 5e3 };
    saveGuard(g, now);
}
/** outcome: 'ok' | 'fail' | 'limited' (HTTP 429). Failures and rate limits open the breaker for that host. */
function guardOutcome(host, outcome, now = Date.now()) {
    const g = loadGuard();
    const h = (g.hosts[host] = { ...blankHost(), ...g.hosts[host] });
    if (outcome === 'ok') { h.fails = []; h.openUntil = 0; }
    else {
        h.fails = [...(h.fails || []), now];
        if (outcome === 'limited' || h.fails.length >= GUARD.failLimit) h.openUntil = now + GUARD.breakerMs;
    }
    saveGuard(g, now);
}
function guardRelease(now = Date.now()) {
    const g = loadGuard();
    if (g.lock && g.lock.id === TAB_ID) { g.lock = null; saveGuard(g, now); }
}

const publicOrigin = () => { const t = parseTarget(location.origin); return t.url ? t.url.replace(/\/$/, '') : ''; };

function savingsOf(a) {
    const d = a.details || {};
    if (d.overallSavingsMs > 0) return d.overallSavingsMs;
    const m = a.metricSavings || {};
    return Math.max(0, m.LCP || 0, m.FCP || 0, m.TBT || 0);
}

function loadHistory() {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch { return []; }
}
function saveHistory(list) {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, HISTORY_MAX))); } catch { /* private mode */ }
}
/* ----- coercion helpers -----
The server's summary shape isn't fixed (values can be numbers, strings, or { value, displayValue, score }
objects, and collections can be arrays or maps), so everything is coerced to plain strings and numbers
here. Templates only ever see primitives, which is what stops "[object Object]" from reaching the page. */

const TEXT_KEYS = ['displayValue', 'display', 'formatted', 'text', 'title', 'label', 'name', 'message', 'description', 'value'];

/** Anything -> display string. Objects are unwrapped by their most descriptive field. */
function txt(v, depth = 0) {
    if (v == null) return '';
    if (typeof v === 'string') return v;
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    if (Array.isArray(v)) return v.map((x) => txt(x, depth + 1)).filter(Boolean).join(', ');
    if (typeof v === 'object' && depth < 3) {
        for (const k of TEXT_KEYS) if (v[k] != null && typeof v[k] !== 'object') return String(v[k]);
        for (const k of TEXT_KEYS) if (v[k] != null) { const t = txt(v[k], depth + 1); if (t) return t; }
        if (v.score != null && typeof v.score !== 'object') return String(v.score);
        try { return JSON.stringify(v).slice(0, 80); } catch { return ''; }
    }
    return '';
}

/** Anything -> number or null. Unwraps { score } / { value } / { percentile } / { numericValue }. */
function num(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (typeof v === 'string') { const n = parseFloat(v); return Number.isFinite(n) ? n : null; }
    if (typeof v === 'object') {
        for (const k of ['score', 'numericValue', 'percentile', 'value', 'p75']) {
            if (v[k] != null && typeof v[k] !== 'object') return num(v[k]);
        }
    }
    return null;
}

/** 0-1 fractions (Lighthouse) and 0-100 scores both -> integer 0-100. */
function toScore(v) {
    const n = num(v);
    if (n == null) return null;
    return Math.max(0, Math.min(100, Math.round(n <= 1 ? n * 100 : n)));
}

const keyOf = (k) => String(k == null ? '' : k)
    .replace(/([a-z])([A-Z])/g, '$1-$2').replace(/[_\s]+/g, '-').toLowerCase();

const CAT_ALIASES = { perf: 'performance', a11y: 'accessibility', bestpractices: 'best-practices', 'best-practice': 'best-practices' };
const catKey = (k) => { const x = keyOf(k); return CAT_ALIASES[x] || x; };

const humanize = (k) => keyOf(k).replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** Array of items or { key: item } map -> [[key, item]] */
function entries(src) {
    if (!src || typeof src !== 'object') return [];
    if (Array.isArray(src)) {
        return src.map((item, i) => [(item && typeof item === 'object' && (item.id || item.key || item.name || item.category)) || String(i), item]);
    }
    return Object.entries(src);
}

function fmtDate(v) {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? txt(v) : d.toLocaleString();
}

function scoresFrom(src) {
    const out = {};
    const known = new Set(CATEGORIES.map(([k]) => k));
    entries(src && src.categories ? src.categories : src).forEach(([k, item]) => {
        const key = catKey(k);
        const score = toScore(item);
        if (known.has(key) && score != null) out[key] = score;
    });
    return out;
}

function labFrom(src) {
    return entries(src).map(([k, item]) => {
        const key = keyOf(k);
        const known = LAB.find(([id, , short]) => id === key || short.toLowerCase() === key);
        const obj = item && typeof item === 'object' && !Array.isArray(item) ? item : null;

        let display = obj ? txt(obj.displayValue ?? obj.display ?? obj.formatted ?? '') : txt(item);
        if (!display && obj) {
            const n = num(obj.numericValue ?? obj.value);
            if (n != null) display = known && known[0] === 'cumulative-layout-shift' ? n.toFixed(2) : fmtMs(n);
        }
        // A bare number with no displayValue: milliseconds, except CLS which is unitless.
        if (!obj && typeof item === 'number') display = known && known[0] === 'cumulative-layout-shift' ? item.toFixed(2) : fmtMs(item);

        return {
            id: known ? known[0] : key,
            label: known ? known[1] : txt(obj && (obj.label || obj.title || obj.name)) || humanize(k),
            short: known ? known[2] : txt(obj && obj.short),
            display: display || '–',
            score: obj && obj.score != null ? toScore(obj.score) : null,
        };
    });
}

function fieldFrom(src) {
    if (!src || typeof src !== 'object') return null;
    const metricsSrc = src.metrics || src;
    const metrics = entries(metricsSrc).map(([k, item]) => {
        const known = FIELD.find(([id]) => id === String(k).toUpperCase().replace(/-/g, '_'));
        const obj = item && typeof item === 'object' ? item : null;
        const n = obj ? num(obj.percentile ?? obj.value ?? obj.p75) : num(item);
        const value = known && n != null ? known[2](n) : txt(obj ? obj.displayValue ?? obj.display ?? obj.value ?? obj.percentile : item);
        return {
            label: known ? known[1] : (obj && txt(obj.label || obj.title || obj.name)) || humanize(k),
            value: value || '–',
            category: txt(obj && (obj.category || obj.rating)).toUpperCase(),
        };
    }).filter((m) => m.value !== '–' || m.category);

    if (!metrics.length) return null;
    return {
        overall: txt(src.overall_category || src.overall || src.category).toUpperCase(),
        originFallback: !!(src.origin_fallback || src.originFallback),
        metrics,
    };
}

function opportunitiesFrom(src) {
    return entries(src).map(([k, o]) => {
        if (!o || typeof o !== 'object') return { id: String(k), title: txt(o) || humanize(k), savingsMs: null, savingsBytes: 0, note: '' };
        const ms = num(o.savingsMs ?? o.overallSavingsMs ?? (o.savings && o.savings.ms) ?? (typeof o.savings === 'number' ? o.savings : null));
        const bytes = num(o.savingsBytes ?? o.overallSavingsBytes ?? (o.savings && o.savings.bytes)) || 0;
        return {
            id: txt(o.id) || String(k),
            title: txt(o.title || o.label || o.name) || humanize(o.id || k),
            savingsMs: ms == null ? null : Math.round(ms),
            savingsBytes: bytes,
            note: ms == null ? txt(o.displayValue ?? o.savings ?? '') : '',
        };
    }).sort((a, b) => (b.savingsMs || 0) - (a.savingsMs || 0));
}

const looksLikeReport = (d) => !!(d && typeof d === 'object' && (
    d.lighthouseResult || d.scores || d.categories || d.lab || d.labData || d.metrics || d.opportunities || d.performance != null
));

/** Finds the report inside whatever envelope the API wraps it in ({ result }, { data: { report } }, ...). */
function reportRoot(payload) {
    let d = payload;
    for (let i = 0; i < 4 && d && typeof d === 'object'; i++) {
        if (looksLikeReport(d)) return d;
        const next = d.result ?? d.data ?? d.report ?? d.audit ?? d.pagespeed ?? d.psi;
        if (!next || typeof next !== 'object') break;
        d = next;
    }
    return d;
}

/** Raw PSI v5 response or a server-side summary -> one shape (primitives only) for the template. */
function normalize(payload) {
    const d = reportRoot(payload);
    if (!d || typeof d !== 'object') return null;

    const lr = d.lighthouseResult;
    if (lr) {
        const audits = lr.audits || {};
        const scores = scoresFrom(lr.categories);

        const lab = LAB.filter(([id]) => audits[id]).map(([id, label, short]) => ({
            id, label, short,
            display: txt(audits[id].displayValue) || '–',
            score: toScore(audits[id].score),
        }));

        const opportunities = Object.values(audits)
            .filter((a) => a && a.score != null && a.score < 0.9 && savingsOf(a) > 0)
            .sort((a, b) => savingsOf(b) - savingsOf(a))
            .slice(0, 10)
            .map((a) => ({
                id: txt(a.id),
                title: txt(a.title),
                savingsMs: Math.round(savingsOf(a)),
                savingsBytes: (a.details && a.details.overallSavingsBytes) || 0,
                note: '',
            }));

        return {
            url: txt(lr.finalDisplayedUrl || lr.finalUrl || d.id),
            fetchedAt: txt(lr.fetchTime || d.analysisUTCTimestamp),
            scores, lab,
            field: fieldFrom(d.loadingExperience),
            opportunities,
            warnings: (lr.runWarnings || []).map((w) => txt(w)).filter(Boolean),
            empty: !Object.keys(scores).length,
            raw: null, // raw PSI responses are huge; the structured view covers them
        };
    }

    const scores = scoresFrom(d.scores || d.categories || (d.performance != null ? d : null));
    const lab = labFrom(d.lab || d.labData || d.lab_data || d.metrics || d.labMetrics);
    const field = fieldFrom(d.field || d.fieldData || d.loadingExperience || d.crux);
    const opportunities = opportunitiesFrom(d.opportunities || d.savings);
    const warnings = (Array.isArray(d.warnings) ? d.warnings : d.warnings ? [d.warnings] : []).map((w) => txt(w)).filter(Boolean);

    let raw = '';
    try { raw = JSON.stringify(d, null, 2); } catch { /* circular */ }

    return {
        url: txt(d.url ?? d.finalUrl ?? d.requestedUrl ?? d.id),
        fetchedAt: txt(d.fetchedAt ?? d.fetchTime ?? d.timestamp ?? d.analysisUTCTimestamp),
        scores, lab, field, opportunities, warnings,
        empty: !Object.keys(scores).length && !lab.length && !opportunities.length && !field,
        // Always keep the raw payload for non-PSI shapes, so anything this view doesn't map is still visible.
        raw: raw.length > 30000 ? `${raw.slice(0, 30000)}\n… truncated` : raw,
    };
}
export default function register(FEAR) {
    FEAR.create('pagespeed', (sb) => {
        let view = null;
        let mounted = false;

        const cfg = { strategy: 'mobile', url: '', cooldown: 60, maxPerHour: 6 }; // from the Settings view
        const form = { url: '', strategy: 'mobile', categories: new Set(CATEGORIES.map(([k]) => k)) };
        let touched = false; // the user (or a request) has chosen a URL / device, so settings must not overwrite it
        let pending = null; // 'run' | 'focus': a request that arrived before this view was mounted
        let results = { mobile: null, desktop: null }; // normalized result or { error }
        let tab = 'mobile';
        let running = false;
        let startedAt = 0;
        let ticker = null;
        let controller = null;
        let abortReason = ''; // 'user' | 'timeout'
        let progress = '';
        let error = '';
        let history = loadHistory();

        const toast = (type, text) => sb.emit('toast', { type, text }).catch(() => { });
        const draw = () => mounted && view.render({});

        const limits = () => ({
            cooldownMs: clamp(cfg.cooldown * 1000, GUARD.cooldownFloorMs, 600e3),
            maxPerHour: clamp(cfg.maxPerHour, 1, GUARD.maxPerHourCeil),
        });
        const strategiesFor = (s) => (s === 'both' ? ['mobile', 'desktop'] : [s]);

        /* ----- settings ----- */

        const applyCfg = (s) => {
            if (!s) return;
            cfg.strategy = STRATEGIES.some(([v]) => v === s.pageSpeedStrategy) ? s.pageSpeedStrategy : 'mobile';
            cfg.url = String(s.pageSpeedUrl || '');
            cfg.cooldown = Number(s.pageSpeedCooldown) || 60;
            cfg.maxPerHour = Number(s.pageSpeedMaxPerHour) || 6;
        };
        const refreshCfg = () => Promise.resolve().then(() => sb.fire('settings:get')).then(applyCfg).catch(() => { });
        /** Preselect the Settings defaults unless the user already chose something. Returns true if the form changed. */
        const prefill = () => {
            if (touched || running) return false;
            const url = cfg.url || publicOrigin();
            const changed = form.url !== url || form.strategy !== cfg.strategy;
            form.url = url;
            form.strategy = cfg.strategy;
            return changed;
        };

        /* ----- guard status for the form ----- */

        const guardState = () => {
            const lim = limits();
            const t = parseTarget(form.url);
            const base = `One run at a time, ${fmtWait(lim.cooldownMs)} apart per site, ${lim.maxPerHour} per hour.`;
            if (!t.url) return { ok: true, label: 'Run audit', note: `Gentle mode. ${base}` };
            const st = guardCheck(t.host, lim, strategiesFor(form.strategy).length);
            if (st.ok) return { ok: true, label: 'Run audit', note: `${st.left} of ${lim.maxPerHour} runs left this hour for ${t.host}. ${base}` };
            const label = st.why === 'busy' ? 'Busy' : st.why === 'paused' ? `Paused ${fmtWait(st.wait)}` : `Wait ${fmtWait(st.wait)}`;
            return { ok: false, label, note: `${st.msg} Try again in ${fmtWait(st.wait)}.` };
        };

        /** Update the clock-driven bits in place, so typing in the URL field is never interrupted by a re-render. */
        const paint = () => {
            if (!mounted) return;
            if (running) {
                view.el.find('.ps-elapsed').text(`${Math.floor((Date.now() - startedAt) / 1000)}s elapsed`);
                return;
            }
            const g = guardState();
            view.el.find('.ps-run').prop('disabled', !g.ok).find('span').text(g.label);
            view.el.find('.ps-guard').toggleClass('is-hold', !g.ok).find('.ps-guard-text').text(g.note);
        };

        /* ----- template pieces ----- */

        const dial = (label, score) => {
            const c = 2 * Math.PI * 26;
            const fill = score == null ? 0 : (c * score) / 100;
            return `
        <div class="ps-dial ps-${grade(score) || 'none'}">
          <svg viewBox="0 0 64 64" aria-hidden="true">
            <circle class="ps-dial-track" cx="32" cy="32" r="26"/>
            <circle class="ps-dial-fill" cx="32" cy="32" r="26" stroke-dasharray="${fill.toFixed(1)} ${c.toFixed(1)}"/>
          </svg>
          <div class="ps-dial-n">${score == null ? '–' : score}</div>
          <div class="ps-dial-l">${esc(label)}</div>
        </div>`;
        };

        const resultBlock = (r, strategy) => {
            if (!r) return '';
            if (r.error) {
                return `<div class="callout" role="alert">${icon('alert-triangle')}<div><strong>${esc(humanize(strategy))} audit failed.</strong> ${esc(r.error)}</div></div>`;
            }
            const cats = CATEGORIES.filter(([k]) => r.scores[k] != null);
            const when = r.fetchedAt ? fmtDate(r.fetchedAt) : '';
            const reportFor = r.url || form.url;
            const peak = Math.max(1, ...r.opportunities.map((o) => o.savingsMs || 0));
            return `
        <section class="card ps-scores" aria-label="Scores">
          <div class="ps-dials">${cats.map(([k, label]) => dial(label, r.scores[k])).join('')}</div>
          <p class="ps-meta">
            ${r.url ? `<span class="mono">${esc(r.url)}</span>` : ''}
            ${when ? `<span class="meta">${esc(when)}</span>` : ''}
            ${reportFor ? `<a href="${esc(REPORT_URL(reportFor))}" target="_blank" rel="noopener">Full report ${icon('external-link')}</a>` : ''}
          </p>
        </section>
        ${r.warnings.length ? `<div class="callout">${icon('info')}<div>${r.warnings.map((w) => esc(w)).join('<br>')}</div></div>` : ''}

        <div class="cols">
          <section class="card card-quiet" aria-labelledby="ps-lab">
            <h2 class="eyebrow" id="ps-lab">Lab metrics</h2>
            ${r.lab.length ? `<ul class="rows">${r.lab.map((m) => `
              <li><span class="grow">${esc(m.label)} ${m.short ? `<span class="meta">${esc(m.short)}</span>` : ''}</span>
              <span class="pill ${grade(m.score) ? `pill-${grade(m.score)}` : ''}"><i class="dot"></i>${esc(m.display)}</span></li>`).join('')}</ul>`
                    : `<p class="muted pad">Lab metrics need the Performance category.</p>`}
          </section>

          <section class="card card-quiet" aria-labelledby="ps-field">
            <h2 class="eyebrow" id="ps-field">Real-user data</h2>
            ${r.field ? `
              <p class="pad row">
                <span class="pill ${fieldGrade(r.field.overall) ? `pill-${fieldGrade(r.field.overall)}` : ''}"><i class="dot"></i>${esc(fieldLabel(r.field.overall))}</span>
                ${r.field.originFallback ? '<span class="muted">Not enough traffic on this page; showing the whole origin.</span>' : ''}
              </p>
              <ul class="rows">${r.field.metrics.map((m) => `
                <li><span class="grow">${esc(m.label)}</span>
                <span class="pill ${fieldGrade(m.category) ? `pill-${fieldGrade(m.category)}` : ''}"><i class="dot"></i>${esc(m.value)}</span></li>`).join('')}</ul>`
                    : `<p class="muted pad">Chrome has no real-user data for this URL yet. Lab metrics still apply.</p>`}
          </section>
        </div>

        <section class="card card-quiet" aria-labelledby="ps-opps">
          <h2 class="eyebrow" id="ps-opps">Opportunities</h2>
          ${r.opportunities.length ? `<ul class="rows">${r.opportunities.map((o) => `
            <li><span class="grow">${esc(o.title)}</span>
            ${o.savingsBytes ? `<span class="meta">${Math.round(o.savingsBytes / 1024)} KB</span>` : ''}
            ${o.savingsMs != null ? `<span class="ps-bar" style="--w:${Math.max(6, Math.round(((o.savingsMs || 0) / peak) * 100))}%" aria-hidden="true"></span>` : ''}
            <span class="pill pill-warn">${o.savingsMs != null ? `~${esc(fmtMs(o.savingsMs))}` : esc(o.note || 'review')}</span></li>`).join('')}</ul>`
                    : `<p class="muted pad">No load-time savings found.</p>`}
        </section>`;
        };

        const template = () => {
            const both = results.mobile && results.desktop;
            const current = both ? results[tab] : results.mobile || results.desktop;
            const currentStrategy = both ? tab : results.mobile ? 'mobile' : 'desktop';
            const elapsed = running ? Math.floor((Date.now() - startedAt) / 1000) : 0;
            const g = running ? { ok: false, label: '', note: '' } : guardState();

            return `
      <div class="page ps">
        <header class="page-head row-between">
          <div><h1>Page audit</h1><p class="muted">Lighthouse scores and Core Web Vitals for any public page.</p></div>
          ${form.url ? `<button type="button" class="btn ps-terminal" ${running ? 'disabled' : ''}>${icon('terminal')} Run in terminal</button>` : ''}
        </header>

        <form class="card card-quiet ps-form" novalidate>
          <div class="ps-form-row">
            <label class="ps-field">
              <span>Page URL</span>
              <input class="ps-url" type="url" inputmode="url" autocomplete="url" spellcheck="false"
                placeholder="https://example.com" value="${esc(form.url)}" ${running ? 'disabled' : ''}>
            </label>
            <fieldset class="ps-seg" ${running ? 'disabled' : ''}>
              <legend>Device</legend>
              ${STRATEGIES.map(([v, label, ic]) => `
                <label class="ps-seg-opt"><input type="radio" name="ps-strategy" class="ps-strategy" value="${v}" ${form.strategy === v ? 'checked' : ''}>
                <span>${icon(ic)} ${label}</span></label>`).join('')}
            </fieldset>
          </div>
          <div class="ps-form-row">
            <fieldset class="ps-cats" ${running ? 'disabled' : ''}>
              <legend>Categories</legend>
              ${CATEGORIES.map(([v, label]) => `
                <label class="chip"><input type="checkbox" class="ps-cat" value="${v}" ${form.categories.has(v) ? 'checked' : ''}> ${label}</label>`).join('')}
            </fieldset>
            ${running
                    ? `<button type="button" class="btn ps-cancel">${icon('x')} Cancel</button>`
                    : `<button type="submit" class="btn btn-primary ps-run" ${g.ok ? '' : 'disabled'}>${icon('gauge')} <span>${esc(g.label)}</span></button>`}
          </div>
          ${running ? '' : `<p class="ps-guard${g.ok ? '' : ' is-hold'}" role="status">${icon('shield')}<span class="ps-guard-text">${esc(g.note)}</span></p>`}
          ${error ? `<p class="ps-error" role="alert">${esc(error)}</p>` : ''}
        </form>

        ${running ? `
        <section class="card card-quiet ps-running" aria-live="polite">
          ${icon('refresh-cw', 'spin')}
          <div><strong>${esc(progress || 'Starting audit')}</strong>
          <div class="muted">${esc(form.url)}</div>
          <div class="muted"><span class="ps-elapsed">${elapsed}s elapsed</span>. Google loads the page in a real browser, which usually takes 15 to 40 seconds. Mobile and desktop run one after the other.</div></div>
        </section>` : ''}

        ${current ? `
        <section class="ps-results">
          ${both ? `<div class="ps-tabs" role="tablist">${['mobile', 'desktop'].map((s) => `
            <button type="button" role="tab" class="ps-tab ${tab === s ? 'is-active' : ''}" aria-selected="${tab === s}" data-tab="${s}">
              ${icon(s === 'mobile' ? 'smartphone' : 'monitor')} ${s === 'mobile' ? 'Mobile' : 'Desktop'}</button>`).join('')}</div>` : ''}
          ${resultBlock(current, currentStrategy)}
        </section>` : !running ? `
        <section class="card card-quiet"><p class="muted pad">Enter a URL and run an audit. Each run calls Google PageSpeed Insights from the FEAR server, so the page has to be reachable from the internet.</p></section>` : ''}

        ${history.length ? `
        <section class="card card-quiet" aria-labelledby="ps-hist">
          <h2 class="eyebrow row-between" id="ps-hist">Recent audits
            <button type="button" class="btn btn-sm btn-ghost ps-clear-history">Clear</button></h2>
          <ul class="rows">${history.map((h, i) => `
            <li><button type="button" class="ps-history-item grow" data-i="${i}" ${running ? 'disabled' : ''}>
              <span class="mono">${esc(h.url)}</span> <span class="meta">${esc(h.strategy)}</span> <span class="meta">${esc(new Date(h.at).toLocaleString())}</span></button>
              ${h.performance != null ? `<span class="pill ${grade(h.performance) ? `pill-${grade(h.performance)}` : ''}"><i class="dot"></i>${h.performance}</span>` : ''}</li>`).join('')}</ul>
        </section>` : ''}
      </div>`;
        };

        /* ----- actions ----- */

        const runOne = (url, strategy, signal) =>
            Promise.resolve(sb.fire('api:pagespeed', {
                path: ROUTE, method: 'POST', signal,
                body: { url, strategy, categories: [...form.categories] },
            })).then((res) => {
                if (!res || !res.ok) return { error: (res && res.message) || `Request failed (${res && res.status})`, status: res && res.status };
                const r = normalize(res.data);
                return r || { error: 'The server returned no audit data.' };
            }).catch((err) => ({ error: (err && err.message) || 'Request failed' }));

        const stopRun = () => {
            running = false;
            controller = null;
        };

        const run = async () => {
            if (running) return;
            const t = parseTarget(form.url);
            if (t.error) { error = t.error; return draw(); }
            if (!form.categories.size) { error = 'Pick at least one category.'; return draw(); }

            const strategies = strategiesFor(form.strategy);
            const gate = guardCheck(t.host, limits(), strategies.length);
            if (!gate.ok) { error = `${gate.msg} Try again in ${fmtWait(gate.wait)}.`; return draw(); }

            form.url = t.url;
            error = '';
            progress = '';
            abortReason = '';
            results = { mobile: null, desktop: null };
            tab = strategies[0];
            running = true;
            startedAt = Date.now();
            controller = new AbortController();
            const { signal } = controller;
            draw();

            let anyOk = false;
            let firstError = '';
            try {
                for (let i = 0; i < strategies.length; i++) {
                    if (signal.aborted) break;
                    const s = strategies[i];
                    if (i > 0) {
                        // never load the site twice at once: let it recover between the two runs
                        progress = 'Pausing between runs so the site can recover…';
                        draw();
                        await sleep(GUARD.gapMs, signal);
                        if (signal.aborted) break;
                    }
                    progress = strategies.length > 1 ? `${humanize(s)} audit, ${i + 1} of ${strategies.length}` : `${humanize(s)} audit`;
                    draw();

                    guardStart(t.host, true);
                    const timer = setTimeout(() => { abortReason = 'timeout'; controller.abort(); }, GUARD.timeoutMs);
                    const r = await runOne(t.url, s, signal);
                    clearTimeout(timer);

                    if (signal.aborted) {
                        if (abortReason === 'timeout') {
                            results[s] = { error: `No answer after ${GUARD.timeoutMs / 1000} seconds, so the audit was stopped.` };
                            guardOutcome(t.host, 'fail');
                            firstError = firstError || results[s].error;
                        }
                        break;
                    }
                    results[s] = r;
                    if (r.error) {
                        guardOutcome(t.host, r.status === 429 ? 'limited' : 'fail');
                        firstError = firstError || r.error;
                        draw();
                        break; // don't send the second run to a site whose first one just failed
                    }
                    anyOk = true;
                    guardOutcome(t.host, 'ok');
                    draw();
                }
            } finally {
                guardRelease();
                stopRun();
            }

            if (abortReason === 'user') error = 'Audit cancelled. It may still finish on Google\'s side, so the wait before the next run still applies.';
            if (anyOk) {
                const good = Object.values(results).find((r) => r && !r.error);
                history = [{
                    url: t.url, strategy: form.strategy, at: Date.now(),
                    performance: good && good.scores.performance != null ? good.scores.performance : null,
                }, ...history.filter((h) => !(h.url === t.url && h.strategy === form.strategy))].slice(0, HISTORY_MAX);
                saveHistory(history);
                toast('ok', `Audit finished for ${t.host}`);
            } else if (firstError) {
                toast('bad', firstError);
            }
            draw();
        };

        const events = {
            'submit .ps-form': (e) => { e.preventDefault(); run(); },
            'input .ps-url': (e) => { form.url = e.currentTarget.value; touched = true; paint(); },
            'change .ps-strategy': (e) => { form.strategy = e.currentTarget.value; touched = true; paint(); },
            'change .ps-cat': (e) => {
                const v = e.currentTarget.value;
                if (e.currentTarget.checked) form.categories.add(v); else form.categories.delete(v);
            },
            'click .ps-cancel': () => { abortReason = 'user'; if (controller) controller.abort(); },
            'click .ps-tab': (e) => { tab = String($(e.currentTarget).data('tab')); draw(); },
            'click .ps-history-item': (e) => {
                const h = history[Number($(e.currentTarget).data('i'))];
                if (!h) return;
                form.url = h.url;
                form.strategy = h.strategy;
                touched = true;
                run();
            },
            'click .ps-clear-history': () => { history = []; saveHistory(history); draw(); },
            'click .ps-terminal': () => {
                const t = parseTarget(form.url);
                if (t.error) { error = t.error; return draw(); }
                // the terminal runs the same audit on the server, so it counts against the same limits
                const gate = guardCheck(t.host, limits(), 1);
                if (!gate.ok) { error = `${gate.msg} Try again in ${fmtWait(gate.wait)}.`; return draw(); }
                guardStart(t.host, false);
                const strategy = form.strategy === 'both' ? 'mobile' : form.strategy;
                location.hash = 'terminal';
                sb.emit('terminal:run', { cmd: `${COMMAND} ${t.url} ${strategy}` });
            },
        };

        const flush = () => {
            const p = pending;
            pending = null;
            if (!mounted) return;
            if (p === 'run') run();
            else if (p === 'focus') view.el.find('.ps-url').trigger('focus');
        };

        const mount = () => {
            view = sb.View({ el: '#view-pagespeed', template, events });
            mounted = true;
            prefill();
            draw();
            ticker = setInterval(paint, 1000);
            // settings may not have been read yet: pick up the defaults, then act on any queued request
            refreshCfg().then(() => {
                if (!mounted) return;
                if (prefill()) draw();
                flush();
            });
        };
        const unmount = () => {
            if (!mounted) return;
            mounted = false;
            clearInterval(ticker);
            ticker = null;
            abortReason = 'user';
            if (controller) controller.abort();
            stopRun();
            view.destroy();
        };

        return {
            load() {
                refreshCfg();
                sb.add('view:mount', (m) => { if (m.name === 'pagespeed') mount(); });
                sb.add('route:start', (m) => { if (mounted && m.path !== 'pagespeed') unmount(); });
                sb.add('settings:changed', (s) => {
                    applyCfg(s);
                    if (mounted) { if (prefill()) draw(); else paint(); }
                });
                // other views can start an audit: sb.emit('pagespeed:run', { url, strategy })
                // If the view isn't mounted yet the request is queued and handled right after it mounts.
                sb.add('pagespeed:run', (req) => {
                    const url = req && req.url;
                    if (url) { form.url = url; touched = true; }
                    if (req && STRATEGIES.some(([v]) => v === req.strategy)) { form.strategy = req.strategy; touched = true; }
                    location.hash = 'pagespeed';
                    if (!mounted) { pending = url ? 'run' : 'focus'; return null; }
                    if (url) return run();
                    draw();
                    view.el.find('.ps-url').trigger('focus');
                    return null;
                });
            },
            unload() { unmount(); },
        };
    });
}