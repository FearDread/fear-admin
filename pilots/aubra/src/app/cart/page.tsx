'use client';
import Link from 'next/link';
import { salePrice } from '@/features/catalog/products';
import { removeFromCart, setQty, useAppDispatch, useAppSelector } from '@/features/shop/store';
import Breadcrumb from '@/features/theme/Breadcrumb';

export default function Cart() {
  const cart = useAppSelector((s) => s.cart);
  const dispatch = useAppDispatch();
  const total = cart.reduce((sum, i) => sum + salePrice(i) * i.qty, 0);
  return (
    <>
      <Breadcrumb title="Cart" />
      {!cart.length ? (
        <div className="text-center"><h3>Your cart is empty</h3><Link href="/collection" className="btn btn-solid">Continue shopping</Link></div>
      ) : (
        <section className="cart-section">
          <div className="table-responsive">
            <table className="table cart-table">
              <thead><tr className="table-head"><th>image</th><th>product</th><th>price</th><th>quantity</th><th>total</th><th /></tr></thead>
              <tbody>
                {cart.map((i) => (
                  <tr key={i.key}>
                    <td><img src={i.pictures[0]} alt="" width={60} /></td>
                    <td><Link href={`/product/${i.id}`}>{i.name}</Link>{i.option && <div>{i.option}</div>}</td>
                    <td>${salePrice(i).toFixed(2)}</td>
                    <td><input type="number" className="form-control" min={1} max={i.stock} value={i.qty} aria-label={`Quantity of ${i.name}`}
                      onChange={(e) => dispatch(setQty({ key: i.key, qty: e.target.valueAsNumber }))} /></td>
                    <td>${(salePrice(i) * i.qty).toFixed(2)}</td>
                    <td><button className="btn btn-link" onClick={() => dispatch(removeFromCart(i.key))}>Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3 className="text-right">Total ${total.toFixed(2)}</h3>
          <div className="text-right"><Link href="/collection" className="btn btn-outline">Keep shopping</Link> <Link href="/checkout" className="btn btn-solid">Checkout</Link></div>
        </section>
      )}
    </>
  );
}
