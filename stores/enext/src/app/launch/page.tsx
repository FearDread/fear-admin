import type { Metadata } from 'next';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { T } from '@/components/styles';
import LaunchContactForm from '@/components/landing/LandingForm';
import LaunchBackground from '@/components/landing/LaunchBackground';
import { launchStyles } from '@/components/landing/styles';

/**
 * /launch — one-page sales landing page for the FEAR Launch service.
 * Layout follows the About page (hero, marquee band, story, stats, offer
 * tiles, promise-style pricing, icon cards, team-style quotes, red CTA).
 *
 * SEO: server component (only the form and background canvas are client
 * islands), force-static, one <h1>, canonical + Open Graph + Twitter, and
 * JSON-LD (Service + FAQPage).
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

type Vars = CSSProperties & { '--o'?: string; '--a'?: string; '--q'?: string; '--i'?: number };

const FEATURES = [
  { icon: '🛍️', t: 'Custom Storefront', sub: 'Mobile friendly · SEO ready', d: 'Fast, mobile-friendly product and shop pages, rendered on the server so Google can read every product.', c: T.red },
  { icon: '🔒', t: 'Secure Checkout', sub: 'Stripe · PayPal', d: 'Stripe and PayPal payments, cart, order management and customer accounts.', c: T.orange },
  { icon: '🖥️', t: 'Hosting & Security', sub: 'Domain · SSL · Hardening', d: 'Your own domain, SSL, reverse proxy configuration and server hardening.', c: T.teal },
  { icon: '🔎', t: 'SEO Foundation', sub: 'Meta · Sitemap · Previews', d: 'Unique meta tags, social previews, a sitemap and indexed product pages.', c: T.red },
  { icon: '🎓', t: 'Training', sub: 'Hands-on walkthrough', d: 'A walkthrough so you can add products and manage orders yourself.', c: T.orange },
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

const STATS = [
  { v: '14', l: 'Days To Launch', n: 'Discovery call to live' },
  { v: '$1,500', l: 'Setup, One Time', n: 'Launch plan, starting price' },
  { v: '$99', l: 'Care Plan / Month', n: 'Hosting, SSL, monitoring' },
  { v: '1', l: 'Developer', n: 'No handoffs' },
];

const STEPS = [
  { icon: '📞', day: 'Day 1', t: 'Discovery Call', d: 'We map your products, payments and goals.', c: T.red },
  { icon: '🛠️', day: 'Days 2–10', t: 'Build', d: 'I set up and configure your storefront, checkout and hosting.', c: T.orange },
  { icon: '🧪', day: 'Days 11–13', t: 'Review', d: 'You test it. I fix what you find.', c: T.teal },
  { icon: '🚀', day: 'Day 14', t: 'Launch', d: 'You go live, and I stay on to keep it running under your care plan.', c: T.red },
];

const WHY = [
  { t: 'One person, start to finish', d: 'You talk to the person doing the work, with no handoffs.', c: T.red },
  { t: 'Proven in production', d: 'The same platform runs my own storefront, efear.shop.', c: T.orange },
  { t: 'Fixed scope, no surprises', d: 'One setup price and one monthly price.', c: T.teal },
];

const FACTS = [
  { i: '🐧', l: 'Linux admin' },
  { i: '☁️', l: 'AWS' },
  { i: '🔌', l: 'Networking' },
  { i: '⚙️', l: 'DevOps' },
];

const MARQUEE = ['Storefront', 'Stripe', 'PayPal', 'Hosting', 'SSL', 'SEO', 'Monitoring', 'Care Plan', 'Live In 14 Days'];
const BUILT_ON = ['Next.js', 'Stripe', 'PayPal', 'Linux', 'AWS', 'nginx'];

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
      {/* dangerouslySetInnerHTML so React never HTML-escapes CSS combinators. */}
      <style dangerouslySetInnerHTML={{ __html: launchStyles }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      <main className="ln">
        <LaunchBackground />

        <div className="ln-content">
          {/* ── Hero ── */}
          <section className="ln-hero" aria-labelledby="ln-h1">
            <div className="ln-halftone" />
            <div className="ln-stripe" />
            <span className="ln-ghost" aria-hidden="true">LAUNCH</span>
            <div className="ln-c">
              <nav className="ln-crumb ln-rise" style={{ '--i': 0 } as Vars} aria-label="Breadcrumb">
                <Link href="/">Home</Link>
                <i aria-hidden="true">✦</i>
                <span>FEAR Launch</span>
              </nav>
              <span className="ln-eyebrow ln-rise" style={{ '--i': 1 } as Vars}>Online store setup</span>
              <h1 id="ln-h1" className="ln-h1 ln-rise" style={{ '--i': 2 } as Vars}>
                Your Shop<br />Live In <span>2 Weeks.</span>
              </h1>
              <p className="ln-lede ln-rise" style={{ '--i': 3 } as Vars}>
                A complete storefront with secure checkout, hosting and search visibility, built by
                one developer on the same platform that runs efear.shop.
              </p>
              <div className="ln-actions ln-rise" style={{ '--i': 4 } as Vars}>
                <a href="#book" className="ln-btn-primary">Book a free call</a>
                <a href="#pricing" className="ln-btn-ghost">See pricing ↓</a>
              </div>
            </div>
          </section>

          {/* ── Marquee (decorative) ── */}
          <div className="ln-marquee" aria-hidden="true">
            <div className="ln-marquee-track">
              {[...MARQUEE, ...MARQUEE].map((m, i) => (
                <span className="ln-marquee-item" key={i}>{m} <i>✦</i></span>
              ))}
            </div>
          </div>

          {/* ── Problem ── */}
          <section className="ln-origin" aria-labelledby="ln-problem">
            <div className="ln-c ln-origin-grid">
              <div className="ln-origin-art">
                <div className="ln-origin-card ln-clip">
                  <ul>
                    <li>Certificates expire and browsers warn customers away.</li>
                    <li>Checkouts fail and carts are abandoned.</li>
                    <li>Product pages never get found by Google.</li>
                  </ul>
                  <div className="ln-origin-cap">DIY breaks when customers show up</div>
                </div>
                <div className="ln-badge" aria-hidden="true">
                  <b>14</b>
                  <span>Days to live</span>
                </div>
              </div>

              <div>
                <span className="ln-eyebrow">The problem</span>
                <h2 id="ln-problem" className="ln-title">
                  Selling Online Breaks <span>At The Worst Moment</span>
                </h2>
                <p className="ln-body">
                  Most small businesses know they need to sell online but don&apos;t have the time,
                  budget or technical help to do it.
                </p>
                <p className="ln-body">
                  Template site builders are limited, agencies are expensive, and DIY setups break when
                  it matters: expired certificates, failed checkouts, pages Google never finds.
                </p>
                <div className="ln-pull">
                  Fixed scope, no surprises. One setup price and one monthly price.
                </div>
                <a href="#pricing" className="ln-btn-primary">See the pricing</a>
              </div>
            </div>
          </section>

          {/* ── Stats ── */}
          <section className="ln-stats" aria-label="FEAR Launch at a glance">
            <div className="ln-c">
              <div className="ln-stats-grid">
                {STATS.map((s) => (
                  <div className="ln-stat" key={s.l}>
                    <b>{s.v}</b>
                    <strong>{s.l}</strong>
                    <span>{s.n}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* ── What you get ── */}
          <section className="ln-sec" aria-labelledby="ln-get">
            <div className="ln-c">
              <div className="ln-center" style={{ marginBottom: '4rem' }}>
                <span className="ln-eyebrow">What you get</span>
                <h2 id="ln-get" className="ln-title">Everything <span>Included</span></h2>
                <p className="ln-body" style={{ maxWidth: 520, margin: '0 auto' }}>
                  A tailored storefront on the same stack that powers efear.shop, set up, secured and
                  handed over ready to sell.
                </p>
              </div>
              <div className="ln-offers">
                {FEATURES.map((f) => (
                  <article className="ln-tile" key={f.t} style={{ '--o': f.c } as Vars}>
                    <span className="ln-tile-icon" aria-hidden="true">{f.icon}</span>
                    <span className="ln-tile-sub">{f.sub}</span>
                    <h3>{f.t}</h3>
                    <p>{f.d}</p>
                    <div className="ln-tile-foot">
                      <a href="#pricing" className="ln-tile-link">See pricing →</a>
                    </div>
                  </article>
                ))}
                <article className="ln-tile ln-tile-cta">
                  <span className="ln-tile-icon" aria-hidden="true">📣</span>
                  <span className="ln-tile-sub">Next step</span>
                  <h3>Ready To Sell?</h3>
                  <p>Bring a list of what you sell and I&apos;ll tell you what it takes to get you live.</p>
                  <a href="#book" className="ln-btn-ghost">Book a call</a>
                </article>
              </div>
            </div>
          </section>

          {/* ── Pricing ── */}
          <section className="ln-sec ln-price-sec" id="pricing" aria-labelledby="ln-price">
            <div className="ln-halftone" />
            <div className="ln-c ln-price-grid">
              <div>
                <span className="ln-eyebrow">Pricing</span>
                <h2 id="ln-price" className="ln-title">One Setup Price. <span>One Monthly Price.</span></h2>
                <p className="ln-body">Fixed scope, no surprises. Pick a plan and the care plan keeps it running after launch.</p>
              </div>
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
            </div>
          </section>

          <div className="ln-notice">
            <div className="ln-c">
              <b>ⓘ Note</b>
              <p>Starting prices. Final quote depends on catalog size and integrations.</p>
            </div>
          </div>

          {/* ── Process ── */}
          <section className="ln-sec" aria-labelledby="ln-how">
            <div className="ln-c">
              <div className="ln-center" style={{ marginBottom: '3.5rem' }}>
                <span className="ln-eyebrow">The timeline</span>
                <h2 id="ln-how" className="ln-title">How It <span>Works</span></h2>
              </div>
              <ol className="ln-steps">
                {STEPS.map((s) => (
                  <li className="ln-step" key={s.t} style={{ '--a': s.c } as Vars}>
                    <div className="ln-step-circle" aria-hidden="true">{s.icon}</div>
                    <span className="ln-step-day">{s.day}</span>
                    <h3>{s.t}</h3>
                    <p>{s.d}</p>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {/* ── Why FEAR ── */}
          <section className="ln-sec ln-why" aria-labelledby="ln-why">
            <div className="ln-halftone" />
            <div className="ln-c ln-why-grid">
              <div>
                <span className="ln-eyebrow">The person behind it</span>
                <h2 id="ln-why" className="ln-title">Why <span>FEAR</span></h2>
                <p className="ln-body">
                  Garrett Haptonstall built and runs efear.shop, the storefront this service is based
                  on. Real infrastructure experience sits behind every build.
                </p>
                <div className="ln-facts">
                  {FACTS.map((f) => (
                    <div className="ln-fact" key={f.l}>
                      <span aria-hidden="true">{f.i}</span>
                      <b>{f.l}</b>
                    </div>
                  ))}
                </div>
              </div>
              <div className="ln-quotes">
                {WHY.map((w) => (
                  <article className="ln-quote" key={w.t} style={{ '--q': w.c } as Vars}>
                    <h3>{w.t}</h3>
                    <p>{w.d}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* ── FAQ ── */}
          <section className="ln-sec ln-faq" aria-labelledby="ln-faq">
            <div className="ln-c">
              <span className="ln-eyebrow">Before you book</span>
              <h2 id="ln-faq" className="ln-title">Common <span>Questions</span></h2>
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

          {/* ── Built on ── */}
          <section className="ln-brands" aria-label="Technology">
            <div className="ln-c">
              <p className="ln-brands-label">Built on</p>
              <div className="ln-chips">
                {BUILT_ON.map((b) => <div className="ln-chip" key={b}>{b}</div>)}
              </div>
            </div>
          </section>

          {/* ── Book ── */}
          <section className="ln-cta" id="book" aria-labelledby="ln-book-h">
            <div className="ln-halftone" />
            <span className="ln-ghost" aria-hidden="true">BOOK</span>
            <div className="ln-c ln-cta-grid">
              <div>
                <span className="ln-cta-kicker">Free · 20 minutes</span>
                <h2 id="ln-book-h">Book Your Discovery Call</h2>
                <p className="ln-sub">
                  Bring a list of what you sell and I&apos;ll tell you what it takes to get you live.
                </p>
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