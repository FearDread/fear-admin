#!/usr/bin/env node
// Writes <modulesDir>/manifest.json listing every module file, for main.js to discover.
//
//   node scripts/modules-manifest.mjs              -> ./modules
//   node scripts/modules-manifest.mjs path/to/modules
//   node scripts/modules-manifest.mjs --watch      -> regenerate when files are added/removed
//
// Only top-level *.js files count. Files starting with "_" or ending in .test.js / .spec.js are skipped,
// so helpers and tests can live in the folder without being booted.
import { readdirSync, writeFileSync, readFileSync, watch } from 'node:fs';
import { resolve, join } from 'node:path';

const args = process.argv.slice(2);
const watchMode = args.includes('--watch');
const dir = resolve(args.find((a) => !a.startsWith('--')) || 'modules');
const out = join(dir, 'manifest.json');

const isModule = (name) =>
    name.endsWith('.js') && !name.startsWith('_') && !/\.(test|spec)\.js$/.test(name);

function build() {
    const modules = readdirSync(dir, { withFileTypes: true })
        .filter((e) => e.isFile() && isModule(e.name))
        .map((e) => e.name)
        .sort();

    const next = JSON.stringify({ modules }, null, 2) + '\n';
    let prev = '';
    try { prev = readFileSync(out, 'utf8'); } catch { /* first run */ }

    if (next !== prev) {
        writeFileSync(out, next);
        console.log(`modules manifest: ${modules.length} module(s) -> ${out}`);
    }
}

build();

if (watchMode) {
    let timer = null;
    watch(dir, (event, name) => {
        if (!name || name === 'manifest.json') return;
        clearTimeout(timer);
        timer = setTimeout(build, 100);
    });
    console.log(`watching ${dir}`);
}