import Footer from '@/features/layout/Footer';
import Header from '@/features/layout/Header';
import Providers from '@/features/shop/Providers';
import '@/styles/globals.css';

export const metadata = { title: 'Aubras Craft Korner' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
    <head>{['font-awesome', 'slick-theme', 'slick', 'flaticon', 'themify', 'animate', 'bootstrap', 'style12'].map((f) => <link key={f} rel="stylesheet" href={`/spices/css/${f}.css`} />)}</head>
    <body><Providers>
      <Header />
      <main>{children}</main>
      <Footer />
    </Providers></body></html>
  );
}
