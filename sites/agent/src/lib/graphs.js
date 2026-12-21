function readPalette() {
    const cs = getComputedStyle(document.documentElement);
    const isDark = document.documentElement.classList.contains('dark');
    const tok = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;

    const surface = tok('--color-surface', isDark ? '#0f172a' : '#f8fafc');
    const surface2 = tok('--color-surface-2', isDark ? '#1e293b' : '#e2e8f0');
    const sunken = tok('--color-sunken', isDark ? '#070d19' : '#f1f5f9');
    const ink = tok('--color-ink', isDark ? '#e2e8f0' : '#0f172a');
    const ink2 = tok('--color-ink-2', isDark ? '#94a3b8' : '#334155');
    const ink3 = tok('--color-ink-3', isDark ? '#64748b' : '#64748b');
    const line = tok('--color-line-strong', isDark ? 'rgba(148, 163, 184, 0.35)' : 'rgba(15, 23, 42, 0.18)');
    const primary = tok('--color-primary', '#38bdf8');
    const ai = tok('--color-ai', '#a78bfa');
    const ok = tok('--color-success', '#34d399');
    const warn = tok('--color-warning', '#fbbf24');
    const bad = tok('--color-danger', '#f87171');

    return {
        isDark,
        surface,
        surface2,
        sunken,
        ink,
        ink2,
        ink3,
        line,
        primary,
        ai,
        ok,
        warn,
        bad,
        globeCore: isDark ? '#132544' : '#dbeafe',
        globeEdge: sunken,
        globeFill: isDark ? 'rgba(15, 23, 42, 0.78)' : 'rgba(255, 255, 255, 0.78)',
        gridStroke: isDark ? 'rgba(56, 189, 248, 0.06)' : 'rgba(15, 23, 42, 0.06)',
        graticule: isDark ? 'rgba(148, 163, 184, 0.18)' : 'rgba(15, 23, 42, 0.14)',
        rackSlot: isDark ? 'rgba(30, 41, 59, 0.45)' : 'rgba(15, 23, 42, 0.06)',
        rackLedOff: isDark ? 'rgba(51, 65, 85, 0.4)' : 'rgba(15, 23, 42, 0.14)',
        track: isDark ? 'rgba(51, 65, 85, 0.7)' : 'rgba(15, 23, 42, 0.12)',
    };
}

function observeTheme(onChange) {
    const observer = new MutationObserver(onChange);
    observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class', 'style', 'data-theme'],
    });
    return () => observer.disconnect();
}

const DEFAULT_FLEET_NODES = [
    { id: 'lb-1', label: 'edge-lb-01', tier: 0, status: 'healthy', cpu: 28, rtt: '4 ms' },
    { id: 'lb-2', label: 'edge-lb-02', tier: 0, status: 'healthy', cpu: 31, rtt: '5 ms' },
    { id: 'app-1', label: 'app-node-01', tier: 1, status: 'healthy', cpu: 52, rtt: '14 ms' },
    { id: 'app-2', label: 'app-node-02', tier: 1, status: 'degraded', cpu: 84, rtt: '62 ms' },
    { id: 'app-3', label: 'app-worker-01', tier: 1, status: 'healthy', cpu: 46, rtt: '19 ms' },
    { id: 'db-1', label: 'pg-primary', tier: 2, status: 'healthy', cpu: 41, rtt: '8 ms' },
    { id: 'cache-1', label: 'redis-fleet', tier: 2, status: 'healthy', cpu: 22, rtt: '2 ms' },
];

function shortLabel(text, max = 15) {
    const s = String(text || 'node');
    return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function normalizeFleet(payload) {
    const source = payload && Array.isArray(payload.nodes) && payload.nodes.length
        ? payload.nodes
        : DEFAULT_FLEET_NODES;

    const grouped = [[], [], []];
    source.forEach((n, idx) => {
        const tier = n.tier === 0 || n.tier === 1 || n.tier === 2 ? n.tier : 1;
        if (grouped[tier].length < 5) {
            grouped[tier].push({
                id: n.id || `node-${tier}-${idx}`,
                label: shortLabel(n.label || n.id),
                tier,
                status: n.status === 'down' || n.status === 'degraded' ? n.status : 'healthy',
                cpu: Number.isFinite(n.cpu) ? Math.max(0, Math.min(100, Math.round(n.cpu))) : 35,
                rtt: n.rtt || '–',
            });
        }
    });

    if (!grouped[0].length) grouped[0].push({ ...DEFAULT_FLEET_NODES[0] });
    if (!grouped[1].length) grouped[1].push({ ...DEFAULT_FLEET_NODES[2] });
    if (!grouped[2].length) grouped[2].push({ ...DEFAULT_FLEET_NODES[5] });

    const nodes = [];
    grouped.forEach((tierNodes) => {
        const count = tierNodes.length;
        tierNodes.forEach((node, idx) => {
            const row = count === 1 ? 0.51 : 0.24 + (idx * 0.54) / (count - 1);
            nodes.push({ ...node, row });
        });
    });

    const routes = [];
    let seed = 0;
    const connectTiers = (left, right) => {
        left.forEach((a, i) => {
            const primaryTarget = right[i % right.length];
            routes.push({
                from: a.id,
                to: primaryTarget.id,
                speed: a.status === 'degraded' || primaryTarget.status === 'degraded' ? 0.006 : 0.011,
                t: (seed++ * 0.23) % 1,
            });
            if (right.length > 1) {
                const secondaryTarget = right[(i + 1) % right.length];
                if (secondaryTarget.id !== primaryTarget.id) {
                    routes.push({
                        from: a.id,
                        to: secondaryTarget.id,
                        speed: 0.0085,
                        t: (seed++ * 0.31) % 1,
                    });
                }
            }
        });
    };

    connectTiers(grouped[0], grouped[1]);
    connectTiers(grouped[1], grouped[2]);

    return { nodes, routes };
}

export const graphs = {
    net: (payload) => {
        const canvas = document.getElementById('net-graph');
        if (!canvas) return () => { };
        const ctx = canvas.getContext('2d');

        let palette = readPalette();
        const stopTheme = observeTheme(() => {
            palette = readPalette();
        });

        let width = 760;
        let height = 340;
        let rafId = 0;

        function resize() {
            const dpr = window.devicePixelRatio || 1;
            const rect = canvas.getBoundingClientRect();
            width = rect.width || 760;
            height = rect.height || 340;
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        resize();
        window.addEventListener('resize', resize);

        const defaultNodes = [
            { id: 'gateway', label: 'Gateway', x: width * 0.5, y: height * 0.48, vx: 0, vy: 0, tone: 'primary' },
            { id: 'auth', label: 'Auth', x: width * 0.32, y: height * 0.28, vx: 0, vy: 0, tone: 'ok' },
            { id: 'api', label: 'API', x: width * 0.68, y: height * 0.3, vx: 0, vy: 0, tone: 'ok' },
            { id: 'worker', label: 'Worker', x: width * 0.68, y: height * 0.72, vx: 0, vy: 0, tone: 'warn' },
            { id: 'db', label: 'DB', x: width * 0.32, y: height * 0.72, vx: 0, vy: 0, tone: 'ai' },
        ];

        const liveNodes = payload && Array.isArray(payload.nodes) && payload.nodes.length
            ? payload.nodes.map((n, i) => {
                const angle = (i / payload.nodes.length) * Math.PI * 2 - Math.PI / 2;
                const dist = i === 0 ? 0 : Math.min(width, height) * 0.3;
                return {
                    id: n.id || `net-${i}`,
                    label: shortLabel(n.label || n.id, 14),
                    x: width / 2 + Math.cos(angle) * dist,
                    y: height / 2 + Math.sin(angle) * dist,
                    vx: 0,
                    vy: 0,
                    tone: n.tone || 'primary',
                };
            })
            : defaultNodes;

        const nodes = liveNodes;
        const byId = new Map(nodes.map((n) => [n.id, n]));

        const edges = payload && Array.isArray(payload.nodes) && payload.nodes.length > 1
            ? nodes.slice(1).flatMap((n, i, rest) => {
                const links = [
                    { source: nodes[0].id, target: n.id, speed: 0.007 + (i % 4) * 0.0018, t: (i * 0.21) % 1 },
                ];
                if (rest.length > 2) {
                    const next = rest[(i + 1) % rest.length];
                    links.push({ source: n.id, target: next.id, speed: 0.0055, t: (i * 0.37) % 1 });
                }
                return links;
            })
            : [
                { source: 'gateway', target: 'auth', speed: 0.008, t: 0.0 },
                { source: 'gateway', target: 'api', speed: 0.011, t: 0.35 },
                { source: 'api', target: 'worker', speed: 0.007, t: 0.6 },
                { source: 'api', target: 'db', speed: 0.009, t: 0.2 },
                { source: 'auth', target: 'db', speed: 0.006, t: 0.8 },
            ];

        let dragged = null;

        const onDown = (e) => {
            const r = canvas.getBoundingClientRect();
            const mx = e.clientX - r.left;
            const my = e.clientY - r.top;
            dragged = nodes.find((n) => Math.hypot(n.x - mx, n.y - my) < 20) || null;
        };

        const onMove = (e) => {
            if (!dragged) return;
            const r = canvas.getBoundingClientRect();
            dragged.x = e.clientX - r.left;
            dragged.y = e.clientY - r.top;
            dragged.vx = 0;
            dragged.vy = 0;
        };

        const onUp = () => {
            dragged = null;
        };

        canvas.addEventListener('pointerdown', onDown);
        canvas.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);

        function stepPhysics() {
            for (let i = 0; i < nodes.length; i++) {
                for (let j = i + 1; j < nodes.length; j++) {
                    const a = nodes[i];
                    const b = nodes[j];
                    const dx = b.x - a.x || 0.01;
                    const dy = b.y - a.y || 0.01;
                    const dist = Math.hypot(dx, dy);
                    const force = 2600 / (dist * dist);
                    const fx = (dx / dist) * force;
                    const fy = (dy / dist) * force;
                    a.vx -= fx;
                    a.vy -= fy;
                    b.vx += fx;
                    b.vy += fy;
                }
            }

            for (const edge of edges) {
                const a = byId.get(edge.source);
                const b = byId.get(edge.target);
                if (!a || !b) continue;
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const dist = Math.hypot(dx, dy) || 1;
                const pull = (dist - 135) * 0.012;
                const fx = (dx / dist) * pull;
                const fy = (dy / dist) * pull;
                a.vx += fx;
                a.vy += fy;
                b.vx -= fx;
                b.vy -= fy;
            }

            for (const n of nodes) {
                if (n === dragged) continue;
                n.vx = (n.vx + (width / 2 - n.x) * 0.002) * 0.88;
                n.vy = (n.vy + (height / 2 - n.y) * 0.002) * 0.88;
                n.x = Math.max(28, Math.min(width - 28, n.x + n.vx));
                n.y = Math.max(28, Math.min(height - 34, n.y + n.vy));
            }
        }

        function render() {
            stepPhysics();

            ctx.fillStyle = palette.sunken;
            ctx.fillRect(0, 0, width, height);

            for (const edge of edges) {
                const a = byId.get(edge.source);
                const b = byId.get(edge.target);
                if (!a || !b) continue;
                edge.t = (edge.t + edge.speed) % 1;

                ctx.strokeStyle = palette.line;
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();

                const px = a.x + (b.x - a.x) * edge.t;
                const py = a.y + (b.y - a.y) * edge.t;
                ctx.fillStyle = palette[b.tone] || palette.primary;
                ctx.beginPath();
                ctx.arc(px, py, 3.5, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.font = '12px system-ui, sans-serif';
            ctx.textAlign = 'center';
            for (const n of nodes) {
                ctx.fillStyle = palette[n.tone] || palette.primary;
                ctx.beginPath();
                ctx.arc(n.x, n.y, 12, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = palette.ink;
                ctx.fillText(n.label, n.x, n.y + 26);
            }

            rafId = requestAnimationFrame(render);
        }

        rafId = requestAnimationFrame(render);

        return () => {
            cancelAnimationFrame(rafId);
            stopTheme();
            window.removeEventListener('resize', resize);
            canvas.removeEventListener('pointerdown', onDown);
            canvas.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
        };
    },

    globe: () => {
        const canvas = document.getElementById('globe-net');
        if (!canvas) return () => { };
        const ctx = canvas.getContext('2d');

        let palette = readPalette();
        const stopTheme = observeTheme(() => {
            palette = readPalette();
        });

        let width = 780;
        let height = 340;
        let radius = 125;
        let rafId = 0;

        function resize() {
            const dpr = window.devicePixelRatio || 1;
            const rect = canvas.getBoundingClientRect();
            width = rect.width || 780;
            height = rect.height || 340;
            radius = Math.min(width, height) * 0.36;
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        resize();
        window.addEventListener('resize', resize);

        const servers = [
            { id: 'us-central', label: 'Dallas', lat: 32.78, lon: -96.8, tone: 'primary' },
            { id: 'us-east', label: 'Virginia', lat: 39.04, lon: -77.49, tone: 'ok' },
            { id: 'eu-west', label: 'Dublin', lat: 53.35, lon: -6.26, tone: 'ok' },
            { id: 'eu-central', label: 'Frankfurt', lat: 50.11, lon: 8.68, tone: 'ai' },
            { id: 'ap-east', label: 'Tokyo', lat: 35.68, lon: 139.69, tone: 'warn' },
            { id: 'ap-south', label: 'Singapore', lat: 1.35, lon: 103.82, tone: 'warn' },
            { id: 'sa-east', label: 'Sao Paulo', lat: -23.55, lon: -46.63, tone: 'bad' },
        ];

        const byId = new Map(servers.map((s) => [s.id, s]));
        const links = [
            { from: 'us-central', to: 'us-east', speed: 0.008, t: 0.0 },
            { from: 'us-east', to: 'eu-west', speed: 0.006, t: 0.25 },
            { from: 'eu-west', to: 'eu-central', speed: 0.011, t: 0.5 },
            { from: 'eu-central', to: 'ap-south', speed: 0.005, t: 0.15 },
            { from: 'ap-south', to: 'ap-east', speed: 0.009, t: 0.7 },
            { from: 'us-central', to: 'ap-east', speed: 0.0045, t: 0.4 },
            { from: 'us-central', to: 'sa-east', speed: 0.0065, t: 0.8 },
        ];

        const tilt = 0.34;
        let yaw = 1.45;
        let dragging = false;
        let lastX = 0;

        const onDown = (e) => {
            dragging = true;
            lastX = e.clientX;
        };

        const onMove = (e) => {
            if (!dragging) return;
            yaw += (e.clientX - lastX) * 0.006;
            lastX = e.clientX;
        };

        const onUp = () => {
            dragging = false;
        };

        canvas.addEventListener('pointerdown', onDown);
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);

        function project(latDeg, lonDeg, scale = 1) {
            const lat = (latDeg * Math.PI) / 180;
            const lon = (lonDeg * Math.PI) / 180 + yaw;
            const r = radius * scale;

            const x0 = r * Math.cos(lat) * Math.sin(lon);
            const y0 = r * Math.sin(lat);
            const z0 = r * Math.cos(lat) * Math.cos(lon);

            const y = y0 * Math.cos(tilt) - z0 * Math.sin(tilt);
            const z = y0 * Math.sin(tilt) + z0 * Math.cos(tilt);

            return {
                x: width / 2 + x0,
                y: height / 2 - y,
                z,
                visible: z >= 0,
            };
        }

        function arcPoint(a, b, t) {
            const lat = a.lat + (b.lat - a.lat) * t;
            let dLon = b.lon - a.lon;
            if (dLon > 180) dLon -= 360;
            if (dLon < -180) dLon += 360;
            const lon = a.lon + dLon * t;
            const lift = 1 + Math.sin(Math.PI * t) * 0.24;
            return project(lat, lon, lift);
        }

        function drawBackgroundGrid() {
            const cx = width / 2;
            const cy = height / 2;

            const bg = ctx.createRadialGradient(cx, cy, radius * 0.15, cx, cy, Math.max(width, height) * 0.68);
            bg.addColorStop(0, palette.globeCore);
            bg.addColorStop(1, palette.globeEdge);
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, width, height);

            ctx.strokeStyle = palette.gridStroke;
            ctx.lineWidth = 1;
            for (let x = 0; x < width; x += 36) {
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, height);
                ctx.stroke();
            }
            for (let y = 0; y < height; y += 36) {
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(width, y);
                ctx.stroke();
            }

            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            ctx.fillStyle = palette.globeFill;
            ctx.fill();
            ctx.strokeStyle = palette.primary;
            ctx.lineWidth = 1.4;
            ctx.globalAlpha = 0.45;
            ctx.stroke();
            ctx.globalAlpha = 1;
        }

        function drawGraticule() {
            ctx.strokeStyle = palette.graticule;
            ctx.lineWidth = 1;

            for (let lat = -60; lat <= 60; lat += 30) {
                let drawing = false;
                ctx.beginPath();
                for (let lon = -180; lon <= 180; lon += 6) {
                    const p = project(lat, lon);
                    if (p.visible) {
                        if (!drawing) ctx.moveTo(p.x, p.y);
                        else ctx.lineTo(p.x, p.y);
                        drawing = true;
                    } else {
                        drawing = false;
                    }
                }
                ctx.stroke();
            }

            for (let lon = -180; lon < 180; lon += 30) {
                let drawing = false;
                ctx.beginPath();
                for (let lat = -84; lat <= 84; lat += 6) {
                    const p = project(lat, lon);
                    if (p.visible) {
                        if (!drawing) ctx.moveTo(p.x, p.y);
                        else ctx.lineTo(p.x, p.y);
                        drawing = true;
                    } else {
                        drawing = false;
                    }
                }
                ctx.stroke();
            }
        }

        function render() {
            if (!dragging) yaw += 0.0028;

            drawBackgroundGrid();
            drawGraticule();

            for (const link of links) {
                const a = byId.get(link.from);
                const b = byId.get(link.to);
                link.t = (link.t + link.speed) % 1;

                ctx.strokeStyle = palette.primary;
                ctx.globalAlpha = 0.42;
                ctx.lineWidth = 1.4;
                let drawing = false;
                ctx.beginPath();
                for (let i = 0; i <= 32; i++) {
                    const p = arcPoint(a, b, i / 32);
                    if (p.z > -radius * 0.2) {
                        if (!drawing) ctx.moveTo(p.x, p.y);
                        else ctx.lineTo(p.x, p.y);
                        drawing = true;
                    } else {
                        drawing = false;
                    }
                }
                ctx.stroke();
                ctx.globalAlpha = 1;

                const packet = arcPoint(a, b, link.t);
                if (packet.z > -radius * 0.15) {
                    ctx.fillStyle = palette.ink;
                    ctx.beginPath();
                    ctx.arc(packet.x, packet.y, 3.2, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            ctx.font = '11px system-ui, sans-serif';
            ctx.textAlign = 'left';
            for (const s of servers) {
                const p = project(s.lat, s.lon);
                if (!p.visible) continue;

                ctx.fillStyle = palette[s.tone] || palette.primary;
                ctx.beginPath();
                ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = palette.ink;
                ctx.fillText(s.label, p.x + 8, p.y + 4);
            }

            rafId = requestAnimationFrame(render);
        }

        rafId = requestAnimationFrame(render);

        return () => {
            cancelAnimationFrame(rafId);
            stopTheme();
            window.removeEventListener('resize', resize);
            canvas.removeEventListener('pointerdown', onDown);
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
        };
    },
    // Append inside `export const graphs = { ... }` in graphs.js
    vhosts: (payload, options = {}) => {
        const canvas = options.canvas || document.getElementById('vhost-net');
        if (!canvas) {
            const noop = () => { };
            noop.update = () => { };
            return noop;
        }
        const ctx = canvas.getContext('2d');
        const onSelect = typeof options.onSelect === 'function' ? options.onSelect : null;

        let palette = readPalette();
        const stopTheme = observeTheme(() => {
            palette = readPalette();
        });

        let width = 820;
        let height = 340;
        let rafId = 0;
        let lastTs = performance.now();
        let pulses = [];
        let spawnAccum = [];
        let hitBoxes = [];

        const normalizeHosts = (input) => {
            const hostsObj = (input && input.hosts) || input || {};
            return Object.entries(hostsObj).map(([name, h]) => {
                const probeOk = (p) => p && p.ok && p.status < 500;
                const ok = !!(probeOk(h.http) && (!h.https || probeOk(h.https)));
                const activeProbe = h.https && h.https.ok ? h.https : (h.http && h.http.ok ? h.http : null);
                const ms = activeProbe ? activeProbe.ms : null;
                const certDays = h.cert && h.cert.ok ? h.cert.daysLeft : null;
                const target = (h.dns && Array.isArray(h.dns.A) && h.dns.A[0]) || 'no A record';
                const proto = h.https ? `HTTPS ${h.https.ok ? h.https.status : h.https.error}` : `HTTP ${h.http ? (h.http.ok ? h.http.status : h.http.error) : '-'}`;
                const state = !ok ? 'down' : (certDays != null && certDays <= 14) || (ms != null && ms >= 400) ? 'warn' : 'ok';

                return {
                    host: name,
                    label: shortLabel(name, 22),
                    target: shortLabel(target, 16),
                    ms,
                    certDays,
                    proto,
                    state,
                    raw: h,
                };
            });
        };

        let items = normalizeHosts(payload);
        const mono = getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim() || 'ui-monospace, monospace';

        function resize() {
            const dpr = window.devicePixelRatio || 1;
            const rect = canvas.getBoundingClientRect();
            width = Math.max(300, rect.width || 820);
            height = Math.max(220, rect.height || 340);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        // Grow the stage so vhost boxes never overlap (46px box + 12px gap per row).
        const fit = () => {
            if (canvas.parentElement) canvas.parentElement.style.minHeight = `${80 + Math.max(0, items.length - 1) * 58}px`;
        };
        fit();
        resize();
        // Watches the canvas itself: window resize misses sidebar collapse and height changes.
        const sizeWatch = new ResizeObserver(resize);
        sizeWatch.observe(canvas);

        const colorForState = (state) => {
            if (state === 'down') return palette.bad;
            if (state === 'warn') return palette.warn;
            return palette.ok;
        };

        const cubicPoint = (p0, p1, p2, p3, t) => {
            const u = 1 - t;
            return {
                x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
                y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
            };
        };

        const drawBox = (x, y, w, h, r, fill, stroke) => {
            ctx.beginPath();
            ctx.roundRect(x - w / 2, y - h / 2, w, h, r);
            ctx.fillStyle = fill;
            ctx.fill();
            ctx.lineWidth = 1.25;
            ctx.strokeStyle = stroke;
            ctx.stroke();
        };

        const onClick = (e) => {
            if (!onSelect) return;
            const r = canvas.getBoundingClientRect();
            const mx = e.clientX - r.left;
            const my = e.clientY - r.top;
            const hit = hitBoxes.find((b) => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h);
            if (hit) onSelect(hit.item);
        };

        const onMove = (e) => {
            if (!onSelect) return;
            const r = canvas.getBoundingClientRect();
            const mx = e.clientX - r.left;
            const my = e.clientY - r.top;
            const hit = hitBoxes.some((b) => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h);
            canvas.style.cursor = hit ? 'pointer' : 'default';
        };

        canvas.addEventListener('click', onClick);
        canvas.addEventListener('pointermove', onMove);

        function render(now = 0) {
            const dt = Math.min(0.05, (now - lastTs) / 1000);
            lastTs = now;

            ctx.fillStyle = palette.sunken;
            ctx.fillRect(0, 0, width, height);

            const ing = { x: Math.max(66, width * 0.12), y: height * 0.5 };
            const vhostX = width * 0.49;
            const dnsX = Math.min(width - 84, width * 0.85);
            const count = Math.max(1, items.length);
            const padY = 40;
            const spanY = Math.max(1, height - padY * 2);

            const nodes = items.map((item, i) => ({
                item,
                vy: count === 1 ? height * 0.5 : padY + (spanY * i) / (count - 1),
            }));

            hitBoxes = [];

            if (!nodes.length) {
                ctx.fillStyle = palette.ink3;
                ctx.font = `12px ${mono}`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('No vhost snapshot loaded yet', width / 2, height / 2);
                rafId = requestAnimationFrame(render);
                return;
            }

            nodes.forEach((n, idx) => {
                const ms = n.item.ms != null ? n.item.ms : 300;
                const rate = Math.max(0.35, Math.min(2.4, 240 / Math.max(40, ms)));
                spawnAccum[idx] = (spawnAccum[idx] || 0) + dt * rate;
                if (spawnAccum[idx] >= 1 && n.item.state !== 'down') {
                    spawnAccum[idx] -= 1;
                    pulses.push({
                        idx,
                        stage: 0,
                        t: 0,
                        speed: 0.7 + Math.min(1.2, 160 / Math.max(40, ms)),
                        color: colorForState(n.item.state),
                    });
                }

                const midX = (ing.x + vhostX) * 0.5;
                ctx.strokeStyle = n.item.state === 'down' ? palette.bad : palette.line;
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.moveTo(ing.x + 42, ing.y);
                ctx.bezierCurveTo(midX, ing.y, midX, n.vy, vhostX - 92, n.vy);
                ctx.stroke();

                ctx.beginPath();
                ctx.moveTo(vhostX + 92, n.vy);
                ctx.lineTo(dnsX - 66, n.vy);
                ctx.stroke();
            });

            pulses = pulses.filter((p) => {
                const n = nodes[p.idx];
                if (!n) return false;
                p.t += dt * p.speed;
                if (p.t >= 1) {
                    if (p.stage === 0) {
                        p.stage = 1;
                        p.t = 0;
                    } else {
                        return false;
                    }
                }

                let pt;
                if (p.stage === 0) {
                    const p0 = { x: ing.x + 42, y: ing.y };
                    const p3 = { x: vhostX - 92, y: n.vy };
                    const midX = (p0.x + p3.x) * 0.5;
                    pt = cubicPoint(p0, { x: midX, y: p0.y }, { x: midX, y: p3.y }, p3, p.t);
                } else {
                    const x0 = vhostX + 92;
                    const x1 = dnsX - 66;
                    pt = { x: x0 + (x1 - x0) * p.t, y: n.vy };
                }

                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2);
                ctx.fill();
                return true;
            });

            drawBox(ing.x, ing.y, 84, 52, 10, palette.surface, palette.primary);
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = `600 12px ${mono}`;
            ctx.fillStyle = palette.ink;
            ctx.fillText('nginx', ing.x, ing.y - 7);
            ctx.font = `10px ${mono}`;
            ctx.fillStyle = palette.ink2;
            ctx.fillText(`${nodes.length} vhosts`, ing.x, ing.y + 10);

            nodes.forEach((n) => {
                const v = n.item;
                const accent = colorForState(v.state);
                const vw = 184;
                const vh = 46;

                drawBox(vhostX, n.vy, vw, vh, 8, palette.surface, accent);
                hitBoxes.push({ x: vhostX - vw / 2, y: n.vy - vh / 2, w: vw, h: vh, item: v });

                ctx.textAlign = 'left';
                ctx.font = `600 11px ${mono}`;
                ctx.fillStyle = palette.ink;
                ctx.fillText(v.label, vhostX - vw / 2 + 10, n.vy - 8, vw - 20);

                ctx.font = `10px ${mono}`;
                ctx.fillStyle = palette.ink2;
                const msTxt = v.ms != null ? `${v.ms}ms` : '-';
                const certTxt = v.certDays != null ? ` · ${v.certDays}d` : '';
                ctx.fillText(`${msTxt} · ${v.proto}${certTxt}`, vhostX - vw / 2 + 10, n.vy + 9, vw - 20);

                drawBox(dnsX, n.vy, 132, 32, 16, palette.surface, palette.line);
                ctx.textAlign = 'center';
                ctx.font = `10px ${mono}`;
                ctx.fillStyle = palette.ink2;
                ctx.fillText(v.target, dnsX, n.vy, 116);
            });

            rafId = requestAnimationFrame(render);
        }

        rafId = requestAnimationFrame(render);

        const cleanup = () => {
            cancelAnimationFrame(rafId);
            stopTheme();
            sizeWatch.disconnect();
            canvas.removeEventListener('click', onClick);
            canvas.removeEventListener('pointermove', onMove);
        };

        cleanup.update = (nextPayload) => {
            items = normalizeHosts(nextPayload);
            fit();
        };

        return cleanup;
    },

    fleet: (payload, options = {}) => {
        const canvas = document.getElementById('fleet-net');
        if (!canvas) return () => { };
        const ctx = canvas.getContext('2d');
        const onToggleService = typeof options.onToggleService === 'function' ? options.onToggleService : null;

        let palette = readPalette();
        const stopTheme = observeTheme(() => {
            palette = readPalette();
        });

        let width = 820;
        let height = 400;
        let rafId = 0;

        function resize() {
            const dpr = window.devicePixelRatio || 1;
            const rect = canvas.getBoundingClientRect();
            width = rect.width || 820;
            height = rect.height || 400;
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        resize();
        window.addEventListener('resize', resize);

        const racks = [
            { tier: 'EDGE', col: 0.17 },
            { tier: 'MODULES', col: 0.5 },
            { tier: 'SERVICES', col: 0.83 },
        ];

        const { nodes, routes } = normalizeFleet(payload);
        const byId = new Map(nodes.map((n) => [n.id, n]));

        const pointer = { x: -1, y: -1 };
        let hovered = null;

        const hitTest = (x, y) => {
            const cardW = Math.min(156, width * 0.2);
            const cardH = 52;
            return (
                nodes.find((n) => {
                    const p = nodePos(n);
                    return (
                        Math.abs(x - p.x) <= cardW / 2 &&
                        Math.abs(y - p.y) <= cardH / 2
                    );
                }) || null
            );
        };

        const onMove = (e) => {
            const r = canvas.getBoundingClientRect();
            pointer.x = e.clientX - r.left;
            pointer.y = e.clientY - r.top;
            const target = hitTest(pointer.x, pointer.y);
            canvas.style.cursor = target && target.service && onToggleService ? 'pointer' : 'default';
        };

        const onClick = (e) => {
            if (!onToggleService) return;
            const r = canvas.getBoundingClientRect();
            const target = hitTest(e.clientX - r.left, e.clientY - r.top);
            if (target && target.service) {
                onToggleService(target);
            }
        };

        const onLeave = () => {
            pointer.x = -1;
            pointer.y = -1;
            hovered = null;
            canvas.style.cursor = 'default';
        };

        canvas.addEventListener('pointermove', onMove);
        canvas.addEventListener('click', onClick);
        canvas.addEventListener('pointerleave', onLeave);

        const colorForStatus = (status) => {
            if (status === 'degraded') return palette.warn;
            if (status === 'down') return palette.bad;
            return palette.ok;
        };

        function nodePos(node) {
            return {
                x: width * racks[node.tier].col,
                y: height * node.row,
            };
        }

        function cubicPoint(p0, p1, p2, p3, t) {
            const u = 1 - t;
            return {
                x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
                y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
            };
        }

        function drawRackBackdrop(time) {
            ctx.fillStyle = palette.sunken;
            ctx.fillRect(0, 0, width, height);

            const rackW = Math.min(186, width * 0.24);
            const rackH = height - 64;
            const rackY = 40;

            racks.forEach((rack, rIdx) => {
                const rx = width * rack.col - rackW / 2;

                ctx.fillStyle = palette.surface;
                ctx.strokeStyle = palette.line;
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.roundRect(rx, rackY, rackW, rackH, 10);
                ctx.fill();
                ctx.stroke();

                for (let s = 0; s < 14; s++) {
                    const sy = rackY + 28 + s * ((rackH - 42) / 14);
                    ctx.fillStyle = palette.rackSlot;
                    ctx.fillRect(rx + 12, sy, rackW - 24, 14);

                    const blink = Math.sin(time * 0.005 + rIdx * 3.1 + s * 1.7) > 0.25;
                    ctx.fillStyle = blink ? palette.primary : palette.rackLedOff;
                    ctx.globalAlpha = blink ? 0.45 : 1;
                    ctx.fillRect(rx + rackW - 22, sy + 5, 5, 4);
                    ctx.globalAlpha = 1;
                }

                ctx.fillStyle = palette.ink3;
                ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
                ctx.textAlign = 'center';
                ctx.fillText(rack.tier, width * rack.col, 25);
            });
        }

        function render(time = 0) {
            drawRackBackdrop(time);

            const cardW = Math.min(156, width * 0.2);
            const cardH = 52;
            hovered = hitTest(pointer.x, pointer.y);

            for (const route of routes) {
                const a = byId.get(route.from);
                const b = byId.get(route.to);
                if (!a || !b) continue;
                const pa = nodePos(a);
                const pb = nodePos(b);
                const p0 = { x: pa.x + cardW / 2, y: pa.y };
                const p3 = { x: pb.x - cardW / 2, y: pb.y };
                const span = (p3.x - p0.x) * 0.48;
                const p1 = { x: p0.x + span, y: p0.y };
                const p2 = { x: p3.x - span, y: p3.y };

                const active = !hovered || hovered.id === a.id || hovered.id === b.id;
                const worst =
                    a.status === 'down' || b.status === 'down'
                        ? palette.bad
                        : a.status === 'degraded' || b.status === 'degraded'
                            ? palette.warn
                            : palette.primary;

                route.t = (route.t + route.speed) % 1;

                ctx.strokeStyle = active ? palette.primary : palette.line;
                ctx.globalAlpha = active ? 0.5 : 0.22;
                ctx.lineWidth = active ? 1.8 : 1;
                ctx.beginPath();
                ctx.moveTo(p0.x, p0.y);
                ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
                ctx.stroke();
                ctx.globalAlpha = 1;

                if (active) {
                    const dot = cubicPoint(p0, p1, p2, p3, route.t);
                    ctx.fillStyle = worst;
                    ctx.beginPath();
                    ctx.arc(dot.x, dot.y, 3.4, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            for (const node of nodes) {
                const p = nodePos(node);
                const x = p.x - cardW / 2;
                const y = p.y - cardH / 2;
                const accent = colorForStatus(node.status);
                const isHovered = hovered && hovered.id === node.id;

                ctx.fillStyle = isHovered ? palette.surface2 : palette.surface;
                ctx.strokeStyle = isHovered ? accent : palette.line;
                ctx.lineWidth = isHovered ? 2 : 1.2;
                ctx.beginPath();
                ctx.roundRect(x, y, cardW, cardH, 8);
                ctx.fill();
                ctx.stroke();

                const pulse = 0.55 + 0.45 * Math.sin(time * 0.007 + node.row * 6);
                ctx.fillStyle = accent;
                ctx.globalAlpha = node.status !== 'healthy' ? pulse : 1;
                ctx.beginPath();
                ctx.arc(x + 14, y + 18, 4, 0, Math.PI * 2);
                ctx.fill();
                ctx.globalAlpha = 1;

                ctx.fillStyle = palette.ink;
                ctx.font = '600 11px ui-monospace, SFMono-Regular, monospace';
                ctx.textAlign = 'left';
                ctx.fillText(node.label, x + 25, y + 22);

                const barW = cardW - 24;
                ctx.fillStyle = palette.track;
                ctx.fillRect(x + 12, y + 35, barW, 6);
                ctx.fillStyle = accent;
                ctx.fillRect(x + 12, y + 35, barW * (node.cpu / 100), 6);
            }

            if (hovered) {
                const p = nodePos(hovered);
                const actionHint = hovered.service && onToggleService
                    ? `  |  click to ${hovered.running ? 'stop' : 'start'}`
                    : '';
                const text = `${hovered.label}  |  ${hovered.status}  |  ${hovered.rtt}${actionHint}`;
                ctx.font = '11px ui-monospace, SFMono-Regular, monospace';
                const tw = ctx.measureText(text).width + 20;
                const tx = Math.max(12, Math.min(width - tw - 12, p.x - tw / 2));
                const ty = Math.max(8, p.y - cardH / 2 - 30);

                ctx.fillStyle = palette.surface;
                ctx.strokeStyle = colorForStatus(hovered.status);
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.roundRect(tx, ty, tw, 22, 6);
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = palette.ink;
                ctx.textAlign = 'left';
                ctx.fillText(text, tx + 10, ty + 15);
            }

            rafId = requestAnimationFrame(render);
        }

        rafId = requestAnimationFrame(render);

        return () => {
            cancelAnimationFrame(rafId);
            stopTheme();
            window.removeEventListener('resize', resize);
            canvas.removeEventListener('pointermove', onMove);
            canvas.removeEventListener('click', onClick);
            canvas.removeEventListener('pointerleave', onLeave);
        };
    },

};