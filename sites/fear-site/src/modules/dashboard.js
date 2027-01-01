// Tabbed dashboard preview
import { dash } from '../data.js';

export default function (gui, $) {

    gui.create('dashboard', (sb) => ({

        load() {
            const show = (key) => {
                const { kpis, line } = dash[key];

                $('.kpis').html(kpis.map(([l, v, c]) => `<div><small>${l}</small><p class="kpi">${v}</p><em>${c}</em></div>`).join(''));

                $('.chart polyline').attr('points', line.map((v, i) => `${i * 100},${150 - v * 1.4}`).join(' '));

                $('.tabs button').each(function () {
                    $(this).attr('aria-pressed', this.dataset.tab === key);
                });
            };

            $(document).on('click.dash', '.tabs button', function () {
                show(this.dataset.tab);
            });

            sb.add('route:change', () => show(Object.keys(dash)[0]));
        },

        unload() { $(document).off('.dash'); }
    }));
}
