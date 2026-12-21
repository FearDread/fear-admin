// Boots the FEAR GUI framework, registers the modules and starts them.
import { FEAR } from './gui/jquery_gui.js';
import settings from './modules/settings.js';
//import icons from "./modules/icons.js";
import calendar from "./modules/calendar.js";
import tasks from "./modules/tasks.js";
import api from './modules/api.js';
import overview from './modules/overview.js';
import terminal from './modules/terminal.js';
import chat from './modules/chat.js';
import fleet from './modules/fleet.js';
import nginx from './modules/nginx.js';
import shell from './modules/shell.js';
import login from './modules/login.js';
import loader from './modules/loader.js';
import pagespeed from "./modules/pagespeed.js";
import background from './modules/background.js';

FEAR.configure({ logLevel: 1 });

[   settings, fleet,
    background, tasks,
    api, overview, loader,
    pagespeed, login, calendar,
    nginx, terminal, chat,
    shell].forEach((register) => register(FEAR));

// View modules start before the shell: the shell's router mounts the first view as soon as it starts.
const order = ['settings',
    'login', 'tasks',
    'background', 'fleet',
    'api', 'overview', 'loading',
    'nginx', 'pagespeed', 'calendar',
    'terminal', 'chat', 'shell'];

FEAR.utils.run.series(order.map((id) => () => FEAR.start(id)))
  .then(() => FEAR.broker.emit('app:ready'))
  .then(() => FEAR.broker.fire('api:restore')) // pick up an existing session cookie, then initialise the agent
  .catch((err) => {
    console.error(err);
    window.jQuery('#app').html(`<div class="boot boot-err">Failed to start: ${String(err && err.message || err).replace(/[<>&]/g, '')}</div>`);
  });


/*
// Boots the FEAR GUI framework, discovers every module in ./modules, registers and starts them.
//
// Browsers can't list a directory, so discovery reads modules/manifest.json, which
// scripts/modules-manifest.mjs generates from the folder. Drop a file into ./modules, regenerate the
// manifest, reload: it's picked up with no edit here.
//
// Start order: CORE first (in that order), then every other module alphabetically, then LAST.
// A module can override its slot with `export const startOrder = <number>` (lower starts sooner;
// CORE uses 0-9, normal modules default to 50, LAST uses 1000).
import { FEAR } from './gui/jquery_gui.js';

const MANIFEST_URL = new URL('./modules/manifest.json', import.meta.url);

// Order matters here: views read settings, talk through api, and the shell's router mounts the
// first view as soon as it starts, so it has to come after every view.
const CORE = ['settings', 'login', 'background', 'api'];
const LAST = ['shell'];
// The app can't run without these; anything else failing to load is logged and skipped.
const REQUIRED = new Set(['settings', 'api', 'shell']);

const DEFAULT_ORDER = 50;

const orderOf = (id, mod) => {
    if (typeof mod.startOrder === 'number') return mod.startOrder;
    if (CORE.includes(id)) return CORE.indexOf(id);
    if (LAST.includes(id)) return 1000 + LAST.indexOf(id);
    return DEFAULT_ORDER;
};

async function discover() {
    const res = await fetch(MANIFEST_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`Module manifest missing (${res.status}). Run: npm run modules`);
    const { modules = [] } = await res.json();

    const loaded = await Promise.all(modules.map(async (file) => {
        const id = file.replace(/\.js$/, '');
        try {
            const mod = await import(new URL(`./modules/${file}`, import.meta.url).href);
            if (typeof mod.default !== 'function') {
                console.warn(`[boot] modules/${file} has no default register() export, skipped`);
                return null;
            }
            return { id, register: mod.default, order: orderOf(id, mod) };
        } catch (err) {
            if (REQUIRED.has(id)) throw new Error(`Required module "${id}" failed to load: ${err.message}`);
            console.error(`[boot] modules/${file} failed to load, skipped`, err);
            return null;
        }
    }));

    const found = loaded.filter(Boolean);
    const missing = [...REQUIRED].filter((id) => !found.some((m) => m.id === id));
    if (missing.length) throw new Error(`Required module(s) not in manifest: ${missing.join(', ')}`);

    return found.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

async function boot() {
    FEAR.configure({ logLevel: 1 });

    const modules = await discover();
    modules.forEach((m) => m.register(FEAR));

    FEAR.utils.run.series(modules.map((m) => () => FEAR.start(m.id)))
        .then(() => FEAR.broker.emit('app:ready'))
        .then(() => FEAR.broker.fire('api:restore'))
        .finally(() => console.info(`[boot] started: ${modules.map((m) => m.id).join(', ')}`) )
 

    ;
}

boot().catch((err) => {
    console.error(err);
    window.jQuery('#app').html(`<div class="boot boot-err">Failed to start: ${String((err && err.message) || err).replace(/[<>&]/g, '')}</div>`);
});
*/