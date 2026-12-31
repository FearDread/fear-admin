// Top bar, mobile menu, back-to-top and footer
import { contact, stack } from '../data.js';

export default function (gui, $) {
    gui.create('chrome', (sb) => ({
        load() {
            const links = (a) => a.map(([t, h]) => `<li><a href="${h}">${t}</a></li>`).join('');
            $('body').prepend(`<p class="topbar"><i class="dot"></i>Free website health check for Central Texas businesses <a href="#contact">Book it</a></p>`);
            $('header').append('<a class="btn hcta" href="#contact">Book a check</a><button type="button" class="burger" aria-label="menu" aria-expanded="false">☰</button>');
            $('footer').html(`<div class="strip"><h2>Ready for a store you own?</h2><a class="btn" href="#contact">Book a health check</a></div>
<div class="cols"><div><b class="logo">F.E.A.R.</b><p>Future Engineering And Research. Killeen, Texas.</p></div>
<div><h3>Services</h3><ul>${links([['Storefronts', '#services'], ['Infrastructure', '#services'], ['Platform', '#platform']])}</ul></div>
<div><h3>Projects</h3><ul>${links([['eFear.shop', 'https://efear.shop'], ['GitHub', 'https://github.com/FearDread']])}</ul></div>
<div><h3>Talk to us</h3><ul><li>${contact.email}</li><li>${contact.phone}</li></ul></div></div>
<p>© ${new Date().getFullYear()} FEAR. ${stack.join(', ')}.</p><button type="button" class="totop" aria-label="back to top">↑</button>`);

            const menu = (open) => { $('header').toggleClass('open', open); $('.burger').attr('aria-expanded', open); };
            $('.burger').on('click.chrome', () => menu(!$('header').hasClass('open')));
            $('.totop').on('click.chrome', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
            sb.add('route:change', () => { menu(false); window.scrollTo(0, 0); });
        },
        unload() { $('.burger, .totop').off('.chrome'); }
    }));
}
