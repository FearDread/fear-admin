import $ from './lib/jquery.js';
import { FEAR } from './lib/jquery_gui.js';

// Start order matters: terminal listens for the router's first event
const MODULES = ['terminal', 'intro', 'chrome', 'dashboard', 'contact', 'router', 'atoms'];

function main() {
    const gui = FEAR.configure({ logLevel: 2 });

    $('#yr').text(new Date().getFullYear());

    // Load and start one module at a time, in MODULES order
    return MODULES.reduce((chain, name) => chain

        .then(() => import(`./modules/${name}.js`))

        .then(({ default: register }) => {
            register(gui, $);

            return gui.start(name);
        }),
        Promise.resolve());
}

main().catch((err) => console.error(err));
