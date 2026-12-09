/**
 * FEAR PageSpeed :: Google PageSpeed Insights v5 (the API behind pagespeed.web.dev)
 *
 *   const PageSpeed = require("../libs/pagespeed");
 *   const result = await PageSpeed.run("https://efear.shop", { strategy: "mobile" });
 *   const both   = await PageSpeed.compare("efear.shop");
 *
 * Env (all optional):
 *   PAGESPEED_API_KEY     free key from Google Cloud (enable "PageSpeed Insights API").
 *                         Works without one, but the shared anonymous quota is often exhausted (429).
 *   PAGESPEED_TIMEOUT_MS  request timeout (default 55000, under the agent's 60s command timeout)
 *   PAGESPEED_CACHE_MS    result cache TTL (default 600000)
 */
const net = require("net");
const axios = require("axios");

const ENDPOINT = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";
const CATEGORIES = ["performance", "accessibility", "best-practices", "seo"];
const STRATEGIES = ["mobile", "desktop"];
const MAX_CACHE = 200;

const METRICS = {
    fcp: "first-contentful-paint",
    lcp: "largest-contentful-paint",
    tbt: "total-blocking-time",
    cls: "cumulative-layout-shift",
    speedIndex: "speed-index",
    tti: "interactive",
};

class PageSpeedError extends Error {
    constructor(message, status = 500, code = "error") {
        super(message);
        this.name = "PageSpeedError";
        this.status = status;
        this.code = code;
    }
}

const cache = new Map(); // key -> { at, value }
const inflight = new Map(); // key -> Promise

const env = (name, fallback) => process.env[name] || fallback;
const timeoutMs = () => Number(env("PAGESPEED_TIMEOUT_MS", 55000));
const cacheMs = () => Number(env("PAGESPEED_CACHE_MS", 600000));
const isConfigured = () => !!process.env.PAGESPEED_API_KEY;

/* ----- input validation ----- */

function isPrivateHost(host) {
    const h = host.replace(/^\[|\]$/g, "").toLowerCase();
    if (net.isIPv4(h)) {
        const [a, b] = h.split(".").map(Number);
        return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) ||
            (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
    }
    if (net.isIPv6(h)) return h === "::1" || h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80");
    return !h.includes(".") || /\.(local|internal|localhost)$/.test(h);
}

/** "efear.shop" | "https://efear.shop/shop?x=1" -> normalized public http(s) URL, or throws a 400. */
function normalizeUrl(raw) {
    let text = String(raw || "").trim();
    if (!text) throw new PageSpeedError("A url is required", 400, "bad_url");
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) text = `https://${text}`;

    let url;
    try { url = new URL(text); } catch (e) { throw new PageSpeedError("That is not a valid URL", 400, "bad_url"); }

    if (!["http:", "https:"].includes(url.protocol)) throw new PageSpeedError("Only http(s) URLs can be audited", 400, "bad_url");
    if (isPrivateHost(url.hostname)) throw new PageSpeedError("Only publicly reachable sites can be audited", 400, "bad_url");

    url.username = "";
    url.password = "";
    url.hash = "";
    return url.href;
}

function normalizeOptions(opts = {}) {
    const strategy = String(opts.strategy || "mobile").toLowerCase();
    if (!STRATEGIES.includes(strategy)) throw new PageSpeedError(`strategy must be one of: ${STRATEGIES.join(", ")}`, 400, "bad_option");

    const requested = opts.categories && opts.categories.length ? [].concat(opts.categories) : CATEGORIES;
    const categories = requested.map((c) => String(c).toLowerCase());
    const bad = categories.find((c) => !CATEGORIES.includes(c));
    if (bad) throw new PageSpeedError(`Unknown category "${bad}". Use: ${CATEGORIES.join(", ")}`, 400, "bad_option");

    return { strategy, categories: [...new Set(categories)], locale: String(opts.locale || "en").slice(0, 10), full: !!opts.full };
}

/* ----- result shaping ----- */

const rating = (score) => (score == null ? "unknown" : score >= 90 ? "good" : score >= 50 ? "needs-improvement" : "poor");

function summarize(data, requestedUrl, strategy) {
    const lh = data.lighthouseResult || {};
    const audits = lh.audits || {};
    const categories = lh.categories || {};

    const scores = {};
    Object.entries(categories).forEach(([id, c]) => {
        const value = c.score == null ? null : Math.round(c.score * 100);
        scores[id] = { score: value, rating: rating(value) };
    });

    const metrics = {};
    Object.entries(METRICS).forEach(([key, id]) => {
        const a = audits[id];
        if (a) metrics[key] = { value: a.numericValue, display: a.displayValue || null, score: a.score };
    });

    const opportunities = Object.values(audits)
        .filter((a) => a.details && a.details.type === "opportunity" && a.details.overallSavingsMs > 0)
        .sort((a, b) => b.details.overallSavingsMs - a.details.overallSavingsMs)
        .slice(0, 8)
        .map((a) => ({
            id: a.id,
            title: a.title,
            savingsMs: Math.round(a.details.overallSavingsMs),
            savingsBytes: a.details.overallSavingsBytes || null,
            display: a.displayValue || null,
        }));

    // Failing audits per category, heaviest first. Skips informative / not-applicable ones.
    const failedAudits = {};
    Object.entries(categories).forEach(([id, c]) => {
        failedAudits[id] = (c.auditRefs || [])
            .filter((ref) => {
                const a = audits[ref.id];
                return a && a.score != null && a.score < 0.9 && ["binary", "numeric", "metricSavings"].includes(a.scoreDisplayMode);
            })
            .sort((x, y) => (y.weight || 0) - (x.weight || 0))
            .slice(0, 10)
            .map((ref) => ({ id: ref.id, title: audits[ref.id].title, score: audits[ref.id].score, display: audits[ref.id].displayValue || null }));
    });

    // Real-user data (Chrome UX Report). Absent for low-traffic sites.
    const le = data.loadingExperience;
    const field = le && le.metrics
        ? {
            overall: le.overall_category || null,
            metrics: Object.fromEntries(Object.entries(le.metrics).map(([k, m]) => [k, { percentile: m.percentile, category: m.category }])),
        }
        : null;

    return {
        url: requestedUrl,
        finalUrl: lh.finalUrl || requestedUrl,
        strategy,
        fetchedAt: lh.fetchTime || null,
        lighthouseVersion: lh.lighthouseVersion || null,
        scores,
        metrics,
        field,
        opportunities,
        failedAudits,
        runWarnings: lh.runWarnings || [],
        cached: false,
    };
}

function mapError(err) {
    if (err instanceof PageSpeedError) return err;

    const status = err.response && err.response.status;
    const apiMessage = err.response && err.response.data && err.response.data.error && err.response.data.error.message;

    if (status === 429) {
        return new PageSpeedError(
            isConfigured() ? "PageSpeed API quota exceeded, try again later" : "PageSpeed anonymous quota exceeded. Set PAGESPEED_API_KEY (free) to get your own quota",
            429, "quota"
        );
    }
    if (status === 400) return new PageSpeedError(apiMessage || "PageSpeed could not audit that URL", 400, "bad_url");
    if (status === 403) return new PageSpeedError("PageSpeed API key rejected, or the API is not enabled for it", 502, "key");
    if (err.code === "ECONNABORTED" || err.code === "ETIMEDOUT") return new PageSpeedError("PageSpeed timed out", 504, "timeout");
    return new PageSpeedError(apiMessage || err.message || "PageSpeed request failed", 502, "upstream");
}

/* ----- public API ----- */

/** Runs one audit. Resolves to a compact summary (or { ...summary, raw } with full: true). */
async function run(rawUrl, opts = {}) {
    const url = normalizeUrl(rawUrl);
    const o = normalizeOptions(opts);
    const key = `${url}|${o.strategy}|${o.categories.join(",")}|${o.locale}`;

    if (!o.full) {
        const hit = cache.get(key);
        if (hit && Date.now() - hit.at < cacheMs()) return { ...hit.value, cached: true };
        if (inflight.has(key)) return inflight.get(key); // same audit already running: share it, one quota hit
    }

    const params = new URLSearchParams({ url, strategy: o.strategy, locale: o.locale });
    o.categories.forEach((c) => params.append("category", c.toUpperCase().replace("-", "_")));
    if (process.env.PAGESPEED_API_KEY) params.append("key", process.env.PAGESPEED_API_KEY);

    const job = axios.get(`${ENDPOINT}?${params.toString()}`, { timeout: timeoutMs() })
        .then(({ data }) => {
            const result = summarize(data, url, o.strategy);
            if (o.full) return { ...result, raw: data };

            if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
            cache.set(key, { at: Date.now(), value: result });
            return result;
        })
        .catch((err) => { throw mapError(err); })
        .finally(() => inflight.delete(key));

    if (!o.full) inflight.set(key, job);
    return job;
}

/** Mobile and desktop side by side. */
async function compare(rawUrl, opts = {}) {
    const [mobile, desktop] = await Promise.all(STRATEGIES.map((strategy) => run(rawUrl, { ...opts, strategy })));
    return { url: mobile.url, mobile, desktop };
}

const clearCache = () => cache.clear();

module.exports = { run, compare, normalizeUrl, isConfigured, clearCache, rating, PageSpeedError, CATEGORIES, STRATEGIES };