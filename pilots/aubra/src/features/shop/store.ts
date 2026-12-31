import { configureStore, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import type { Product } from '../catalog/products';

export type CartItem = Product & { key: string; qty: number; option: string };
type State = { cart: CartItem[]; wishlist: Product[] };
const initialState: State = { cart: [], wishlist: [] };

const shop = createSlice({
  name: 'shop',
  initialState,
  reducers: {
    hydrate: (_, a: PayloadAction<State>) => a.payload,
    addToCart: (s, a: PayloadAction<{ product: Product; option: string }>) => {
      const { product: payload, option } = a.payload;
      const key = `${payload.id}:${option}`;
      const item = s.cart.find((i) => i.key === key);
      const inCart = s.cart.reduce((n, i) => n + (i.id === payload.id ? i.qty : 0), 0);
      if (inCart >= payload.stock) return;
      if (item) item.qty += 1;
      else s.cart.push({ ...payload, key, option, qty: 1 });
    },
    setQty: (s, { payload }: PayloadAction<{ key: string; qty: number }>) => {
      const item = s.cart.find((i) => i.key === payload.key);
      if (!item) return;
      const others = s.cart.reduce((n, i) => n + (i.id === item.id && i !== item ? i.qty : 0), 0);
      item.qty = Math.max(1, Math.min(payload.qty || 1, item.stock - others));
    },
    removeFromCart: (s, a: PayloadAction<string>) => { s.cart = s.cart.filter((i) => i.key !== a.payload); },
    toggleWish: (s, { payload }: PayloadAction<Product>) => {
      const i = s.wishlist.findIndex((w) => w.id === payload.id);
      if (i < 0) s.wishlist.push(payload); else s.wishlist.splice(i, 1);
    },
    clearCart: (s) => { s.cart = []; },
  },
});
export const { hydrate, addToCart, setQty, removeFromCart, toggleWish, clearCart } = shop.actions;
export const makeStore = () => configureStore({ reducer: shop.reducer });
type AppStore = ReturnType<typeof makeStore>;
export const useAppSelector = useSelector.withTypes<State>();
export const useAppDispatch = useDispatch.withTypes<AppStore['dispatch']>();
