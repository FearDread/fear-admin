// Site content. Anything marked PLACEHOLDER or "sample" must be replaced before launch.
export const contact = { email: 'hello@example.com', phone: '(254) 555-0100', endpoint: '' }; // PLACEHOLDER
export const stack = ['Next.js', 'Node.js', 'Express', 'MongoDB', 'Cloudflare', 'WebRTC', 'Stripe', 'PayPal'];
export const pillars = [
    ['Commerce', 'Storefronts and checkout built on FEAR Commerce, which you own.'],
    ['Infrastructure', 'Linux, AWS, networking, SSL and reverse proxy setup.'],
    ['Care', 'Monitoring with your written consent, training and support.']
];
export const flow = [
    ['Storefront', 'A fast mobile shop on Next.js.', ['Next.js', 'SEO']],
    ['Checkout', 'Payments buyers already trust.', ['Stripe', 'PayPal']],
    ['Backend', 'One home for products and orders.', ['Express', 'MongoDB']],
    ['Live selling', 'Sell at events and on stream.', ['V-Chat', 'WebRTC']],
    ['Operations', 'Health and performance checks.', ['FEAR Agent', 'Cloudflare']]
];
export const steps = [
    ['Day 1', 'Discover', 'We agree on products, goals and what success means.', 'Launch plan'],
    ['Days 2-10', 'Build', 'Storefront, checkout and hosting come together.', 'Working preview'],
    ['Days 11-13', 'Review', 'You test it and we fix what you find.', 'Your sign-off'],
    ['Day 14', 'Launch', 'Go live, with training.', 'Live store']
];
export const plans = [
    ['Launch', '$1,500 + $99/mo', 'Mobile storefront, Stripe and PayPal checkout, hosting, SSL, reverse proxy, SEO basics and training.'],
    ['Launch Plus', '$2,500 + $199/mo', 'Everything in Launch, plus stock and want-list alerts, bulk import, V-Chat live selling and priority support.']
];
// Sample numbers for the dashboard preview: [label, value, change]
export const dash = {
    Sales: { kpis: [['Revenue', '$4,820', '+12%'], ['Orders', '96', '+8%'], ['New buyers', '31', '+5%']], line: [20, 34, 30, 46, 52, 49, 68, 80] },
    Traffic: { kpis: [['Visits', '2,140', '+18%'], ['Mobile', '71%', '+3 pts'], ['Load time', '1.4s', '-0.3s']], line: [40, 38, 52, 47, 60, 72, 66, 85] },
    Health: { kpis: [['Uptime', '99.9%', '30 days'], ['SSL', '74 days', 'to renewal'], ['Alerts', '0', 'open']], line: [90, 92, 91, 95, 94, 96, 95, 97] }
};
