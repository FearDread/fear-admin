/**
 * FEAR rate limiter :: in-memory store
 *
 * Store interface (implement these four to back the limiter with Redis / Mongo):
 *   hit(key, windowMs, strategy) -> { used, resetMs }   count one request, return usage in the window
 *   refund(key)                  -> undo one hit
 *   reset(key)                   -> forget a key
 *   shutdown()                   -> release timers / connections
 *
 * Per-process memory: with PM2 cluster mode each instance counts on its own.
 */

const MemoryStore = function (options = {}) {
    this.maxKeys = options.maxKeys || 100000;
    this.entries = new Map(); // key -> { start, count, prev, windowMs }; Map order doubles as LRU order

    this.sweeper = setInterval(() => this.sweep(), options.sweepMs || 60000);
    if (typeof this.sweeper.unref === "function") this.sweeper.unref();
};

MemoryStore.prototype = {
    constructor: MemoryStore,

    hit(key, windowMs, strategy = "sliding") {
        const now = Date.now();
        let entry = this.entries.get(key);

        if (!entry) {
            // Bounded memory: a flood of unique keys evicts the least recently used one.
            if (this.entries.size >= this.maxKeys) this.entries.delete(this.entries.keys().next().value);
            entry = { start: now, count: 0, prev: 0, windowMs };
        } else {
            this.entries.delete(key); // re-inserted below so it becomes most recently used

            const elapsed = now - entry.start;
            if (elapsed >= windowMs) {
                const windows = Math.floor(elapsed / windowMs);
                entry.prev = windows === 1 ? entry.count : 0; // more than one idle window: history is gone
                entry.count = 0;
                entry.start += windows * windowMs;
            }
        }

        entry.windowMs = windowMs;
        entry.count += 1;
        this.entries.set(key, entry);

        // Sliding window counter: the previous window's count fades out linearly.
        const elapsed = now - entry.start;
        const weight = strategy === "sliding" ? 1 - elapsed / windowMs : 0;

        return {
            used: entry.count + entry.prev * weight,
            resetMs: entry.start + windowMs - now,
        };
    },

    refund(key) {
        const entry = this.entries.get(key);
        if (entry && entry.count > 0) entry.count -= 1;
    },

    reset(key) {
        this.entries.delete(key);
    },

    sweep() {
        const now = Date.now();
        for (const [key, entry] of this.entries) {
            if (now - entry.start >= entry.windowMs * 2) this.entries.delete(key);
        }
    },

    size() {
        return this.entries.size;
    },

    shutdown() {
        clearInterval(this.sweeper);
        this.entries.clear();
    },
};

module.exports = MemoryStore;