import type { Metadata } from 'next';
import { DEFAULT_OG_IMAGE, SITE_NAME, absoluteUrl } from './site';

interface PageMetaInput {
  title: string;
  description: string;
  path: string;
  image?: string;
  noindex?: boolean;
  article?: { publishedTime?: string; modifiedTime?: string; authors?: string[] };
}

/**
 * Next shallow-merges metadata: a child that sets `openGraph` REPLACES the parent's
 * openGraph entirely (images, siteName, ...). Build every page's metadata through this
 * helper so canonical + OG + Twitter are always complete and consistent.
 */
export function pageMetadata({ title, description, path, image, noindex = false, article }: PageMetaInput): Metadata {
  const fullTitle = title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`;
  const url = absoluteUrl(path);
  const img = absoluteUrl(image || DEFAULT_OG_IMAGE);
  const base = { title: fullTitle, description, url, siteName: SITE_NAME, locale: 'en_US', images: [{ url: img }] };

  return {
    title: fullTitle,
    description,
    alternates: { canonical: url },
    openGraph: article ? { ...base, type: 'article', ...article } : { ...base, type: 'website' },
    twitter: { card: 'summary_large_image', title: fullTitle, description, images: [img] },
    ...(noindex ? { robots: { index: false, follow: false } } : {}),
  };
}
