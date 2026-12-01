import { T } from '@/components/styles';

/**
 * Styles for /launch, modelled on the About page: translucent dark0/dark1
 * section bands, 22px halftone overlay, ghost words, 4px red stripe, offer
 * tiles with an accent bar, circle-icon cards with a hover underline, red
 * marquee band, red CTA banner. Section backgrounds are semi-transparent so
 * the animated halftone canvas shows through the bands.
 */
export const launchStyles = `
.ln {
  --red: ${T.red}; --violet: ${T.orange}; --teal: ${T.teal};
  --d1: ${T.dark1}; --d2: ${T.dark2}; --d3: ${T.dark3}; --line: ${T.border};
  --dim: ${T.textDim}; --mid: ${T.textMid}; --hi: ${T.textHi};
  --anton: var(--font-anton), Anton, Impact, sans-serif;
  --mono: var(--font-space-mono), 'Space Mono', monospace;
  position: relative; background: #0d0d0d; color: var(--mid); line-height: 1.7;
}
.ln *, .ln *::before, .ln *::after { box-sizing: border-box; }
.ln a { color: inherit; }
.ln :focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
.ln h1, .ln h2, .ln h3 { font-family: var(--anton); text-transform: uppercase; color: #fff; margin: 0; font-weight: 400; }
.ln p { margin: 0; }

/* background layers */
.ln-bg { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: 0; }
.ln-bg::after { content: ''; position: absolute; inset: 0; background: repeating-linear-gradient(0deg, rgba(0,0,0,.16) 0 1px, transparent 1px 3px); }
.ln-canvas { position: absolute; left: 0; top: 0; display: block; will-change: transform; }
.ln-content { position: relative; z-index: 1; }
.ln-c { max-width: 1200px; margin: 0 auto; padding: 0 1.5rem; position: relative; z-index: 1; }

/* shared pieces (mirrors the about-* classes) */
.ln-halftone { position: absolute; inset: 0; background-image: radial-gradient(circle, rgba(255,255,255,.055) 1px, transparent 1px); background-size: 22px 22px; pointer-events: none; z-index: 0; }
.ln-ghost { position: absolute; right: -1rem; top: 50%; transform: translateY(-50%); font-family: var(--anton); font-size: clamp(8rem, 18vw, 16rem); text-transform: uppercase; color: rgba(255,255,255,.03); line-height: 1; user-select: none; pointer-events: none; white-space: nowrap; }
.ln-eyebrow { font-family: var(--mono); font-size: .72rem; letter-spacing: .22em; text-transform: uppercase; color: var(--red); display: block; margin-bottom: .75rem; }
.ln-title { font-size: clamp(2rem, 5vw, 3.5rem); line-height: 1; margin-bottom: 1.5rem !important; }
.ln-title span { color: var(--red); }
.ln-body { font-size: .97rem; line-height: 1.75; color: var(--mid); margin-bottom: 1.1rem !important; }
.ln-body em { color: var(--hi); }
.ln-clip { clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 14px 100%, 0 calc(100% - 14px)); }
.ln-center { text-align: center; }
.ln-btn-primary, .ln-btn-ghost { display: inline-block; padding: .85rem 2.25rem; font-family: var(--mono); font-size: .78rem; letter-spacing: .1em; text-transform: uppercase; text-decoration: none; cursor: pointer; transition: opacity .2s, transform .2s, border-color .2s, color .2s; }
.ln-btn-primary { background: var(--red); border: 0; color: #fff; clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 12px 100%, 0 calc(100% - 12px)); }
.ln-btn-primary:hover { opacity: .85; transform: translateY(-2px); color: #fff; }
.ln-btn-primary:disabled { opacity: .4; cursor: not-allowed; transform: none; }
.ln-btn-ghost { background: transparent; border: 1px solid rgba(255,255,255,.25); color: rgba(255,255,255,.7); }
.ln-btn-ghost:hover { border-color: #fff; color: #fff; }
.ln-actions { display: flex; gap: 1rem; flex-wrap: wrap; }

/* hero */
.ln-hero { position: relative; overflow: hidden; padding: 6rem 0 5rem; background: rgba(0,0,0,.45); }
.ln-stripe { position: absolute; left: 0; top: 0; width: 4px; height: 100%; background: var(--red); z-index: 2; }
.ln-crumb { display: flex; align-items: center; gap: .5rem; margin-bottom: 2rem; font-family: var(--mono); font-size: .7rem; letter-spacing: .15em; text-transform: uppercase; }
.ln-crumb a { color: var(--dim); text-decoration: none; }
.ln-crumb a:hover { color: #fff; }
.ln-crumb i { color: var(--red); font-style: normal; font-size: .7rem; }
.ln-crumb span { color: var(--red); }
.ln-h1 { font-size: clamp(3.5rem, 10vw, 8rem); line-height: .92; color: #fff; margin: 0 0 1.5rem !important; -webkit-text-stroke: 2px var(--red); }
.ln-h1 span { -webkit-text-stroke: 0; color: var(--red); }
.ln-lede { font-size: 1.15rem; color: var(--mid); max-width: 520px; line-height: 1.65; margin: 0 0 2.5rem !important; }
.ln-rise { animation: lnRise .75s cubic-bezier(.2,.7,.2,1) both; animation-delay: calc(var(--i, 0) * 110ms); }
@keyframes lnRise { from { opacity: 0; transform: translateY(22px); } to { opacity: 1; transform: none; } }

/* marquee */
.ln-marquee { background: var(--red); overflow: hidden; padding: .7rem 0; }
.ln-marquee-track { display: flex; width: max-content; animation: lnMarquee 28s linear infinite; }
.ln-marquee-item { font-family: var(--anton); font-size: 1rem; text-transform: uppercase; letter-spacing: .08em; color: #fff; white-space: nowrap; padding: 0 1.5rem; }
.ln-marquee-item i { font-style: normal; opacity: .5; margin-left: 1.5rem; }
@keyframes lnMarquee { to { transform: translateX(-50%); } }

/* problem (origin story layout) */
.ln-origin { padding: 6rem 0; background: rgba(17,17,17,.72); }
.ln-origin-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5rem; align-items: center; }
.ln-origin-art { position: relative; }
.ln-origin-card { background: rgba(20,20,20,.95); border: 1px solid var(--line); padding: 2.5rem 2rem 6rem; position: relative; overflow: hidden; }
.ln-origin-card ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 1.25rem; }
.ln-origin-card li { font-family: var(--anton); text-transform: uppercase; font-size: clamp(1.25rem, 2.6vw, 1.75rem); line-height: 1.15; color: #fff; padding-left: 1rem; border-left: 3px solid var(--red); }
.ln-origin-cap { position: absolute; left: 0; right: 0; bottom: 0; padding: 2rem 1.5rem 1.25rem; background: linear-gradient(to top, rgba(230,57,70,.85) 0%, transparent 100%); font-family: var(--anton); text-transform: uppercase; font-size: 1.05rem; color: #fff; }
.ln-badge { position: absolute; top: -1.5rem; right: -1.5rem; background: var(--red); padding: 1.25rem 1.5rem; clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px)); }
.ln-badge b { display: block; font-family: var(--anton); font-weight: 400; font-size: 2.5rem; color: #fff; line-height: 1; }
.ln-badge span { font-family: var(--mono); font-size: .65rem; letter-spacing: .15em; text-transform: uppercase; color: rgba(255,255,255,.8); }
.ln-pull { border-left: 3px solid var(--red); padding-left: 1.25rem; margin: 2rem 0; font-family: var(--mono); font-size: .9rem; font-style: italic; color: var(--hi); line-height: 1.7; }

/* stats */
.ln-stats { background: rgba(0,0,0,.5); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.ln-stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); }
.ln-stat { padding: 3rem 1.5rem; text-align: center; border-right: 1px solid var(--line); }
.ln-stat:last-child { border-right: 0; }
.ln-stat b { display: block; font-family: var(--anton); font-weight: 400; font-size: clamp(2.5rem, 5vw, 4rem); color: var(--red); line-height: 1; margin-bottom: .5rem; }
.ln-stat strong { display: block; font-family: var(--mono); font-weight: 400; font-size: .72rem; letter-spacing: .15em; text-transform: uppercase; color: #fff; margin-bottom: .35rem; }
.ln-stat span { font-size: .78rem; color: var(--dim); }

/* offers */
.ln-sec { padding: 6rem 0; }
.ln-offers { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 1.5rem; }
.ln-tile { position: relative; overflow: hidden; background: rgba(20,20,20,.92); border: 1px solid var(--line); padding: 2.25rem; display: flex; flex-direction: column; gap: 1rem; clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%); transition: border-color .3s, transform .3s; }
.ln-tile::before { content: ''; position: absolute; left: 0; top: 0; width: 4px; height: 100%; background: var(--o); transition: width .3s; }
.ln-tile:hover { border-color: var(--o); transform: translateY(-4px); }
.ln-tile:hover::before { width: 6px; }
.ln-tile-icon { font-size: 2.25rem; }
.ln-tile-sub { font-family: var(--mono); font-size: .65rem; letter-spacing: .18em; text-transform: uppercase; color: var(--o); }
.ln-tile h3 { font-size: 2rem; }
.ln-tile p { font-size: .875rem; line-height: 1.7; flex: 1; }
.ln-tile-foot { display: flex; justify-content: flex-end; border-top: 1px solid var(--line); padding-top: 1rem; }
.ln-tile-link { font-family: var(--mono); font-size: .72rem; letter-spacing: .08em; text-transform: uppercase; color: var(--o); text-decoration: none; transition: letter-spacing .2s; }
.ln-tile:hover .ln-tile-link { letter-spacing: .15em; }
.ln-tile-cta { background: var(--red); --o: #fff; }
.ln-tile-cta p, .ln-tile-cta .ln-tile-sub { color: #fff; }
.ln-tile-cta .ln-btn-ghost { align-self: flex-start; background: #fff; color: var(--red); border-color: #fff; }

/* pricing (promise layout) */
.ln-price-sec { position: relative; overflow: hidden; background: rgba(0,0,0,.6); }
.ln-price-grid { display: grid; grid-template-columns: 1fr 2fr; gap: 5rem; align-items: start; }
.ln-plans { display: grid; grid-template-columns: 1fr 1fr; gap: 1.25rem; }
.ln-plan { background: rgba(20,20,20,.95); border: 1px solid var(--line); border-top: 2px solid var(--violet); padding: 1.75rem; transition: border-color .3s; }
.ln-plan:hover { border-color: var(--red); }
.ln-plan.feat { border-top-color: var(--red); }
.ln-plan h3 { font-size: 1.4rem; margin-bottom: 1rem; }
.ln-price { font-family: var(--anton); font-size: 3.2rem; color: #fff; line-height: 1; }
.ln-price small { font-family: var(--mono); font-size: .62rem; letter-spacing: .1em; text-transform: uppercase; color: var(--dim); margin-left: .5rem; }
.ln-care { margin: .6rem 0 1.25rem !important; padding-bottom: 1.25rem; border-bottom: 1px solid var(--line); font-family: var(--mono); font-size: .78rem; color: var(--hi); }
.ln-plan ul { list-style: none; margin: 0; padding: 0; }
.ln-plan li { position: relative; padding: .45rem 0 .45rem 1.4rem; font-size: .88rem; border-bottom: 1px solid rgba(255,255,255,.05); }
.ln-plan li:last-child { border-bottom: 0; }
.ln-plan li::before { content: '✦'; position: absolute; left: 0; top: .55rem; font-size: .55rem; color: var(--red); line-height: 2; }
.ln-plan.feat li::before { color: var(--teal); }
.ln-plan li.base { color: #fff; }

/* notice banner (about "disclaimer" band) */
.ln-notice { background: rgba(20,20,20,.9); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); padding: 1.25rem 0; }
.ln-notice .ln-c { display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; }
.ln-notice b { font-family: var(--mono); font-weight: 400; font-size: .68rem; letter-spacing: .15em; text-transform: uppercase; color: var(--red); }
.ln-notice p { font-family: var(--mono); font-size: .72rem; color: var(--dim); line-height: 1.6; }

/* steps (differentiator cards) */
.ln-steps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 1.5rem; }
.ln-step { position: relative; background: rgba(20,20,20,.92); border: 1px solid var(--line); padding: 2.5rem 1.75rem; text-align: center; transition: border-color .3s, transform .3s; }
.ln-step-circle { width: 80px; height: 80px; margin: 0 auto 1.5rem; display: flex; align-items: center; justify-content: center; font-size: 1.8rem; border-radius: 50%; background: color-mix(in srgb, var(--a) 10%, transparent); border: 1px solid color-mix(in srgb, var(--a) 40%, transparent); }
.ln-step-day { display: block; font-family: var(--mono); font-size: .65rem; letter-spacing: .18em; text-transform: uppercase; color: var(--a); margin-bottom: .5rem; }
.ln-step h3 { font-size: 1.25rem; margin-bottom: .85rem; }
.ln-step p { font-size: .875rem; line-height: 1.7; }
.ln-step::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: var(--a); transform: scaleX(0); transform-origin: left; transition: transform .35s; }
.ln-step:hover { border-color: transparent; transform: translateY(-4px); }
.ln-step:hover::after { transform: scaleX(1); }

/* why (team layout) */
.ln-why { background: rgba(0,0,0,.6); }
.ln-why-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5rem; align-items: center; }
.ln-facts { display: flex; gap: 2.5rem; flex-wrap: wrap; margin-top: 2.5rem; padding-top: 2.5rem; border-top: 1px solid var(--line); }
.ln-fact span { display: block; font-size: 1.5rem; margin-bottom: .35rem; }
.ln-fact b { display: block; font-family: var(--mono); font-weight: 400; font-size: .68rem; letter-spacing: .12em; text-transform: uppercase; color: #fff; }
.ln-quotes { display: flex; flex-direction: column; gap: 1.25rem; }
.ln-quote { background: rgba(20,20,20,.95); border: 1px solid var(--line); border-left: 4px solid var(--q); padding: 1.5rem 1.75rem; }
.ln-quote h3 { font-family: var(--mono); font-size: .65rem; letter-spacing: .15em; color: var(--q); margin-bottom: .6rem; line-height: 1.4; }
.ln-quote p { font-family: var(--mono); font-size: .82rem; color: var(--hi); line-height: 1.65; }

/* faq */
.ln-faq { background: rgba(17,17,17,.72); }
.ln-faq-list { display: grid; gap: .75rem; max-width: 52rem; }
.ln-faq-list details { background: rgba(20,20,20,.95); border: 1px solid var(--line); transition: border-color .2s; }
.ln-faq-list details[open] { border-color: var(--red); }
.ln-faq-list summary { cursor: pointer; list-style: none; display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 1.1rem 1.4rem; font-family: var(--anton); text-transform: uppercase; font-size: 1.1rem; color: #fff; }
.ln-faq-list summary::-webkit-details-marker { display: none; }
.ln-faq-list summary::after { content: '+'; color: var(--red); font-size: 1.5rem; line-height: 1; flex-shrink: 0; }
.ln-faq-list details[open] summary::after { content: '–'; }
.ln-faq-list details p { padding: 0 1.4rem 1.3rem; }

/* built-on chips (brands row) */
.ln-brands { padding: 4rem 0; background: rgba(17,17,17,.72); border-bottom: 1px solid var(--line); }
.ln-brands-label { font-family: var(--mono); font-size: .68rem; letter-spacing: .2em; text-transform: uppercase; color: var(--dim); text-align: center; margin-bottom: 2rem !important; }
.ln-chips { display: flex; justify-content: center; flex-wrap: wrap; gap: 1.5rem; }
.ln-chip { padding: .65rem 1.5rem; border: 1px solid var(--line); font-family: var(--anton); font-size: 1rem; letter-spacing: .05em; text-transform: uppercase; color: var(--dim); transition: border-color .25s, color .25s; cursor: default; }
.ln-chip:hover { border-color: var(--red); color: #fff; }

/* CTA banner + form */
.ln-cta { position: relative; background: var(--red); overflow: hidden; padding: 5.5rem 0; }
.ln-cta .ln-halftone { background-image: radial-gradient(circle, rgba(255,255,255,.08) 1px, transparent 1px); }
.ln-cta .ln-ghost { color: rgba(255,255,255,.07); right: -2rem; font-size: clamp(6rem, 15vw, 13rem); }
.ln-cta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 3.5rem; align-items: start; }
.ln-cta-kicker { font-family: var(--mono); font-size: .72rem; letter-spacing: .2em; text-transform: uppercase; color: rgba(255,255,255,.65); display: block; margin-bottom: .75rem; }
.ln-cta h2 { font-size: clamp(2rem, 5vw, 3.5rem); line-height: 1; margin-bottom: .75rem; }
.ln-cta p, .ln-cta a { color: #fff; }
.ln-cta .ln-sub { color: rgba(255,255,255,.8); font-size: 1rem; max-width: 460px; }
.ln-direct { margin-top: 1.75rem; font-family: var(--mono); font-size: .85rem; }
.ln-direct a, .ln-direct span { display: block; margin-bottom: .45rem; }
.ln-direct a { text-decoration: none; border-bottom: 1px solid rgba(255,255,255,.4); width: fit-content; padding-bottom: 2px; }
.ln-form { background: #0d0d0d; padding: 2rem; clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 14px 100%, 0 calc(100% - 14px)); }
.ln-form label { display: block; margin-bottom: .45rem; font-family: var(--mono); font-size: .62rem; letter-spacing: .16em; text-transform: uppercase; color: var(--red); }
.ln-form input, .ln-form textarea { display: block; width: 100%; margin-bottom: 1.1rem; padding: .75rem 1rem; background: var(--d2); border: 1px solid var(--line); color: var(--hi); font-family: var(--mono); font-size: .78rem; outline: none; transition: border-color .2s, background .2s; }
.ln-form input:focus, .ln-form textarea:focus { border-color: rgba(230,57,70,.6); background: var(--d3); }
.ln-form input::placeholder, .ln-form textarea::placeholder { color: var(--dim); }
.ln-form-error { margin: -.3rem 0 1rem !important; font-family: var(--mono); font-size: .72rem; color: #ff7d87 !important; }
.ln-form-done { padding: 1.75rem; background: #0d0d0d; border-left: 4px solid var(--teal); color: #fff; font-family: var(--mono); font-size: .85rem; }
.ln-form .ln-btn-primary { width: 100%; }
.ln-rule { height: 3px; background: linear-gradient(90deg, #b30e1c, #6120d9, #2a9d8f, #b30e1c); background-size: 300% 100%; animation: lnGrad 4s linear infinite; }
@keyframes lnGrad { to { background-position: 300% center; } }

@media (max-width: 900px) {
  .ln-origin-grid, .ln-price-grid, .ln-why-grid, .ln-cta-grid { grid-template-columns: 1fr; gap: 3rem; }
  .ln-stats-grid { grid-template-columns: 1fr 1fr; }
  .ln-stat:nth-child(2) { border-right: 0; }
  .ln-stat:nth-child(-n+2) { border-bottom: 1px solid var(--line); }
  .ln-steps { grid-template-columns: 1fr 1fr; }
  .ln-badge { right: -.5rem; }
}
@media (max-width: 600px) {
  .ln-hero { padding: 4rem 0 3rem; }
  .ln-origin, .ln-sec { padding: 4rem 0; }
  .ln-plans, .ln-steps { grid-template-columns: 1fr; }
  .ln-ghost { font-size: 7rem; }
}
@media (prefers-reduced-motion: reduce) {
  .ln-rise, .ln-marquee-track, .ln-rule { animation: none; }
  .ln-tile, .ln-step, .ln-btn-primary { transition: none; }
}
`;
