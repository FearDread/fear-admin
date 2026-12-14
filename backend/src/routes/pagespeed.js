const pagespeed = require("../libs/pagespeed");
const Auth = require("../controllers/auth");
const request = require("../controllers/request");

module.exports = (fear) => {
    const router = fear.createRouter();
    const handler = fear.getHandler();
    const limit = fear.getRateLimiter();
    const joi = fear.getValidator();

    router.use(Auth.isAuthorized);

    const quota = limit.use({
        windowMs: 60 * 60 * 1000,
        max: 20,
        key: "user",
        message: "Audit limit reached. Try again later.",
    });

    // PageSpeedError carries its own status; anything else falls through to the global error handler.
    const guard = (fn) => handler.async((req, res) =>
        Promise.resolve(fn(req, res)).catch((err) => {
            if (err instanceof pagespeed.PageSpeedError) return request.fail(res, err.status, err.message);
            throw err;
        })
    );

    // GET /status
    router.get("/status", (req, res) =>
        request.ok(res, { configured: pagespeed.isConfigured(), categories: pagespeed.CATEGORIES, strategies: pagespeed.STRATEGIES })
    );

    // POST /audit   { url, strategy?: "mobile"|"desktop", categories?: [...], locale?, full?: boolean }
    router.post("/run", joi.validate(joi.schemas.pageSpeedRun), quota, guard((req, res) => {
        const { url, strategy, categories, locale, full } = req.body || {};

        return pagespeed
            .run(url, { strategy, categories, locale, full: full === true })
            .then((result) => request.ok(res, result));
    }));

    // POST /compare   { url, categories?, locale? }   mobile + desktop (counts as one request against the limit)
    router.post("/compare", joi.validate(joi.schemas.pageSpeedCompare), quota, guard((req, res) => {
        const { url, categories, locale } = req.body || {};

        return pagespeed
            .compare(url, { categories, locale })
            .then((result) => request.ok(res, result));
    }));

    return router;
};