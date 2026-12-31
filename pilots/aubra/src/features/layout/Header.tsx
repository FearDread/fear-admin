'use client';
import Link from 'next/link';
import { useAppSelector } from '../shop/store';

const links = [['/', 'Home'], ['/collection', 'Shop'], ['/search', 'Search'], ['/faq', 'FAQ'], ['/about', 'About'], ['/contact', 'Contact']];

export default function Header() {
  const count = useAppSelector((s) => s.cart.reduce((n, i) => n + i.qty, 0));
  const saved = useAppSelector((s) => s.wishlist.length);
  return (
    <header className="akk-bleed">
      <div className="top-header theme-primary-header">
        <div className="container d-flex justify-content-between">
          <span>Welcome to Aubras Craft Korner</span>
          <span><Link href="/login">My account</Link> · <Link href="/wishlist">Wishlist ({saved})</Link></span>
        </div>
      </div>
      <div className="theme-header theme-bg main-header">
        <div className="container akk-row justify-content-between py-3">
          <Link href="/"><h3 className="m-0">Aubras Craft Korner</h3></Link>
          <form action="/search" className="akk-search d-flex">
            <input name="q" className="form-control" placeholder="Search products" aria-label="Search products" />
            <button className="btn btn-theme" aria-label="Search"><i className="fa fa-search" /></button>
          </form>
          <Link href="/cart"><i className="fa fa-shopping-cart" /> Cart ({count})</Link>
        </div>
        <nav className="container akk-row pb-2" aria-label="Main">
          {links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
        </nav>
      </div>
    </header>
  );
}
