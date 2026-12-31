'use client';
import { useState } from 'react';

export default function ProductTabs({ description }: { description: string }) {
  const tabs = { Description: description, Care: 'Add care instructions.', Shipping: 'Add shipping and return details.' };
  const [tab, setTab] = useState<keyof typeof tabs>('Description');
  return (
    <section className="tab-product pt-4">
      <ul className="nav nav-tabs nav-material">
        {(Object.keys(tabs) as (keyof typeof tabs)[]).map((t) => (
          <li key={t} className="nav-item">
            <button type="button" aria-pressed={t === tab} className={`btn btn-link nav-link ${t === tab ? 'active' : ''}`} onClick={() => setTab(t)}>{t}</button>
          </li>
        ))}
      </ul>
      <p className="pt-3">{tabs[tab]}</p>
    </section>
  );
}
