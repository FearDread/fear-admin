// modules/security/pagespeed.js - PageSpeed Insights audit (performance, accessibility, best practices, SEO)
const colorizer = require('../utils/colorizer');
const PageSpeed = require('../../../pagespeed'); // libs/pagespeed

const secs = (ms) => (ms == null ? '-' : (ms / 1000).toFixed(1) + 's');
const paint = (score) => (score == null ? colorizer.dim('n/a') : (score >= 90 ? colorizer.green : score >= 50 ? colorizer.yellow : colorizer.red)(String(score)));

const PageSpeedAudit = function () { };

PageSpeedAudit.prototype = {

    // Resolves to a result or { error }. Never throws, so callers (like site-audit) can keep going.
    async fetch(site, strategy = 'mobile') {
        try {
            return await PageSpeed.run(site, { strategy });
        } catch (err) {
            return { error: err.message };
        }
    },

    print(r) {
        console.log(colorizer.section(`PageSpeed (${r.strategy}): ${r.finalUrl || r.url}`));
        if (r.error) return console.log(colorizer.error(r.error) + '\n');

        const names = { performance: 'Performance', accessibility: 'Accessibility', 'best-practices': 'Best Practices', seo: 'SEO' };
        Object.entries(r.scores).forEach(([id, s]) => {
            console.log(colorizer.cyan('  ' + (names[id] || id).padEnd(16)) + paint(s.score));
        });

        const m = r.metrics;
        if (m.fcp) {
            console.log(colorizer.cyan('\nLab metrics:'));
            console.log(colorizer.dim(`  FCP ${secs(m.fcp.value)}  LCP ${secs(m.lcp && m.lcp.value)}  TBT ${m.tbt ? Math.round(m.tbt.value) + 'ms' : '-'}  CLS ${m.cls ? m.cls.display : '-'}  SI ${secs(m.speedIndex && m.speedIndex.value)}`));
        }

        if (r.field) console.log(colorizer.cyan('\nReal-user (CrUX): ') + (r.field.overall || 'n/a'));

        if (r.opportunities.length) {
            console.log(colorizer.cyan('\nTop opportunities:'));
            r.opportunities.slice(0, 5).forEach((o) => console.log(colorizer.bullet(`${o.title} ${colorizer.dim('(save ~' + secs(o.savingsMs) + ')')}`)));
        }

        ['accessibility', 'best-practices', 'seo'].forEach((id) => {
            const failed = (r.failedAudits[id] || []).slice(0, 3);
            if (!failed.length) return;
            console.log(colorizer.cyan(`\n${names[id]} issues:`));
            failed.forEach((a) => console.log(colorizer.bullet(a.title)));
        });

        r.runWarnings.slice(0, 2).forEach((w) => console.log(colorizer.warning(w)));
        console.log(colorizer.dim(`\n  ${r.cached ? 'cached result' : 'fresh run'}${PageSpeed.isConfigured() ? '' : ' - no PAGESPEED_API_KEY set, quota is shared and may run out'}\n`));
    },

    // pagespeed <site> [mobile|desktop|both]
    async run(args) {
        const site = args && args[0];
        const mode = String((args && args[1]) || 'mobile').toLowerCase();

        if (!site || !['mobile', 'desktop', 'both'].includes(mode)) {
            console.log(colorizer.error('Usage: pagespeed <site> [mobile|desktop|both]'));
            console.log(colorizer.info('Example: pagespeed efear.shop both'));
            console.log(colorizer.dim('"both" runs two audits and can take close to the 60s command timeout.\n'));
            return;
        }

        console.log(colorizer.header('PageSpeed Insights: ' + site));
        console.log(colorizer.separator());

        const strategies = mode === 'both' ? ['mobile', 'desktop'] : [mode];
        const results = await Promise.all(strategies.map((s) => this.fetch(site, s)));
        results.forEach((r, i) => this.print(r.error ? { ...r, strategy: strategies[i], url: site } : r));
        return results;
    }
};

module.exports.PageSpeed = PageSpeedAudit;