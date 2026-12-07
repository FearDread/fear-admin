// Server wrapper so the page can export metadata. Rename the existing contact page.tsx
// to ContactClient.tsx (keep 'use client' + `export default function ContactPage`).
import JsonLd from '@/components/seo/JsonLd';
import { pageMetadata } from '@/lib/seo/metadata';
import { breadcrumbSchema } from '@/lib/seo/schema';
import { BUSINESS, SITE_URL } from '@/lib/seo/site';
import ContactClient from './ContactClient';

export const metadata = pageMetadata({
  title: 'Contact Us — Killeen, TX Comic & Collectibles Shop',
  description: `Questions about an order, a book, or a card? Call ${BUSINESS.phone.replace('+1-', '(').replace('-', ') ')} or message eFear in Killeen, TX. Mon–Fri 9:30–6:30.`,
  path: '/contact',
});

export default function ContactPage() {
  return (
    <>
      <JsonLd
        data={[
          { '@context': 'https://schema.org', '@type': 'ContactPage', url: `${SITE_URL}/contact`, name: 'Contact eFear', about: { '@id': `${SITE_URL}/#organization` } },
          breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Contact', path: '/contact' }]),
        ]}
      />
      <ContactClient />
    </>
  );
}
