const path = require('path');
const FearServer = require('../../backend/src/FEARServer');
const gate = require('../../backend/src/libs/gate');


//TODO: add login command to pass auth credintials via agent terminal.

function main() {
    const server = new FearServer();
    const dir = path.resolve(__dirname);

    return server.initialize({
        root: dir,
        app: 'build',
        build: 'build',
     })
        .then((fear) => {
            gate.attach(fear, { spaDir: dir });   // must come first

            //fear.ssr.attach(dir, { streaming: false });

            return server.startServer();
        })
        .then(() => server.fear.getLogger().warn('AI Agent Server Running.'))
        .catch((error) => { process.exit(1); });
}

main().catch((error) => {
    console.error('Unhandled error in main:', error);
    process.exit(1);
});
