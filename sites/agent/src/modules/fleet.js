// fleet: GUI module that owns the Fleet health panel (lib/fleet.js).
//   in:  fleet:update { online, modules, services, sites }   fleet:attach { slot }
//   out: fleet:summary { score, up, total, waiting, at }     fleet:configure { id, kind }
import { createFleetHealthModule } from '../lib/fleet.js';

/** Raw agent data -> fleet members. No load figure: the agent doesn't report one. */
function toMembers({ online, modules = {}, services = {}, sites = [] }) {
    const at = new Date().toLocaleTimeString();
    const member = (kind, key, name, role, status, extra) =>
    ({ id: `${kind}:${key}`, kind, name, role, status, lastCheck: at, ...extra });

    return [
        member('agent', 'core', 'FEAR agent', 'Agent', online ? 'active' : 'offline'),
        ...Object.entries(modules).map(([key, m]) => {
            const ready = m.status === 'ready';
            const setup = ready && m.configured === false;
            return member('module', key, m.displayName || key, 'Module',
                setup ? 'degraded' : ready ? 'active' : 'offline',
                setup ? { pending: 1, statusLabel: 'Not configured' } : {});
        }),
        ...Object.entries(services).map(([key, st]) =>
            member('service', key, key, 'Service', st === 'running' ? 'active' : 'paused',
                st === 'running' ? {} : { statusLabel: String(st) })),
        ...sites.map((s) => {
            const [status, statusLabel] = s.paused ? ['degraded', 'Audits paused']
                : s.score == null ? ['paused', 'No score']
                    : s.score >= 90 ? ['active', `Score ${s.score}`]
                        : s.score >= 50 ? ['degraded', `Score ${s.score}`]
                            : ['offline', `Score ${s.score}`];
            return member('site', s.host, s.host, 'Site', status, { statusLabel, lastCheck: new Date(s.at).toLocaleString() });
        }),
    ];
}

export default function register(FEAR) {
    FEAR.create('fleet', (sb) => {
        let host = null;
        let ui = null;

        const emit = (name, data) => sb.emit(name, data).catch(() => { });

        // One host element for the life of the module. Overview re-renders its whole
        // view on every refresh, so the panel is moved into the new slot, not rebuilt.
        const ensure = () => {
            if (ui) return;
            host = document.createElement('div');
            ui = createFleetHealthModule(host, [], {
                onConfigure: (m) => emit('fleet:configure', { id: m.id, kind: m.kind }),
            });
        };

        return {
            load() {
                sb.add('fleet:update', (data) => {
                    ensure();
                    const summary = ui.update(toMembers(data));
                    emit('fleet:summary', { ...summary, online: !!data.online, at: Date.now() });
                });
                sb.add('fleet:attach', ({ slot }) => {
                    ensure();
                    const el = document.querySelector(slot);
                    if (el) el.replaceChildren(host);
                });
                sb.add('agent:status', (s) => { if (!s.online) emit('fleet:summary', { online: false }); });
            },
            unload() {
                if (ui) ui.destroy();
                if (host) host.remove();
                ui = host = null;
            },
        };
    });
}