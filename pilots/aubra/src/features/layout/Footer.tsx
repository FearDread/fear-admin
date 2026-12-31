import Link from 'next/link';

const columns = [
  { title: 'Shop', links: [['/collection', 'All products'], ['/collection?category=yarn', 'Yarn'], ['/collection?category=wood', 'Wood'], ['/collection?category=home', 'Home']] },
  { title: 'Your items', links: [['/cart', 'Cart'], ['/wishlist', 'Wishlist']] },
  { title: 'Help', links: [['/about', 'About'], ['/contact', 'Contact']] },
];

export default function Footer() {
  return (
    <footer className="akk-bleed">
      <div className="footer-space theme-layout pt-5">
        <div className="container">
          <div className="row footer-theme partition-f">
            <div className="col-md-6 mb-4">
              <h4>Aubras Craft Korner</h4>
              <p>Home crafting goods.</p>
            </div>
            {columns.map((c) => (
              <div key={c.title} className="col-6 col-md-2 mb-4">
                <div className="footer-title"><h4>{c.title}</h4></div>
                <ul className="footer-list">
                  {c.links.map(([href, label]) => <li key={href}><Link href={href}>{label}</Link></li>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="sub-footer dark-footer">
        <div className="container text-center"><p>© {new Date().getFullYear()} Aubras Craft Korner</p></div>
      </div>
    </footer>
  );
}
