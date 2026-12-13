

export const help = {
    TEXT_KEYS: ['displayValue', 'display', 'formatted', 'text', 'title', 'label', 'name', 'message', 'description', 'value'],
    CAT_ALIASES: { perf: 'performance', a11y: 'accessibility', bestpractices: 'best-practices', 'best-practice': 'best-practices' },
    /** Anything -> display string. Objects are unwrapped by their most descriptive field. */
    txt(v, depth = 0) {
        if (v == null) return '';
        if (typeof v === 'string') return v;
        if (typeof v === 'number' || typeof v === 'boolean') return String(v);
        if (Array.isArray(v)) return v.map((x) => txt(x, depth + 1)).filter(Boolean).join(', ');
        if (typeof v === 'object' && depth < 3) {

            for (const k of this.TEXT_KEYS)
                if (v[k] != null && typeof v[k] !== 'object')
                    return String(v[k]);

            for (const k of this.TEXT_KEYS)
                if (v[k] != null) {
                    const t = txt(v[k], depth + 1);
                    if (t) return t;
            }

            if (v.score != null && typeof v.score !== 'object') return String(v.score);

            try { return JSON.stringify(v).slice(0, 80); }
            catch { return ''; }
        }

        return '';
},

/** Anything -> number or null. Unwraps { score } / { value } / { percentile } / { numericValue }. */
num(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (typeof v === 'string') { const n = parseFloat(v); return Number.isFinite(n) ? n : null; }
    if (typeof v === 'object') {
        for (const k of ['score', 'numericValue', 'percentile', 'value', 'p75']) {
            if (v[k] != null && typeof v[k] !== 'object') return num(v[k]);
        }
    }
    return null;
},

/** 0-1 fractions (Lighthouse) and 0-100 scores both -> integer 0-100. */
toScore(v) {
    const n = num(v);
    if (n == null) return null;
    return Math.max(0, Math.min(100, Math.round(n <= 1 ? n * 100 : n)));
},

 keyOf: (k) => String(k == null ? '' : k).replace(/([a-z])([A-Z])/g, '$1-$2').replace(/[_\s]+/g, '-').toLowerCase(),
 catKey: (k) => { const x = keyOf(k); return this.CAT_ALIASES[x] || x; },
 humanize: (k) => keyOf(k).replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()),

}