#!/usr/bin/env node
const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');
const { createHash } = require('crypto');

const ROOT = __dirname,
    SRC = path.join(ROOT, 'src'),
    PUB = path.join(ROOT, 'public'),
    OUT = path.join(ROOT, 'build');

const watch = process.argv.includes('--watch');
const minify = process.argv.includes('--minify');
const entries = [{ entry: 'main.js', output: 'js/main.js' }];

// Files that get a content hash in their filename (production builds only)
const VERSIONED = ['css/app.css', ...entries.map((e) => e.output)];

const hash = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 8);
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function requireExists(p, hint) {
    if (!fs.existsSync(p)) throw new Error(`Missing ${path.relative(ROOT, p)} (${hint})`);
}
// esbuild bundles whatever matches the import paths in main.js when it builds, and only fails in the
// browser if a name is missing. Check main.js's MODULES list against the folder first.
function checkModules() {
    const dir = path.join(SRC, 'modules');
    requireExists(dir, 'modules imported by main.js');
    fs.mkdirSync(path.join(dir, 'core'), { recursive: true }); // esbuild fails if the folder is absent

    const list = fs.readFileSync(path.join(SRC, 'main.js'), 'utf8').match(/const MODULES\s*=\s*\[([^\]]*)\]/);
    if (!list) throw new Error('No MODULES array found in src/main.js');

    const read = (d) => (fs.existsSync(d) ? fs.readdirSync(d) : []);
    const files = [...read(path.join(dir, 'core')), ...read(dir)];
    const missing = [...list[1].matchAll(/['"]([\w-]+)['"]/g)].map((m) => `${m[1]}.js`).filter((f) => !files.includes(f));
    if (missing.length) {
        throw new Error(`Not in src/modules/core/ or src/modules/: ${missing.join(', ')}\nFound: ${files.join(', ') || '(empty)'}`);
    }
}
function cleanBuild() {
    fs.rmSync(OUT, { recursive: true, force: true });
    fs.mkdirSync(OUT, { recursive: true });
}
function copyPublic() {
    fs.cpSync(PUB, OUT, { recursive: true });

    // Dev only: production CSS is stamped with its own content hash in versionAssets()
    if (!watch) return;
    const css = path.join(OUT, 'css', 'app.css');
    if (fs.existsSync(css)) {
        fs.writeFileSync(css, fs.readFileSync(css, 'utf-8').replace(/__BUILD__/g, Date.now().toString(36)));
    }
}
function updateBuildVersion() {
    const p = path.join(OUT, 'index.html');
    if (!fs.existsSync(p)) return;
    fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/__BUILD__/g, Date.now().toString(36)));
}
function copyFile(source) {
    const rel = path.relative(PUB, source), dest = path.join(OUT, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(source, dest);
    console.log(`Copied → public/${rel}`);
}
function removeBuildFile(source) {
    const dest = path.join(OUT, path.relative(PUB, source));
    if (fs.existsSync(dest)) {
        fs.rmSync(dest, { recursive: true, force: true });
        console.log(`Removed → ${path.relative(ROOT, dest)}`);
    }
}
function watchPublic() {
    fs.watch(PUB, { recursive: true }, (eventType, filename) => {
        if (!filename) return;
        const source = path.join(PUB, filename);
        try {
            if (fs.existsSync(source) && fs.statSync(source).isFile()) {
                copyFile(source);
                if (filename === 'index.html') updateBuildVersion();
            } else if (eventType === 'rename') removeBuildFile(source);
        } catch (e) { console.error(`Public watch error: ${e.message}`); }
    });
}

/**
 * Rename each versioned asset to <name>.<hash>.<ext> and return
 * { 'css/app.css': 'css/app.1a2b3c4d.css', ... }
 *
 * CSS may contain the __BUILD__ placeholder. It is hashed *before* substitution and then
 * replaced with that same hash, so the filename only changes when the source changes.
 */
function versionAssets() {
    const manifest = {};

    for (const relPath of VERSIONED) {
        const file = path.join(OUT, relPath);
        if (!fs.existsSync(file)) { console.warn(`⚠ Skipping missing asset: ${relPath}`); continue; }

        const buf = fs.readFileSync(file);
        const h = hash(buf);
        const { dir, name, ext } = path.parse(relPath);
        const hashedRel = path.posix.join(dir, `${name}.${h}${ext}`);
        const hashedFile = path.join(OUT, hashedRel);

        if (ext === '.css') {
            fs.writeFileSync(hashedFile, buf.toString('utf8').replace(/__BUILD__/g, h));
            fs.rmSync(file);
        } else {
            fs.renameSync(file, hashedFile);
        }

        manifest[relPath] = hashedRel;
        console.log(`Versioned → ${relPath}  →  ${hashedRel}`);
    }

    return manifest;
}

/** Point index.html at the hashed files, dropping any old ?v=... query string. */
function rewriteIndex(manifest) {
    const p = path.join(OUT, 'index.html');
    if (!fs.existsSync(p)) return;

    let html = fs.readFileSync(p, 'utf8');

    for (const [original, hashed] of Object.entries(manifest)) {
        const re = new RegExp(escapeRe(original) + `(\\?[^"'\\s>]*)?`, 'g');
        if (!re.test(html)) { console.warn(`⚠ index.html has no reference to ${original}`); continue; }
        html = html.replace(re, hashed);
    }

    fs.writeFileSync(p, html);
}

function writeManifest(manifest) {
    fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
}

function watchAll(common) {
    const contexts = [];
    const start = (chain, { entry, output }) => chain
        .then(() => esbuild.context({
            ...common,
            entryPoints: [path.join(SRC, entry)],
            outfile: path.join(OUT, output)
        }))
        .then((context) => context.watch().then(() => { contexts.push(context); }));

    return entries.reduce(start, Promise.resolve()).then(() => {
        updateBuildVersion();
        watchPublic();

        console.log('\n✓ FEAR SPA development mode active\n  Watching src/ and public/\n  Press Ctrl+C to stop.');

        process.on('SIGINT', () => {
            Promise.all(contexts.map((c) => c.dispose()))
                .then(() => process.exit(0))
                .catch(() => process.exit(1));
        });
    });
}

function buildOnce(common) {
    return Promise.all(entries.map(({ entry, output }) => esbuild.build({
        ...common,
        entryPoints: [path.join(SRC, entry)],
        outfile: path.join(OUT, output)
    }))).then(() => {
        const manifest = versionAssets();
        rewriteIndex(manifest);
        updateBuildVersion(); // any remaining __BUILD__ placeholders in index.html
        writeManifest(manifest);

        console.log(`\n✓ Built → ${path.relative(process.cwd(), OUT)}/`);
    });
}

function build() {
    // Run setup inside the chain so a thrown error reaches .catch() below
    return Promise.resolve().then(() => {
        requireExists(path.join(PUB, 'index.html'), 'SPA page shell');
        requireExists(path.join(SRC, 'main.js'), 'SPA bundle entry point');

        checkModules();

        cleanBuild();
        copyPublic();

        const common = {
            bundle: true,
            minify: minify,
            sourcemap: watch,
            format: 'esm',
            target: 'es2022',
            platform: 'browser',
            logLevel: 'info',
        };

        return watch ? watchAll(common) : buildOnce(common);
    });
}

build().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
});