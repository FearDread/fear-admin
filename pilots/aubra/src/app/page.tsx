import HeroSlider from '@/features/catalog/HeroSlider';
import Link from 'next/link';
import ProductGrid from '@/features/catalog/ProductGrid';
import { getProducts } from '@/features/catalog/products';

export default async function Home() {
  const products = await getProducts();
  const categories = [...new Set(products.map((p) => p.category))];
  const title = (small: string, big: string) => (
    <div className="title1 text-center"><h4>{small}</h4><h2 className="title-inner1">{big}</h2></div>
  );
  return (
    <>
      <HeroSlider />
      <section className="pb-0">
        <div className="row partition2">
          {['New arrivals', 'Made for home'].map((t, n) => (
            <div key={t} className="col-md-6 mb-3">
              <Link href="/collection" className="collection-banner p-right text-theme-color d-block">
                <img src={`/spices/images/spices/${n + 1}.jpg`} className="img-fluid hovr-img" alt="" />
                <div className="contain-banner"><div><p>Shop now</p><h2>{t}</h2></div></div>
              </Link>
            </div>
          ))}
        </div>
      </section>
      <section className="section-b-space pt-5">
        {title('Browse', 'categories')}
        <div className="grid text-center">
          {categories.map((c) => <Link key={c} href={`/collection?category=${c}`} className="btn btn-outline">{c}</Link>)}
        </div>
      </section>
      <section className="section-b-space">
        {title('Take a look', 'featured crafts')}
        <ProductGrid products={products.slice(0, 8)} />
      </section>
      <section className="container"><div className="service border-section small-section"><div className="row">
        {[['truck', 'Shipping'], ['telemarketer', 'Support'], ['24-hours', 'Order online'], ['credit-card', 'Payment']].map(([icon, t]) => (
          <div key={t} className="col-lg-3 col-sm-6 service-block"><div className="service-space"><i className={`flaticon-${icon} h1`} /><h4>{t}</h4><p>Add your details.</p></div></div>
        ))}
      </div></div></section>
      <div className="full-banner p-left parallax spices-img-one akk-bleed">
        <div className="container"><div className="banner-contain"><h4>Aubras Craft Korner</h4><h3>Made for home</h3></div></div>
      </div>
    </>
  );
}
