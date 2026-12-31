import $ from './lib/jquery.js';
import { FEAR } from './lib/jquery_gui.js';

// Start order matters: terminal listens for the router's first event
const MODULES = ['terminal', 'router', 'network'];

async function main() {
    const gui = FEAR.configure({ logLevel: 2 });
    $('#yr').text(new Date().getFullYear());

    for (const name of MODULES) {
        const { default: register } = await import(`./modules/${name}.js`);
        register(gui, $);
        await gui.start(name);
    }
}

main().catch((err) => console.error(err));
