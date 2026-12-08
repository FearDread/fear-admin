'use strict';

/**
 * FEAR gate :: puts a login page in front of the agent SPA.
 *
 *   /agent-login   public login page (login.html)
 *   /agent/*       the agent SPA, served only to a signed-in admin
 *
 * Identity is the same jwt cookie the rest of the API uses (set by POST /fear/api/auth/login),
 * so there is no second session to keep in sync. The API (/fear/api/agent) is still admin-only on
 * its own; this gate keeps the SPA shell itself from being handed to anyone else.
 *
 * Usage (server.js, after initialize() and BEFORE fear.ssr.attach / startServer):
 *
 *   require('./src/libs/gate').attach(fear);
 *
 * Options: { mount, loginPath, spaDir, loginFile }
 */

const path = require('path');
const fs = require('fs');
const express = require('express');
const TokenService = require('../../controllers/auth/token');
const User = require('../../models/user');

const DEFAULTS = {
    mount: '/agent',
    loginPath: '/agent-login',
    spaDir: path.join(__dirname, '../../public/agent'),
    loginFile: path.join(__dirname, '../../public/agent-login/index.html'),
};

/** Resolves to the admin user behind the jwt cookie, or null. Never throws. */
const adminFromRequest = (req) => {
    const token = req.cookies && req.cookies.jwt;
    if (!token) return Promise.resolve(null);

    let claims;
    try {
        claims = TokenService.verifyToken(token);
    } catch (err) {
        return Promise.resolve(null);
    }

    return User.findById(claims.id)
        .then((user) => {
            if (!user || user.status !== 'active' || user.role !== 'admin') return null;

            // A password change/reset kills sessions issued before it (same rule as Auth.isAuthorized).
            const changed = user.passwordChangedAt;
            if (changed && claims.iat * 1000 < new Date(changed).getTime()) return null;

            return user;
        })
        .catch(() => null);
};

/** Only same-site paths under the mount. Anything else falls back to the SPA root. */
const safeNext = (value, mount) => {
    const root = `${mount}/`;
    if (typeof value !== 'string') return root;
    if (value.startsWith('//') || value.includes('\\') || /[\r\n]/.test(value)) return root;
    if (value === mount || value.startsWith(`${mount}/`) || value.startsWith(`${mount}?`)) return value;
    return root;
};

const noStore = (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
};

exports.adminFromRequest = adminFromRequest;
exports.safeNext = safeNext;

exports.attach = (fear, options = {}) => {
    const o = { ...DEFAULTS, ...options };
    const app = fear.getApp();
    const logger = fear.getLogger();

    //if (!fs.existsSync(o.loginFile)) logger.warn(`FEAR gate :: login page not found at ${o.loginFile}`);
    if (!fs.existsSync(o.spaDir)) logger.warn(`FEAR gate :: agent SPA directory not found at ${o.spaDir}`);

    // Login page. A visitor who is already a signed-in admin skips straight to where they were going.
    app.get(o.loginPath, noStore, (req, res) =>
        adminFromRequest(req).then((user) => {
            if (user) return res.redirect(safeNext(req.query.next, o.mount));
           // return res.sendFile(o.loginFile);
        })
    );

    const guard = (req, res, next) =>
        adminFromRequest(req).then((user) => {
            if (user) {
                req.user = user;
                return next();
            }

            const wantsPage = (req.method === 'GET' || req.method === 'HEAD') && req.accepts('html');
            if (wantsPage) {
                return res.redirect(`${o.loginPath}?next=${encodeURIComponent(req.originalUrl)}`);
            }
            return res.status(401).json({ success: false, message: 'Admin sign-in required' });
        });

    app.use(
        o.mount,
        noStore,
        guard,
        express.static(o.spaDir, { index: 'index.html', fallthrough: true })
    );

    logger.info(`FEAR gate :: ${o.mount} protected :: login at ${o.loginPath}`);
};