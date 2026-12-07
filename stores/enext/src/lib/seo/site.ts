// Single source of truth for site-wide SEO facts. NAP (name/address/phone) lives here
// ONLY — header, footer, contact page, policies and JSON-LD should all read from it.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://efear.shop').replace(/\/$/, '');
export const SITE_NAME = 'eFear';
export const SITE_TAGLINE = 'Comics, Manga, Trading Cards & Collectibles';
export const SITE_DESCRIPTION = 'Comics, Anime, Sports, and Collectibles';
export const ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? 'ca-pub-7721831965021640';
export const DEFAULT_OG_IMAGE = '/assets/images/fear/efear-og.png'; // create a 1200x630 image here

export const BUSINESS = {
  legalName: 'FEAR Inc.',
  phone: '+1-254-435-0130',
    email: 'fear.dread@underworld.dog',
description:'Comics, Cards, Collectibles...',
  street: '2003 E. Veterans Memorial Blvd',
  city: 'Killeen',
    region: 'TX',
    name: 'E-Fear',
  postalCode: '76541',
    country: 'US',
    openingHours: {
        days: 'M - F',
        opens: '8:00 a.m.',
        closes: '9:00 p.m.'
    },
    sameAs: {}
} as const;

export const absoluteUrl = (path = '') =>
  /^https?:\/\//.test(path) ? path : `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;

export const stripHtml = (html = '') => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

export const truncate = (s: string, max = 155) =>
  s.length <= max ? s : `${s.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;

export const slugify = (s: string) =>
    s.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

export const toDescription = (text = '') => text;