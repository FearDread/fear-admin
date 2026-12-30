import './gui/jquery.js';
import { FEAR, Router } from './gui/jquery.gui.js';
import { api } from './app/api.js';
import { state, go } from './app/state.js';
import { views } from './app/views.js';

import authModule from './modules/auth.js';
import lobbyModule from './modules/lobby.js';
import roomModule from './modules/room.js';
import themeModule from './modules/theme.js';
import inviteModule from './modules/invite.js';
import screenModule from './modules/screen.js';
import backgroundModule from './modules/background.js';

FEAR.configure({ logLevel: 2, name: 'vchat' });

FEAR.create('auth', authModule);
FEAR.create('lobby', lobbyModule);
FEAR.create('screen', screenModule);
FEAR.create('room', roomModule);
FEAR.create('invite', inviteModule);
FEAR.create('background', backgroundModule, { hookCamera: true });
FEAR.create('theme', themeModule, {
    themes: [
        { id: 'light', name: 'Light', href: '/assets/css/light.css', swatch: '#FFFFFF' },
        { id: 'cyan', name: 'Cyan Ring', href: '/assets/css/vchat.css', swatch: '#19c8ff' },
        { id: 'blackout', name: 'Blackout', href: '/assets/css/blackout.css', swatch: '#d4161f' },
        { id: 'phantom', name: 'Phantom', href: '/assets/css/phantom.css', swatch: '#b44cff' },
    ],
    default: 'cyan',
    storageKey: 'vchat:theme',
    linkId: 'theme-css',
    mount: '.bar',       // was `anchor`, which the module never read
    control: 'select',   // was `button: true`
});

// Auth/room guard. Returning false cancels the load; go() then sends the router elsewhere.
function guard(name) {
    if (!state.user && name === 'register') return go('register', false);
    if (!state.user && name !== 'login') return go('login'), false;
    if (state.user && name === 'login') return go('lobby'), false;
    if (name === 'room' && !state.room) return go('lobby'), false;
}

// Any API call that comes back 401 (expired token, suspended account) sends the user to sign in.
window.addEventListener('vchat:unauthorized', () => {
    state.user = null;
    state.config = null;
    go('login');
});

function main() {
    return api.session()
        .then((session) => {
            state.user = session.authenticated ? session.userId : null;
            if (!state.name && session.displayName) state.name = session.displayName;
        })
        .catch(() => {
            state.user = null;
        })
        .then(() => FEAR.boot()) // once, before the parallel module starts (boot() isn't re-entrant)
        .then(() => FEAR.start(['auth', 'lobby', 'room', 'invite', 'theme', 'background']))
        .then(() => {
            FEAR.start('screen', {
                toggleButton: null, // Handled by roomModule's #btn-share click listener
                screenVideo: null,  // Handled dynamically via addTile('local-screen', ...)
                screenContainer: null
            })
        })
         .then(() => { 
            const router = new Router({
                container: '#app',
                defaultRoute: 'lobby',
                pushState: false, // navigate() only loads a route via hashchange
                animations: { enabled: true, fadeSpeed: 120 },
                callbacks: { beforeRouteChange: guard },
            });

            Object.entries(views).forEach(([name, view]) => {
                router.addRoute(name, {
                    title: view.title,
                    html: view.html,
                    callback: () => FEAR.broker.emit(`view:${name}`),
                });
            });

            router.init();
        });
}

main().catch((err) => {
    console.error('vchat failed to start:', err);
    document.getElementById('app').textContent = 'vchat failed to start. Check the console.';
});