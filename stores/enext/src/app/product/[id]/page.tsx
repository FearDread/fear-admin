import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { makeStore } from '@/lib/redux/store';
import { type Product } from '@/types/product';
import { productsApi } from '@/lib/redux/api/productsApi';
import ProductDetailsClient from '@/components/products/ProductDetailsClient';
import JsonLd from '@/components/seo/JsonLd';
import { pageMetadata } from '@/lib/seo/metadata';
import { breadcrumbSchema, productSchema } from '@/lib/seo/schema';
import { stripHtml, truncate } from '@/lib/seo/site';

export const revalidate = 60;

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

// React cache() dedupes generateMetadata + page into ONE API call per request.
const getProduct = cache(async (id: string): Promise<Product | null> => {
  const store = makeStore();
  try {
    return await store.dispatch(productsApi.endpoints.getProductById.initiate(id)).unwrap();
  } catch {
    return null;
  }
});

// Pre-render the first batch at build; everything else renders on demand + ISR.
export async function generateStaticParams() {
  try {
    const store = makeStore();
    const { data } = await store.dispatch(productsApi.endpoints.getAllProducts.initiate());
    return (data ?? []).slice(0, 100).map((p) => ({ id: String(p._id ?? p.id) }));
  } catch {
    return []; // backend down at build time must not fail the build
  }
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { id } = await params;
  const product = await getProduct(id);
  if (!product) return { title: 'Product Not Found | eFear', robots: { index: false, follow: false } };

  const inStock = (product.quantity ?? 0) > 0;
  const lead = truncate(stripHtml(product.shortDescription ?? product.description ?? ''), 105) || `Buy ${product.title} at eFear.`;
  const description = truncate(
    `${lead} ${inStock ? 'In stock — ships from Texas.' : 'Currently out of stock.'} 30-day returns.`,
    160,
  );

  return pageMetadata({
    title: `${product.title}${product.category ? ` — ${product.category}` : ''}`,
    description,
    path: `/product/${id}`,
    image: product.images?.[0]?.url,
  });
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { id } = await params;
  const product = await getProduct(id);
  if (!product) notFound();

  return (
    <>
      <JsonLd
        data={[
          productSchema(product, id),
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Shop', path: '/shop' },
            { name: product.title ?? 'Product', path: `/product/${id}` },
          ]),
        ]}
      />
      <ProductDetailsClient id={id} initialProduct={product} />
    </>
  );
}
