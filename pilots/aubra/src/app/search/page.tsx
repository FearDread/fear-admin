import ProductGrid from '@/features/catalog/ProductGrid';
import { getProducts } from '@/features/catalog/products';
import Breadcrumb from '@/features/theme/Breadcrumb';

export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = (await searchParams).q ?? '';
  const found = (await getProducts()).filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <Breadcrumb title="Search" />
      <form className="mb-4"><input className="form-control" name="q" defaultValue={q} aria-label="Search products" placeholder="Search products" /></form>
      {found.length ? <ProductGrid products={found} /> : <p>No products found.</p>}
    </>
  );
}
