import type { MetadataRoute } from 'next';
import { makeStore } from '@/lib/redux/store';
import { productsApi } from '@/lib/redux/api/productsApi';
import { blogApi, type BlogPost } from '@/lib/redux/api/blogApi';
import { categoriesApi, type Category } from '@/lib/redux/api/categoriesApi';
import type { Product } from '@/types/product';
import { absoluteUrl, slugify } from '@/lib/seo/site';

export const revalidate = 3600;

type Entry = MetadataRoute.Sitemap[number];

const STATIC: [string, Entry['changeFrequency'], number][] = [
  ['/', 'daily', 1],
  ['/shop', 'daily', 0.9],
  ['/blog', 'daily', 0.7],
  ['/about', 'monthly', 0.5],
  ['/contact', 'yearly', 0.5],
  ['/faq', 'monthly', 0.5],
  ['/launch', 'monthly', 0.6], // remove if the FEAR Launch page isn't deployed yet
  ['/terms', 'yearly', 0.2],
  ['/privacy', 'yearly', 0.2],
  ['/returns', 'yearly', 0.3],
  ['/shipping', 'yearly', 0.3],
  ['/cookies', 'yearly', 0.2],
];

const asDate = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v) : undefined);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const store = makeStore();

  // A failing API must never take the whole sitemap down — degrade to static routes.
  const [products, posts, categories] = await Promise.all([
    store.dispatch(productsApi.endpoints.getAllProducts.initiate()).then((r) => r.data ?? []).catch(() => [] as Product[]),
    store.dispatch(blogApi.endpoints.getAllBlogPosts.initiate(undefined)).then((r) => r.data ?? []).catch(() => [] as BlogPost[]),
    store.dispatch(categoriesApi.endpoints.getAllCategories.initiate()).then((r) => r.data ?? []).catch(() => [] as Category[]),
  ]);

  const now = new Date();
  const entries: Entry[] = STATIC.map(([path, changeFrequency, priority]) => ({
    url: absoluteUrl(path),
    lastModified: now,
    changeFrequency,
    priority,
  }));

  for (const c of categories) {
    const label = c.title ?? c.name;
    if (label) entries.push({ url: absoluteUrl(`/category/${slugify(label)}`), lastModified: now, changeFrequency: 'daily', priority: 0.8 });
  }
  for (const p of products) {
    const id = p._id ?? p.id;
    if (id) entries.push({ url: absoluteUrl(`/product/${id}`), lastModified: asDate(p.updatedAt) ?? asDate(p.createdAt) ?? now, changeFrequency: 'weekly', priority: 0.8 });
  }
  for (const b of posts) {
    const id = b._id ?? b.id;
    if (id) entries.push({ url: absoluteUrl(`/blog/${id}`), lastModified: asDate(b.publishedDate) ?? asDate(b.createdAt) ?? now, changeFrequency: 'monthly', priority: 0.6 });
  }

  const seen = new Set<string>();
  return entries.filter((e) => (seen.has(e.url) ? false : (seen.add(e.url), true)));
}
