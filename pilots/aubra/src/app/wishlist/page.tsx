'use client';
import ProductGrid from '@/features/catalog/ProductGrid';
import { useAppSelector } from '@/features/shop/store';

export default function Wishlist() {
  const items = useAppSelector((s) => s.wishlist);
  return <><h1>Wishlist</h1>{items.length ? <ProductGrid products={items} /> : <p>Nothing saved yet.</p>}</>;
}
