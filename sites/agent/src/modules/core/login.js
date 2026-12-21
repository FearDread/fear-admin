// login: full-page sign-in gate. Shown whenever there is no admin session, hides the
// app (inert) behind it, and releases it when session:changed reports a signed-in admin.
// Auth itself lives in the api module: api:login / api:logout / api:init.
// Markup follows the index-D1DfO-qg.css template (.card, .bg-grid, brand mark shared with the shell).
import { icon } from '../../lib/icons.js';

const $ = window.jQuery;

export default function register(FEAR) {
    FEAR.create('login', (sb) => {
        let busy = false;
        let settled = false;   // the api module has told us whether a session exists
        let lastFocus = null;  // element focused before the gate closed over it
        let notice = '';       // message that should survive lock() (e.g. non-admin account)

        const html = () => `
      <div class="login hidden" data-login role="dialog" aria-modal="true" aria-labelledby="login-title" aria-describedby="login-sub">
        <div class="bg-grid" aria-hidden="true"></div>
        <form class="login-card card" data-login-page autocomplete="on" novalidate>
          <div class="login-brand"><span class="brand-mark" aria-hidden="true">F</span><span class="brand-text"><b>FEAR</b><small>Agent console</small></span></div>
          <h1 id="login-title">${icon('shield')} Sign in</h1>
          <p class="muted login-sub" id="login-sub" data-login-sub>Checking session…</p>
          <label class="field"><span>Email</span><input name="email" type="email" autocomplete="username" required></label>
          <label class="field"><span>Password</span><input name="password" type="password" autocomplete="current-password" required></label>
          <p class="form-error" role="alert" aria-live="polite" data-login-error></p>
          <button type="submit" class="btn btn-primary login-submit">${icon('log-in')} <span>Sign in</span></button>
          <p class="login-foot">Administrator accounts only.</p>
        </form>
      </div>`;

        const $page = () => $('[data-login-page]');

        // Fields stay disabled until the first session answer, so nobody can submit before api:init has finished.
        const syncFields = () => {
            $page().find('input').prop('disabled', !settled);
            $page().find('.login-submit').prop('disabled', !settled || busy);
            $page().attr('aria-busy', busy ? 'true' : 'false');
        };

        const setBusy = (on) => {
            busy = on;
            $page().find('.login-submit span').text(on ? 'Signing in…' : 'Sign in');
            syncFields();
        };

        const showError = (text) => {
            const $p = $page();
            $('[data-login-error]').text(text || '');
            $p.removeClass('is-error');
            if (text) {
                void $p[0].offsetWidth; // restart the shake so repeated failures animate every time
                $p.addClass('is-error');
            }
        };

        const lock = () => {
            const wasHidden = $('[data-login]').hasClass('hidden');
            if (wasHidden) lastFocus = document.activeElement;
            $('#app').attr('inert', '').attr('aria-hidden', 'true');
            $('[data-login]').removeClass('hidden');
            $('[data-login-sub]').text(settled ? 'The agent API needs an admin account.' : 'Checking session…');
            syncFields();
            if (notice) showError(notice);
            // focus once when the gate opens or the session first settles, not on every session:changed
            if (settled && (wasHidden || !$page().find(':focus').length)) $page().find('[name=email]').trigger('focus');
        };

        const unlock = () => {
            notice = '';
            $('[data-login]').addClass('hidden');
            $('#app').removeAttr('inert').removeAttr('aria-hidden');
            $page().find('[name=password]').val('');
            showError('');
            if (lastFocus && document.contains(lastFocus) && lastFocus.focus) lastFocus.focus();
            lastFocus = null;
        };

        const apply = (s) => {
            settled = true;
            const user = s && s.user;
            if (user && user.role === 'admin') return unlock();
            // signed in, but not as an admin: say why the gate is still closed
            if (user && !notice) notice = 'Admin access required.';
            if (!user) notice = '';
            lock();
        };

        const submit = async (e) => {
            e.preventDefault();
            if (busy || !settled) return;

            const $f = $(e.currentTarget);
            const email = String($f.find('[name=email]').val()).trim();
            const password = String($f.find('[name=password]').val());
            if (!email || !password) return showError('Enter your email and password.');

            showError('');
            notice = '';
            setBusy(true);
            let ok = false;
            try {
                const res = await sb.fire('api:login', { email, password });

                if (!res || !res.ok) {
                    showError((res && res.message) || 'Sign in failed. Try again.');
                } else if (!res.user || res.user.role !== 'admin') {
                    // a valid non-admin account would just hit 403s on every agent route
                    notice = 'Admin access required.';
                    await sb.fire('api:logout');
                    showError(notice);
                } else {
                    ok = true;
                    sb.emit('toast', { type: 'ok', text: `Signed in as ${res.user.email}` });
                    // unlock happens via session:changed so there is one source of truth
                }
            } catch (err) {
                showError('Could not reach the server.');
            } finally {
                setBusy(false);
                $f.find('[name=password]').val('');
                if (!ok) $f.find('[name=password]').trigger('focus');
            }
        };

        // Keep Tab / Shift+Tab inside the gate while it is open.
        const trapTab = (e) => {
            if (e.key !== 'Tab' || $('[data-login]').hasClass('hidden')) return;
            const $f = $page().find('input:not(:disabled), button:not(:disabled)');
            if (!$f.length) return e.preventDefault();
            const first = $f[0], last = $f[$f.length - 1];
            const active = document.activeElement;
            if (!$page()[0].contains(active)) { e.preventDefault(); first.focus(); }
            else if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
        };

        return {
            load() {
                $('body').append(html());
                $(document).on('keydown.login', trapTab);
                $(document).on('submit.login', '[data-login-page]', submit);

                sb.add('session:changed', apply);

                lock(); // closed until the api module reports a session
                // If api:init already ran before this module loaded we would never hear about it,
                // so ask again, and never leave the form disabled if no session event follows.
                return Promise.resolve(sb.fire('api:init'))
                    .then(() => { if (!settled) apply(null); })
                    .catch(() => { if (!settled) { apply(null); showError('Could not reach the server.'); } });
            },

            unload() {
                $(document).off('.login');
                $('[data-login]').remove();
                $('#app').removeAttr('inert').removeAttr('aria-hidden');
            },
        };
    });
}