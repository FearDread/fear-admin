import type { Product } from '@/types/product';
import { BUSINESS, DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL, absoluteUrl, stripHtml, truncate } from './site';

const ORG_ID = `${SITE_URL}/#organization`;
const CTX = 'https://schema.org';

export const organizationSchema = () => ({
  '@context': CTX,
  '@type': 'Store',
  '@id': ORG_ID,
  name: SITE_NAME,
  legalName: BUSINESS.legalName,
  url: SITE_URL,
  logo: absoluteUrl('/assets/images/fear/efear-logo.png'),
  image: absoluteUrl(DEFAULT_OG_IMAGE),
  telephone: BUSINESS.phone,
  email: BUSINESS.email,
  address: {
    '@type': 'PostalAddress',
    streetAddress: BUSINESS.street,
    addressLocality: BUSINESS.city,
    addressRegion: BUSINESS.region,
    postalCode: BUSINESS.postalCode,
    addressCountry: BUSINESS.country,
  },
  openingHoursSpecification: [
    {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      opens: '09:30',
      closes: '18:30',
    },
  ],
  // sameAs: ['https://www.facebook.com/<your-page>', ...]  ← add real profile URLs
});

export const websiteSchema = () => ({
  '@context': CTX,
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  url: SITE_URL,
  name: SITE_NAME,
  publisher: { '@id': ORG_ID },
});

export const breadcrumbSchema = (items: { name: string; path: string }[]) => ({
  '@context': CTX,
  '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: it.name,
    item: absoluteUrl(it.path),
  })),
});

export function productSchema(p: Product, id: string) {
  const url = absoluteUrl(`/product/${id}`);
  const price = p.salePrice ?? p.price;
  const images = (p.images ?? []).map((i) => absoluteUrl(i.url)).filter(Boolean);
  const description = truncate(stripHtml(p.description ?? p.shortDescription ?? ''), 500);

  return {
    '@context': CTX,
    '@type': 'Product',
    '@id': `${url}#product`,
    name: p.title ?? p.name,
    description: description || undefined,
    image: images.length ? images : undefined,
    sku: p.sku ?? id,
    brand: p.brand ? { '@type': 'Brand', name: p.brand } : undefined,
    category: p.category,
    // Only emit ratings backed by real reviews — fabricated markup risks a manual action.
    aggregateRating:
      p.rating && (p.reviewCount ?? 0) > 0
        ? { '@type': 'AggregateRating', ratingValue: p.rating, reviewCount: p.reviewCount }
        : undefined,
    offers:
      price != null
        ? {
            '@type': 'Offer',
            url,
            priceCurrency: 'USD',
            price: Number(price).toFixed(2),
            availability: (p.quantity ?? 0) > 0 ? `${CTX}/InStock` : `${CTX}/OutOfStock`,
            seller: { '@id': ORG_ID },
            hasMerchantReturnPolicy: {
              '@type': 'MerchantReturnPolicy',
              applicableCountry: 'US',
              returnPolicyCategory: `${CTX}/MerchantReturnFiniteReturnWindow`,
              merchantReturnDays: 30,
              returnMethod: `${CTX}/ReturnByMail`,
              url: absoluteUrl('/returns'),
            },
          }
        : undefined,
  };
}

export const itemListSchema = (products: Product[]) => ({
  '@context': CTX,
  '@type': 'ItemList',
  itemListElement: products.map((p, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    url: absoluteUrl(`/product/${p._id ?? p.id}`),
    name: p.title ?? p.name,
  })),
});

export interface ArticleInput {
  id: string;
  title: string;
  description: string;
  image?: string;
  author?: string;
  publishedTime?: string;
  modifiedTime?: string;
}

export const articleSchema = (a: ArticleInput) => ({
  '@context': CTX,
  '@type': 'BlogPosting',
  '@id': `${absoluteUrl(`/blog/${a.id}`)}#article`,
  headline: a.title.slice(0, 110),
  description: a.description,
  image: a.image ? [absoluteUrl(a.image)] : undefined,
  datePublished: a.publishedTime,
  dateModified: a.modifiedTime ?? a.publishedTime,
  author: { '@type': 'Person', name: a.author || SITE_NAME },
  publisher: { '@id': ORG_ID },
  mainEntityOfPage: absoluteUrl(`/blog/${a.id}`),
});
