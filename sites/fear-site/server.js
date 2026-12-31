const path = require('path');
const FEAR = require('@feardread/fear');
//const FearServer = require('../../backend/src/FEARServer.js');
const gate = require('../../backend/src/libs/gate');

function main() {
    const server = new FEAR.FearServer();
    const dir = path.resolve(__dirname);

    return server.initialize({
        root: dir,
        app: 'build',
        build: 'build',
     })
        .then((fear) => {
            gate.attach(fear, { spaDir: dir });   // must come first

            return server.startServer();
        })
        .then(() => server.fear.getLogger().warn('FEAR site server running.'))
        .catch((error) => {
            console.error('Server start failed:', error);
            process.exit(1);
        });
}

main().catch((error) => {
    console.error('Unhandled error in main:', error);
    process.exit(1);
});
