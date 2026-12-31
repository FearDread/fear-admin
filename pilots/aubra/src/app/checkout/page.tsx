'use client';
import { useRouter } from 'next/navigation';
import { salePrice } from '@/features/catalog/products';
import { clearCart, useAppDispatch, useAppSelector } from '@/features/shop/store';
import Breadcrumb from '@/features/theme/Breadcrumb';

export default function Checkout() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const cart = useAppSelector((s) => s.cart);
  const total = cart.reduce((sum, i) => sum + salePrice(i) * i.qty, 0);
  return (
    <>
      <Breadcrumb title="Checkout" />
      <form className="checkout-form row" onSubmit={(e) => { e.preventDefault(); dispatch(clearCart()); router.push('/checkout/success'); }}>
        <div className="col-lg-6">
          <h3>Shipping details</h3>
          {['Full name', 'Email', 'Address', 'City', 'State', 'ZIP code'].map((f) => (
            <label key={f} className="d-block form-group">{f}<input className="form-control" type={f === 'Email' ? 'email' : 'text'} required /></label>
          ))}
        </div>
        <div className="col-lg-6">
          <div className="checkout-details">
            <h3>Your order</h3>
            {cart.map((i) => <p key={i.key}>{i.name} × {i.qty} <span className="float-right">${(salePrice(i) * i.qty).toFixed(2)}</span></p>)}
            <h4>Total <span className="float-right">${total.toFixed(2)}</span></h4>
            <p>Demo only: no payment is taken and nothing is sent or saved.</p>
            <button className="btn btn-solid" disabled={!cart.length}>Place demo order</button>
          </div>
        </div>
      </form>
    </>
  );
}
