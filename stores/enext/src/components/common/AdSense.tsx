'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { ADSENSE_CLIENT } from '@/lib/seo/site';

const SLOTS = {
  square: '4438263094',
  vertical: '2404528095',
  horizontal: '5663714855',
} as const;
type SlotKey = keyof typeof SLOTS;

declare global {
  interface Window {
    adsbygoogle: unknown[] & { requestNonPersonalizedAds?: 0 | 1 };
  }
}

// Never show or load ads on transactional / account / thin utility pages
// (AdSense policy + conversion: no ads next to buttons people must click).
const AD_FREE_PREFIXES = ['/account', '/checkout', '/cart', '/login', '/register', '/forgot-password', '/reset-password', '/unauthorized'];
const isAdFree = (pathname: string | null) => !!pathname && AD_FREE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));

/**
 * Loads adsbygoogle.js ONCE (mounted in the root layout). Ads default to non-personalized
 * until the cookie banner records marketing consent.
 * EEA/UK/CH traffic additionally needs a Google-certified CMP — enable Google's free
 * "Privacy & messaging" in AdSense; the custom CookieBanner alone does not satisfy that.
 */
export function AdSenseLoader() {
  const pathname = usePathname();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const apply = () => {
      let marketing = false;
      try {
        marketing = !!JSON.parse(localStorage.getItem('cookie-consent') ?? '{}').marketing;
      } catch {
        /* treat as no consent */
      }
      const queue = (window.adsbygoogle = window.adsbygoogle || []);
      queue.requestNonPersonalizedAds = marketing ? 0 : 1;
    };
    apply(); // must run before the script's first ad request
    setReady(true);
    window.addEventListener('efear:consent', apply);
    return () => window.removeEventListener('efear:consent', apply);
  }, []);

  if (!ready || isAdFree(pathname)) return null;

  return (
    <Script
      id="adsbygoogle-js"
      async
      strategy="afterInteractive"
      crossOrigin="anonymous"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
    />
  );
}

interface AdSlotProps {
  slot?: SlotKey | string;
  format?: string;
  layout?: string;
  layoutKey?: string;
  responsive?: boolean;
  /** Reserve space so the ad can't cause layout shift (CLS is a ranking signal). */
  minHeight?: number;
  label?: boolean;
  style?: CSSProperties;
}

export function AdSlot({
  slot = 'horizontal',
  format = 'auto',
  layout,
  layoutKey,
  responsive = true,
  minHeight = 120,
  label = true,
  style,
}: AdSlotProps) {
  const pathname = usePathname();
  const ref = useRef<HTMLModElement>(null);
  const pushed = useRef(false);
  const resolvedSlot = SLOTS[slot as SlotKey] ?? slot;

  // Lazy: request the ad only when it's about to scroll into view.
  useEffect(() => {
    const el = ref.current;
    if (!el || pushed.current) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || pushed.current) return;
        try {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
          pushed.current = true;
        } catch (e) {
          console.error('AdSense push error:', e);
        }
        io.disconnect();
      },
      { rootMargin: '200px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  if (isAdFree(pathname)) return null;

  return (
    <aside
      aria-label="Advertisement"
      style={{ margin: '2rem auto', maxWidth: '100%', minHeight, overflow: 'hidden', textAlign: 'center', ...style }}
    >
      {label && (
        <span style={{ display: 'block', fontSize: '.6rem', letterSpacing: '.15em', textTransform: 'uppercase', color: 'rgba(255,255,255,.3)', marginBottom: '.35rem' }}>
          Advertisement
        </span>
      )}
      <ins
        ref={ref}
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={ADSENSE_CLIENT} // must be "ca-pub-…" (the old code passed "pub-…" → no fill)
        data-ad-slot={resolvedSlot}
        data-ad-format={format}
        {...(layout ? { 'data-ad-layout': layout } : {})}
        {...(layoutKey ? { 'data-ad-layout-key': layoutKey } : {})}
        {...(responsive ? { 'data-full-width-responsive': 'true' } : {})}
        {...(process.env.NODE_ENV !== 'production' ? { 'data-adtest': 'on' } : {})} // never click live ads in dev
      />
    </aside>
  );
}

// Back-compat for existing <GoogleAdSense slot="horizontal" … /> usages.
export const GoogleAdSense = AdSlot;
export default AdSlot;
