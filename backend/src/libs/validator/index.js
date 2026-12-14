/**
 * libs/validator/index.js  (Joi)
 *
 *   npm install joi
 *
 * Usage in a route file:
 *   const validator = fear.getValidator();
 *   router.post("/run", validator.validate(validator.schemas.pagespeedRun), handler.async(PageSpeed.run));
 *   router.get("/all", validator.validate(validator.schemas.pagination, "query"), ...);
 *   router.get("/:id", validator.validate(validator.schemas.mongoIdParam, "params"), ...);
 *
 * Or call a validator directly (returns Joi's { error, value }):
 *   const { error, value } = validator.validateBodyRun(req);
 */

const Joi = require('joi');

// ───────────────────────────── shared options & helpers ─────────────────────────────

const JOI_OPTIONS = {
    abortEarly: false,     // report every problem, not just the first
    stripUnknown: true,    // drop fields the schema doesn't know about
    convert: true          // "5" -> 5, "true" -> true for query strings
};

const MIN_PASSWORD_LENGTH = 8; // matches models/user.js and controllers/auth/password.js

const objectId = () => Joi.string().hex().length(24);
const email = () => Joi.string().trim().lowercase().email({ tlds: { allow: false } });
const httpUrl = () => Joi.string().uri({ scheme: ['http', 'https'] });
const room = () => Joi.string().pattern(/^[\w-]{1,64}$/);
const password = (min = MIN_PASSWORD_LENGTH) => Joi.string().min(min).max(128);

/** { field: ["msg", ...] } — same shape the CRUD / request envelope uses for `errors`. */
const formatErrors = (error) =>
    error.details.reduce((acc, d) => {
        const field = d.path.join('.') || 'value';
        (acc[field] = acc[field] || []).push(d.message.replace(/"/g, ''));
        return acc;
    }, {});

const firstMessage = (error) => error.details[0].message.replace(/"/g, '');

// ───────────────────────────── schemas ─────────────────────────────

const schemas = {
    // ----- generic -----
    mongoIdParam: Joi.object({ id: objectId().required() }),
    pagination: Joi.object({
        page: Joi.number().integer().min(1).default(1),
        limit: Joi.number().integer().min(1).max(100).default(10),
        items: Joi.number().integer().min(1).max(100),
        sort: Joi.string().max(100),
        order: Joi.string().valid('asc', 'desc'),
        populate: Joi.string().valid('true', 'false')
    }),

    // ----- auth -----
    login: Joi.object({
        email: email().required(),
        password: Joi.string().required()
    }),
    register: Joi.object({
        email: email().required(),
        password: password().required(),
        firstName: Joi.string().trim().max(50).allow(''),
        lastName: Joi.string().trim().max(50).allow(''),
        displayName: Joi.string().trim().max(100).allow(''),
        phoneNumber: Joi.string().trim().max(30).allow(''),
        dateOfBirth: Joi.date().iso().max('now')
    }).or('displayName', 'firstName'),
    googleAuth: Joi.object({ credential: Joi.string().required() }),
    updateProfile: Joi.object({
        firstName: Joi.string().trim().max(50),
        lastName: Joi.string().trim().max(50),
        displayName: Joi.string().trim().max(100).allow(''),
        phoneNumber: Joi.string().trim().max(30).allow(''),
        phone: Joi.string().trim().max(30).allow(''),
        bio: Joi.string().max(500).allow(''),
        dateOfBirth: Joi.date().iso().max('now'),
        website: Joi.string().uri({ scheme: ['http', 'https'] }).max(200).allow(''),
        location: Joi.object({
            city: Joi.string().trim().max(100).allow(''),
            state: Joi.string().trim().max(100).allow('')
        }),
        avatar: Joi.string().allow(null, '')
    }),
    updatePreferences: Joi.object({
        language: Joi.string().max(10),
        timezone: Joi.string().max(60),
        theme: Joi.string().valid('light', 'dark', 'auto'),
        notifications: Joi.object({
            email: Joi.boolean(),
            push: Joi.boolean(),
            sms: Joi.boolean()
        })
    }),
    forgotPassword: Joi.object({ email: email().required() }),
    resetPassword: Joi.object({ password: password().required() }),
    resetTokenParam: Joi.object({ token: Joi.string().hex().min(32).max(128).required() }),
    updatePassword: Joi.object({
        currentPassword: Joi.string().required(),
        newPassword: password().invalid(Joi.ref('currentPassword')).required()
            .messages({ 'any.invalid': 'New password must be different from the current password' })
    }),

    // ----- cart -----
    cartAddItem: Joi.object({
        productId: objectId().required(),
        quantity: Joi.number().integer().min(1).max(99).default(1),
        variant: Joi.string().trim().max(100).allow(null, '')
    }),
    cartUpdateItem: Joi.object({
        quantity: Joi.number().integer().min(1).max(99),
        newQuantity: Joi.number().integer().min(1).max(99)
    }).or('quantity', 'newQuantity'),
    cartItemParam: Joi.object({
        itemId: objectId(),
        cartItemId: objectId(),
        id: objectId()
    }).or('itemId', 'cartItemId', 'id'),
    couponApply: Joi.object({ code: Joi.string().trim().uppercase().max(50).required() }),
    shippingEstimate: Joi.object({
        postalCode: Joi.string().trim().max(20).required(),
        country: Joi.string().trim().max(60).default('United States')
    }),

    // ----- wishlist -----
    wishlistAdd: Joi.object({ productId: objectId().required() }),

    // ----- reviews -----
    reviewAdd: Joi.object({
        productId: objectId(),
        username: Joi.string().trim().min(1).max(60).required(),
        email: email().allow('', null),
        rating: Joi.number().integer().min(1).max(5).required(),
        comment: Joi.string().trim().min(1).max(2000).required()
    }),
    reviewRating: Joi.object({
        prodId: objectId().required(),
        star: Joi.number().min(1).max(5).required(),
        comment: Joi.string().trim().max(2000).allow('').default('')
    }),
    reviewQuery: Joi.object({
        page: Joi.number().integer().min(1).default(1),
        limit: Joi.number().integer().min(1).max(100).default(10),
        sortBy: Joi.string().valid('newest', 'oldest', 'highest', 'lowest').default('newest')
    }),

    // ----- products -----
    productSearch: Joi.object({
        keyword: Joi.string().trim().max(100),
        category: Joi.string().trim().max(100),
        brand: Joi.alternatives().try(Joi.string().max(100), Joi.array().items(Joi.string().max(100))),
        minPrice: Joi.number().min(0),
        maxPrice: Joi.number().min(0).greater(Joi.ref('minPrice')),
        rating: Joi.number().min(0).max(5),
        sortBy: Joi.string().valid('popularity', 'newest', 'price-low', 'price-high', 'rating').default('popularity'),
        page: Joi.number().integer().min(1).default(1),
        limit: Joi.number().integer().min(1).max(50).default(24)
    }),
    trending: Joi.object({
        limit: Joi.number().integer().min(1).max(50).default(8),
        sortBy: Joi.string().valid('latest', 'rating', 'popular').default('latest')
    }),

    // ----- mail (field names are the ones controllers read: $email, $message, $name) -----
    mailContact: Joi.object({
        $email: email().required(),
        $name: Joi.string().trim().max(100).allow(''),
        $message: Joi.string().trim().min(10).max(5000).required()
    }),
    mailSubscribe: Joi.object({
        $email: email().required(),
        $subject: Joi.string().trim().max(200)
    }).unknown(true), // promo template reads extra fields (heading, intro, products, ctaUrl)
    mailWelcome: Joi.object({
        $email: email().required(),
        data: Joi.object().unknown(true)
    }),

    // ----- vchat -----
    vchatRoomParam: Joi.object({ room: room().required() }),
    vchatInvite: Joi.object({
        email: email().required(),
        room: room().required(),
        message: Joi.string().trim().max(500).allow(''),
        scheduledFor: Joi.string().trim().max(100).allow(''),
        roomName: Joi.string().trim().max(80).allow('')
    }),
    vchatWelcome: Joi.object({
        email: email(),
        firstName: Joi.string().trim().max(50)
    }),

    // ----- agent -----
    agentExecute: Joi.object({
        command: Joi.string().trim().pattern(/^[a-z0-9-]{1,60}$/i).required(),
        args: Joi.alternatives().try(
            Joi.string().max(2000),
            Joi.number(),
            Joi.array().items(Joi.string().max(2000), Joi.number()).max(8)
        )
    }),
    agentBatch: Joi.object({
        commands: Joi.array().items(Joi.object({
            command: Joi.string().trim().pattern(/^[a-z0-9-]{1,60}$/i).required(),
            args: Joi.alternatives().try(
                Joi.string().max(2000),
                Joi.number(),
                Joi.array().items(Joi.string().max(2000), Joi.number()).max(8)
            )
        })).min(1).max(10).required()
    }),
    agentChat: Joi.object({ message: Joi.string().trim().min(1).max(2000).required() }),
    agentProvider: Joi.object({
        provider: Joi.string().valid('anthropic', 'claude', 'openai', 'gpt', 'google', 'gemini', 'ollama').required()
    }),
    agentService: Joi.object({ service: Joi.string().pattern(/^[a-z0-9-]{1,32}$/).required() }),
    agentCveSearch: Joi.object({ query: Joi.string().trim().min(1).max(100).required() }),
    agentCryptoConvert: Joi.object({
        amount: Joi.number().positive().required(),
        from: Joi.string().alphanum().min(2).max(10).required(),
        to: Joi.string().alphanum().min(2).max(10).required()
    }),
    agentSiteAudit: Joi.object({ site: Joi.string().trim().max(253).required() }),
    nginxMonitorStart: Joi.object({ interval: Joi.number().integer().min(30).max(86400) }),
    nginxCheckAll: Joi.object({ local: Joi.boolean() }),
    domainParam: Joi.object({
        domain: Joi.string().pattern(/^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i).required()
    }),

    // ----- payments -----
    stripeIntent: Joi.object({
        amount: Joi.number().integer().min(50).required(),            // cents
        currency: Joi.string().length(3).lowercase().default('usd'),
        orderId: objectId(),
        metadata: Joi.object().pattern(Joi.string().max(40), Joi.alternatives(Joi.string(), Joi.number(), Joi.boolean())).max(20),
        receiptEmail: email(),
        description: Joi.string().max(300)
    }),
    stripeIntentUpdate: Joi.object({
        amount: Joi.number().integer().min(50),
        metadata: Joi.object().pattern(Joi.string().max(40), Joi.alternatives(Joi.string(), Joi.number(), Joi.boolean())).max(20)
    }).min(1),
    stripeIdParam: Joi.object({ id: Joi.string().pattern(/^pi_[A-Za-z0-9_]+$/).required() }),
    stripeRefund: Joi.object({
        paymentIntentId: Joi.string().pattern(/^pi_[A-Za-z0-9_]+$/).required(),
        amount: Joi.number().integer().min(1),
        reason: Joi.string().valid('duplicate', 'fraudulent', 'requested_by_customer')
    }),
    paypalOrder: Joi.object({
        amount: Joi.number().positive().precision(2).required(),      // dollars
        currency: Joi.string().length(3).uppercase(),
        orderId: Joi.string().max(127),
        description: Joi.string().max(127)
    }),
    paypalCapture: Joi.object({
        orderId: Joi.string().pattern(/^[A-Za-z0-9_-]{8,64}$/),
        orderID: Joi.string().pattern(/^[A-Za-z0-9_-]{8,64}$/)
    }).or('orderId', 'orderID'),

    // ----- addresses -----
    address: Joi.object({
        type: Joi.string().valid('home', 'work', 'billing', 'shipping', 'other'),
        isDefault: Joi.boolean(),
        name: Joi.string().trim().max(50),
        line1: Joi.string().trim().max(200).required(),
        line2: Joi.string().trim().max(200).allow(''),
        city: Joi.string().trim().max(100).required(),
        state: Joi.string().trim().max(100).required(),
        zipCode: Joi.string().trim().max(20).required(),
        country: Joi.string().trim().length(2).uppercase().default('US'),
        phoneNumber: Joi.string().trim().max(30).allow(''),
        deliveryInstructions: Joi.string().trim().max(500).allow('')
    }),

    // ----- orders -----
    orderStatusUpdate: Joi.object({
        status: Joi.string().valid(
            'pending', 'confirmed', 'processing', 'shipped', 'out_for_delivery',
            'delivered', 'cancelled', 'returned', 'refunded'
        ).required(),
        note: Joi.string().max(500).allow('')
    }),

    // ----- PageSpeed -----
    pagespeedRun: Joi.object({
        url: httpUrl().required(),
        strategy: Joi.string().valid('mobile', 'desktop').optional(),
        categories: Joi.array().items(Joi.string()).optional(),
        locale: Joi.string().optional(),
        full: Joi.boolean().optional()
    }),
    pagespeedCompare: Joi.object({
        url: httpUrl().required(),
        categories: Joi.array().items(Joi.string()).optional(),
        locale: Joi.string().optional()
    })
};

// ───────────────────────────── middleware ─────────────────────────────

/**
 * validate(schema, source = "body") -> Express middleware
 * source: "body" | "query" | "params" | "headers"
 * On success the converted/stripped value replaces req[source]; on failure -> 400 envelope.
 */
const validate = (schema, source = 'body', options = {}) => (req, res, next) => {
    const { error, value } = schema.validate(req[source] || {}, { ...JOI_OPTIONS, ...options });

    if (error) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: formatErrors(error),
            errorCount: error.details.length
        });
    }

    try {
        req[source] = value;
    } catch (e) {
        // req.query is a read-only getter on Express 5: expose the clean copy instead
        req.validated = { ...(req.validated || {}), [source]: value };
    }
    return next();
};

/** Runs several sources at once: validateAll({ params: schemas.mongoIdParam, body: schemas.address }) */
const validateAll = (map, options = {}) => {
    const chain = Object.entries(map).map(([source, schema]) => validate(schema, source, options));
    return (req, res, next) => {
        // run sequentially; stop at the first source that fails (that middleware has already responded)
        const run = (idx) => {
            if (idx >= chain.length) return next();
            chain[idx](req, res, (err) => (err ? next(err) : run(idx + 1)));
        };
        run(0);
    };
};

// ───────────────────────────── PageSpeed helpers ─────────────────────────────

const validateBodyRun = (req) => {
    const schema = Joi.object({
        url: Joi.string().uri({ scheme: ['http', 'https'] }).required(),
        strategy: Joi.string().valid('mobile', 'desktop').optional(),
        categories: Joi.array().items(Joi.string()).optional(),
        locale: Joi.string().optional(),
        full: Joi.boolean().optional()
    });
    return schema.validate(req.body);
};

const validateBodyCompare = (req) => {
    const schema = Joi.object({
        url: Joi.string().uri({ scheme: ['http', 'https'] }).required(),
        categories: Joi.array().items(Joi.string()).optional(),
        locale: Joi.string().optional()
    });
    return schema.validate(req.body);
};

// ───────────────────────────── input helpers (legacy shape) ─────────────────────────────
// controllers/auth uses these and expects { isValid, message, name? }.

const toResult = (error, extra = {}) =>
    error ? { isValid: false, message: firstMessage(error) } : { isValid: true, ...extra };

const input = {
    email: (value) => !Joi.string().email({ tlds: { allow: false } }).required().validate(value).error,

    password: (value) => {
        if (!value) return { isValid: false, message: 'Password is required' };
        const { error } = password().validate(value);
        return error
            ? { isValid: false, message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long` }
            : { isValid: true };
    },

    login: (data = {}) => {
        if (!data.email || !data.password) return { isValid: false, message: 'Email and password are required' };
        if (!input.email(data.email)) return { isValid: false, message: 'Please provide a valid email address' };
        return { isValid: true };
    },

    register: (data = {}) => {
        const { email: mail, password: pass, firstName, lastName, displayName } = data;

        if (!mail) return { isValid: false, message: 'Email is required' };
        if (!input.email(mail)) return { isValid: false, message: 'Please provide a valid email address' };

        const passwordResult = input.password(pass);
        if (!passwordResult.isValid) return passwordResult;

        const fullName = displayName || [firstName, lastName].filter(Boolean).join(' ').trim();
        if (!fullName) return { isValid: false, message: 'Name is required' };

        return { isValid: true, name: fullName };
    }
};

// ───────────────────────────── builders ─────────────────────────────

/** validator.builder({ field: Joi.string() }) -> Joi object schema (replaces express-validator's checkSchema). */
const buildValidation = (keys) => Joi.object(keys);

/**
 * Legacy hook: several route files still list `validator.request` as middleware after
 * express-validator chains. With Joi there is nothing to collect, so it just passes through.
 * Prefer validate(schema) on those routes.
 */
const request = (req, res, next) => next();

/**
 * factory({ detailed, firstOnly, location }) -> validate(schema, source) with the old option names.
 *   firstOnly: respond with only the first message instead of the full error map
 */
const factory = (options = {}) => {
    const { detailed = true, firstOnly = false, location = true } = options;

    return (schema, source = 'body') => (req, res, next) => {
        const { error, value } = schema.validate(req[source] || {}, JOI_OPTIONS);
        if (!error) {
            try { req[source] = value; } catch (e) { req.validated = { ...(req.validated || {}), [source]: value }; }
            return next();
        }

        if (firstOnly) {
            const d = error.details[0];
            const message = location ? `${d.path.join('.')}: ${d.message.replace(/"/g, '')}` : firstMessage(error);
            return res.status(400).json({ success: false, message });
        }

        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: detailed
                ? error.details.reduce((acc, d) => {
                    const field = d.path.join('.') || 'value';
                    (acc[field] = acc[field] || []).push({ message: d.message.replace(/"/g, ''), location: source });
                    return acc;
                }, {})
                : formatErrors(error)
        });
    };
};

// ───────────────────────────── exports ─────────────────────────────

module.exports = {
    Joi,
    input,
    schemas,
    request,
    validate,
    validateAll,
    factory,
    builder: buildValidation,
    options: JOI_OPTIONS,

    // PageSpeed
    validateBodyRun,
    validateBodyCompare,
    validateRun: validate(schemas.pagespeedRun),
    validateCompare: validate(schemas.pagespeedCompare),

    // Ready-made middleware for common routes
    mw: {
        login: validate(schemas.login),
        register: validate(schemas.register),
        googleAuth: validate(schemas.googleAuth),
        updateProfile: validate(schemas.updateProfile),
        updatePreferences: validate(schemas.updatePreferences),
        forgotPassword: validate(schemas.forgotPassword),
        resetPassword: validateAll({ params: schemas.resetTokenParam, body: schemas.resetPassword }),
        updatePassword: validate(schemas.updatePassword),
        mongoId: validate(schemas.mongoIdParam, 'params'),
        pagination: validate(schemas.pagination, 'query'),
        cartAddItem: validate(schemas.cartAddItem),
        cartUpdateItem: validateAll({ params: schemas.cartItemParam, body: schemas.cartUpdateItem }),
        cartRemoveItem: validate(schemas.cartItemParam, 'params'),
        couponApply: validate(schemas.couponApply),
        shippingEstimate: validate(schemas.shippingEstimate, 'query'),
        wishlistAdd: validate(schemas.wishlistAdd),
        reviewAdd: validate(schemas.reviewAdd),
        reviewQuery: validate(schemas.reviewQuery, 'query'),
        productSearch: validate(schemas.productSearch, 'query'),
        trending: validate(schemas.trending, 'query'),
        mailContact: validate(schemas.mailContact),
        mailSubscribe: validate(schemas.mailSubscribe),
        mailWelcome: validate(schemas.mailWelcome),
        vchatRoom: validate(schemas.vchatRoomParam, 'params'),
        vchatInvite: validate(schemas.vchatInvite),
        agentExecute: validate(schemas.agentExecute),
        agentBatch: validate(schemas.agentBatch),
        stripeIntent: validate(schemas.stripeIntent),
        stripeIntentUpdate: validateAll({ params: schemas.stripeIdParam, body: schemas.stripeIntentUpdate }),
        stripeRefund: validate(schemas.stripeRefund),
        paypalOrder: validate(schemas.paypalOrder),
        paypalCapture: validate(schemas.paypalCapture),
        address: validate(schemas.address),
        orderStatus: validate(schemas.orderStatusUpdate),
        domain: validate(schemas.domainParam, 'params')
    }
};