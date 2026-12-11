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

function normalizeUrl(raw) {
    let v = String(raw || '').trim();
    if (!v) return null;
    if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
    try {
        const u = new URL(v);
        return /\./.test(u.hostname) ? u.href : null;
    } catch { return null; }
}

function savingsOf(a) {
    const d = a.details || {};
    if (d.overallSavingsMs > 0) return d.overallSavingsMs;
    const m = a.metricSavings || {};
    return Math.max(0, m.LCP || 0, m.FCP || 0, m.TBT || 0);
}

/** Raw PSI v5 response or a server-side summary -> one shape for the template. */
function normalize(payload) {
    const d = payload && (payload.result || payload.data || payload);
    if (!d || typeof d !== 'object') return null;

    const lr = d.lighthouseResult;
    if (!lr) {
        return {
            url: d.url || d.finalUrl || '',
            fetchedAt: d.fetchedAt || d.fetchTime || new Date().toISOString(),
            scores: d.scores || {},
            lab: Array.isArray(d.lab) ? d.lab : [],
            field: d.field || null,
            opportunities: Array.isArray(d.opportunities) ? d.opportunities : [],
            warnings: d.warnings || [],
        };
    }

    const audits = lr.audits || {};
    const scores = {};
    Object.entries(lr.categories || {}).forEach(([k, c]) => {
        if (c && c.score != null) scores[k] = Math.round(c.score * 100);
    });

    const lab = LAB.filter(([id]) => audits[id]).map(([id, label, short]) => ({
        id, label, short,
        display: audits[id].displayValue || '–',
        score: audits[id].score == null ? null : Math.round(audits[id].score * 100),
    }));

    const opportunities = Object.values(audits)
        .filter((a) => a && a.score != null && a.score < 0.9 && savingsOf(a) > 0)
        .sort((a, b) => savingsOf(b) - savingsOf(a))
        .slice(0, 10)
        .map((a) => ({
            id: a.id,
            title: a.title,
            savingsMs: Math.round(savingsOf(a)),
            savingsBytes: (a.details && a.details.overallSavingsBytes) || 0,
        }));

    const le = d.loadingExperience;
    const field = le && le.metrics && Object.keys(le.metrics).length ? {
        overall: le.overall_category,
        originFallback: !!le.origin_fallback,
        metrics: FIELD.filter(([k]) => le.metrics[k]).map(([k, label, fmt]) => ({
            label,
            value: fmt(le.metrics[k].percentile),
            category: le.metrics[k].category,
        })),
    } : null;

    return {
        url: lr.finalDisplayedUrl || lr.finalUrl || d.id || '',
        fetchedAt: lr.fetchTime || d.analysisUTCTimestamp || new Date().toISOString(),
        scores, lab, field, opportunities,
        warnings: lr.runWarnings || [],
    };
}

function loadHistory() {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch { return []; }
}
function saveHistory(list) {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, HISTORY_MAX))); } catch { /* private mode */ }
}

export default function register(FEAR) {
    FEAR.create('pagespeed', (sb) => {
        let view = null;
        let mounted = false;

        const form = { url: '', strategy: 'mobile', categories: new Set(CATEGORIES.map(([k]) => k)) };
        let results = { mobile: null, desktop: null }; // normalized result or { error }
        let tab = 'mobile';
        let running = false;
        let startedAt = 0;
        let ticker = null;
        let controller = null;
        let error = '';
        let history = loadHistory();

        const toast = (type, text) => sb.emit('toast', { type, text }).catch(() => { });
        const draw = () => mounted && view.render({});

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
                return `<div class="callout">${icon('alert-triangle')}<div><strong>${esc(strategy)} audit failed.</strong> ${esc(r.error)}</div></div>`;
            }
            const cats = CATEGORIES.filter(([k]) => r.scores[k] != null);
            return `
        <div class="ps-dials">${cats.map(([k, label]) => dial(label, r.scores[k])).join('')}</div>
        <p class="muted ps-meta">
          ${esc(r.url)} · ${esc(new Date(r.fetchedAt).toLocaleString())}
          · <a href="${esc(REPORT_URL(r.url))}" target="_blank" rel="noopener">Full report ${icon('external-link')}</a>
        </p>
        ${r.warnings.length ? `<div class="callout">${icon('info')}<div>${r.warnings.map((w) => esc(w)).join('<br>')}</div></div>` : ''}

        <div class="cols">
          <section class="panel">
            <h2>${icon('activity')} Lab metrics</h2>
            ${r.lab.length ? `<ul class="rows">${r.lab.map((m) => `
              <li><span class="grow">${esc(m.label)} <span class="muted">${esc(m.short || '')}</span></span>
              <span class="pill ${grade(m.score) ? `pill-${grade(m.score)}` : ''}"><i class="dot"></i>${esc(m.display)}</span></li>`).join('')}</ul>`
                    : `<p class="muted pad">Lab metrics need the Performance category.</p>`}
          </section>

          <section class="panel">
            <h2>${icon('users')} Real-user data</h2>
            ${r.field ? `
              <p class="pad">
                <span class="pill pill-${fieldGrade(r.field.overall)}"><i class="dot"></i>${esc(fieldLabel(r.field.overall))}</span>
                ${r.field.originFallback ? '<span class="muted">Not enough traffic on this page; showing the whole origin.</span>' : ''}
              </p>
              <ul class="rows">${r.field.metrics.map((m) => `
                <li><span class="grow">${esc(m.label)}</span>
                <span class="pill pill-${fieldGrade(m.category)}"><i class="dot"></i>${esc(m.value)}</span></li>`).join('')}</ul>`
                    : `<p class="muted pad">Chrome has no real-user data for this URL yet. Lab metrics still apply.</p>`}
          </section>
        </div>

        <section class="panel">
          <h2>${icon('zap')} Opportunities</h2>
          ${r.opportunities.length ? `<ul class="rows">${r.opportunities.map((o) => `
            <li><span class="grow">${esc(o.title)}</span>
            <span class="muted">${o.savingsBytes ? `${Math.round(o.savingsBytes / 1024)} KB · ` : ''}</span>
            <span class="pill pill-warn">~${esc(fmtMs(o.savingsMs))}</span></li>`).join('')}</ul>`
                    : `<p class="muted pad">No load-time savings found.</p>`}
        </section>`;
        };

        const template = () => {
            const both = results.mobile && results.desktop;
            const current = both ? results[tab] : results.mobile || results.desktop;
            const currentStrategy = both ? tab : results.mobile ? 'mobile' : 'desktop';
            const elapsed = running ? Math.floor((Date.now() - startedAt) / 1000) : 0;

            return `
      <div class="page ps">
        <header class="page-head row-between">
          <div><h1>PageSpeed</h1><p class="muted">Lighthouse scores and Core Web Vitals for any public page.</p></div>
          ${form.url ? `<button type="button" class="btn ps-terminal" ${running ? 'disabled' : ''}>${icon('terminal')} Run in terminal</button>` : ''}
        </header>

        <form class="panel ps-form" novalidate>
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
                    : `<button type="submit" class="btn btn-primary">${icon('gauge')} Run audit</button>`}
          </div>
          ${error ? `<p class="ps-error" role="alert">${esc(error)}</p>` : ''}
        </form>

        ${running ? `
        <section class="panel ps-running" aria-live="polite">
          ${icon('refresh-cw', 'spin')}
          <div><strong>Auditing ${esc(form.url)}</strong>
          <div class="muted">${elapsed}s elapsed. Google loads the page in a real browser, which usually takes 15 to 40 seconds.</div></div>
        </section>` : ''}

        ${current ? `
        <section class="ps-results">
          ${both ? `<div class="ps-tabs" role="tablist">${['mobile', 'desktop'].map((s) => `
            <button type="button" role="tab" class="ps-tab ${tab === s ? 'is-active' : ''}" aria-selected="${tab === s}" data-tab="${s}">
              ${icon(s === 'mobile' ? 'smartphone' : 'monitor')} ${s === 'mobile' ? 'Mobile' : 'Desktop'}</button>`).join('')}</div>` : ''}
          ${resultBlock(current, currentStrategy)}
        </section>` : !running ? `
        <section class="panel"><p class="muted pad">Enter a URL and run an audit. Each run calls Google PageSpeed Insights from the FEAR server, so the page has to be reachable from the internet.</p></section>` : ''}

        ${history.length ? `
        <section class="panel">
          <h2 class="row-between">${icon('clock')} Recent audits
            <button type="button" class="btn btn-sm btn-ghost ps-clear-history">Clear</button></h2>
          <ul class="rows">${history.map((h, i) => `
            <li><button type="button" class="ps-history-item grow" data-i="${i}" ${running ? 'disabled' : ''}>
              <span class="mono">${esc(h.url)}</span> <span class="muted">${esc(h.strategy)} · ${esc(new Date(h.at).toLocaleString())}</span></button>
              ${h.performance != null ? `<span class="pill pill-${grade(h.performance)}"><i class="dot"></i>${h.performance}</span>` : ''}</li>`).join('')}</ul>
        </section>` : ''}
      </div>`;
        };

        /* ----- actions ----- */

        const runOne = (url, strategy, signal) =>
            sb.fire('api:pagespeed', {
                path: ROUTE, method: 'POST', signal,
                body: { url, strategy, categories: [...form.categories] },
            }).then((res) => {
                if (!res.ok) return { error: res.message || `Request failed (${res.status})` };
                const r = normalize(res.data);
                return r || { error: 'The server returned no audit data.' };
            });

        const stopRun = () => {
            running = false;
            clearInterval(ticker);
            ticker = null;
            controller = null;
        };

        const run = async () => {
            if (running) return;
            const url = normalizeUrl(form.url);
            if (!url) { error = 'Enter a full public URL, for example https://example.com'; return draw(); }
            if (!form.categories.size) { error = 'Pick at least one category.'; return draw(); }

            form.url = url;
            error = '';
            results = { mobile: null, desktop: null };
            tab = form.strategy === 'desktop' ? 'desktop' : 'mobile';
            running = true;
            startedAt = Date.now();
            controller = new AbortController();
            const { signal } = controller;
            ticker = setInterval(draw, 1000);
            draw();

            const strategies = form.strategy === 'both' ? ['mobile', 'desktop'] : [form.strategy];
            const out = await Promise.all(strategies.map((s) => runOne(url, s, signal)));

            const cancelled = signal.aborted;
            stopRun();
            if (cancelled) { error = 'Audit cancelled.'; return draw(); }

            strategies.forEach((s, i) => { results[s] = out[i]; });
            const good = out.find((r) => !r.error);
            if (good) {
                history = [{
                    url, strategy: form.strategy, at: Date.now(),
                    performance: good.scores.performance != null ? good.scores.performance : null,
                }, ...history.filter((h) => !(h.url === url && h.strategy === form.strategy))].slice(0, HISTORY_MAX);
                saveHistory(history);
                toast('ok', `Audit finished for ${new URL(url).hostname}`);
            } else {
                toast('bad', out[0].error);
            }
            draw();
        };

        const events = {
            'submit .ps-form': (e) => { e.preventDefault(); run(); },
            'input .ps-url': (e) => { form.url = e.currentTarget.value; },
            'change .ps-strategy': (e) => { form.strategy = e.currentTarget.value; },
            'change .ps-cat': (e) => {
                const v = e.currentTarget.value;
                if (e.currentTarget.checked) form.categories.add(v); else form.categories.delete(v);
            },
            'click .ps-cancel': () => controller && controller.abort(),
            'click .ps-tab': (e) => { tab = String($(e.currentTarget).data('tab')); draw(); },
            'click .ps-history-item': (e) => {
                const h = history[Number($(e.currentTarget).data('i'))];
                if (!h) return;
                form.url = h.url;
                form.strategy = h.strategy;
                run();
            },
            'click .ps-clear-history': () => { history = []; saveHistory(history); draw(); },
            'click .ps-terminal': () => {
                const url = normalizeUrl(form.url);
                if (!url) { error = 'Enter a full public URL first.'; return draw(); }
                const strategy = form.strategy === 'both' ? 'mobile' : form.strategy;
                location.hash = 'terminal';
                sb.emit('terminal:run', { cmd: `${COMMAND} ${url} ${strategy}` });
            },
        };

        const mount = () => {
            view = sb.View({ el: '#view-pagespeed', template, events });
            mounted = true;
            draw();
        };
        const unmount = () => {
            if (!mounted) return;
            mounted = false;
            if (controller) controller.abort();
            stopRun();
            view.destroy();
        };

        return {
            load() {
                sb.add('view:mount', (m) => { if (m.name === 'pagespeed') mount(); });
                sb.add('route:start', (m) => { if (mounted && m.path !== 'pagespeed') unmount(); });
                // other views can start an audit: sb.emit('pagespeed:run', { url, strategy })
                sb.add('pagespeed:run', (req) => {
                    form.url = (req && req.url) || form.url;
                    if (req && req.strategy) form.strategy = req.strategy;
                    location.hash = 'pagespeed';
                    return mounted ? run() : null;
                });
            },
            unload() { unmount(); },
        };
    });
}