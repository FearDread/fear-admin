// Background: rotating atoms with protons, neutrons and orbiting electrons
// [symbol, protons, neutrons, electrons per shell]
const ELEMENTS = [
    ['He', 2, 2, [2]],
    ['Li', 3, 4, [2, 1]],
    ['C', 6, 6, [2, 4]],
    ['N', 7, 7, [2, 5]],
    ['O', 8, 8, [2, 6]],
    ['Ne', 10, 10, [2, 8]]
];

export default function (gui, $) {
    gui.create('atoms', () => {
        let frame;
        return {
            load() {
                const canvas = $('#bg')[0], ctx = canvas.getContext('2d');
                const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
                let atoms = [];

                const spawn = (_, i) => ({
                    element: ELEMENTS[i % ELEMENTS.length],
                    x: Math.random() * canvas.width, y: Math.random() * canvas.height,
                    vx: (Math.random() - .5) * .3, vy: (Math.random() - .5) * .3,
                    size: 34 + Math.random() * 34,
                    tilt: Math.random() * Math.PI
                });

                const dot = (x, y, r, color, glow = 0) => {
                    ctx.shadowBlur = glow;
                    ctx.shadowColor = color;
                    ctx.fillStyle = color;
                    ctx.beginPath();
                    ctx.arc(x, y, r, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.shadowBlur = 0;
                };

                const nucleus = (a, t) => {
                    const [, protons, neutrons] = a.element, total = protons + neutrons;
                    for (let i = 0; i < total; i++) {
                        // Sunflower spiral packs the particles; t turns the cluster
                        const angle = i * 2.4 + t, r = Math.sqrt(i) * a.size * .06;
                        const proton = i % 2 === 0 && i / 2 < protons;
                        dot(a.x + Math.cos(angle) * r, a.y + Math.sin(angle) * r, a.size * .065, proton ? '#c06bff' : '#4f6bff');
                    }
                };

                const draw = (time = 0) => {
                    const t = time / 1000;
                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                    atoms.forEach((a) => {
                        if (!still) {
                            a.x = (a.x + a.vx + canvas.width) % canvas.width;
                            a.y = (a.y + a.vy + canvas.height) % canvas.height;
                        }
                        const [symbol, , , shells] = a.element;
                        nucleus(a, t * .8);

                        shells.forEach((count, s) => {
                            const rx = a.size * (1 + s * .65), ry = rx * .42;
                            const tilt = a.tilt + s * 1.1 + t * .15;
                            ctx.strokeStyle = 'rgba(130,120,255,.45)';
                            ctx.beginPath();
                            ctx.ellipse(a.x, a.y, rx, ry, tilt, 0, Math.PI * 2);
                            ctx.stroke();

                            for (let e = 0; e < count; e++) {
                                const p = e / count * Math.PI * 2 + t * (1.8 - s * .6);
                                const x = Math.cos(p) * rx, y = Math.sin(p) * ry;
                                dot(a.x + x * Math.cos(tilt) - y * Math.sin(tilt), a.y + x * Math.sin(tilt) + y * Math.cos(tilt), 2.6, '#6fd3ff', 8);
                            }
                        });

                        ctx.fillStyle = '#9aa0e0';
                        ctx.font = '13px monospace';
                        ctx.textAlign = 'center';
                        ctx.fillText(symbol, a.x, a.y + a.size * 1.9);
                    });
                    if (!still) frame = requestAnimationFrame(draw);
                };

                const reset = () => {
                    cancelAnimationFrame(frame);
                    canvas.width = innerWidth;
                    canvas.height = innerHeight;
                    const count = Math.max(4, Math.min(12, canvas.width * canvas.height / 110000 | 0));
                    atoms = Array.from({ length: count }, spawn);
                    draw();
                };

                $(window).on('resize.atoms', reset);
                reset();
            },
            unload() {
                cancelAnimationFrame(frame);
                $(window).off('.atoms');
            }
        };
    });
}
