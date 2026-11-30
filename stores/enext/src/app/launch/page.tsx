import type { Metadata } from 'next';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { T } from '@/components/styles';
import LaunchContactForm from '@/components/landing/LandingForm';
import LaunchBackground from '@/components/landing/LaunchBackground';
import { launchStyles } from '@/components/landing/styles';

/**
 * /launch — one-page sales landing page for the FEAR Launch service.
 *
 * SEO notes:
 *  - Server component; only the contact form and the background canvas are
 *    client islands, so crawlers get complete HTML on first byte.
 *  - `force-static`: fixed copy is built once and served from the CDN.
 *  - One <h1>, logical h2/h3 outline, canonical, Open Graph/Twitter cards and
 *    JSON-LD (Service + FAQPage). The marquee band is aria-hidden decoration.
 */
export const dynamic = 'force-static';

const SITE = process.env.NEXT_PUBLIC_APP_URL ?? 'https://efear.shop';
const URL = `${SITE}/launch`;
const EMAIL = 'fear.dread@underworld.dog';
const PHONE_DISPLAY = '+1 (254) 435-0130';
const PHONE_TEL = '+12544350130';

const TITLE = 'Launch Your Online Shop in 2 Weeks | FEAR Launch';
const DESCRIPTION =
  'Custom storefront, Stripe and PayPal checkout, hosting, SSL and an SEO foundation, live in 14 days. One developer, fixed pricing from $1,500. Book a free 20-minute call.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: URL },
  keywords: [
    'ecommerce website setup',
    'small business online store',
    'custom storefront developer',
    'Stripe PayPal checkout setup',
    'ecommerce SEO',
    'Killeen TX web developer',
  ],
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: URL,
    siteName: 'FEAR Platform',
    type: 'website',
    images: [{ url: `${SITE}/assets/images/fear/efear-logo.png`, alt: 'FEAR Launch' }],
  },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
  robots: { index: true, follow: true },
};

type Accent = CSSProperties & { '--c'?: string; '--i'?: number };
const accent = (c: string): Accent => ({ '--c': c });

const FEATURES = [
  { icon: '🛍️', t: 'Custom storefront', d: 'Fast, mobile-friendly product and shop pages, rendered on the server so Google can read every product.', c: T.red },
  { icon: '🔒', t: 'Secure checkout', d: 'Stripe and PayPal payments, cart, order management and customer accounts.', c: T.orange },
  { icon: '🖥️', t: 'Hosting and security', d: 'Your own domain, SSL, reverse proxy configuration and server hardening.', c: T.teal },
  { icon: '🔎', t: 'SEO foundation', d: 'Unique meta tags, social previews, a sitemap and indexed product pages.', c: T.red },
  { icon: '🎓', t: 'Training', d: 'A walkthrough so you can add products and manage orders yourself.', c: T.orange },
];

const PLAN_ROWS: { label: string; launch: boolean; plus: boolean }[] = [
  { label: 'Storefront, checkout, SEO foundation', launch: true, plus: true },
  { label: 'Hosting, SSL, backups, updates', launch: true, plus: true },
  { label: 'Uptime and certificate monitoring', launch: true, plus: true },
  { label: 'DNS and server change alerts', launch: false, plus: true },
  { label: 'Inventory import from your existing data', launch: false, plus: true },
  { label: 'Live selling and video events (V-Chat)', launch: false, plus: true },
  { label: 'Priority support', launch: false, plus: true },
];
const LAUNCH_ITEMS = PLAN_ROWS.filter((r) => r.launch);
const PLUS_EXTRAS = PLAN_ROWS.filter((r) => !r.launch && r.plus);

const STEPS = [
  { day: 'Day 1', t: 'Discovery call', d: 'We map your products, payments and goals.', c: T.red },
  { day: 'Days 2–10', t: 'Build', d: 'I set up and configure your storefront, checkout and hosting.', c: T.orange },
  { day: 'Days 11–13', t: 'Review', d: 'You test it. I fix what you find.', c: T.teal },
  { day: 'Day 14', t: 'Launch', d: 'You go live, and I stay on to keep it running under your care plan.', c: T.red },
];

const WHY = [
  { t: 'One person, start to finish', d: 'You talk to the person doing the work, with no handoffs.', c: T.red },
  { t: 'Proven in production', d: 'The same platform runs my own storefront, efear.shop.', c: T.orange },
  { t: 'Real infrastructure experience', d: 'Linux administration, AWS, networking and DevOps behind every build.', c: T.teal },
];

const MARQUEE = ['Storefront', 'Stripe', 'PayPal', 'Hosting', 'SSL', 'SEO', 'Monitoring', 'Care plan', 'Live in 14 days'];

const FAQ = [
  {
    q: 'What does it cost?',
    a: 'Launch is $1,500 one time plus $99 a month. Launch Plus is $2,500 one time plus $199 a month. These are starting prices; the final quote depends on catalog size and integrations.',
  },
  {
    q: 'Can I really be live in two weeks?',
    a: 'Yes, for most catalogs. The schedule is fixed at 14 days from the discovery call: build in days 2–10, your review in days 11–13, launch on day 14.',
  },
  {
    q: 'Who will I be working with?',
    a: 'One person from start to finish: Garrett Haptonstall, who also built and runs efear.shop on the same platform. There are no handoffs.',
  },
  {
    q: 'What is included in the monthly care plan?',
    a: 'Hosting, SSL, backups, updates, and uptime and certificate monitoring. Launch Plus adds DNS and server change alerts and priority support.',
  },
  {
    q: 'Will my products show up on Google?',
    a: 'Every product page is server-rendered with its own title, description and social preview, and the site ships with a sitemap, so search engines can crawl and index your catalog.',
  },
];

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Service',
      '@id': `${URL}#service`,
      name: 'FEAR Launch: online store setup',
      serviceType: 'Ecommerce website design, development and hosting',
      description: DESCRIPTION,
      url: URL,
      areaServed: 'US',
      provider: {
        '@type': 'Organization',
        name: 'FEAR Inc.',
        url: SITE,
        email: EMAIL,
        telephone: PHONE_TEL,
        address: {
          '@type': 'PostalAddress',
          streetAddress: '2003 E. Veterans Memorial Blvd',
          addressLocality: 'Killeen',
          addressRegion: 'TX',
          postalCode: '76451',
          addressCountry: 'US',
        },
      },
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: 'FEAR Launch plans',
        itemListElement: [
          {
            '@type': 'Offer',
            name: 'Launch',
            description: 'Storefront, checkout, SEO foundation, hosting, SSL, backups, updates, monitoring. $99/month care plan.',
            price: '1500',
            priceCurrency: 'USD',
          },
          {
            '@type': 'Offer',
            name: 'Launch Plus',
            description: 'Everything in Launch plus DNS alerts, inventory import, V-Chat live selling and priority support. $199/month care plan.',
            price: '2500',
            priceCurrency: 'USD',
          },
        ],
      },
    },
    {
      '@type': 'FAQPage',
      '@id': `${URL}#faq`,
      mainEntity: FAQ.map(({ q, a }) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a },
      })),
    },
  ],
};

export default function LaunchPage() {
  return (
    <>
    <style>{ launchStyles } </style>
      <main className="ln">
        <LaunchBackground />
        <div className="ln-fx" aria-hidden="true" />

        <div className="ln-content">
          {/* ── Hero ── */}
          <section className="ln-hero" aria-labelledby="ln-h1">
            <div className="ln-stripe" />
            <span className="ln-ghost" aria-hidden="true">LAUNCH</span>
            <div className="ln-wrap">
              <nav className="ln-crumb ln-rise" style={{ '--i': 0 } as Accent} aria-label="Breadcrumb">
                <Link href="/">Home</Link>
                <i aria-hidden="true">✦</i>
                <span>FEAR Launch</span>
              </nav>
              <span className="ln-eyebrow ln-rise" style={{ '--i': 1 } as Accent}>Online store setup</span>
              <h1 id="ln-h1" className="ln-rise" style={{ '--i': 2 } as Accent}>
                Your online shop, live in <span>2 weeks.</span>
              </h1>
              <p className="ln-lede ln-rise" style={{ '--i': 3 } as Accent}>
                A complete storefront with secure checkout, hosting and search visibility, built by
                one developer on the same platform that runs efear.shop.
              </p>
              <div className="ln-cta-row ln-rise" style={{ '--i': 4 } as Accent}>
                <a href="#book" className="ln-btn ln-btn-primary">Book a free 20-minute call</a>
                <a href="#pricing" className="ln-btn">See pricing</a>
              </div>
            </div>
          </section>

          {/* ── Info bar ── */}
          <div className="ln-infobar">
            <div className="ln-wrap">
              {[
                { i: '📅', l: 'Live in', v: '14 days' },
                { i: '💳', l: 'Setup from', v: '$1,500' },
                { i: '🛡️', l: 'Care plan from', v: '$99 / mo' },
                { i: '👤', l: 'Built by', v: 'One developer' },
              ].map((x) => (
                <div className="ln-info" key={x.l}>
                  <span className="ln-icon" aria-hidden="true">{x.i}</span>
                  <div>
                    <span className="ln-info-label">{x.l}</span>
                    <span className="ln-info-val">{x.v}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ── Marquee (decorative) ── */}
          <div className="ln-marquee" aria-hidden="true">
            <div className="ln-marquee-track">
              {[...MARQUEE, ...MARQUEE].map((m, i) => (
                <span className="ln-marquee-item" key={i}>{m} <i>✦</i></span>
              ))}
            </div>
          </div>

          {/* ── Problem ── */}
          <section className="ln-sec" aria-labelledby="ln-problem">
            <div className="ln-wrap ln-problem">
              <div>
                <div className="ln-sechead"><h2 id="ln-problem">Selling online breaks at the worst moment</h2></div>
                <p>
                  Most small businesses know they need to sell online but lack the time, budget or
                  technical help to do it. Template builders are limited, agencies are expensive, and
                  DIY setups fail when it matters.
                </p>
              </div>
              <ul className="ln-fails">
                <li>Certificates expire and browsers warn customers away.</li>
                <li>Checkouts fail and carts are abandoned.</li>
                <li>Product pages never get found by Google.</li>
              </ul>
            </div>
          </section>

          {/* ── What you get ── */}
          <section className="ln-sec" aria-labelledby="ln-get">
            <div className="ln-wrap">
              <div className="ln-sechead"><h2 id="ln-get">What you get</h2></div>
              <p className="ln-intro">
                A tailored storefront on the same stack that powers efear.shop, set up, secured and
                handed over ready to sell.
              </p>
              <div className="ln-grid">
                {FEATURES.map((f) => (
                  <article className="ln-card" key={f.t} style={accent(f.c)}>
                    <span className="ln-icon" aria-hidden="true">{f.icon}</span>
                    <h3>{f.t}</h3>
                    <p>{f.d}</p>
                  </article>
                ))}
                <article className="ln-card ln-card-cta">
                  <div>
                    <h3>Ready to sell?</h3>
                    <p>Bring a list of what you sell. I&apos;ll tell you what it takes to get you live.</p>
                  </div>
                  <a href="#book" className="ln-btn">Book a call</a>
                </article>
              </div>
            </div>
          </section>

          {/* ── Pricing ── */}
          <section className="ln-sec" id="pricing" aria-labelledby="ln-price">
            <div className="ln-wrap">
              <div className="ln-sechead"><h2 id="ln-price">One setup price. One monthly price.</h2></div>
              <p className="ln-intro">Fixed scope, no surprises.</p>
              <div className="ln-plans">
                <article className="ln-plan">
                  <h3>Launch</h3>
                  <div className="ln-price">$1,500<small>one time</small></div>
                  <p className="ln-care">+ $99 / month care plan</p>
                  <ul>
                    {LAUNCH_ITEMS.map((r) => <li key={r.label}>{r.label}</li>)}
                  </ul>
                </article>
                <article className="ln-plan feat">
                  <h3>Launch Plus</h3>
                  <div className="ln-price">$2,500<small>one time</small></div>
                  <p className="ln-care">+ $199 / month care plan</p>
                  <ul>
                    <li className="base">Everything in Launch</li>
                    {PLUS_EXTRAS.map((r) => <li key={r.label}>{r.label}</li>)}
                  </ul>
                </article>
              </div>
              <p className="ln-note">Starting prices. Final quote depends on catalog size and integrations.</p>
            </div>
          </section>

          {/* ── Process ── */}
          <section className="ln-sec" aria-labelledby="ln-how">
            <div className="ln-wrap">
              <div className="ln-sechead"><h2 id="ln-how">How it works</h2></div>
              <ol className="ln-steps">
                {STEPS.map((s) => (
                  <li className="ln-step" key={s.t} style={accent(s.c)}>
                    <span className="ln-day">{s.day}</span>
                    <h3>{s.t}</h3>
                    <p>{s.d}</p>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {/* ── Why FEAR ── */}
          <section className="ln-sec" aria-labelledby="ln-why">
            <div className="ln-wrap">
              <div className="ln-sechead"><h2 id="ln-why">Why FEAR</h2></div>
              <div className="ln-quotes">
                {WHY.map((w) => (
                  <article className="ln-quote" key={w.t} style={accent(w.c)}>
                    <h3>{w.t}</h3>
                    <p>{w.d}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* ── FAQ ── */}
          <section className="ln-sec" aria-labelledby="ln-faq">
            <div className="ln-wrap">
              <div className="ln-sechead"><h2 id="ln-faq">Questions</h2></div>
              <div className="ln-faq-list">
                {FAQ.map((f) => (
                  <details key={f.q}>
                    <summary>{f.q}</summary>
                    <p>{f.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>

          {/* ── Book ── */}
          <section className="ln-book" id="book" aria-labelledby="ln-book-h">
            <span className="ln-ghost" aria-hidden="true">BOOK</span>
            <div className="ln-wrap ln-book-grid">
              <div>
                <h2 id="ln-book-h">Book a free 20-minute discovery call</h2>
                <p>Bring a list of what you sell and I&apos;ll tell you what it takes to get you live.</p>
                <div className="ln-direct">
                  <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
                  <a href={`tel:${PHONE_TEL}`}>{PHONE_DISPLAY}</a>
                  <span>Killeen, TX · Mon–Fri 9:30 AM – 6:30 PM</span>
                </div>
              </div>
              <LaunchContactForm />
            </div>
          </section>

          <div className="ln-rule" />
        </div>
      </main>
    </>
  );
}