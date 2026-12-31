'use client';
import { useEffect, useState } from 'react';
import { Provider } from 'react-redux';
import { hydrate, makeStore } from './store';

export default function Providers({ children }: { children: React.ReactNode }) {
  const [store] = useState(makeStore);
  useEffect(() => {
    try {
      const saved = localStorage.getItem('akk-shop');
      if (saved) store.dispatch(hydrate(JSON.parse(saved)));
    } catch {}
    return store.subscribe(() => {
      try { localStorage.setItem('akk-shop', JSON.stringify(store.getState())); } catch {}
    });
  }, [store]);
  return <Provider store={store}>{children}</Provider>;
}
