const Auth = require("../controllers/auth");
const Password = require('../controllers/auth/password');
const GA = require('../libs/google');

module.exports = (fear) => {
    const router = fear.createRouter();
    const handler = fear.getHandler();
    const validator = fear.getValidator();
    const limit = fear.getRateLimiter();
    const authorized = Auth.isAuthorized;
    const { withoutToken } = fear.getVchatAuth();

    router.post('/login', limit.use('auth'), withoutToken, handler.async(Auth.login));
    router.post("/logout", limit.use('auth'), handler.async(Auth.logout));
    router.post("/register", limit.use('auth'), handler.async(Auth.register));
    router.post('/google', limit.use('auth'), handler.async(Auth.googleAuth));
    router.get('/session', limit.use('auth'), handler.async(Auth.session));

    // Protected — all of these read req.user, so isAuthorized must run first.
    router.get("/me", authorized, handler.async(Auth.getCurrentUser));
    router.put("/refresh-token", authorized, handler.async(Auth.refreshToken));
    router.put("/profile", authorized, handler.async(Auth.updateProfile));
    router.put("/update-preferences", authorized, handler.async(Auth.updatePreferences));

    router.post('/google/link', authorized, handler.async(Auth.linkGoogleAccount));
    router.delete('/google/unlink', authorized, handler.async(Auth.unlinkGoogleAccount));
    router.get('/google/url', handler.async(GA.auth));
    router.get('/google/callback', handler.async(GA.callback));

    /* Auth password recovery routes */
    router.post('/forgot-password', limit.use('email'), handler.async(Password.forgotPasswordToken));
    router.get('/verify-reset-token/:token', limit.use('email'), handler.async(Password.verifyResetToken));
    router.post('/reset-password/:token', limit.use('email'), handler.async(Password.resetPassword));
    router.put('/update-password', authorized, handler.async(Password.updatePassword));

    return router;
}