import Breadcrumb from '@/features/theme/Breadcrumb';

const items = [['How long does shipping take?', 'Add your answer.'], ['Do you take custom orders?', 'Add your answer.'], ['What is your return policy?', 'Add your answer.']];

export default function Faq() {
  return (
    <>
      <Breadcrumb title="FAQ" />
      {items.map(([q, a]) => <details key={q} className="card p-3 mb-2"><summary>{q}</summary><p>{a}</p></details>)}
    </>
  );
}
