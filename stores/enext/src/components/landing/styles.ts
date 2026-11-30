import { T } from '@/components/styles';

/**
 * Styles for /launch, built from the same vocabulary as the rest of efear's
 * styles.ts: 22px halftone, ghost words, 4px accent stripe, clipped corners,
 * accent-topped cards, red marquee band, red CTA banner, animated gradient
 * rule. Fonts come from the CSS variables set by next/font in the root layout.
 */
export const launchStyles = `
.ln {
  --red: ${T.red}; --violet: ${T.orange}; --teal: ${T.teal};
  --d1: ${T.dark1}; --d2: ${T.dark2}; --d3: ${T.dark3}; --line: ${T.border};
  --dim: ${T.textDim}; --mid: ${T.textMid}; --hi: ${T.textHi};
  --anton: var(--font-anton), Anton, Impact, sans-serif;
  --mono: var(--font-space-mono), 'Space Mono', monospace;
  position: relative;
  /* clip-path also clips the fixed background canvas to this page area, so it
     never paints over the site header/footer outside <main>. */
  clip-path: inset(0);
  background: #0d0d0d;
  color: var(--mid);
  line-height: 1.7;
}
.ln *, .ln *::before, .ln *::after { box-sizing: border-box; }
.ln a { color: inherit; }
.ln :focus-visible { outline: 2px solid #fff; outline-offset: 3px; }

/* ── Animated background layers ── */
.ln-canvas { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 0; pointer-events: none; }
.ln-fx {
  position: fixed; inset: 0; z-index: 0; pointer-events: none;
  background:
    radial-gradient(ellipse 90% 70% at 50% 0%, transparent 35%, rgba(0,0,0,.62) 100%),
    repeating-linear-gradient(0deg, rgba(0,0,0,.2) 0 1px, transparent 1px 3px);
}
.ln-content { position: relative; z-index: 1; }
.ln-wrap { max-width: 1200px; margin: 0 auto; padding: 0 1.5rem; }

/* ── Type ── */
.ln h1, .ln h2, .ln h3 { font-family: var(--anton); text-transform: uppercase; color: #fff; margin: 0; line-height: 1; font-weight: 400; }

/* ── Hero ── */
.ln-hero { position: relative; padding: 8rem 0 5rem; overflow: hidden; border-bottom: 1px solid var(--line); }
.ln-hero::before {
  content: ''; position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(ellipse 65% 90% at 18% 50%, rgba(13,13,13,.8), transparent 72%);
}
.ln-stripe { position: absolute; left: 0; top: 0; width: 4px; height: 100%; background: var(--red); z-index: 2; }
.ln-ghost {
  position: absolute; right: -1rem; top: 50%; transform: translateY(-50%);
  font-family: var(--anton); font-size: clamp(7rem, 21vw, 18rem); text-transform: uppercase;
  color: rgba(255,255,255,.03); line-height: 1; user-select: none; pointer-events: none; white-space: nowrap;
}
.ln-hero .ln-wrap { position: relative; z-index: 1; }
.ln-crumb { display: flex; align-items: center; gap: .5rem; margin-bottom: 1.75rem; font-family: var(--mono); font-size: .68rem; letter-spacing: .15em; text-transform: uppercase; }
.ln-crumb a { color: var(--dim); text-decoration: none; transition: color .2s; }
.ln-crumb a:hover { color: #fff; }
.ln-crumb i { color: var(--red); font-style: normal; font-size: .7rem; }
.ln-crumb span { color: var(--red); }
.ln-eyebrow { font-family: var(--mono); font-size: .72rem; letter-spacing: .22em; text-transform: uppercase; color: var(--red); display: block; margin-bottom: .75rem; }
.ln-hero h1 { font-size: clamp(3.2rem, 10vw, 8rem); line-height: .92; max-width: 11ch; -webkit-text-stroke: 1.5px var(--red); margin-bottom: 1.5rem; }
.ln-hero h1 span { -webkit-text-stroke: 0; color: var(--red); }
.ln-lede { font-size: 1.1rem; max-width: 34rem; color: var(--hi); margin: 0 0 2.25rem; }
.ln-cta-row { display: flex; gap: 1rem; flex-wrap: wrap; }

/* One orchestrated page-load sequence: hero pieces rise in order. */
.ln-rise { animation: lnRise .75s cubic-bezier(.2,.7,.2,1) both; animation-delay: calc(var(--i, 0) * 110ms); }
@keyframes lnRise { from { opacity: 0; transform: translateY(22px); } to { opacity: 1; transform: none; } }

/* ── Buttons ── */
.ln-btn {
  display: inline-block; padding: .9rem 2.25rem; cursor: pointer;
  font-family: var(--mono); font-size: .78rem; letter-spacing: .1em; text-transform: uppercase; text-decoration: none;
  background: transparent; border: 1px solid rgba(255,255,255,.25); color: rgba(255,255,255,.8);
  transition: border-color .2s, color .2s, opacity .2s, transform .2s;
}
.ln-btn:hover { border-color: #fff; color: #fff; }
.ln-btn-primary {
  background: var(--red); border-color: var(--red); color: #fff;
  clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 12px 100%, 0 calc(100% - 12px));
}
.ln-btn-primary:hover { opacity: .88; transform: translateY(-2px); color: #fff; }
.ln-btn:disabled { opacity: .45; cursor: not-allowed; transform: none; }

/* ── Info bar ── */
.ln-infobar { background: rgba(20,20,20,.88); border-bottom: 1px solid var(--line); }
.ln-infobar .ln-wrap { padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); }
.ln-info { display: flex; align-items: center; gap: 1rem; padding: 1.4rem 1.5rem; border-right: 1px solid var(--line); transition: background .2s; }
.ln-info:last-child { border-right: 0; }
.ln-info:hover { background: rgba(26,26,26,.9); }
.ln-icon { width: 44px; height: 44px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: 1.15rem; background: rgba(179,14,28,.12); border: 1px solid rgba(179,14,28,.35); }
.ln-info-label { font-family: var(--mono); font-size: .58rem; letter-spacing: .18em; text-transform: uppercase; color: var(--red); display: block; margin-bottom: .15rem; }
.ln-info-val { font-family: var(--anton); font-size: 1.15rem; text-transform: uppercase; color: #fff; letter-spacing: .02em; }

/* ── Marquee band ── */
.ln-marquee { background: var(--red); overflow: hidden; padding: .7rem 0; }
.ln-marquee-track { display: flex; width: max-content; animation: lnMarquee 32s linear infinite; }
.ln-marquee-item { font-family: var(--anton); font-size: 1rem; text-transform: uppercase; letter-spacing: .08em; color: #fff; white-space: nowrap; padding: 0 1.5rem; }
.ln-marquee-item i { font-style: normal; opacity: .5; margin-left: 1.5rem; }
@keyframes lnMarquee { to { transform: translateX(-50%); } }

/* ── Sections ── */
.ln-sec { padding: 5rem 0; border-bottom: 1px solid var(--line); }
.ln-sechead { display: flex; align-items: center; gap: 1rem; margin-bottom: 2.25rem; }
.ln-sechead h2 { font-size: clamp(1.7rem, 4.2vw, 2.9rem); flex-shrink: 1; }
.ln-sechead::after { content: ''; flex: 1; min-width: 2rem; height: 1px; background: var(--line); }
.ln-intro { max-width: 40rem; margin: -1rem 0 2.25rem; }
.ln-problem { display: grid; grid-template-columns: 1.1fr 1fr; gap: 3.5rem; align-items: center; }
.ln-problem p { margin: 0 0 1rem; color: var(--hi); font-size: 1.05rem; }
.ln-fails { list-style: none; margin: 0; padding: 0; display: grid; gap: .75rem; }
.ln-fails li {
  padding: 1rem 1.25rem; background: rgba(20,20,20,.9); border: 1px solid var(--line); border-left: 3px solid var(--red);
  clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%);
}

/* ── Cards ── */
.ln-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.25rem; }
.ln-card {
  position: relative; padding: 1.75rem; background: rgba(17,17,17,.9); border: 1px solid var(--line); border-top: 2px solid var(--c, var(--red));
  clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%); transition: border-color .3s, transform .3s;
}
.ln-card::before { content: ''; position: absolute; left: 0; top: 0; width: 3px; height: 100%; background: var(--c, var(--red)); }
.ln-card:hover { border-color: var(--c, var(--red)); transform: translateY(-4px); }
.ln-card .ln-icon { margin-bottom: 1rem; background: color-mix(in srgb, var(--c, var(--red)) 14%, transparent); border-color: color-mix(in srgb, var(--c, var(--red)) 40%, transparent); }
.ln-card h3 { font-size: 1.3rem; margin-bottom: .6rem; }
.ln-card p { margin: 0; font-size: .9rem; }
.ln-card-cta { background: var(--red); border-color: var(--red); display: flex; flex-direction: column; justify-content: space-between; gap: 1.5rem; --c: #fff; }
.ln-card-cta p { color: #fff; }
.ln-card-cta .ln-btn { align-self: flex-start; background: #fff; border-color: #fff; color: var(--red); }

/* ── Pricing ── */
.ln-plans { display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; }
.ln-plan {
  position: relative; padding: 2.25rem; background: rgba(17,17,17,.92); border: 1px solid var(--line); border-top: 2px solid var(--violet);
  clip-path: polygon(0 0, calc(100% - 16px) 0, 100% 16px, 100% 100%, 16px 100%, 0 calc(100% - 16px));
}
.ln-plan.feat { border-top-color: var(--red); box-shadow: inset 0 0 80px rgba(179,14,28,.12); }
.ln-plan h3 { font-size: 1.7rem; margin-bottom: 1.25rem; }
.ln-price { font-family: var(--anton); font-size: 3.6rem; color: #fff; line-height: 1; }
.ln-price small { font-family: var(--mono); font-size: .68rem; letter-spacing: .08em; text-transform: uppercase; color: var(--dim); margin-left: .5rem; }
.ln-care { margin: .6rem 0 1.5rem; padding-bottom: 1.5rem; border-bottom: 1px solid var(--line); font-family: var(--mono); font-size: .8rem; color: var(--hi); }
.ln-plan ul { list-style: none; margin: 0; padding: 0; }
.ln-plan li { position: relative; padding: .5rem 0 .5rem 1.5rem; border-bottom: 1px solid rgba(255,255,255,.05); font-size: .92rem; }
.ln-plan li:last-child { border-bottom: 0; }
.ln-plan li::before { content: '✦'; position: absolute; left: 0; top: .6rem; font-size: .55rem; color: var(--red); line-height: 2; }
.ln-plan.feat li::before { color: var(--teal); }
.ln-plan li.base { color: #fff; }
.ln-note { margin: 1.25rem 0 0; font-family: var(--mono); font-size: .68rem; letter-spacing: .06em; color: var(--dim); }

/* ── Process ── */
.ln-steps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 1.25rem; counter-reset: step; }
.ln-step { position: relative; padding: 1.75rem 1.5rem 1.5rem; background: rgba(17,17,17,.9); border: 1px solid var(--line); border-top: 2px solid var(--c); clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 0 100%); }
.ln-day { display: inline-block; padding: .2rem .6rem; margin-bottom: 1rem; font-family: var(--mono); font-size: .62rem; letter-spacing: .14em; text-transform: uppercase; color: var(--c); border: 1px solid var(--c); }
.ln-step h3 { font-size: 1.25rem; margin-bottom: .5rem; }
.ln-step p { margin: 0; font-size: .88rem; }

/* ── Why FEAR ── */
.ln-quotes { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.25rem; }
.ln-quote { padding: 1.6rem 1.75rem; background: rgba(20,20,20,.9); border: 1px solid var(--line); border-left: 4px solid var(--c); }
.ln-quote h3 { font-family: var(--mono); font-size: .68rem; letter-spacing: .15em; color: var(--c); margin-bottom: .7rem; line-height: 1.4; }
.ln-quote p { margin: 0; font-size: .92rem; color: var(--hi); }

/* ── FAQ ── */
.ln-faq-list { display: grid; gap: .75rem; max-width: 52rem; }
.ln-faq-list details { background: rgba(17,17,17,.9); border: 1px solid var(--line); transition: border-color .2s; }
.ln-faq-list details[open] { border-color: var(--red); }
.ln-faq-list summary { cursor: pointer; list-style: none; display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 1.1rem 1.4rem; font-family: var(--anton); text-transform: uppercase; font-size: 1.1rem; color: #fff; }
.ln-faq-list summary::-webkit-details-marker { display: none; }
.ln-faq-list summary::after { content: '+'; color: var(--red); font-size: 1.5rem; line-height: 1; flex-shrink: 0; }
.ln-faq-list details[open] summary::after { content: '–'; }
.ln-faq-list p { margin: 0; padding: 0 1.4rem 1.3rem; }

/* ── Book banner ── */
.ln-book { position: relative; background: var(--red); overflow: hidden; padding: 5.5rem 0; }
.ln-book::before { content: ''; position: absolute; inset: 0; pointer-events: none; background-image: radial-gradient(circle, rgba(255,255,255,.09) 1px, transparent 1px); background-size: 22px 22px; }
.ln-book .ln-ghost { color: rgba(255,255,255,.08); right: -2rem; }
.ln-book-grid { position: relative; z-index: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 3.5rem; align-items: start; }
.ln-book h2 { font-size: clamp(2rem, 5vw, 3.5rem); margin-bottom: 1rem; }
.ln-book p, .ln-book a { color: #fff; }
.ln-direct { margin-top: 1.75rem; font-family: var(--mono); font-size: .85rem; }
.ln-direct a, .ln-direct span { display: block; margin-bottom: .45rem; }
.ln-direct a { text-decoration: none; border-bottom: 1px solid rgba(255,255,255,.4); width: fit-content; }
.ln-form { background: #0d0d0d; padding: 2rem; border: 1px solid #000; clip-path: polygon(0 0, calc(100% - 16px) 0, 100% 16px, 100% 100%, 16px 100%, 0 calc(100% - 16px)); }
.ln-form label { display: block; margin-bottom: .45rem; font-family: var(--mono); font-size: .62rem; letter-spacing: .16em; text-transform: uppercase; color: var(--red); }
.ln-form input, .ln-form textarea { display: block; width: 100%; margin-bottom: 1.1rem; padding: .75rem 1rem; background: var(--d2); border: 1px solid var(--line); color: var(--hi); font-family: var(--mono); font-size: .78rem; outline: none; transition: border-color .2s, background .2s; }
.ln-form input:focus, .ln-form textarea:focus { border-color: rgba(230,57,70,.6); background: var(--d3); }
.ln-form input::placeholder, .ln-form textarea::placeholder { color: var(--dim); }
.ln-form-error { margin: -.3rem 0 1rem; font-family: var(--mono); font-size: .72rem; color: #ff7d87; }
.ln-form-done { padding: 1.75rem; background: #0d0d0d; border-left: 4px solid var(--teal); color: #fff; font-family: var(--mono); font-size: .85rem; }
.ln-form .ln-btn-primary { width: 100%; }

.ln-rule { height: 3px; width: 100%; background: linear-gradient(90deg, #b30e1c, #6120d9, #2a9d8f, #b30e1c); background-size: 300% 100%; animation: lnGrad 4s linear infinite; }
@keyframes lnGrad { to { background-position: 300% center; } }

/* ── Responsive ── */
@media (max-width: 960px) {
  .ln-infobar .ln-wrap { grid-template-columns: 1fr 1fr; }
  .ln-info:nth-child(2) { border-right: 0; }
  .ln-info:nth-child(-n+2) { border-bottom: 1px solid var(--line); }
  .ln-grid, .ln-quotes { grid-template-columns: 1fr 1fr; }
  .ln-steps { grid-template-columns: 1fr 1fr; }
  .ln-problem, .ln-plans, .ln-book-grid { grid-template-columns: 1fr; gap: 2.5rem; }
}
@media (max-width: 560px) {
  .ln-hero { padding: 6.5rem 0 3.5rem; }
  .ln-infobar .ln-wrap { grid-template-columns: 1fr; }
  .ln-info { border-right: 0; border-bottom: 1px solid var(--line); }
  .ln-grid, .ln-quotes, .ln-steps { grid-template-columns: 1fr; }
  .ln-sec { padding: 3.5rem 0; }
}

/* Visitors who ask for less motion get a still page. */
@media (prefers-reduced-motion: reduce) {
  .ln-rise, .ln-marquee-track, .ln-rule { animation: none; }
  .ln-card, .ln-btn-primary { transition: none; }
}
`;