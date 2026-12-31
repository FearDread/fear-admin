// Background: element tiles and rotating ball-and-stick compounds
const COLORS = { H: '#dfe4ff', C: '#8b7cff', N: '#4f8dff', O: '#c06bff', Si: '#35c8ff', Na: '#7aa2ff', Cl: '#a855f7' };
const NUMBERS = { H: 1, C: 6, N: 7, O: 8, Na: 11, Si: 14, Cl: 17 };

// name, atoms as [symbol, x, y] in bond-length units, bonds as [from, to, order]
const COMPOUNDS = [
    ['H₂O', [['O', 0, 0], ['H', -.8, .6], ['H', .8, .6]], [[0, 1], [0, 2]]],
    ['CO₂', [['C', 0, 0], ['O', -1.2, 0], ['O', 1.2, 0]], [[0, 1, 2], [0, 2, 2]]],
    ['CH₄', [['C', 0, 0], ['H', 0, -1], ['H', 1, .3], ['H', -1, .3], ['H', 0, .9]], [[0, 1], [0, 2], [0, 3], [0, 4]]],
    ['NH₃', [['N', 0, 0], ['H', -.9, .5], ['H', .9, .5], ['H', 0, 1]], [[0, 1], [0, 2], [0, 3]]],
    ['SiO₂', [['Si', 0, 0], ['O', -1.2, 0], ['O', 1.2, 0]], [[0, 1, 2], [0, 2, 2]]],
    ['NaCl', [['Na', -.6, 0], ['Cl', .6, 0]], [[0, 1]]]
];

export default function (gui, $) {
    gui.create('molecules', () => {
        let frame;
        return {
            load() {
                const canvas = $('#bg')[0], ctx = canvas.getContext('2d');
                const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
                const pick = (list) => list[Math.random() * list.length | 0];
                let items = [];

                const spawn = (i) => ({
                    x: Math.random() * canvas.width, y: Math.random() * canvas.height,
                    vx: (Math.random() - .5) * .4, vy: -.1 - Math.random() * .3,
                    angle: Math.random() * 6.3, spin: (Math.random() - .5) * .008,
                    size: 22 + Math.random() * 18,
                    compound: i % 3 ? pick(COMPOUNDS) : null,
                    element: pick(Object.keys(NUMBERS))
                });

                const text = (value, x, y, size, color) => {
                    ctx.fillStyle = color;
                    ctx.font = `${size}px monospace`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(value, x, y);
                };

                const tile = (p) => {
                    const s = p.size * 1.7, color = COLORS[p.element];
                    ctx.strokeStyle = color;
                    ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
                    text(NUMBERS[p.element], p.x - s / 4, p.y - s / 3, s / 5, color);
                    text(p.element, p.x, p.y + s / 10, s / 2.2, color);
                };

                const molecule = (p) => {
                    const [name, atoms, bonds] = p.compound;
                    const cos = Math.cos(p.angle), sin = Math.sin(p.angle);
                    const at = atoms.map(([s, x, y]) => [s, p.x + (x * cos - y * sin) * p.size, p.y + (x * sin + y * cos) * p.size]);

                    ctx.strokeStyle = '#6d68d8';
                    bonds.forEach(([a, b, order = 1]) => {
                        const [, x1, y1] = at[a], [, x2, y2] = at[b];
                        const len = Math.hypot(x2 - x1, y2 - y1);
                        (order === 2 ? [-3, 3] : [0]).forEach((o) => {
                            const dx = -(y2 - y1) / len * o, dy = (x2 - x1) / len * o;
                            ctx.beginPath();
                            ctx.moveTo(x1 + dx, y1 + dy);
                            ctx.lineTo(x2 + dx, y2 + dy);
                            ctx.stroke();
                        });
                    });
                    at.forEach(([s, x, y]) => {
                        ctx.fillStyle = COLORS[s];
                        ctx.beginPath();
                        ctx.arc(x, y, p.size * (s === 'H' ? .24 : .36), 0, Math.PI * 2);
                        ctx.fill();
                        text(s, x, y, p.size * .34, '#070819');
                    });
                    text(name, p.x, p.y + p.size * 1.9, 13, '#9aa0e0');
                };

                const draw = () => {
                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                    items.forEach((p) => {
                        if (!still) {
                            p.x = (p.x + p.vx + canvas.width) % canvas.width;
                            p.y += p.vy;
                            p.angle += p.spin;
                            if (p.y < -80) p.y = canvas.height + 80;
                        }
                        (p.compound ? molecule : tile)(p);
                    });
                    if (!still) frame = requestAnimationFrame(draw);
                };

                const reset = () => {
                    cancelAnimationFrame(frame);
                    canvas.width = innerWidth;
                    canvas.height = innerHeight;
                    const count = Math.max(8, Math.min(28, canvas.width * canvas.height / 55000 | 0));
                    items = Array.from({ length: count }, (_, i) => spawn(i));
                    draw();
                };

                $(window).on('resize.molecules', reset);
                reset();
            },
            unload() {
                cancelAnimationFrame(frame);
                $(window).off('.molecules');
            }
        };
    });
}
