import Link from 'next/link';

export default function Breadcrumb({ title }: { title: string }) {
  return (
    <div className="breadcrumb-section akk-bleed">
      <div className="container"><div className="row">
        <div className="col-6"><div className="page-title"><h2>{title}</h2></div></div>
        <div className="col-6 text-right"><Link href="/">Home</Link> / {title}</div>
      </div></div>
    </div>
  );
}
