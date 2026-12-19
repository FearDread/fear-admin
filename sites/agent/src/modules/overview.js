// overview: agent health, fleet health, modules, services, recent audits and one-click commands.
// Markup uses the index-D1DfO-qg.css template: .card / .card-quiet, .eyebrow headings, .live-dot, .meta.
// Animated cells (count-up numbers, sweeping ring, staggered fleet cells, sparkline) come from lib/cells.js,
// which is ported from faivra.js. They play once, on the first render that has data, and after that only
// the numbers that actually changed animate, so the 15-second refresh never replays the intro.
import { esc } from '../lib/format.js';
import { icon } from '../lib/icons.js';
import { enhance, glassPointer, ago } from '../lib/cells.js';
import { createFleetHealthModule } from '../lib/fleet.js';
import { graphs } from '../lib/graphs.js';

const $ = window.jQuery;
const QUICK = ['status', 'version', 'service-list', 'ai-status', 'proxy-status', 'help'];

// Written by the Page audit module (pagespeed.js). Same keys, read-only here.
const AUDIT_HISTORY_KEY = 'fear:pagespeed:history';
const AUDIT_GUARD_KEY = 'fear:pagespeed:guard:v1';
const RING_C = 2 * Math.PI * 44;

const grade = (score) => (score == null ? '' : score >= 90 ? 'ok' : score >= 50 ? 'warn' : 'bad');

const readJson = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; } };
const hostOf = (url) => { try { return new URL(url).hostname; } catch { return String(url || ''); } };

/** Audit history (newest first) -> the pieces the overview needs. */
function auditSummary() {
    const raw = readJson(AUDIT_HISTORY_KEY, []);
    const list = (Array.isArray(raw) ? raw : []).filter((h) => h && h.url && h.at);
    const now = Date.now();
    const hosts = readJson(AUDIT_GUARD_KEY, { hosts: {} }).hosts || {};

    const sites = [];
    const seen = new Set();
    list.forEach((h) => {
        const host = hostOf(h.url);
        if (seen.has(host)) return;
        seen.add(host);
        const paused = !!(hosts[host] && hosts[host].openUntil > now);
        sites.push({ host, score: h.performance, strategy: h.strategy, at: h.at, paused });
    });

    const scored = sites.filter((s) => s.score != null);
    const avg = scored.length ? Math.round(scored.reduce((a, s) => a + s.score, 0) / scored.length) : null;
    const today = list.filter((h) => now - h.at < 24 * 3600e3).length;
    const trend = list.filter((h) => h.performance != null).slice(0, 12).reverse().map((h) => h.performance);
    return { list, sites, avg, today, trend };
}

export default function register(FEAR) {
    FEAR.create('overview', (sb) => {
        let view = null;
        let mounted = false;
        let poll = null;
        let offPointer = null;
        let stopGraphs = [];
        let data = null;
        let session = { user: null, online: false };
        let error = '';
        let loading = false;
        let introDone = false;
        let intro = false;
        const shown = new Map();

        const toast = (type, text) => sb.emit('toast', { type, text }).catch(() => { });

        const cleanupGraphs = () => {
            while (stopGraphs.length) {
                const stop = stopGraphs.pop();
                if (typeof stop === 'function') stop();
            }
        };

        const buildFleet = (audits) => {
            const modules = Object.entries((data && data.modules) || {}).map(([n, m]) => {
                const ready = m.status === 'ready';
                return { name: m.displayName || n, state: ready && m.configured !== false ? 'ok' : ready ? 'warn' : 'bad', label: ready && m.configured === false ? 'not configured' : String(m.status || 'unknown') };
            });
            const services = Object.entries((data && data.services) || {}).map(([n, st]) => (
                { name: n, state: st === 'running' ? 'ok' : 'idle', label: String(st) }));
            const sites = audits.sites.map((s) => ({
                name: s.host,
                state: s.paused ? 'warn' : grade(s.score) || 'idle',
                label: s.paused ? 'audits paused' : s.strategy,
                score: s.score,
                at: s.at,
            }));
            const groups = [
                { title: 'Agent', cells: [{ name: 'FEAR agent', state: session.online ? 'ok' : 'bad', label: session.online ? 'connected' : 'offline' }] },
                { title: 'Modules', cells: modules },
                { title: 'Services', cells: services },
                { title: 'Sites', cells: sites },
            ].filter((g) => g.cells.length);

            const all = groups.flatMap((g) => g.cells);
            const idle = all.filter((c) => c.state === 'idle').length;
            const counted = all.filter((c) => c.state !== 'idle');
            const healthy = counted.filter((c) => c.state === 'ok').length;
            const pct = counted.length ? Math.round((healthy / counted.length) * 100) : null;
            return { groups, healthy, total: counted.length, idle, pct };
        };

        const cell = (c, i) => `
          <div class="cell cell-${c.state}" style="--i:${i}">
            <span class="cell-name" title="${esc(c.name)}">${esc(c.name)}</span>
            ${c.score != null ? `<span class="cell-score">${esc(c.score)}</span>` : ''}
            <span class="cell-state"><i class="dot"></i>${esc(c.label)}${c.at ? ` <span class="meta">${esc(ago(c.at))}</span>` : ''}</span>
          </div>`;

        const fleetCard = (f) => {
            const tone = f.pct == null ? '' : f.pct >= 90 ? 'ok' : f.pct >= 60 ? 'warn' : 'bad';
            let n = 0;
            return `
          <section class="card card-quiet fleet" aria-labelledby="ov-fleet">
            <h2 class="eyebrow" id="ov-fleet">Fleet health</h2>
            <div class="fleet-head">
              <div id="fleet-health"></div>
              <div class="fleet-sum">
                <div class="fleet-line"><strong class="mono">${f.healthy}</strong> of <strong class="mono">${f.total}</strong> healthy</div>
                <p class="muted">${f.idle ? `${f.idle} stopped service${f.idle === 1 ? '' : 's'} not counted. ` : ''}A cell turns amber when something needs setup and red when it is down.</p>
              </div>
            </div>
            <div class="fleet-groups">
              ${f.groups.length ? f.groups.map((g) => `
              <div class="fleet-group">
                <h3 class="meta">${esc(g.title)}</h3>
                <div class="fleet-grid">${g.cells.map((c) => cell(c, n++)).join('')}</div>
              </div>`).join('') : '<p class="muted">Connect the agent to see its modules and services.</p>'}
            </div>
          </section>`;
        };

        const topologySection = () => {
            const audits = auditSummary();
            const fleet = buildFleet(audits);

            return `
            <section class="card card-quiet graph-card" aria-labelledby="ov-fleet-graph">
              <h2 class="eyebrow row-between" id="ov-fleet-graph">
                <span>Rack topology</span>
                <span class="meta">Hover blades for CPU and RTT</span>
              </h2>
              <div class="graph-stage graph-stage-wide">
                <canvas id="fleet-net" class="graph-canvas" role="img" aria-label="Edge, app fleet, and data tier rack topology"></canvas>
              </div>
            </section>
          </section>

            ${fleetCard(fleet)}

                    <section class="graph-stack" aria-label="Live infrastructure graphs">
            <div class="cols graph-cols">
              <section class="card card-quiet graph-card" aria-labelledby="ov-net-graph">
                <h2 class="eyebrow row-between" id="ov-net-graph">
                  <span>Service mesh</span>
                  <span class="meta">Drag nodes</span>
                </h2>
                <div class="graph-stage">
                  <canvas id="net-graph" class="graph-canvas" role="img" aria-label="Interactive service dependency graph"></canvas>
                </div>
              </section>

              <section class="card card-quiet graph-card" aria-labelledby="ov-globe-graph">
                <h2 class="eyebrow row-between" id="ov-globe-graph">
                  <span>Global edge routing</span>
                  <span class="meta">Drag to rotate</span>
                </h2>
                <div class="graph-stage">
                  <canvas id="globe-net" class="graph-canvas" role="img" aria-label="Rotating globe showing regional server links"></canvas>
                </div>
              </section>
            </div>
           `;
        }
        /* ----- stat tiles ----- */

        const stat = (key, ic, label, value, sub) => {
            const isNum = typeof value === 'number' && Number.isFinite(value);
            return `
      <div class="stat card">
        <div class="stat-ic">${icon(ic)}</div>
        <div>
          <div class="stat-v">${isNum ? `<span class="count-up" data-key="${key}" data-value="${value}">${value}</span>` : esc(value)}</div>
          <div class="stat-l">${esc(label)}</div>
          ${sub ? `<div class="stat-s">${esc(sub)}</div>` : ''}
        </div>
      </div>`;
        };

        const modulePill = (m) => {
            if (m.status === 'ready' && m.configured === false) return `<span class="pill pill-warn"><i class="dot"></i>Not configured</span>`;
            return `<span class="pill ${m.status === 'ready' ? 'pill-ok' : 'pill-bad'}"><i class="dot"></i>${esc(m.status)}</span>`;
        };

        /* ----- recent audits ----- */

        const spark = (trend) => {
            if (trend.length < 2) return '';
            const W = 240, H = 56, P = 6;
            const pts = trend.map((v, i) => [P + (i * (W - 2 * P)) / (trend.length - 1), P + (1 - v / 100) * (H - 2 * P)]);
            const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
            const area = `${line} L${pts[pts.length - 1][0].toFixed(1)} ${H} L${pts[0][0].toFixed(1)} ${H} Z`;
            const last = pts[pts.length - 1];
            return `
            <svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Performance trend over the last ${trend.length} audits">
              <path class="spark-area" d="${area}"/>
              <path class="spark-line" d="${line}" pathLength="1"/>
              <circle class="spark-dot" cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3"/>
            </svg>`;
        };

        const auditsCard = (a) => `
          <section class="card card-quiet" aria-labelledby="ov-audits">
            <h2 class="eyebrow row-between" id="ov-audits">Recent audits
              <button type="button" class="btn btn-sm btn-ghost" data-action="goto:pagespeed">Open page audit</button></h2>
            ${a.list.length ? `
            <div class="audit-trend">
              ${spark(a.trend)}
              <div class="audit-trend-meta">
                <span class="meta">Performance trend</span>
                ${a.avg != null ? `<span class="pill pill-${grade(a.avg)}"><i class="dot"></i>avg ${a.avg}</span>` : ''}
              </div>
            </div>
            <ul class="rows is-scroll">${a.list.slice(0, 6).map((h, i) => `
              <li>
                <span class="grow"><span class="mono">${esc(hostOf(h.url))}</span> <span class="meta">${esc(h.strategy)}</span> <span class="meta">${esc(ago(h.at))}</span></span>
                ${h.performance != null ? `<span class="pill pill-${grade(h.performance)}"><i class="dot"></i>${esc(h.performance)}</span>` : '<span class="meta">no score</span>'}
                <button type="button" class="icon-btn btn-rerun" data-i="${i}" title="Run this audit again" aria-label="Run the audit for ${esc(hostOf(h.url))} again">${icon('refresh-cw')}</button>
              </li>`).join('')}</ul>`
                : `<div class="pad"><p class="muted">No audits yet. Run one to start tracking scores here.</p>
                   <button type="button" class="btn btn-sm" data-action="goto:pagespeed">${icon('gauge')} Run an audit</button></div>`}
          </section>`;

        /* ----- page ----- */

        const template = () => {
            const s = (data && data.stats) || {};
            const v = data && data.version && (data.version.version || data.version.agentVersion);
            const mods = Object.entries((data && data.modules) || {});
            const svcs = Object.entries((data && data.services) || {});
            const offline = !session.online;
            const audits = auditSummary();
            const fleet = buildFleet(audits);
            const num = (x) => (x != null ? x : '–');

            return `
      <div class="page${intro ? ' anim' : ''}">
        <header class="page-head row-between">
          <div>
            <h1>Overview</h1>
            <p class="row" style="gap:8px">
              ${session.online ? '<i class="live-dot"></i><span>Agent connected</span>' : '<i class="dot dot-bad"></i><span>Agent offline</span>'}
              ${v ? `<span class="meta">v${esc(v)}</span>` : ''}
              ${session.user ? `<span class="meta">${esc(session.user.email)}</span>` : ''}
            </p>
          </div>
          <div class="row">
            <button type="button" class="btn btn-ghost btn-refresh">${icon('refresh-cw', loading ? 'spin' : '')} Refresh</button>
            <button type="button" class="btn" data-action="goto:chat">${icon('message-square')} AI chat</button>
            <button type="button" class="btn btn-primary" data-action="goto:terminal">${icon('terminal')} Open terminal</button>
          </div>
        </header>

        ${offline ? `
        <div class="callout" role="status">
          ${icon('wifi-off')}
          <div><strong>Agent not connected.</strong> ${esc(error || 'Sign in with an admin account to use the agent.')}</div>
          <button type="button" class="btn btn-primary btn-sm" data-action="${session.user ? 'retry' : 'login'}">${session.user ? 'Retry' : icon('log-in') + ' Sign in'}</button>
        </div>` : ''}

        <div class="stat-grid">
          ${stat('modules', 'cpu', 'Modules loaded', num(s.modulesLoaded))}
          ${stat('services', 'zap', 'Services running', num(s.servicesRunning), svcs.length ? `of ${svcs.length}` : '')}
          ${stat('history', 'activity', 'Commands run', num(s.commandHistory))}
          ${stat('perf', 'gauge', 'Avg performance', audits.avg == null ? '–' : audits.avg, audits.sites.length ? `across ${audits.sites.length} site${audits.sites.length === 1 ? '' : 's'}` : 'no audits yet')}
          ${stat('audits', 'clock', 'Audits today', audits.today, 'last 24 hours')}
        </div>

        ${topologySection()}

        <div class="cols">
          <section class="card card-quiet" aria-labelledby="ov-mods">
            <h2 class="eyebrow" id="ov-mods">Modules</h2>
            ${mods.length ? `<ul class="rows is-scroll">${mods.map(([n, m]) => `
              <li>
                <span class="grow">${esc(m.displayName || n)}${m.provider ? ` <span class="meta">${esc(m.provider)}</span>` : ''}</span>
                ${modulePill(m)}
              </li>`).join('')}</ul>`
                    : `<p class="muted pad">${offline ? 'Connect the agent to see its modules.' : 'The agent reported no modules.'}</p>`}
          </section>

          <div class="stack">
            <section class="card card-quiet" aria-labelledby="ov-svcs">
              <h2 class="eyebrow" id="ov-svcs">Background services</h2>
              ${svcs.length ? `<ul class="rows is-scroll">${svcs.map(([n, st]) => `
                <li>
                  ${st === 'running' ? '<i class="live-dot" aria-hidden="true"></i>' : '<i class="dot" aria-hidden="true"></i>'}
                  <span class="grow mono">${esc(n)}</span>
                  <span class="pill ${st === 'running' ? 'pill-ok' : ''}">${esc(st)}</span>
                  <button type="button" class="btn btn-sm btn-svc" data-svc="${esc(n)}" data-to="${st === 'running' ? 'stop' : 'start'}">${icon(st === 'running' ? 'square' : 'play')} ${st === 'running' ? 'Stop' : 'Start'}</button>
                </li>`).join('')}</ul>`
                    : `<p class="muted pad">No services are registered with the agent.</p>`}
            </section>
            <section class="card card-quiet" aria-labelledby="ov-cmds">
              <h2 class="eyebrow" id="ov-cmds">Quick commands</h2>
              <div class="chips pad">${QUICK.map((c) => `<button type="button" class="chip btn-cmd" data-cmd="${c}">${c}</button>`).join('')}</div>
            </section>
          </div>
        </div>

        ${auditsCard(audits)}
      </div>`;
        };

        const buildLiveFleetGraph = () => {
            const nodes = [
                {
                    id: 'agent-core',
                    label: 'fear-agent',
                    tier: 0,
                    status: session.online ? 'healthy' : 'down',
                    cpu: session.online ? 32 : 0,
                    rtt: session.online ? 'online' : 'offline',
                },
            ];

            Object.entries((data && data.modules) || {}).slice(0, 5).forEach(([name, mod]) => {
                const ready = mod && mod.status === 'ready';
                const configured = !(mod && mod.configured === false);
                const status = ready && configured ? 'healthy' : ready ? 'degraded' : 'down';
                nodes.push({
                    id: `mod-${name}`,
                    label: (mod && mod.displayName) || name,
                    tier: 1,
                    status,
                    cpu: status === 'healthy' ? 42 : status === 'degraded' ? 76 : 12,
                    rtt: status === 'healthy' ? 'ready' : status === 'degraded' ? 'setup' : String((mod && mod.status) || 'down'),
                });
            });

            Object.entries((data && data.services) || {}).slice(0, 5).forEach(([name, st]) => {
                const running = st === 'running';
                nodes.push({
                    id: `svc-${name}`,
                    label: name,
                    tier: 2,
                    status: running ? 'healthy' : 'degraded',
                    cpu: running ? 36 : 8,
                    rtt: String(st || 'stopped'),
                    service: name,
                    running,
                });
            });

            return nodes.length > 1 ? { nodes } : null;
        };
        const buildLiveNetGraph = () => {
            const entries = Object.entries((data && data.modules) || {}).slice(0, 6);
            if (!entries.length) return null;

            const nodes = [
                {
                    id: 'gateway',
                    label: 'Gateway',
                    tone: session.online ? 'primary' : 'bad',
                },
                ...entries.map(([name, mod]) => {
                    const ready = mod && mod.status === 'ready';
                    const configured = !(mod && mod.configured === false);
                    return {
                        id: `mod-${name}`,
                        label: (mod && mod.displayName) || name,
                        tone: ready && configured ? 'ok' : ready ? 'warn' : 'bad',
                    };
                }),
            ];

            return { nodes };
        };

        const afterRender = () => {
            cleanupGraphs();

            const root = $('#view-overview')[0];
            const fleetHost = $('#fleet-health')[0];
            /*
            if (fleetHost) {
                const fleetUi = createFleetHealthModule(fleetHost, [
                    { id: 'ava', name: 'Ava', role: 'AI Receptionist', status: 'active', pending: 2, load: 48, lastCheck: '2026-12-19 13:45' },
                    { id: 'remy', name: 'Remy', role: 'Inbox Agent', status: 'active', pending: 1, load: 54, lastCheck: '2026-12-19 13:45' },
                    { id: 'nova', name: 'Nova', role: 'Sales Follow-up Agent', status: 'active', pending: 1, load: 62, lastCheck: '2026-12-19 13:44' },
                    { id: 'iris', name: 'Iris', role: 'Meeting Prep Agent', status: 'active', pending: 0, load: 31, lastCheck: '2026-12-19 13:45' },
                    { id: 'otto', name: 'Otto', role: 'Onboarding Agent', status: 'degraded', pending: 1, load: 81, lastCheck: '2026-12-19 13:42' },
                    { id: 'sage', name: 'Sage', role: 'Account Health Agent', status: 'active', pending: 1, load: 39, lastCheck: '2026-12-19 13:45' },
                    { id: 'atlas', name: 'Atlas', role: 'Insights Analyst', status: 'paused', pending: 0, load: 0, lastCheck: '2026-12-14 09:00' },
                ], {
                    onConfigure(member) {
                        console.log('Configure:', member);
                    },
                });

                fleetUi.pulse('ava');
                fleetUi.setHighlight('iris');
            }
            */
            let serviceBusy = false;

            stopGraphs = [
                graphs.net(buildLiveNetGraph()),
                graphs.globe(),
                graphs.fleet(buildLiveFleetGraph(), {
                    async onToggleService(node) {
                        if (serviceBusy || !node.service) return;
                        serviceBusy = true;
                        const to = node.running ? 'stop' : 'start';
                        const res = await sb.fire('api:agent', {
                            path: `/service/${to}`,
                            method: 'POST',
                            body: { service: node.service },
                        });
                        serviceBusy = false;
                        toast(res.ok ? 'ok' : 'bad', res.ok ? `Service ${node.service}: ${to} requested` : res.message);
                        refresh();
                    },
                }),
            ];

            if (root) enhance(root, shown);
        };

        const draw = () => {
            if (!mounted) return;
            intro = !introDone && !!data;
            if (intro) introDone = true;
            Promise.resolve(view.render({})).then(afterRender);
        };

        const refresh = async () => {
            if (loading) return;
            loading = true;
            draw();
            const [res, ses] = await Promise.all([sb.fire('api:agent', { path: '/status' }), sb.fire('session:get')]);
            session = ses;
            if (res.ok && res.data.initialized !== false) { data = res.data; error = ''; }
            else { data = res.ok ? null : data; error = res.ok ? 'The agent has not been initialised.' : res.message; }
            loading = false;
            draw();
        };

        const events = {
            'click .btn-refresh': () => refresh(),
            'click .btn-cmd': (e) => { location.hash = 'terminal'; sb.emit('terminal:run', { cmd: String($(e.currentTarget).data('cmd')) }); },
            'click .btn-svc': async (e) => {
                const $b = $(e.currentTarget).prop('disabled', true);
                const res = await sb.fire('api:agent', { path: `/service/${$b.data('to')}`, method: 'POST', body: { service: $b.data('svc') } });
                toast(res.ok ? 'ok' : 'bad', res.ok ? `Service ${$b.data('svc')}: ${$b.data('to')} requested` : res.message);
                refresh();
            },
            'click .btn-rerun': (e) => {
                const h = auditSummary().list[Number($(e.currentTarget).data('i'))];
                if (!h) return;
                location.hash = 'pagespeed';
                sb.emit('pagespeed:run', { url: h.url, strategy: h.strategy });
            },
        };

        const onStorage = (e) => { if (mounted && (e.key === AUDIT_HISTORY_KEY || e.key === AUDIT_GUARD_KEY)) draw(); };

        const mount = () => {
            view = sb.View({ el: '#view-overview', template, events });
            mounted = true;
            introDone = false;
            shown.clear();
            offPointer = glassPointer($('#view-overview')[0]);
            window.addEventListener('storage', onStorage);
            draw();
            refresh();

            poll = sb.interval(() => (document.hidden ? null : refresh()), 15000);
            poll.promise.catch(() => { });
        };

        const unmount = () => {
            if (!mounted) return;
            mounted = false;
            cleanupGraphs();
            poll && poll.stop();
            window.removeEventListener('storage', onStorage);
            if (offPointer) offPointer();
            offPointer = null;
            view.destroy();
        };

        return {
            load() {
                sb.add('view:mount', (m) => { if (m.name === 'overview') mount(); });
                sb.add('route:start', (m) => { if (mounted && m.path !== 'overview') unmount(); });
                sb.add('agent:status', (s) => { session.online = !!s.online; if (mounted) refresh(); });
                sb.add('session:changed', (s) => { session = s; });
                sb.add('overview:retry', () => sb.fire('api:init'));
            },
            unload() { unmount(); },
        };
    });
}
