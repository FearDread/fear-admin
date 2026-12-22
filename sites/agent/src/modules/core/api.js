// api: every call to the FEAR server goes through here, and the session lives here.
//
// Handlers always RESOLVE with { ok, status, data, message }: broker.fire() swallows a rejected
// handler and replaces its error with a generic "All tasks failed", which would lose the HTTP status.
import { EMAIL_PATTERN } from '../../lib/format.js';

export default function register(FEAR) {
    FEAR.create('api', (sb) => {
        let cfg = { apiRoot: '' };
        let user = null;
        let online = false;
        let reqSeq = 0;

        const root = () => String(cfg.apiRoot).replace(/\/+$/, '').replace(/\/agent$/, '');
        const notify = (ch, data) => sb.emit(ch, data).catch((e) => sb.warn(e));

        // The agent API is admin-only; the httpOnly cookie set by /auth/login is what authorises it.
        function http(url, req) {
            const method = (req && req.method) || 'GET';
            // Content-Type only when there is a body: a JSON content type makes even a GET "non-simple",
            // which forces a cross-origin preflight (OPTIONS) before every request.
            const hasBody = !!(req && req.body) && method !== 'GET';
            const silent = !!(req && req.silent);
            const id = `api-${++reqSeq}`;

            if (!silent) {
                //notify('loading:show', { id, text: (req && req.loadingText) || 'Loading…' });
            }

            return fetch(url, {
                method,
                credentials: 'include',
                headers: hasBody ? { 'Content-Type': 'application/json' } : undefined,
                body: hasBody ? JSON.stringify(req.body) : undefined,
                signal: req && req.signal,
            })
                .then((res) =>
                    res.json()
                        .catch(() => ({}))
                        .then((data) => {
                            if (!res.ok) {
                                const message = data.message || (data.error && data.error.message) || `API error: ${res.status}`;
                                return { ok: false, status: res.status, message, data };
                            }
                            return { ok: true, status: res.status, data };
                        })
                )
                .catch((err) => ({
                    ok: false,
                    status: 0,
                    message: err.message || 'Network error',
                    network: true,
                }))
                .finally(() => {
                   //if (!silent) notify('loading:hide', { id });
                });
        }

        const status = () => ({ user, online });
        const publish = () => notify('session:changed', status());

        function init(opts) {
            return http(`${root()}/agent/initialize`, {
                method: 'POST',
                loadingText: 'Connecting to agent…',
                ...opts,
            }).then((res) => {
                online = res.ok;
                return notify('agent:status', { online, status: res.status, message: res.message }).then(() => res);
            });
        }

        function login(req) {
            const email = String((req && req.email) || '').trim().toLowerCase();
            if (!EMAIL_PATTERN.test(email)) {
                return Promise.resolve({ ok: false, status: 400, message: 'Invalid email address' });
            }

            const id = `api-login-${++reqSeq}`;
            notify('loading:show', { id, text: 'Signing in…' });

            return http(`${root()}/auth/login`, {
                method: 'POST',
                body: { email, password: req.password },
                silent: true, // managed by outer login spinner id
            })
                .then((res) => {
                    if (!res.ok) return res;
                    const u = (res.data.data && res.data.data.user) || (res.data.result && res.data.result.user) || {};
                    user = { email: u.email || email, role: u.role };
                    notify('loading:show', { id, text: 'Connecting to agent…' });
                    return publish()
                        .then(() => init({ silent: true })) // reconnect now that there is a session
                        .then(() => ({ ok: true, status: 200, user }));
                })
                .finally(() => {
                    notify('loading:hide', { id });
                });
        }

        function logout() {
            const id = `api-logout-${++reqSeq}`;
            notify('loading:show', { id, text: 'Signing out…' });

            return http(`${root()}/auth/logout`, { method: 'POST', silent: true })
                .then((res) => {
                    user = null;
                    online = false;
                    return publish()
                        .then(() => notify('agent:status', { online: false }))
                        .then(() => res);
                })
                .finally(() => {
                    notify('loading:hide', { id });
                });
        }

        function restore() {
            const id = `api-restore-${++reqSeq}`;
            //notify('loading:show', { id, text: 'Restoring session…' });

            return http(`${root()}/auth/me`, { silent: true })
                .then((res) => {
                    const u = res.ok && res.data.result && res.data.result.user;
                    const step = u
                        ? ((user = { email: u.email, role: u.role }), publish())
                        : Promise.resolve();
                    return step.then(() => init({ silent: true }));
                })
                .finally(() => {
                    //notify('loading:hide', { id });
                });
        }

        return {
            load() {
                return sb.fire('settings:get').then((s) => {
                    cfg = s;
                    sb.add('settings:changed', (s2) => { cfg = s2; });
                    sb.add('session:get', () => status());
                    sb.add('api:agent', (req) => http(`${root()}/agent${req.path}`, req));
                    sb.add('api:auth', (req) => http(`${root()}/auth${req.path}`, req));
                    sb.add('api:nginx', (req) => http(`${root()}/nginx${req.path}`, req));
                    sb.add('api:pagespeed', (req) => http(`${root()}/pagespeed${req.path}`, req));
                    sb.add('api:customers', (req) => http(`${root()}/customer${req.path || ''}`, req));
                    sb.add('api:init', () => init());
                    sb.add('api:restore', () => restore());
                    sb.add('api:login', (req) => login(req));
                    sb.add('api:logout', () => logout());
                });
            },
        };
    });
}
