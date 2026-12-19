// resource: tiny REST client for the FEAR CRUD routes (/event, /task, ...).
// Uses the API root from Settings, sends the session cookie, and unwraps the { success, message, result } envelope.
// Route shape (controllers/crud): GET /all, POST /new, PUT /:id, DELETE /:id.

export function crud(sb, name) {
    const root = () =>
        Promise.resolve(sb.fire('settings:get')).then((s) => String((s && s.apiRoot) || '').replace(/\/+$/, ''));

    const call = async (method, path, body, query) => {
        const base = await root();
        if (!base) throw new Error('Set the API root in Settings first.');
        const qs = query ? `?${new URLSearchParams(query)}` : '';
        let res;
        try {
            res = await fetch(`${base}/${name}${path}${qs}`, {
                method,
                credentials: 'include',
                headers: body ? { 'Content-Type': 'application/json' } : undefined,
                body: body ? JSON.stringify(body) : undefined,
            });
        } catch {
            throw new Error('Could not reach the server.');
        }
        let json = null;
        try { json = await res.json(); } catch { /* empty or non-JSON body */ }
        if (!res.ok || (json && json.success === false)) {
            const err = new Error((json && json.message) || `Request failed (HTTP ${res.status})`);
            err.status = res.status;
            throw err;
        }
        return json ? json.result : null;
    };

    return {
        // populate=false: these collections have no refs, so skip the populate step
        list: (query) => call('GET', '/all', null, { populate: 'false', ...query }).then((r) => (Array.isArray(r) ? r : [])),
        create: (body) => call('POST', '/new', body),
        update: (id, body) => call('PUT', `/${encodeURIComponent(id)}`, body),
        remove: (id) => call('DELETE', `/${encodeURIComponent(id)}`),
    };
}