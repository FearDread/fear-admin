'use client';
import { useState } from 'react';
import type { Product } from '../catalog/products';
import { addToCart, toggleWish, useAppDispatch, useAppSelector } from './store';

export default function Buttons({ product }: { product: Product }) {
  const dispatch = useAppDispatch();
  const wished = useAppSelector((s) => s.wishlist.some((w) => w.id === product.id));
  const colors = product.variants?.map((v) => v.color) ?? [];
  const sizes = product.size ?? [];
  const [color, setColor] = useState(colors[0] ?? '');
  const [size, setSize] = useState(sizes[0] ?? '');
  const option = [color, size].filter(Boolean).join(' / ');
  const pick = (label: string, list: string[], value: string, set: (v: string) => void) =>
    list.length > 0 && (
      <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
        {list.map((o) => <option key={o}>{o}</option>)}
      </select>
    );
  return (
    <div>
      {pick('Color', colors, color, setColor)} {pick('Size', sizes, size, setSize)}{' '}
      <button className="btn btn-solid" disabled={product.stock < 1} onClick={() => dispatch(addToCart({ product, option }))}>Add to cart</button>{' '}
      <button className="btn btn-outline" onClick={() => dispatch(toggleWish(product))}>{wished ? 'Remove from wishlist' : 'Save'}</button>
    </div>
  );
}
