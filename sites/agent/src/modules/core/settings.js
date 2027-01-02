// Framework note: broker handlers must declare ONE plain parameter, e.g. (req) => ...
// utils.hasArgs() counts "(a, b, c)" and treats 3+ as a node-style callback, and it only
// looks at the first parenthesis group, so destructured/default params confuse it.
import { esc } from '../../lib/format.js';
import { icon } from '../../lib/icons.js';

const $ = window.jQuery;
const KEY = 'fear.agent.settings.v1';

const DEFAULT_PROMPT =
    'You are FEAR, an assistant for security engineers and developers. Be concise and precise. ' +
    'Prefer defensive guidance: explain vulnerabilities, hardening, secure code, and how to detect and fix issues. ' +
    'Use fenced code blocks for code.';

const BACKGROUNDS = ['matrix', 'network', 'grid', 'lightning', 'atoms', 'off'];
const THEMES = ['dark', 'light'];
const PS_STRATEGIES = ['mobile', 'desktop', 'both'];
const PS_COOLDOWNS = [[30, '30 seconds'], [60, '1 minute'], [120, '2 minutes'], [300, '5 minutes']];
const PS_HOURLY = [3, 6, 10, 20];

const defaults = () => ({
    apiRoot: location.protocol.startsWith('http') ? `${location.origin}/fear/api` : 'http://fear.dedyn.io:4000/fear/api',
    ollamaHost: 'http://localhost:11434',
    ollamaModel: '',
    systemPrompt: DEFAULT_PROMPT,
    collapsed: false,
    background: 'matrix', // matrix | network | grid | lightning | off
    theme: 'dark', // dark | light (the template's .dark class, applied by the shell)
    pageSpeedStrategy: 'mobile', // mobile | desktop | both: preselected on the Page Audit view
    pageSpeedUrl: '', // URL prefilled on the Page Audit view; empty = this site's origin when it is public
    pageSpeedCooldown: 60, // seconds to wait between audits of the same site (the audit guard)
    pageSpeedMaxPerHour: 6, // audit runs allowed per site per hour (the audit guard)
});

const normUrl = (v) => String(v || '').trim().replace(/\/+$/, '');
const validUrl = (v) => { try { const u = new URL(v); return /^https?:$/.test(u.protocol); } catch { return false; } };
// The audit URL may be typed without a scheme ("example.com"); an empty value is allowed.
const auditUrl = (v) => {
    const t = String(v || '').trim();
    return t && !/^https?:\/\//i.test(t) ? `https://${t}` : t;
};
const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);
const pickNum = (v, list, fallback) => (list.includes(Number(v)) ? Number(v) : fallback);

/** Keep only known keys whose type matches the defaults; anything else falls back to the default. */
function sanitize(raw) {
    const d = defaults();
    const src = raw && typeof raw === 'object' ? raw : {};
    const out = {};
    Object.keys(d).forEach((k) => { out[k] = typeof src[k] === typeof d[k] ? src[k] : d[k]; });
    out.background = oneOf(out.background, BACKGROUNDS, d.background);
    out.theme = oneOf(out.theme, THEMES, d.theme);
    out.pageSpeedStrategy = oneOf(out.pageSpeedStrategy, PS_STRATEGIES, d.pageSpeedStrategy);
    out.pageSpeedCooldown = pickNum(out.pageSpeedCooldown, PS_COOLDOWNS.map(([s]) => s), d.pageSpeedCooldown);
    out.pageSpeedMaxPerHour = pickNum(out.pageSpeedMaxPerHour, PS_HOURLY, d.pageSpeedMaxPerHour);
    return out;
}

export default function register(FEAR) {
    FEAR.create('settings', (sb) => {
        let model;
        let view = null;
        let mounted = false;
        let storageOk = true;

        const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
        const persist = () => {
            try {
                localStorage.setItem(KEY, JSON.stringify(model.toJSON()));
                storageOk = true;
            } catch {
                storageOk = false; // storage blocked (private mode, quota): settings last until the page reloads
            }
            return storageOk;
        };
        const toast = (type, text) => sb.emit('toast', { type, text }).catch(() => { });

        // The one write path: update the model, save it, then tell everyone.
        const apply = (patch) =>
            Promise.resolve(model.update(sanitize({ ...model.toJSON(), ...patch }))).then(() => {
                persist();
                const snap = model.toJSON();
                return sb.emit('settings:changed', snap).then(() => snap);
            });

        const selectOptions = (list, current) => list.map(([v, label]) => `<option value="${esc(v)}"${String(current) === String(v) ? ' selected' : ''}>${esc(label)}</option>`).join('');

        const template = (s) => `
      <div class="page page-narrow">
        <header class="page-head">
          <div>
            <h1>Settings</h1>
            <p class="muted">Stored in this browser only. Credentials are never saved: sign-in uses an httpOnly session cookie.</p>
          </div>
        </header>
        <form class="settings-form" id="settings-form" autocomplete="off" novalidate>

          <section class="card card-quiet" aria-labelledby="set-look">
            <h2 class="eyebrow" id="set-look">Appearance</h2>
            <div class="form">
              <label class="field"><span>Theme</span>
                <select class="theme-select" name="theme">${selectOptions(THEMES.map((t) => [t, t]), s.theme)}</select>
                <small>Applies immediately.</small>
              </label>
              <label class="field"><span>Animated background</span>
                <select class="bg-select" name="background">${selectOptions(BACKGROUNDS.map((m) => [m, m]), s.background)}</select>
                <small>Applies immediately. Drawn on a canvas behind the UI. Pauses while the tab is hidden and stays still with reduced-motion on. Choose off on slow GPUs.</small>
              </label>
            </div>
          </section>

          <section class="card card-quiet" aria-labelledby="set-api">
            <h2 class="eyebrow" id="set-api">Agent API</h2>
            <div class="form">
              <label class="field"><span>API root</span>
                <input name="apiRoot" value="${esc(s.apiRoot)}" spellcheck="false" placeholder="https://host/fear/api">
                <small>Commands go to <code>{root}/agent</code>, sign-in to <code>{root}/auth</code>. Keep it same-origin with this page so the session cookie is sent.</small>
              </label>
              <div class="row"><button type="button" class="btn btn-test" data-test="agent">${icon('zap')} Test connection</button><span class="test-result" data-for="agent"></span></div>
            </div>
          </section>

          <section class="card card-quiet" aria-labelledby="set-audit">
            <h2 class="eyebrow" id="set-audit">Page audit</h2>
            <div class="form">
              <label class="field"><span>Default device</span>
                <select name="pageSpeedStrategy">${selectOptions(PS_STRATEGIES.map((m) => [m, m]), s.pageSpeedStrategy)}</select>
                <small>Preselected on the Page Audit view. "both" runs mobile and desktop one after the other.</small>
              </label>
              <label class="field"><span>Default URL</span>
                <input name="pageSpeedUrl" value="${esc(s.pageSpeedUrl)}" spellcheck="false" placeholder="https://example.com (leave empty to use this site)">
                <small>Audits run from Google's servers, so the page must be reachable from the internet. Localhost and private addresses won't work.</small>
              </label>
              <label class="field"><span>Wait between audits of the same site</span>
                <select name="pageSpeedCooldown">${selectOptions(PS_COOLDOWNS, s.pageSpeedCooldown)}</select>
                <small>Each audit loads the page several times, which can overload a small server. This is the audit guard's minimum gap.</small>
              </label>
              <label class="field"><span>Audit runs per site, per hour</span>
                <select name="pageSpeedMaxPerHour">${selectOptions(PS_HOURLY.map((n) => [n, n]), s.pageSpeedMaxPerHour)}</select>
                <small>Mobile and desktop count as one run each.</small>
              </label>
            </div>
          </section>

          <section class="card card-quiet" aria-labelledby="set-llm">
            <h2 class="eyebrow" id="set-llm">Local LLM (Ollama)</h2>
            <div class="form">
              <label class="field"><span>Ollama host</span>
                <input name="ollamaHost" value="${esc(s.ollamaHost)}" spellcheck="false" placeholder="http://localhost:11434">
                <small>The browser talks to Ollama directly. Start it with <code>OLLAMA_ORIGINS</code> including this page's origin.</small>
              </label>
              <label class="field"><span>Default model</span>
                <input name="ollamaModel" value="${esc(s.ollamaModel)}" spellcheck="false" placeholder="chat-ai (leave empty to auto-pick)">
              </label>
              <label class="field"><span>System prompt</span>
                <textarea name="systemPrompt" rows="5" spellcheck="false">${esc(s.systemPrompt)}</textarea>
              </label>
              <div class="row"><button type="button" class="btn btn-test" data-test="ollama">${icon('zap')} Test Ollama</button><span class="test-result" data-for="ollama"></span></div>
            </div>
          </section>

          <div class="settings-actions">
            <button type="submit" class="btn btn-primary">${icon('check')} Save</button>
            <button type="button" class="btn btn-ghost btn-reset">Reset to defaults</button>
          </div>
          <p class="form-error" role="alert"></p>
        </form>
      </div>`;

        const result = (which, ok, text) =>
            view.el.find(`.test-result[data-for="${which}"]`).attr('class', `test-result ${ok ? 'ok' : 'bad'}`).text(text);

        const formValues = () => {
            const $f = view.el.find('#settings-form');
            const val = (n) => $f.find(`[name="${n}"]`).val();
            return {
                apiRoot: normUrl(val('apiRoot')),
                ollamaHost: normUrl(val('ollamaHost')),
                ollamaModel: String(val('ollamaModel') || '').trim(),
                systemPrompt: String(val('systemPrompt') || '').trim() || DEFAULT_PROMPT,
                theme: val('theme'),
                background: val('background'),
                pageSpeedStrategy: val('pageSpeedStrategy'),
                pageSpeedUrl: normUrl(auditUrl(val('pageSpeedUrl'))),
                pageSpeedCooldown: Number(val('pageSpeedCooldown')),
                pageSpeedMaxPerHour: Number(val('pageSpeedMaxPerHour')),
            };
        };

        const savedToast = (text) => (storageOk
            ? toast('ok', text)
            : toast('bad', 'Applied, but this browser blocked storage, so it will be forgotten on reload.'));

        const events = {
            // appearance choices apply (and persist) the moment they change
            'change .bg-select': (e) => { apply({ background: e.currentTarget.value }); },
            'change .theme-select': (e) => { apply({ theme: e.currentTarget.value }); },
            'submit #settings-form': function (e) {
                e.preventDefault();
                const v = formValues();
                const $err = view.el.find('.form-error');
                if (!validUrl(v.apiRoot)) return $err.text('API root must be a full http(s) URL.');
                if (!validUrl(v.ollamaHost)) return $err.text('Ollama host must be a full http(s) URL.');
                if (v.pageSpeedUrl && !validUrl(v.pageSpeedUrl)) return $err.text('Default audit URL must be a valid http(s) URL, or empty.');
                $err.text('');
                // re-render so the form shows the cleaned-up values that were actually stored
                apply(v).then(() => view.render(model.toJSON())).then(() => savedToast('Settings saved'));
            },
            'click .btn-reset': function () {
                const d = defaults();
                // layout and appearance are preferences of this browser, not configuration: keep them
                apply({ ...d, collapsed: model.get('collapsed'), background: model.get('background'), theme: model.get('theme') })
                    .then(() => view.render(model.toJSON()))
                    .then(() => savedToast('Defaults restored'));
            },
            'click .btn-test': async function (e) {
                const which = $(e.currentTarget).data('test');
                const v = formValues();
                result(which, true, 'testing…');
                try {
                    if (which === 'agent') {
                        const res = await fetch(`${v.apiRoot}/agent/version`, { credentials: 'include' });
                        if (res.status === 401 || res.status === 403) return result(which, true, `reachable (HTTP ${res.status}: sign in as admin)`);
                        result(which, res.ok, res.ok ? 'reachable' : `HTTP ${res.status}`);
                    } else {
                        const res = await fetch(`${v.ollamaHost}/api/tags`);
                        const data = await res.json();
                        result(which, true, `${(data.models || []).length} model(s) found`);
                    }
                } catch (err) {
                    result(which, false, which === 'ollama' ? 'unreachable (is Ollama running? check OLLAMA_ORIGINS)' : `unreachable: ${err.message}`);
                }
            },
        };

        const mount = () => {
            view = sb.View({ el: '#view-settings', template, events });
            mounted = true;
            return view.render(model.toJSON());
        };
        const unmount = () => { if (mounted) { mounted = false; view.destroy(); } };

        // Another tab saved: adopt its values so two tabs can't overwrite each other with stale state.
        const onStorage = (e) => {
            if (e.key !== KEY || !e.newValue) return;
            let next;
            try { next = sanitize(JSON.parse(e.newValue)); } catch { return; }
            Promise.resolve(model.update(next))
                .then(() => sb.emit('settings:changed', model.toJSON()))
                .then(() => { if (mounted) view.render(model.toJSON()); });
        };

        return {
            load() {
                model = sb.Model(sanitize(read()));
                persist(); // writes migrated / newly added keys back, and tells us early if storage is blocked
                sb.add('settings:get', () => model.toJSON());
                sb.add('settings:set', (patch) => apply(patch));
                sb.add('view:mount', (m) => (m.name === 'settings' ? mount() : undefined));
                sb.add('route:start', (m) => { if (mounted && m.path !== 'settings') unmount(); });
                window.addEventListener('storage', onStorage);
                return Promise.resolve();
            },
            unload() {
                window.removeEventListener('storage', onStorage);
                unmount();
            },
        };
    });
}