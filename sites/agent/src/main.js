// Boots the FEAR GUI framework, imports the modules and starts them.

import { FEAR } from './gui/jquery_gui.js';

FEAR.configure({ logLevel: 1 });

// File names in ./modules/core/ or ./modules/ (build.js checks that each one exists)
const MODULES = [
    'settings', 'fleet',
    'background', 'tasks',
    'api', 'overview', 'loading',
    'pagespeed', 'customers', 'login', 'calendar',
    'nginx', 'terminal', 'chat',
    'shell',
];

// Module ids, in start order. View modules start before the shell:
// the shell's router mounts the first view as soon as it starts.
const ORDER = [
    'settings', 'login', 'tasks',
    'background', 'fleet',
    'api', 'overview', 'loading', // loader.js
    'nginx', 'pagespeed', 'customers', 'calendar',
    'terminal', 'chat', 'shell',
];

// modules/core/ is checked first. Only "not there" falls back; a broken core module still fails the boot.
const load = (name) => Promise.resolve()
    .then(() => import(`./modules/core/${name}.js`))
    .catch((err) => {
        if (!String(err.message).startsWith('Module not found in bundle')) throw err;
        return import(`./modules/${name}.js`);
    });

function main() {
    return Promise.all(MODULES.map(load))
        .then((modules) => modules.forEach((m) => m.default(FEAR)))
        .then(() => FEAR.utils.run.series(ORDER.map((id) => () => FEAR.start(id))))
        .then(() => FEAR.broker.emit('app:ready'))
        .then(() => FEAR.broker.fire('api:restore')); // pick up an existing session cookie, then initialise the agent
}

main().catch((err) => {
    console.error(err);
    window.jQuery('#app').html(`<div class="boot boot-err">Failed to start: ${String((err && err.message) || err).replace(/[<>&]/g, '')}</div>`);
});