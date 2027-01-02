function readPalette() {
    const cs = getComputedStyle(document.documentElement);
    const isDark = document.documentElement.classList.contains('dark');
    const tok = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;

    const surface = tok('--color-surface', isDark ? '#090d16' : '#f8fafc');
    const surface2 = tok('--color-surface-2', isDark ? '#111827' : '#e2e8f0');
    const sunken = tok('--color-sunken', isDark ? '#03060c' : '#f1f5f9');
    const ink = tok('--color-ink', isDark ? '#e2f1ff' : '#0f172a');
    const ink2 = tok('--color-ink-2', isDark ? '#7dd3fc' : '#334155');
    const ink3 = tok('--color-ink-3', isDark ? '#475569' : '#64748b');
    const line = tok('--color-line-strong', isDark ? 'rgba(56, 189, 248, 0.24)' : 'rgba(15, 23, 42, 0.18)');
    const primary = tok('--color-primary', isDark ? '#00f0ff' : '#0284c7');
    const ai = tok('--color-ai', isDark ? '#c084fc' : '#7c3aed');
    const ok = tok('--color-success', isDark ? '#00ff9d' : '#059669');
    const warn = tok('--color-warning', isDark ? '#ffb703' : '#d97706');
    const bad = tok('--color-danger', isDark ? '#ff2a6d' : '#dc2626');
    const fontMono = tok('--font-mono', 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace');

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
        fontMono,
        globeCore: isDark ? '#061a2e' : '#dbeafe',
        globeEdge: sunken,
        globeFill: isDark ? 'rgba(3, 8, 18, 0.86)' : 'rgba(255, 255, 255, 0.82)',
        gridStroke: isDark ? 'rgba(0, 240, 255, 0.05)' : 'rgba(15, 23, 42, 0.06)',
        graticule: isDark ? 'rgba(0, 240, 255, 0.16)' : 'rgba(15, 23, 42, 0.14)',
        rackSlot: isDark ? 'rgba(15, 23, 42, 0.65)' : 'rgba(15, 23, 42, 0.06)',
        rackLedOff: isDark ? 'rgba(30, 41, 59, 0.5)' : 'rgba(15, 23, 42, 0.14)',
        track: isDark ? 'rgba(15, 23, 42, 0.9)' : 'rgba(15, 23, 42, 0.12)',
        scanline: isDark ? 'rgba(0, 240, 255, 0.025)' : 'rgba(15, 23, 42, 0.02)',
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

/* --- Shared Cyber / HUD Canvas Helpers --- */

function drawCyberBackdrop(ctx, width, height, palette, time = 0) {
    ctx.fillStyle = palette.sunken;
    ctx.fillRect(0, 0, width, height);

    // Subtle tactical grid
    const step = 28;
    ctx.strokeStyle = palette.gridStroke;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= width; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Horizontal CRT scanlines
    ctx.fillStyle = palette.scanline;
    for (let y = 0; y < height; y += 4) {
        ctx.fillRect(0, y, width, 1);
    }

    // Sweeping radar/terminal scan beam
    if (palette.isDark) {
        const sweepY = ((time * 0.035) % (height + 120)) - 60;
        const grad = ctx.createLinearGradient(0, sweepY - 40, 0, sweepY + 40);
        grad.addColorStop(0, 'rgba(0, 240, 255, 0)');
        grad.addColorStop(0.5, 'rgba(0, 240, 255, 0.04)');
        grad.addColorStop(1, 'rgba(0, 240, 255, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, sweepY - 40, width, 80);
    }

    // Outer HUD corner brackets
    const bLen = 12;
    const pad = 6;
    ctx.strokeStyle = palette.primary;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    // Top-left
    ctx.moveTo(pad, pad + bLen); ctx.lineTo(pad, pad); ctx.lineTo(pad + bLen, pad);
    // Top-right
    ctx.moveTo(width - pad - bLen, pad); ctx.lineTo(width - pad, pad); ctx.lineTo(width - pad, pad + bLen);
    // Bottom-left
    ctx.moveTo(pad, height - pad - bLen); ctx.lineTo(pad, height - pad); ctx.lineTo(pad + bLen, height - pad);
    // Bottom-right
    ctx.moveTo(width - pad - bLen, height - pad); ctx.lineTo(width - pad, height - pad); ctx.lineTo(width - pad, height - pad - bLen);
    ctx.stroke();
    ctx.globalAlpha = 1;
}

function drawChamferBox(ctx, x, y, w, h, cut, fill, stroke, glowColor = null) {
    const left = x - w / 2;
    const top = y - h / 2;
    const right = x + w / 2;
    const bottom = y + h / 2;

    ctx.save();
    if (glowColor) {
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 12;
    }

    ctx.beginPath();
    ctx.moveTo(left + cut, top);
    ctx.lineTo(right - cut, top);
    ctx.lineTo(right, top + cut);
    ctx.lineTo(right, bottom - cut);
    ctx.lineTo(right - cut, bottom);
    ctx.lineTo(left + cut, bottom);
    ctx.lineTo(left, bottom - cut);
    ctx.lineTo(left, top + cut);
    ctx.closePath();

    ctx.fillStyle = fill;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = stroke;
    ctx.stroke();

    // Accent corner ticks
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left, top + cut + 4);
    ctx.lineTo(left, top + cut);
    ctx.lineTo(left + cut, top);
    ctx.lineTo(left + cut + 4, top);

    ctx.moveTo(right, bottom - cut - 4);
    ctx.lineTo(right, bottom - cut);
    ctx.lineTo(right - cut, bottom);
    ctx.lineTo(right - cut - 4, bottom);
    ctx.stroke();
    ctx.restore();
}

function drawGlowingPacket(ctx, x, y, color, radius = 3.2) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    // Hot white core
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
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
                service: n.service,
                running: n.running,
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
            dragged = nodes.find((n) => Math.hypot(n.x - mx, n.y - my) < 22) || null;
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
                n.x = Math.max(36, Math.min(width - 36, n.x + n.vx));
                n.y = Math.max(36, Math.min(height - 40, n.y + n.vy));
            }
        }

        function drawHexagon(cx, cy, r) {
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
                const ang = (Math.PI / 3) * i - Math.PI / 6;
                const px = cx + r * Math.cos(ang);
                const py = cy + r * Math.sin(ang);
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.closePath();
        }

        function render(time = 0) {
            stepPhysics();
            drawCyberBackdrop(ctx, width, height, palette, time);

            // HUD Telemetry Tag
            ctx.fillStyle = palette.ink3;
            ctx.font = `600 10px ${palette.fontMono}`;
            ctx.textAlign = 'left';
            ctx.fillText(`SYS.TOPOLOGY // NODES:${nodes.length} LINKS:${edges.length}`, 16, 20);

            // Edges & glowing data packets
            for (const edge of edges) {
                const a = byId.get(edge.source);
                const b = byId.get(edge.target);
                if (!a || !b) continue;
                edge.t = (edge.t + edge.speed) % 1;

                ctx.save();
                ctx.strokeStyle = palette.line;
                ctx.setLineDash([4, 4]);
                ctx.lineWidth = 1.25;
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
                ctx.restore();

                const px = a.x + (b.x - a.x) * edge.t;
                const py = a.y + (b.y - a.y) * edge.t;
                const pColor = palette[b.tone] || palette.primary;
                drawGlowingPacket(ctx, px, py, pColor, 3.2);
            }

            // Hexagonal cyber nodes
            ctx.font = `600 10px ${palette.fontMono}`;
            ctx.textAlign = 'center';
            for (let i = 0; i < nodes.length; i++) {
                const n = nodes[i];
                const toneColor = palette[n.tone] || palette.primary;

                // Rotating outer target reticle
                const rot = time * 0.0012 + i;
                ctx.strokeStyle = toneColor;
                ctx.globalAlpha = 0.45;
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.arc(n.x, n.y, 19, rot, rot + Math.PI * 0.65);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(n.x, n.y, 19, rot + Math.PI, rot + Math.PI * 1.65);
                ctx.stroke();
                ctx.globalAlpha = 1;

                // Hex body
                ctx.save();
                ctx.shadowColor = toneColor;
                ctx.shadowBlur = palette.isDark ? 12 : 0;
                drawHexagon(n.x, n.y, 13);
                ctx.fillStyle = palette.surface;
                ctx.fill();
                ctx.shadowBlur = 0;
                ctx.strokeStyle = toneColor;
                ctx.lineWidth = 1.6;
                ctx.stroke();
                ctx.restore();

                // Center core dot
                ctx.fillStyle = toneColor;
                ctx.beginPath();
                ctx.arc(n.x, n.y, 3.5, 0, Math.PI * 2);
                ctx.fill();

                // Label pill
                const tag = `[${n.label.toUpperCase()}]`;
                const tw = ctx.measureText(tag).width + 10;
                ctx.fillStyle = palette.surface;
                ctx.fillRect(n.x - tw / 2, n.y + 21, tw, 15);
                ctx.fillStyle = palette.ink;
                ctx.fillText(tag, n.x, n.y + 32);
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
            radius = Math.min(width, height) * 0.35;
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        resize();
        window.addEventListener('resize', resize);

        const servers = [
            { id: 'us-central', label: 'DFW-01', lat: 32.78, lon: -96.8, tone: 'primary' },
            { id: 'us-east', label: 'IAD-02', lat: 39.04, lon: -77.49, tone: 'ok' },
            { id: 'eu-west', label: 'DUB-01', lat: 53.35, lon: -6.26, tone: 'ok' },
            { id: 'eu-central', label: 'FRA-04', lat: 50.11, lon: 8.68, tone: 'ai' },
            { id: 'ap-east', label: 'NRT-01', lat: 35.68, lon: 139.69, tone: 'warn' },
            { id: 'ap-south', label: 'SIN-03', lat: 1.35, lon: 103.82, tone: 'warn' },
            { id: 'sa-east', label: 'GRU-01', lat: -23.55, lon: -46.63, tone: 'bad' },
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
            const lift = 1 + Math.sin(Math.PI * t) * 0.25;
            return project(lat, lon, lift);
        }

        function drawBackgroundGrid(time) {
            const cx = width / 2;
            const cy = height / 2;

            drawCyberBackdrop(ctx, width, height, palette, time);

            const bg = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, Math.max(width, height) * 0.55);
            bg.addColorStop(0, palette.globeCore);
            bg.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, width, height);

            // Outer orbital HUD ring with tick marks
            ctx.save();
            ctx.strokeStyle = palette.primary;
            ctx.globalAlpha = 0.28;
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 7]);
            ctx.beginPath();
            ctx.arc(cx, cy, radius + 16, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();

            // Main globe sphere
            ctx.save();
            ctx.shadowColor = palette.primary;
            ctx.shadowBlur = palette.isDark ? 18 : 0;
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            ctx.fillStyle = palette.globeFill;
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = palette.primary;
            ctx.lineWidth = 1.5;
            ctx.globalAlpha = 0.65;
            ctx.stroke();
            ctx.restore();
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

        function render(time = 0) {
            if (!dragging) yaw += 0.0028;

            drawBackgroundGrid(time);
            drawGraticule();

            // HUD Telemetry Overlay
            const deg = Math.round(((yaw * 180) / Math.PI) % 360);
            ctx.fillStyle = palette.ink3;
            ctx.font = `600 10px ${palette.fontMono}`;
            ctx.textAlign = 'left';
            ctx.fillText(`NET.GLOBAL // YAW:${deg < 0 ? deg + 360 : deg}°`, 16, 20);
            ctx.textAlign = 'right';
            ctx.fillText(`POP.ACTIVE: ${servers.length}`, width - 16, 20);

            for (const link of links) {
                const a = byId.get(link.from);
                const b = byId.get(link.to);
                link.t = (link.t + link.speed) % 1;

                ctx.strokeStyle = palette.primary;
                ctx.globalAlpha = 0.45;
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
                    drawGlowingPacket(ctx, packet.x, packet.y, palette.primary, 3);
                }
            }

            ctx.font = `600 10px ${palette.fontMono}`;
            ctx.textAlign = 'left';
            for (let i = 0; i < servers.length; i++) {
                const s = servers[i];
                const p = project(s.lat, s.lon);
                if (!p.visible) continue;

                const toneColor = palette[s.tone] || palette.primary;

                // Sonar ping ring
                const ping = ((time * 0.0015 + i * 0.3) % 1);
                ctx.strokeStyle = toneColor;
                ctx.globalAlpha = (1 - ping) * 0.7;
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.arc(p.x, p.y, 4 + ping * 11, 0, Math.PI * 2);
                ctx.stroke();
                ctx.globalAlpha = 1;

                // Node diamond/dot
                ctx.fillStyle = toneColor;
                ctx.beginPath();
                ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
                ctx.fill();

                // Callout line + terminal tag
                ctx.strokeStyle = toneColor;
                ctx.globalAlpha = 0.6;
                ctx.beginPath();
                ctx.moveTo(p.x + 5, p.y - 3);
                ctx.lineTo(p.x + 12, p.y - 8);
                ctx.lineTo(p.x + 18, p.y - 8);
                ctx.stroke();
                ctx.globalAlpha = 1;

                ctx.fillStyle = palette.ink;
                ctx.fillText(s.label, p.x + 21, p.y - 5);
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
                const target = (h.dns && Array.isArray(h.dns.A) && h.dns.A[0]) || 'NO_A_REC';
                const proto = h.https ? `HTTPS:${h.https.ok ? h.https.status : h.https.error}` : `HTTP:${h.http ? (h.http.ok ? h.http.status : h.http.error) : '-'}`;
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

        function resize() {
            const dpr = window.devicePixelRatio || 1;
            const rect = canvas.getBoundingClientRect();
            width = Math.max(300, rect.width || 820);
            height = Math.max(220, rect.height || 340);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        const fit = () => {
            if (canvas.parentElement) canvas.parentElement.style.minHeight = `${80 + Math.max(0, items.length - 1) * 58}px`;
        };
        fit();
        resize();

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

            drawCyberBackdrop(ctx, width, height, palette, now);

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
                ctx.fillStyle = palette.ink2;
                ctx.font = `600 12px ${palette.fontMono}`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('// AWAITING_VHOST_TELEMETRY...', width / 2, height / 2);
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
                ctx.moveTo(ing.x + 44, ing.y);
                ctx.bezierCurveTo(midX, ing.y, midX, n.vy, vhostX - 94, n.vy);
                ctx.stroke();

                ctx.save();
                ctx.setLineDash([3, 3]);
                ctx.beginPath();
                ctx.moveTo(vhostX + 94, n.vy);
                ctx.lineTo(dnsX - 68, n.vy);
                ctx.stroke();
                ctx.restore();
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
                    const p0 = { x: ing.x + 44, y: ing.y };
                    const p3 = { x: vhostX - 94, y: n.vy };
                    const midX = (p0.x + p3.x) * 0.5;
                    pt = cubicPoint(p0, { x: midX, y: p0.y }, { x: midX, y: p3.y }, p3, p.t);
                } else {
                    const x0 = vhostX + 94;
                    const x1 = dnsX - 68;
                    pt = { x: x0 + (x1 - x0) * p.t, y: n.vy };
                }

                drawGlowingPacket(ctx, pt.x, pt.y, p.color, 3);
                return true;
            });

            // Nginx Ingress Module Box
            drawChamferBox(ctx, ing.x, ing.y, 88, 54, 8, palette.surface, palette.primary, palette.isDark ? palette.primary : null);
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = `700 11px ${palette.fontMono}`;
            ctx.fillStyle = palette.primary;
            ctx.fillText('NGINX::IN', ing.x, ing.y - 8);
            ctx.font = `10px ${palette.fontMono}`;
            ctx.fillStyle = palette.ink2;
            ctx.fillText(`[${nodes.length} ROUTES]`, ing.x, ing.y + 9);

            // VHost & DNS Target Nodes
            nodes.forEach((n) => {
                const v = n.item;
                const accent = colorForState(v.state);
                const vw = 188;
                const vh = 46;

                drawChamferBox(ctx, vhostX, n.vy, vw, vh, 7, palette.surface, accent, palette.isDark && v.state === 'down' ? accent : null);
                hitBoxes.push({ x: vhostX - vw / 2, y: n.vy - vh / 2, w: vw, h: vh, item: v });

                // Status indicator bar on left edge
                ctx.fillStyle = accent;
                ctx.fillRect(vhostX - vw / 2 + 4, n.vy - vh / 2 + 10, 3, vh - 20);

                ctx.textAlign = 'left';
                ctx.font = `700 11px ${palette.fontMono}`;
                ctx.fillStyle = palette.ink;
                ctx.fillText(v.label, vhostX - vw / 2 + 13, n.vy - 8, vw - 24);

                ctx.font = `10px ${palette.fontMono}`;
                ctx.fillStyle = palette.ink2;
                const msTxt = v.ms != null ? `${v.ms}ms` : 'ERR';
                const certTxt = v.certDays != null ? ` | TLS:${v.certDays}d` : '';
                ctx.fillText(`${msTxt} | ${v.proto}${certTxt}`, vhostX - vw / 2 + 13, n.vy + 9, vw - 24);

                // DNS A-Record Target Box
                drawChamferBox(ctx, dnsX, n.vy, 136, 32, 6, palette.surface, palette.line);
                ctx.textAlign = 'center';
                ctx.font = `600 10px ${palette.fontMono}`;
                ctx.fillStyle = palette.ink2;
                ctx.fillText(`-> ${v.target}`, dnsX, n.vy, 122);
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
            { tier: '01 // EDGE_INGRESS', col: 0.17 },
            { tier: '02 // CORE_MODULES', col: 0.5 },
            { tier: '03 // SYS_SERVICES', col: 0.83 },
        ];

        const { nodes, routes } = normalizeFleet(payload);
        const byId = new Map(nodes.map((n) => [n.id, n]));

        const pointer = { x: -1, y: -1 };
        let hovered = null;

        function nodePos(node) {
            return {
                x: width * racks[node.tier].col,
                y: height * node.row,
            };
        }

        const hitTest = (x, y) => {
            const cardW = Math.min(162, width * 0.21);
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

        function cubicPoint(p0, p1, p2, p3, t) {
            const u = 1 - t;
            return {
                x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
                y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
            };
        }

        function drawRackBackdrop(time) {
            drawCyberBackdrop(ctx, width, height, palette, time);

            const rackW = Math.min(192, width * 0.24);
            const rackH = height - 64;
            const rackY = 42;

            racks.forEach((rack, rIdx) => {
                const rx = width * rack.col - rackW / 2;

                drawChamferBox(ctx, width * rack.col, rackY + rackH / 2, rackW, rackH, 10, palette.surface, palette.line);

                for (let s = 0; s < 14; s++) {
                    const sy = rackY + 26 + s * ((rackH - 40) / 14);
                    ctx.fillStyle = palette.rackSlot;
                    ctx.fillRect(rx + 12, sy, rackW - 24, 13);

                    const blink = Math.sin(time * 0.006 + rIdx * 3.1 + s * 1.7) > 0.2;
                    ctx.fillStyle = blink ? palette.primary : palette.rackLedOff;
                    ctx.globalAlpha = blink ? 0.65 : 1;
                    ctx.fillRect(rx + rackW - 22, sy + 4, 6, 4);
                    ctx.globalAlpha = 1;
                }

                // Header bar
                ctx.fillStyle = palette.primary;
                ctx.font = `700 10px ${palette.fontMono}`;
                ctx.textAlign = 'center';
                ctx.fillText(rack.tier, width * rack.col, 26);
            });
        }

        function render(time = 0) {
            drawRackBackdrop(time);

            const cardW = Math.min(162, width * 0.21);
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
                ctx.globalAlpha = active ? 0.55 : 0.2;
                ctx.lineWidth = active ? 1.6 : 1;
                ctx.beginPath();
                ctx.moveTo(p0.x, p0.y);
                ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
                ctx.stroke();
                ctx.globalAlpha = 1;

                if (active) {
                    const dot = cubicPoint(p0, p1, p2, p3, route.t);
                    drawGlowingPacket(ctx, dot.x, dot.y, worst, 3.2);
                }
            }

            for (const node of nodes) {
                const p = nodePos(node);
                const x = p.x - cardW / 2;
                const y = p.y - cardH / 2;
                const accent = colorForStatus(node.status);
                const isHovered = hovered && hovered.id === node.id;

                drawChamferBox(
                    ctx,
                    p.x,
                    p.y,
                    cardW,
                    cardH,
                    7,
                    isHovered ? palette.surface2 : palette.surface,
                    isHovered ? accent : palette.line,
                    isHovered && palette.isDark ? accent : null
                );

                // Status LED
                const pulse = 0.5 + 0.5 * Math.sin(time * 0.008 + node.row * 6);
                ctx.save();
                ctx.shadowColor = accent;
                ctx.shadowBlur = 8;
                ctx.fillStyle = accent;
                ctx.globalAlpha = node.status !== 'healthy' ? pulse : 1;
                ctx.beginPath();
                ctx.arc(x + 14, y + 18, 3.8, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();

                // Node Label + CPU %
                ctx.fillStyle = palette.ink;
                ctx.font = `700 11px ${palette.fontMono}`;
                ctx.textAlign = 'left';
                ctx.fillText(node.label, x + 24, y + 21, cardW - 60);

                ctx.fillStyle = palette.ink2;
                ctx.font = `600 9px ${palette.fontMono}`;
                ctx.textAlign = 'right';
                ctx.fillText(`${node.cpu}%`, x + cardW - 10, y + 21);

                // Segmented Cyber CPU Bar
                const barW = cardW - 22;
                const segs = 12;
                const gap = 2;
                const segW = (barW - gap * (segs - 1)) / segs;
                const activeSegs = Math.round((node.cpu / 100) * segs);

                for (let i = 0; i < segs; i++) {
                    ctx.fillStyle = i < activeSegs ? accent : palette.track;
                    ctx.fillRect(x + 11 + i * (segW + gap), y + 34, segW, 6);
                }
            }

            if (hovered) {
                const p = nodePos(hovered);
                const actionHint = hovered.service && onToggleService
                    ? ` // CLICK_TO_${hovered.running ? 'STOP' : 'START'}`
                    : '';
                const text = `[${hovered.label.toUpperCase()}] ${hovered.status.toUpperCase()} | RTT:${hovered.rtt}${actionHint}`;
                ctx.font = `600 10px ${palette.fontMono}`;
                const tw = ctx.measureText(text).width + 20;
                const tx = Math.max(12, Math.min(width - tw - 12, p.x - tw / 2));
                const ty = Math.max(8, p.y - cardH / 2 - 30);

                drawChamferBox(ctx, tx + tw / 2, ty + 11, tw, 22, 5, palette.surface, colorForStatus(hovered.status));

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

    vhostMesh: (payload, options = {}) => {
        const canvas = options.canvas || document.getElementById('vhost-mesh');
        if (!canvas) {
            const noop = () => { };
            noop.update = () => { };
            noop.resize = () => { };
            return noop;
        }
        const ctx = canvas.getContext('2d');
        const onSelect = typeof options.onSelect === 'function' ? options.onSelect : null;

        let palette = readPalette();
        const stopTheme = observeTheme(() => {
            palette = readPalette();
        });

        let width = 820;
        let height = 420;
        let rafId = 0;
        let lastTs = performance.now();
        let pulses = [];
        let spawnAccum = [];
        let hitBoxes = [];
        let hovered = null;

        const normalize = (input) => {
            const hostsObj = (input && input.hosts) || input || {};
            const targetsMap = new Map();

            const hosts = Object.entries(hostsObj).map(([name, h]) => {
                const probeOk = (p) => p && p.ok && p.status < 500;
                const ok = !!(probeOk(h.http) && (!h.https || probeOk(h.https)));
                const activeProbe = h.https && h.https.ok ? h.https : (h.http && h.http.ok ? h.http : null);
                const ms = activeProbe ? activeProbe.ms : null;
                const certDays = h.cert && h.cert.ok ? h.cert.daysLeft : null;
                const targetIp = (h.dns && Array.isArray(h.dns.A) && h.dns.A[0]) || 'NO_A_REC';
                const state = !ok ? 'down' : (certDays != null && certDays <= 14) || (ms != null && ms >= 400) ? 'warn' : 'ok';

                const httpCode = h.http ? (h.http.ok ? h.http.status : 'ERR') : null;
                const httpsCode = h.https ? (h.https.ok ? h.https.status : 'ERR') : null;
                const badge = httpsCode ? `S:${httpsCode}` : (httpCode ? `H:${httpCode}` : 'NO_PROBE');

                if (!targetsMap.has(targetIp)) {
                    targetsMap.set(targetIp, { id: targetIp, label: shortLabel(targetIp, 16), hosts: [] });
                }
                targetsMap.get(targetIp).hosts.push(name);

                return {
                    host: name,
                    label: shortLabel(name, 18),
                    targetIp,
                    ms,
                    certDays,
                    badge,
                    state,
                    raw: h,
                };
            });

            return { hosts, targets: Array.from(targetsMap.values()) };
        };

        let model = normalize(payload);

        function resize() {
            const dpr = window.devicePixelRatio || 1;
            const rect = canvas.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            width = Math.max(300, rect.width);
            height = Math.max(320, rect.height);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        resize();
        const sizeWatch = new ResizeObserver(resize);
        sizeWatch.observe(canvas);

        const colorForState = (state) => {
            if (state === 'down') return palette.bad;
            if (state === 'warn') return palette.warn;
            return palette.ok;
        };

        const colorForCert = (days) => {
            if (days == null) return palette.line;
            if (days < 0) return palette.bad;
            if (days <= 14) return palette.warn;
            return palette.ok;
        };

        const onClick = (e) => {
            if (!onSelect) return;
            const r = canvas.getBoundingClientRect();
            const mx = e.clientX - r.left;
            const my = e.clientY - r.top;
            const hit = hitBoxes.find((b) => Math.hypot(mx - b.cx, my - b.cy) <= b.r);
            if (hit) onSelect(hit.item);
        };

        const onMove = (e) => {
            const r = canvas.getBoundingClientRect();
            const mx = e.clientX - r.left;
            const my = e.clientY - r.top;
            hovered = hitBoxes.find((b) => Math.hypot(mx - b.cx, my - b.cy) <= b.r) || null;
            canvas.style.cursor = hovered && onSelect ? 'pointer' : 'default';
        };

        const onLeave = () => {
            hovered = null;
            canvas.style.cursor = 'default';
        };

        canvas.addEventListener('click', onClick);
        canvas.addEventListener('pointermove', onMove);
        canvas.addEventListener('pointerleave', onLeave);

        function render(now = 0) {
            const dt = Math.min(0.05, (now - lastTs) / 1000);
            lastTs = now;

            drawCyberBackdrop(ctx, width, height, palette, now);

            const cx = width / 2;
            const cy = height / 2;
            const minDim = Math.min(width, height);
            const innerR = minDim * 0.25;
            const outerR = minDim * 0.42;

            ctx.fillStyle = palette.ink3;
            ctx.font = `600 10px ${palette.fontMono}`;
            ctx.textAlign = 'left';
            ctx.fillText(`TOPOLOGY.MESH // VHOSTS:${model.hosts.length} UPSTREAMS:${model.targets.length}`, 16, 20);
            ctx.textAlign = 'right';
            ctx.fillText('RING: TLS_90D', width - 16, 20);

            if (!model.hosts.length) {
                ctx.fillStyle = palette.ink2;
                ctx.font = `600 12px ${palette.fontMono}`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('// AWAITING_VHOST_MESH_DATA...', cx, cy);
                rafId = requestAnimationFrame(render);
                return;
            }

            // Concentric orbital rings
            ctx.save();
            ctx.strokeStyle = palette.line;
            ctx.setLineDash([3, 6]);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();

            const slowDrift = now * 0.0001;

            const vhostNodes = model.hosts.map((h, i) => {
                const angle = (i / model.hosts.length) * Math.PI * 2 - Math.PI / 2 + slowDrift;
                return {
                    item: h,
                    angle,
                    x: cx + Math.cos(angle) * innerR,
                    y: cy + Math.sin(angle) * innerR,
                };
            });

            const targetNodes = model.targets.map((t, i) => {
                const linked = vhostNodes.filter((v) => v.item.targetIp === t.id);
                const avgAngle = linked.length
                    ? linked.reduce((acc, v) => acc + v.angle, 0) / linked.length
                    : (i / model.targets.length) * Math.PI * 2;
                return {
                    target: t,
                    x: cx + Math.cos(avgAngle) * outerR,
                    y: cy + Math.sin(avgAngle) * outerR,
                };
            });
            const targetById = new Map(targetNodes.map((t) => [t.target.id, t]));

            hitBoxes = [];

            // Spokes & packet spawning
            vhostNodes.forEach((vn, idx) => {
                const tn = targetById.get(vn.item.targetIp);
                const isFocus = !hovered || hovered.item.host === vn.item.host;
                const accent = colorForState(vn.item.state);

                const ms = vn.item.ms != null ? vn.item.ms : 300;
                const rate = Math.max(0.4, Math.min(2.5, 220 / Math.max(40, ms)));
                spawnAccum[idx] = (spawnAccum[idx] || 0) + dt * rate;
                if (spawnAccum[idx] >= 1 && vn.item.state !== 'down') {
                    spawnAccum[idx] -= 1;
                    pulses.push({
                        idx,
                        stage: 0,
                        t: 0,
                        speed: 0.75 + Math.min(1.1, 150 / Math.max(40, ms)),
                        color: accent,
                    });
                }

                ctx.save();
                ctx.strokeStyle = vn.item.state === 'down' ? palette.bad : palette.primary;
                ctx.globalAlpha = isFocus ? 0.5 : 0.15;
                ctx.lineWidth = isFocus ? 1.5 : 1;
                ctx.beginPath();
                ctx.moveTo(cx, cy);
                ctx.lineTo(vn.x, vn.y);
                ctx.stroke();

                if (tn) {
                    ctx.setLineDash([3, 3]);
                    ctx.strokeStyle = palette.line;
                    ctx.beginPath();
                    ctx.moveTo(vn.x, vn.y);
                    ctx.lineTo(tn.x, tn.y);
                    ctx.stroke();
                }
                ctx.restore();
            });

            // Traveling data packets
            pulses = pulses.filter((p) => {
                const vn = vhostNodes[p.idx];
                if (!vn) return false;
                const tn = targetById.get(vn.item.targetIp);
                p.t += dt * p.speed;
                if (p.t >= 1) {
                    if (p.stage === 0 && tn) {
                        p.stage = 1;
                        p.t = 0;
                    } else {
                        return false;
                    }
                }
                const from = p.stage === 0 ? { x: cx, y: cy } : { x: vn.x, y: vn.y };
                const to = p.stage === 0 ? { x: vn.x, y: vn.y } : { x: tn.x, y: tn.y };
                drawGlowingPacket(ctx, from.x + (to.x - from.x) * p.t, from.y + (to.y - from.y) * p.t, p.color, 2.8);
                return true;
            });

            // Outer DNS Target Nodes
            targetNodes.forEach((tn) => {
                drawChamferBox(ctx, tn.x, tn.y, 108, 24, 5, palette.surface, palette.line);
                ctx.fillStyle = palette.ink2;
                ctx.font = `600 9px ${palette.fontMono}`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(tn.target.label, tn.x, tn.y, 98);
            });

            // Inner Vhost Orbital Nodes with SSL Expiry Rings & Status Badges
            vhostNodes.forEach((vn) => {
                const v = vn.item;
                const accent = colorForState(v.state);
                const isHov = hovered && hovered.item.host === v.host;
                const ringR = isHov ? 18 : 15;

                hitBoxes.push({ cx: vn.x, cy: vn.y, r: 20, item: v });

                // SSL Expiry Track Ring (90-day gauge)
                ctx.save();
                ctx.strokeStyle = palette.track;
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.arc(vn.x, vn.y, ringR, 0, Math.PI * 2);
                ctx.stroke();

                if (v.certDays != null) {
                    const pct = Math.max(0.05, Math.min(1, v.certDays / 90));
                    const certCol = colorForCert(v.certDays);
                    ctx.strokeStyle = certCol;
                    ctx.shadowColor = certCol;
                    ctx.shadowBlur = palette.isDark ? 6 : 0;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.arc(vn.x, vn.y, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
                    ctx.stroke();
                }
                ctx.restore();

                // Core Hex/Circle Node
                ctx.save();
                ctx.shadowColor = accent;
                ctx.shadowBlur = palette.isDark ? 10 : 0;
                ctx.fillStyle = palette.surface;
                ctx.beginPath();
                ctx.arc(vn.x, vn.y, 10, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = accent;
                ctx.lineWidth = 1.6;
                ctx.stroke();
                ctx.restore();

                // Center status dot
                ctx.fillStyle = accent;
                ctx.beginPath();
                ctx.arc(vn.x, vn.y, 3.2, 0, Math.PI * 2);
                ctx.fill();

                // Hostname Label
                ctx.fillStyle = palette.ink;
                ctx.font = `700 10px ${palette.fontMono}`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'top';
                ctx.fillText(v.label, vn.x, vn.y + ringR + 4);

                // Status + Cert Pill Badge
                const badgeText = v.certDays != null ? `${v.badge} · ${v.certDays}d` : v.badge;
                ctx.font = `600 8.5px ${palette.fontMono}`;
                const bw = ctx.measureText(badgeText).width + 8;
                const by = vn.y + ringR + 17;

                ctx.fillStyle = palette.surface;
                ctx.strokeStyle = accent;
                ctx.lineWidth = 1;
                ctx.fillRect(vn.x - bw / 2, by, bw, 13);
                ctx.strokeRect(vn.x - bw / 2, by, bw, 13);

                ctx.fillStyle = accent;
                ctx.textBaseline = 'middle';
                ctx.fillText(badgeText, vn.x, by + 6.5);
            });

            // Central Nginx Core Hub
            drawChamferBox(ctx, cx, cy, 88, 44, 8, palette.surface, palette.primary, palette.isDark ? palette.primary : null);
            ctx.fillStyle = palette.primary;
            ctx.font = `700 11px ${palette.fontMono}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('NGINX::HUB', cx, cy - 6);
            ctx.fillStyle = palette.ink2;
            ctx.font = `9px ${palette.fontMono}`;
            ctx.fillText(`${model.hosts.length} VHOSTS`, cx, cy + 8);

            // Hover Tooltip
            if (hovered) {
                const v = hovered.item;
                const msTxt = v.ms != null ? `${v.ms}ms` : 'ERR';
                const certTxt = v.certDays != null ? ` | TLS:${v.certDays}d` : '';
                const tip = `[${v.host.toUpperCase()}] ${v.badge} | ${msTxt}${certTxt} -> ${v.targetIp}`;
                ctx.font = `600 10px ${palette.fontMono}`;
                const tw = ctx.measureText(tip).width + 18;
                const tx = Math.max(12, Math.min(width - tw - 12, cx - tw / 2));
                const ty = height - 34;

                drawChamferBox(ctx, tx + tw / 2, ty + 11, tw, 22, 5, palette.surface, colorForState(v.state));
                ctx.fillStyle = palette.ink;
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillText(tip, tx + 9, ty + 11);
            }

            rafId = requestAnimationFrame(render);
        }

        rafId = requestAnimationFrame(render);

        const cleanup = () => {
            cancelAnimationFrame(rafId);
            stopTheme();
            sizeWatch.disconnect();
            canvas.removeEventListener('click', onClick);
            canvas.removeEventListener('pointermove', onMove);
            canvas.removeEventListener('pointerleave', onLeave);
        };

        cleanup.update = (nextPayload) => {
            model = normalize(nextPayload);
        };
        cleanup.resize = resize;

        return cleanup;
    },

};
