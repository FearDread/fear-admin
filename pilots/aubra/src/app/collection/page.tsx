import ProductGrid from '@/features/catalog/ProductGrid';
import { getProducts, salePrice } from '@/features/catalog/products';
import Breadcrumb from '@/features/theme/Breadcrumb';

type Query = { category?: string; color?: string; max?: string; sort?: string };

export default async function Collection({ searchParams }: { searchParams: Promise<Query> }) {
  const q = await searchParams;
  const all = await getProducts();
  const unique = (list: string[]) => [...new Set(list)];
  const products = all.filter((p) =>
    (!q.category || p.category === q.category) &&
    (!q.color || p.variants?.some((v) => v.color === q.color)) &&
    (!q.max || salePrice(p) <= Number(q.max)));
  if (q.sort) products.sort((a, b) => (salePrice(a) - salePrice(b)) * (q.sort === 'high' ? -1 : 1));
  const select = (name: keyof Query, label: string, options: [string, string][]) => (
    <label className="d-block mb-3">{label}
      <select name={name} defaultValue={q[name] ?? ''} className="form-control">
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  );
  const same = (list: string[]): [string, string][] => [['', 'All'], ...unique(list).map((v): [string, string] => [v, v])];
  return (
    <>
      <Breadcrumb title="Shop" />
      <div className="row">
        <aside className="col-md-3 collection-filter">
          <form key={JSON.stringify(q)} className="collection-filter-block p-3">
            {select('category', 'Category', same(all.map((p) => p.category)))}
            {select('color', 'Color', same(all.flatMap((p) => p.variants?.map((v) => v.color) ?? [])))}
            {select('max', 'Price', [['', 'Any'], ['20', 'Up to $20'], ['40', 'Up to $40']])}
            {select('sort', 'Sort', [['', 'Featured'], ['low', 'Price: low to high'], ['high', 'Price: high to low']])}
            <button className="btn btn-solid">Apply</button>
          </form>
        </aside>
        <div className="col-md-9">
          <p>{products.length} products</p>
          <ProductGrid products={products} />
        </div>
      </div>
    </>
  );
}
