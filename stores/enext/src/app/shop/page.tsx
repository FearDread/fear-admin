import { makeStore } from '@/lib/redux/store';
import { productsApi } from '@/lib/redux/api/productsApi';
import type { Product } from '@/types/product';
import JsonLd from '@/components/seo/JsonLd';
import { pageMetadata } from '@/lib/seo/metadata';
import { breadcrumbSchema, itemListSchema } from '@/lib/seo/schema';
import ShopClient from './ShopClient';

// Deliberately does NOT read searchParams — that would force dynamic rendering and kill ISR.
// Every ?query variant canonicalizes to /shop; `?search=` is also blocked in robots.ts.
export const revalidate = 60;

export const metadata = pageMetadata({
  title: 'Shop Comics, Manga, Trading Cards & Collectibles',
  description:
    'Browse comics, manga, graphic novels, e-books, Pokémon and sports cards. Bagged & boarded, near-mint, 30-day returns.',
  path: '/shop',
});

export default async function ShopPage() {
  let products: Product[] = [];
  try {
    const store = makeStore();
    const { data } = await store.dispatch(productsApi.endpoints.getAllProducts.initiate());
    products = data ?? [];
  } catch {
    /* ShopClient falls back to its own client-side fetch */
  }

  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Shop', path: '/shop' }]),
          itemListSchema(products.slice(0, 24)),
        ]}
      />
      {/* Server-fetched products → product links + titles exist in the first HTML response */}
      <ShopClient initialProducts={products} />
    </>
  );
}
