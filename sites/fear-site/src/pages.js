import { contact, stack, pillars, flow, steps, plans, dash } from './data.js';

const map = (a, fn) => a.map(fn).join('');
const tags = (a) => `<ul class="tags">${map(a, (t) => `<li>${t}</li>`)}</ul>`;
const head = (kicker, title, grad, intro) => `<header class="head"><div><p class="kicker">${kicker}</p><h2>${title} <span class="grad">${grad}</span></h2></div><p>${intro}</p></header>`;

const hero = `<section class="hero"><video class="bgv" muted loop playsinline poster="/media/poster.jpg" src="/media/intro.mp4" aria-hidden="true"></video>
<div class="dth"><div><p class="pill"><i class="dot"></i>Future Engineering And Research</p>
<h1>Turn your shop into a <span class="grad">store you own.</span></h1>
<p>Affordable, hands-on storefronts for small businesses in Killeen and Central Texas.</p>
<p class="actions"><a class="btn" href="#contact">Free website health check</a><a class="btn ghost" href="#platform">See the platform</a></p>
<dl class="stats">${map([['14 days', 'to launch'], ['$1,500', 'starting price'], ['$0', 'health check']], ([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`)}</dl></div>
<div class="viz">${tags(['Products', 'Orders', 'Payments', 'Traffic'])}<div class="core"><b>FEAR</b><small>Commerce</small></div>
<div class="card"><small>Sales, sample data</small><p class="kpi">$4,820 <em>+12%</em></p></div></div></div></section>`;

const band = `<section class="band"><h3>Built with</h3><div class="track">${map([0, 1], (i) => `<ul${i ? ' aria-hidden="true"' : ''}>${map(stack, (s) => `<li>${s}</li>`)}</ul>`)}</div></section>`;

const strategy = `<section class="split"><div>${head('What we do', 'A web plan that', 'pays its way.', 'We look at what you run today, then fix what matters first.')}
<ol class="pillars">${map(pillars, ([t, d]) => `<li><b>${t}</b><small>${d}</small></li>`)}</ol></div>
<div class="card"><h3>Problems you may not see</h3>${tags(['Expiring certificates', 'Slow mobile pages', 'Products missing from search', 'Checkout that loses buyers'])}
<p><a href="https://efear.shop" target="_blank" rel="noopener">efear.shop</a>, our comics and cards store, is the working demonstration.</p></div></section>`;

const platform = `<section>${head('The platform', 'One home for', 'your business.', 'FEAR Commerce, eFear.shop, V-Chat and the FEAR Agent console work together.')}
<ol class="flow">${map(flow, ([t, d, x]) => `<li class="card"><h3>${t}</h3><p>${d}</p>${tags(x)}</li>`)}</ol></section>`;

const dashboards = `<section>${head('FEAR Agent', 'Dashboards you will', 'actually open.', 'A preview of the console. Client management and remote monitoring are planned. All numbers here are sample data.')}
<div class="board card"><div class="tabs" role="group" aria-label="dashboard view">${map(Object.keys(dash), (k) => `<button type="button" data-tab="${k}">${k}</button>`)}</div>
<div class="kpis"></div><svg class="chart" viewBox="0 0 700 160" preserveAspectRatio="none" role="img" aria-label="sample trend"><polyline/></svg></div></section>`;

const process = `<section>${head('FEAR Launch', 'Live in', '14 days.', 'Four steps with a fixed starting price.')}
<ol class="steps">${map(steps, ([when, t, d, out]) => `<li><small>${when}</small><h3>${t}</h3><p>${d}</p><b>${out}</b></li>`)}</ol></section>`;

const pricing = `<section>${head('Pricing', 'Pick your', 'launch.', 'The health check report is yours to use with any developer.')}
<div class="grid">${map(plans, ([n, p, d]) => `<div class="card"><h3>${n}</h3><p class="kpi">${p}</p><p>${d}</p></div>`)}</div></section>`;

const quote = `<figure class="quote card"><blockquote>Client quote placeholder. Add a real one, with permission, after your first launch.</blockquote><figcaption>Client name, business</figcaption></figure>`;

const field = (label, name, type = 'text') => `<label>${label}<input name="${name}" type="${type}" required></label>`;
const consult = `<section class="split">
<div>${head('Free health check', 'Find the', 'quickest wins.', 'We show you what is working and the three things most worth fixing.')}
<ul class="pillars"><li><b>Your consent first</b><small>We monitor client systems only with written authorization.</small></li><li><b>Direct line</b><small>${contact.email}, ${contact.phone}</small></li></ul></div>
<form class="card cp" novalidate>${field('Name', 'name')}${field('Email', 'email', 'email')}${field('Business', 'business')}
<label>Main goal<select name="goal"><option>Launch an online store</option><option>Fix my current site</option><option>Hosting and monitoring</option><option>Not sure yet</option></select></label>
<label class="full">What should the site do?<textarea name="message" rows="4" required></textarea></label>
<button class="btn" type="submit">Request health check</button><p class="status" role="status"></p></form></section>`;

export const pages = {
    home: hero + band + strategy + platform + dashboards + process + pricing + quote + consult,
    platform: platform + dashboards + band,
    services: strategy + process + pricing,
    contact: consult
};
