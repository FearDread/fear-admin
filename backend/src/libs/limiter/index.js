/**
 * FEAR rate limiter  (drop at libs/ratelimit/index.js)
 *
 *   const limit = fear.getRateLimiter();
 *
 *   router.post("/login", limit.use("auth"), handler.async(Auth.login));          // named preset
 *   router.post("/new", limit.use({ windowMs: 60000, max: 5 }), Thing.create);   // inline options
 *   router.post("/send", limit.use("email", { max: 3 }), mail.send);             // preset + overrides
 *   limit.define("checkout", { windowMs: 60000, max: 10, key: "user" });         // register your own
 *
 * Env (all optional):
 *   RATE_LIMIT_ENABLED   "false" turns every limiter into a no-op
 *   RATE_LIMIT_WINDOW_MS global window     (default 60000)
 *   RATE_LIMIT_MAX       global max        (default 300)
 *   RATE_LIMIT_MAX_KEYS  memory store cap  (default 100000)
 */

const MemoryStore = require("./store");

// Key generators. "user" only sees a user when mounted AFTER auth middleware; otherwise it falls back to the IP.
const KEYS = {
    ip: (req) => req.ip,
    user: (req) => {
        const id = (req.user && req.user._id) || (req.vchatUser && req.vchatUser.id);
        return id ? `u:${id}` : `ip:${req.ip}`;
    },
    ipRoute: (req) => `${req.ip}:${req.baseUrl}${req.route ? req.route.path : req.path}`,
};

const DEFAULTS = {
    windowMs: 60 * 1000,
    max: 100,
    strategy: "sliding",            // "sliding" | "fixed"
    key: "ip",                      // KEYS name, or pass keyGenerator(req)
    headers: true,                  // RateLimit-* and Retry-After
    skipSuccessfulRequests: false,  // count only failures (status >= 400), e.g. logins
    skipFailedRequests: false,
    message: "Too many requests. Please try again later.",
};

const PRESETS = {
    api: { windowMs: 60 * 1000, max: 120 },
    auth: {
        windowMs: 15 * 60 * 1000,
        max: 10,
        skipSuccessfulRequests: true,
        message: "Too many sign-in attempts. Try again in a few minutes.",
    },
    email: {
        windowMs: 60 * 60 * 1000,
        max: 5,
        message: "Too many email requests. Try again later.",
    },
    strict: { windowMs: 60 * 60 * 1000, max: 5 },
};

// Never throttle these globally: callers are third-party servers, not browsers.
const GLOBAL_SKIP_PATHS = ["/fear/api/stripe/webhook"];

const RateLimiter = function (fear, options = {}) {
    const env = fear.getEnvironment() || {};

    this.logger = fear.getLogger();
    this.enabled = env.RATE_LIMIT_ENABLED !== "false";
    this.store = options.store || new MemoryStore({ maxKeys: Number(env.RATE_LIMIT_MAX_KEYS) || 100000 });
    this.presets = {
        ...PRESETS,
        global: {
            windowMs: Number(env.RATE_LIMIT_WINDOW_MS) || 60 * 1000,
            max: Number(env.RATE_LIMIT_MAX) || 300,
        },
    };
    this.cache = new Map(); // preset name -> built middleware (only when used without overrides)

    if (!this.enabled) this.logger.warn("Rate limiting disabled via RATE_LIMIT_ENABLED=false");
};

RateLimiter.prototype = {
    constructor: RateLimiter,

    /** Register or replace a named preset. */
    define(name, options) {
        this.presets[name] = options;
        this.cache.delete(name);
        return this;
    },

    /** use("auth") | use("auth", { max: 5 }) | use({ windowMs, max, ... }) -> Express middleware */
    use(nameOrOptions, overrides) {
        if (typeof nameOrOptions === "string") {
            const preset = this.presets[nameOrOptions];
            if (!preset) throw new Error(`Unknown rate limit preset "${nameOrOptions}"`);

            if (!overrides && this.cache.has(nameOrOptions)) return this.cache.get(nameOrOptions);

            const mw = this.build({ name: nameOrOptions, ...preset, ...overrides });
            if (!overrides) this.cache.set(nameOrOptions, mw);
            return mw;
        }

        this.anon = (this.anon || 0) + 1;
        return this.build({ name: `custom-${this.anon}`, ...nameOrOptions });
    },

    build(raw) {
        const o = { ...DEFAULTS, ...raw };
        const keyFn = typeof o.keyGenerator === "function" ? o.keyGenerator : KEYS[o.key];
        if (!keyFn) throw new Error(`Unknown rate limit key "${o.key}"`);

        const limiter = this;

        return function rateLimit(req, res, next) {
            if (!limiter.enabled || req.method === "OPTIONS") return next();
            if (typeof o.skip === "function" && o.skip(req)) return next();

            const key = `${o.name}:${keyFn(req)}`;

            return Promise.resolve(limiter.store.hit(key, o.windowMs, o.strategy))
                .then(({ used, resetMs }) => {
                    const resetSecs = Math.max(1, Math.ceil(resetMs / 1000));

                    if (o.headers) {
                        res.set("RateLimit-Limit", String(o.max));
                        res.set("RateLimit-Remaining", String(Math.max(0, Math.floor(o.max - used))));
                        res.set("RateLimit-Reset", String(resetSecs));
                    }

                    if (used > o.max) {
                        // Blocked hits don't count, so a client that keeps hammering recovers on schedule.
                        limiter.store.refund(key);
                        if (o.headers) res.set("Retry-After", String(resetSecs));

                        limiter.logger.warn(`RateLimit :: ${o.name} :: blocked ${req.ip} :: ${req.method} ${req.originalUrl}`);

                        const info = { limit: o.max, retryAfter: resetSecs };
                        if (typeof o.handler === "function") return o.handler(req, res, info);
                        return res.status(429).json({ success: false, message: o.message, retryAfter: resetSecs });
                    }

                    if (o.skipSuccessfulRequests || o.skipFailedRequests) {
                        res.on("finish", () => {
                            const failed = res.statusCode >= 400;
                            if ((o.skipSuccessfulRequests && !failed) || (o.skipFailedRequests && failed)) {
                                limiter.store.refund(key);
                            }
                        });
                    }

                    return next();
                })
                .catch((err) => {
                    // A broken store must never take the API down: fail open.
                    limiter.logger.error(`RateLimit :: store error, allowing request :: ${err.message}`);
                    return next();
                });
        };
    },

    /** Global limiter for everything under `path` (call before body parsing and sessions). */
    attach(app, path = "/fear/api") {
        const skip = (req) => GLOBAL_SKIP_PATHS.includes(req.originalUrl.split("?")[0]);
        app.use(path, this.use("global", { skip }));
        this.logger.info(`Rate limiter attached :: ${path} :: ${this.presets.global.max} per ${this.presets.global.windowMs / 1000}s`);
        return this;
    },

    reset(key) {
        return this.store.reset(key);
    },

    shutdown() {
        return this.store.shutdown();
    },
};

RateLimiter.KEYS = KEYS;
RateLimiter.PRESETS = PRESETS;

module.exports = RateLimiter;