import { notFound } from 'next/navigation';
import Breadcrumb from '@/features/theme/Breadcrumb';
import ProductGrid from '@/features/catalog/ProductGrid';
import ProductTabs from '@/features/catalog/ProductTabs';
import Gallery from '@/features/catalog/Gallery';
import { getProduct, getProducts, salePrice } from '@/features/catalog/products';
import Buttons from '@/features/shop/Buttons';

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const product = await getProduct(Number((await params).id));
  if (!product) notFound();
  const related = (await getProducts()).filter((p) => p.id !== product.id && p.category === product.category);
  return (
    <>
    <Breadcrumb title={product.name} />
    <div className="row product-page">
      <div className="col-md-6"><Gallery pictures={product.pictures} name={product.name} /></div>
      <div className="col-md-6 product-right">
        <h2>{product.name}</h2>
        <h3>${salePrice(product).toFixed(2)}</h3>
        <p>{product.shortDetails}</p>
        <Buttons product={product} />
      </div>
    </div>
    <ProductTabs description={product.shortDetails} />
    {related.length > 0 && <section className="pt-5"><h2>Related products</h2><ProductGrid products={related} /></section>}
    </>
  );
}
