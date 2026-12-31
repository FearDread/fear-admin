import Link from 'next/link';
import Buttons from '../shop/Buttons';
import { Product, salePrice } from './products';

export default function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="grid">
      {products.map((p) => (
        <article key={p.id} className="product-box">
          <div className="img-wrapper">
            {p.discount > 0 && <div className="lable-block"><span className="lable4">on sale</span></div>}
            <div className="front"><Link href={`/product/${p.id}`}><img className="img-fluid" src={p.pictures[0]} alt={p.name} /></Link></div>
          </div>
          <div className="product-detail">
            <Link href={`/product/${p.id}`}><h6>{p.name}</h6></Link>
            <h4>${salePrice(p).toFixed(2)} {p.discount > 0 && <del>${p.price.toFixed(2)}</del>}</h4>
            <Buttons product={p} />
          </div>
        </article>
      ))}
    </div>
  );
}
