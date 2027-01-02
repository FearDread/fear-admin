// background: animated canvas behind the app. Keeps the console's look (dark grid, green top-left glow,
// red bottom-right glow) and animates it: drifting glows plus one of four layers:
//   matrix    falling glyph rain
//   network   drifting nodes that link up and react to the cursor
//   grid      perspective floor/ceiling tunnel with cursor parallax
//   lightning forked bolts with a brief screen flash
// Mode comes from settings.background: 'matrix' | 'network' | 'grid' | 'lightning' | 'off'.
// Before sign-in (settings API unavailable) it falls back to the mode last picked in this browser.
//
// Cheap on purpose: 30 fps cap, DPR capped at 1.5, pauses while the tab is hidden, and with
// prefers-reduced-motion it paints one still frame instead of animating.

const $ = window.jQuery;

export const BG_MODES = ['matrix', 'network', 'grid', 'lightning', 'atoms', 'off'];

const GREEN = '43,255,136';
const RED = '236,17,17';
const GLYPHS = '0123456789abcdef<>/{}[]$#%&*+=;:'.split('');
const CELL = 16;        // matrix column width / row height (css px)
const TRAIL = 16;       // glyphs per matrix trail
const LINK = 135;       // network link distance (css px)
const GRID_LINES = 16;  // grid: horizontal lines per half (floor / ceiling)
const GRID_SPREAD = 9;  // grid: vertical line spacing at the screen edge is about w / GRID_SPREAD
const FRAME_MS = 1000 / 30;
const STORE = 'fear.bg';

const rnd = (a, b) => a + Math.random() * (b - a);
const glyph = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];

const saved = () => { try { return localStorage.getItem(STORE); } catch (e) { return null; } };
const remember = (m) => { try { localStorage.setItem(STORE, m); } catch (e) { /* private mode */ } };

export default function register(FEAR) {
    FEAR.create('background', (sb) => {
        let canvas = null;
        let ctx = null;
        let mode = 'matrix';
        let w = 0;
        let h = 0;
        let dpr = 1;
        let raf = 0;
        let last = 0;
        let t = 0;
        let cols = [];
        let nodes = [];
        let bolts = [];
        let flash = 0;
        let flashRgb = GREEN;
        let nextBolt = 0;
        let atoms = null;

        const mouse = { x: -9999, y: -9999 };
        const cam = { x: 0, y: 0 }; // smoothed cursor offset for the grid's parallax
        const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        // ------------------------------------------------------------------ layers

        // Soft drifting glows: the animated version of the radial gradients the CSS used to paint.
        const glows = () => {
            const r = Math.max(w, h);
            const orb = (x, y, rad, rgb, a) => {
                const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
                g.addColorStop(0, `rgba(${rgb},${a})`);
                g.addColorStop(1, `rgba(${rgb},0)`);
                ctx.fillStyle = g;
                ctx.fillRect(0, 0, w, h);
            };
            orb(w * (0.2 + 0.06 * Math.sin(t * 0.00018)), h * (0.02 + 0.05 * Math.cos(t * 0.00023)), r * 0.62, GREEN, 0.085);
            orb(w * (0.95 + 0.05 * Math.cos(t * 0.00021)), h * (1.05 + 0.05 * Math.sin(t * 0.00017)), r * 0.55, RED, 0.085);
        };

        // ---- matrix

        const initMatrix = () => {
            const n = Math.ceil(w / CELL);
            const rows = Math.ceil(h / CELL);
            cols = Array.from({ length: n }, () => ({
                y: rnd(-rows, rows),
                speed: rnd(0.12, 0.42),
                red: Math.random() < 0.1,
                chars: Array.from({ length: TRAIL }, glyph),
            }));
        };

        const drawMatrix = () => {
            const rows = h / CELL;
            ctx.font = `${CELL - 3}px "JetBrains Mono", monospace`;
            ctx.textBaseline = 'top';
            cols.forEach((c, i) => {
                c.y += reduced ? 0 : c.speed;
                if (c.y - TRAIL > rows) { c.y = rnd(-TRAIL, 0); c.speed = rnd(0.12, 0.42); c.red = Math.random() < 0.1; }
                if (Math.random() < 0.08) c.chars[(Math.random() * TRAIL) | 0] = glyph();
                const rgb = c.red ? RED : GREEN;
                for (let k = 0; k < TRAIL; k++) {
                    const row = Math.floor(c.y) - k;
                    if (row < 0 || row > rows) continue;
                    const a = k === 0 ? 0.4 : 0.14 * (1 - k / TRAIL);
                    ctx.fillStyle = k === 0 ? `rgba(215,255,232,${a})` : `rgba(${rgb},${a})`;
                    ctx.fillText(c.chars[k], i * CELL, row * CELL);
                }
            });
        };

        // ---- network

        const initNetwork = () => {
            const n = Math.max(28, Math.min(90, Math.round((w * h) / 19000)));
            nodes = Array.from({ length: n }, () => ({
                x: rnd(0, w), y: rnd(0, h), vx: rnd(-0.22, 0.22), vy: rnd(-0.22, 0.22), red: Math.random() < 0.12,
            }));
        };

        const drawNetwork = () => {
            nodes.forEach((p) => {
                if (!reduced) {
                    p.x += p.vx; p.y += p.vy;
                    if (p.x < 0 || p.x > w) p.vx *= -1;
                    if (p.y < 0 || p.y > h) p.vy *= -1;
                }
            });
            ctx.lineWidth = 1;
            for (let i = 0; i < nodes.length; i++) {
                const a = nodes[i];
                for (let j = i + 1; j < nodes.length; j++) {
                    const b = nodes[j];
                    const d = Math.hypot(a.x - b.x, a.y - b.y);
                    if (d < LINK) {
                        ctx.strokeStyle = `rgba(${a.red || b.red ? RED : GREEN},${0.32 * (1 - d / LINK)})`;
                        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
                    }
                }
                const dm = Math.hypot(a.x - mouse.x, a.y - mouse.y); // the cursor acts as an extra, brighter node
                if (dm < LINK * 1.5) {
                    ctx.strokeStyle = `rgba(${GREEN},${0.5 * (1 - dm / (LINK * 1.5))})`;
                    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
                }
            }
            nodes.forEach((p) => {
                ctx.fillStyle = `rgba(${p.red ? RED : GREEN},0.75)`;
                ctx.beginPath(); ctx.arc(p.x, p.y, 1.6, 0, Math.PI * 2); ctx.fill();
            });
        };

        // ---- grid

        const drawGrid = () => {
            // ease the camera toward the cursor (or back to center when it leaves)
            const tx = mouse.x > -9000 ? mouse.x / w - 0.5 : 0;
            const ty = mouse.y > -9000 ? mouse.y / h - 0.5 : 0;
            cam.x += (tx - cam.x) * 0.06;
            cam.y += (ty - cam.y) * 0.06;

            const vx = w * 0.5 + cam.x * w * 0.12;        // vanishing point
            const hz = h * (0.46 + cam.y * 0.06);         // horizon
            const off = reduced ? 0 : (t * 0.00009) % 1;  // forward scroll, 0..1 of one line gap
            const spread = w / GRID_SPREAD;

            // horizon glow band
            const band = ctx.createLinearGradient(0, hz - 70, 0, hz + 70);
            band.addColorStop(0, `rgba(${GREEN},0)`);
            band.addColorStop(0.5, `rgba(${GREEN},0.13)`);
            band.addColorStop(1, `rgba(${GREEN},0)`);
            ctx.fillStyle = band;
            ctx.fillRect(0, hz - 70, w, 140);

            ctx.lineWidth = 1;

            // lines converging on the vanishing point, fading out toward it
            const half = (edgeY, rgb, peak) => {
                const g = ctx.createLinearGradient(0, hz, 0, edgeY);
                g.addColorStop(0, `rgba(${rgb},0)`);
                g.addColorStop(1, `rgba(${rgb},${peak})`);
                ctx.strokeStyle = g;
                ctx.beginPath();
                for (let k = -16; k <= 16; k++) {
                    ctx.moveTo(vx, hz);
                    ctx.lineTo(vx + k * spread, edgeY);
                }
                ctx.stroke();

                // cross lines: squared depth gives the perspective compression
                for (let i = 0; i < GRID_LINES; i++) {
                    const d = (i + off) / GRID_LINES;
                    const e = d * d;
                    const y = hz + (edgeY - hz) * e;
                    ctx.strokeStyle = `rgba(${rgb},${0.03 + peak * 1.1 * e})`;
                    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
                }
            };
            half(h, GREEN, 0.38);  // floor
            half(0, RED, 0.2);     // ceiling

            // bright horizon line
            const hl = ctx.createLinearGradient(0, 0, w, 0);
            hl.addColorStop(0, `rgba(${GREEN},0)`);
            hl.addColorStop(0.5, `rgba(${GREEN},0.55)`);
            hl.addColorStop(1, `rgba(${GREEN},0)`);
            ctx.strokeStyle = hl;
            ctx.beginPath(); ctx.moveTo(0, hz); ctx.lineTo(w, hz); ctx.stroke();
        };

        // ---- lightning

        // midpoint displacement: split a segment, nudge the midpoint, recurse until the jitter is tiny
        const jag = (x1, y1, x2, y2, disp, out) => {
            if (disp < 4) { out.push([x2, y2]); return; }
            const mx = (x1 + x2) / 2 + rnd(-disp, disp);
            const my = (y1 + y2) / 2 + rnd(-disp, disp) * 0.3;
            jag(x1, y1, mx, my, disp / 2, out);
            jag(mx, my, x2, y2, disp / 2, out);
        };
        const bolt = (x1, y1, x2, y2, disp) => {
            const out = [[x1, y1]];
            jag(x1, y1, x2, y2, disp, out);
            return out;
        };

        const strike = (still = false) => {
            const aim = !still && mouse.x > -9000 && Math.random() < 0.3; // sometimes hit the cursor
            const sx = still ? w * 0.62 : aim ? mouse.x + rnd(-120, 120) : rnd(w * 0.1, w * 0.9);
            const tx = still ? w * 0.55 : aim ? mouse.x : sx + rnd(-w * 0.15, w * 0.15);
            const ty = still ? h * 0.7 : aim ? mouse.y : rnd(h * 0.45, h * 0.95);
            const red = !still && Math.random() < 0.25;

            const main = bolt(sx, -10, tx, ty, Math.min(w, h) * 0.12);
            const paths = [{ pts: main, wd: 1 }];
            main.forEach((p, i) => {
                if (i > 2 && i < main.length - 1 && Math.random() < 0.1) {
                    paths.push({ pts: bolt(p[0], p[1], p[0] + rnd(-1, 1) * w * 0.1, p[1] + rnd(0.08, 0.25) * h, 40), wd: 0.5 });
                }
            });

            bolts.push({ paths, red, life: 1 });
            flash = 1;
            flashRgb = red ? RED : GREEN;
        };

        const initLightning = () => {
            bolts = [];
            flash = 0;
            nextBolt = t + 600;
            if (reduced) strike(true);
        };

        const trace = (pts) => {
            ctx.moveTo(pts[0][0], pts[0][1]);
            for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        };
        // ---- atoms

        const initAtoms = () => {
            const count = Math.max(4, Math.min(11, Math.round((w * h) / 145000)));
            atoms = Array.from({ length: count }, () => {
                const rad = rnd(44, 86);
                const rings = 2 + ((Math.random() * 2) | 0); // 2 or 3 orbital shells
                const nucCount = 5 + ((Math.random() * 5) | 0);
                const nucleons = Array.from({ length: nucCount }, (_, k) => {
                    const ang = (k / nucCount) * Math.PI * 2 + rnd(-0.3, 0.3);
                    const dist = k === 0 ? 0 : rnd(2, 6.5);
                    return {
                        ox: Math.cos(ang) * dist,
                        oy: Math.sin(ang) * dist,
                        proton: k % 2 === 0, // protons in RED, neutrons in GREEN
                    };
                });

                const shells = Array.from({ length: rings }, (_, rIdx) => ({
                    tilt: (rIdx / rings) * Math.PI + rnd(-0.25, 0.25),
                    rx: rad * rnd(0.85, 1.15),
                    ry: rad * rnd(0.28, 0.44),
                    theta: rnd(0, Math.PI * 2),
                    speed: (rIdx % 2 === 0 ? 1 : -1) * rnd(0.022, 0.045),
                    red: Math.random() < 0.22,
                }));

                return {
                    x: rnd(rad, Math.max(rad + 1, w - rad)),
                    y: rnd(rad, Math.max(rad + 1, h - rad)),
                    vx: rnd(-0.18, 0.18),
                    vy: rnd(-0.18, 0.18),
                    rad,
                    spin: rnd(0, Math.PI * 2),
                    vSpin: rnd(-0.004, 0.004),
                    nucleons,
                    shells,
                };
            });
        };

        const drawAtoms = () => {
            atoms.forEach((a) => {
                if (!reduced) {
                    // Gentle cursor magnetic pull when pointer is near
                    const dx = mouse.x - a.x;
                    const dy = mouse.y - a.y;
                    const dist = Math.hypot(dx, dy);
                    if (mouse.x > -9000 && dist > 10 && dist < 240) {
                        const pull = (1 - dist / 240) * 0.012;
                        a.vx += (dx / dist) * pull;
                        a.vy += (dy / dist) * pull;
                    }

                    // Clamp drift velocity
                    const spd = Math.hypot(a.vx, a.vy);
                    if (spd > 0.35) {
                        a.vx = (a.vx / spd) * 0.35;
                        a.vy = (a.vy / spd) * 0.35;
                    }

                    a.x += a.vx;
                    a.y += a.vy;
                    a.spin += a.vSpin;

                    if (a.x < a.rad * 0.5 || a.x > w - a.rad * 0.5) a.vx *= -1;
                    if (a.y < a.rad * 0.5 || a.y > h - a.rad * 0.5) a.vy *= -1;
                }

                // 1. Orbital rings & electrons
                a.shells.forEach((s) => {
                    if (!reduced) s.theta += s.speed;
                    const rgb = s.red ? RED : GREEN;
                    const cosT = Math.cos(s.tilt);
                    const sinT = Math.sin(s.tilt);

                    // Elliptical orbital path
                    ctx.save();
                    ctx.translate(a.x, a.y);
                    ctx.rotate(s.tilt);
                    ctx.strokeStyle = `rgba(${rgb},0.16)`;
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.ellipse(0, 0, s.rx, s.ry, 0, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();

                    // Short motion trail behind the electron
                    for (let step = 4; step >= 1; step--) {
                        const ta = s.theta - s.speed * step * 2.2;
                        const lx = Math.cos(ta) * s.rx;
                        const ly = Math.sin(ta) * s.ry;
                        const px = a.x + lx * cosT - ly * sinT;
                        const py = a.y + lx * sinT + ly * cosT;
                        ctx.fillStyle = `rgba(${rgb},${0.22 * (1 - step / 5)})`;
                        ctx.beginPath();
                        ctx.arc(px, py, 1.5, 0, Math.PI * 2);
                        ctx.fill();
                    }

                    // Active electron + soft glow halo
                    const ex = Math.cos(s.theta) * s.rx;
                    const ey = Math.sin(s.theta) * s.ry;
                    const px = a.x + ex * cosT - ey * sinT;
                    const py = a.y + ex * sinT + ey * cosT;

                    ctx.fillStyle = `rgba(${rgb},0.22)`;
                    ctx.beginPath();
                    ctx.arc(px, py, 5.5, 0, Math.PI * 2);
                    ctx.fill();

                    ctx.fillStyle = s.red ? 'rgba(255,215,215,0.92)' : 'rgba(215,255,232,0.92)';
                    ctx.beginPath();
                    ctx.arc(px, py, 2.1, 0, Math.PI * 2);
                    ctx.fill();
                });

                // 2. Nucleus (protons & neutrons cluster)
                const cosS = Math.cos(a.spin);
                const sinS = Math.sin(a.spin);
                a.nucleons.forEach((n) => {
                    const nx = a.x + n.ox * cosS - n.oy * sinS;
                    const ny = a.y + n.ox * sinS + n.oy * cosS;
                    const rgb = n.proton ? RED : GREEN;

                    ctx.fillStyle = `rgba(${rgb},0.78)`;
                    ctx.beginPath();
                    ctx.arc(nx, ny, 2.7, 0, Math.PI * 2);
                    ctx.fill();

                    // Specular highlight dot
                    ctx.fillStyle = 'rgba(255,255,255,0.45)';
                    ctx.beginPath();
                    ctx.arc(nx - 0.7, ny - 0.7, 0.9, 0, Math.PI * 2);
                    ctx.fill();
                });
            });
        };

        const drawLightning = () => {
            if (!reduced && t >= nextBolt) {
                strike();
                // 30% of the time a quick second strike follows (the double flicker)
                nextBolt = t + (Math.random() < 0.3 ? rnd(90, 180) : rnd(1500, 4200));
            }

            if (flash > 0.01) {
                ctx.fillStyle = `rgba(${flashRgb},${flash * 0.07})`;
                ctx.fillRect(0, 0, w, h);
                flash *= 0.88;
            }

            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            bolts.forEach((b) => {
                if (!reduced) b.life -= 0.045;
                if (b.life <= 0) return;
                const a = b.life * (!reduced && Math.random() < 0.15 ? 0.4 : 1); // flicker
                const rgb = b.red ? RED : GREEN;
                const core = b.red ? '255,215,215' : '215,255,232';

                b.paths.forEach((p) => {
                    ctx.strokeStyle = `rgba(${rgb},${0.14 * a})`; // soft glow pass
                    ctx.lineWidth = 7 * p.wd;
                    ctx.beginPath(); trace(p.pts); ctx.stroke();

                    ctx.strokeStyle = `rgba(${core},${0.9 * a})`; // bright core pass
                    ctx.lineWidth = 1.5 * p.wd;
                    ctx.beginPath(); trace(p.pts); ctx.stroke();
                });
            });
            if (!reduced) bolts = bolts.filter((b) => b.life > 0);
        };

        // ------------------------------------------------------------------ loop

        const frame = () => {
            ctx.clearRect(0, 0, w, h);
            glows();
            if (mode === 'matrix') drawMatrix();
            else if (mode === 'network') drawNetwork();
            else if (mode === 'grid') drawGrid();
            else if (mode === 'lightning') drawLightning();
            else if (mode === 'atoms') drawAtoms();
        };

        const tick = (now) => {
            raf = requestAnimationFrame(tick);
            if (now - last < FRAME_MS) return;
            t = now;
            last = now;
            frame();
        };

        const stop = () => { cancelAnimationFrame(raf); raf = 0; };
        const run = () => {
            stop();
            if (mode === 'off' || !ctx) return;
            if (reduced || document.hidden) { frame(); return; } // still frame; visibilitychange restarts the loop
            raf = requestAnimationFrame(tick);
        };

        const resize = () => {
            if (!canvas) return;
            dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            w = window.innerWidth;
            h = window.innerHeight;
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            initMatrix();
            initNetwork();
            initLightning();
            initAtoms();

            if (mode !== 'off') frame();
        };


        const setMode = (m) => {
            mode = BG_MODES.includes(m) ? m : 'matrix';
            $('body').toggleClass('bg-live', mode !== 'off');
            $(canvas).toggleClass('hidden', mode === 'off');
            if (mode === 'off' && ctx) ctx.clearRect(0, 0, w, h);
            if (mode === 'lightning') initLightning(); // restart the strike timer relative to now
            run();
        };

        let resizeTimer = 0;

        return {
            load() {
                canvas = document.createElement('canvas');
                canvas.className = 'bg-canvas';
                canvas.setAttribute('aria-hidden', 'true');
                document.body.prepend(canvas);
                ctx = canvas.getContext('2d');

                $(window)
                    .on('resize.bg', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { resize(); run(); }, 150); })
                    .on('mousemove.bg', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; })
                    .on('mouseleave.bg blur.bg', () => { mouse.x = -9999; mouse.y = -9999; });
                $(document).on('visibilitychange.bg', run);

                sb.add('settings:changed', (s) => {
                    if (!s || !s.background) return;
                    remember(s.background);
                    if (s.background !== mode) setMode(s.background);
                });

                sb.add('background:cycle', () => {
                    const next = BG_MODES[(BG_MODES.indexOf(mode) + 1) % BG_MODES.length];
                    setMode(next); // works even when settings:set is rejected before sign-in
                    remember(next);
                    return Promise.resolve(sb.fire('settings:set', { background: next })).catch(() => { });
                });

                // settings:get may need a session; before sign-in fall back to the last mode picked here
                return Promise.resolve(sb.fire('settings:get'))
                    .then((s) => s && s.background, () => null)
                    .then((m) => { resize(); setMode(m || saved() || 'matrix'); });
            },
            unload() {
                stop();
                clearTimeout(resizeTimer);
                $(window).off('.bg');
                $(document).off('.bg');
                $('body').removeClass('bg-live');
                if (canvas) canvas.remove();
            },
        };
    });
}