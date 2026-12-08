// login: full-page sign-in gate. Shown whenever there is no admin session, hides the
// app (inert) behind it, and releases it when session:changed reports a signed-in admin.
// Auth itself lives in the api module: api:login / api:logout / api:init.
import { esc } from '../lib/format.js';
import { icon } from '../lib/icons.js';

const $ = window.jQuery;

export default function register(FEAR) {
    FEAR.create('login', (sb) => {
        let busy = false;
        let settled = false; // first session:changed received

        const html = () => `
      <div class="login hidden" data-login role="dialog" aria-modal="true" aria-labelledby="login-title">
        <form class="login-card" data-login-page autocomplete="on" novalidate>
          <div class="login-brand"><span class="brand-mark">F</span><span><b>FEAR</b><small>agent console</small></span></div>
          <h1 id="login-title">${icon('shield')} Sign in</h1>
          <p class="muted login-sub" data-login-sub>Checking session…</p>
          <label class="field"><span>Email</span><input name="email" type="email" autocomplete="username" required></label>
          <label class="field"><span>Password</span><input name="password" type="password" autocomplete="current-password" required></label>
          <p class="form-error" role="alert" aria-live="polite" data-login-error></p>
          <button type="submit" class="btn btn-primary login-submit">${icon('log-in')} <span>Sign in</span></button>
          <p class="login-foot muted">Administrator accounts only.</p>
        </form>
      </div>`;

        const setBusy = (on) => {
            busy = on;
            const $p = $('[data-login-page]');
            //$p.find('input, button').prop('disabled', on);
            $p.find('.login-submit span').text(on ? 'Signing in…' : 'Sign in');
        };

        const showError = (text) => {
            $('[data-login-error]').text(text || '');
            $('[data-login-page]').toggleClass('is-error', !!text);
        };

        const lock = () => {
            $('#app').attr('inert', '').attr('aria-hidden', 'true');
            $('[data-login]').removeClass('hidden');
            $('[data-login-sub]').text(settled ? 'The agent API requires an admin account.' : 'Checking session…');
            //$('[data-login-page] input').prop('disabled', !settled);
            if (settled) $('[data-login-page] [name=email]').trigger('focus');
        };

        const unlock = () => {
            $('[data-login]').addClass('hidden');
            $('#app').removeAttr('inert').removeAttr('aria-hidden');
            $('[data-login-page] [name=password]').val('');
            showError('');
        };

        const apply = (s) => {
            settled = true;
            const admin = s && s.user && s.user.role === 'admin';
            admin ? unlock() : lock();
        };

        const submit = async (e) => {
            e.preventDefault();
            if (busy) return;

            const $f = $(e.currentTarget);
            const email = String($f.find('[name=email]').val()).trim();
            const password = String($f.find('[name=password]').val());
            if (!email || !password) return showError('Enter your email and password.');

            showError('');
            setBusy(true);
            try {
                const res = await sb.fire('api:login', { email, password });

                if (!res || !res.ok) {
                    showError((res && res.message) || 'Sign in failed. Try again.');
                } else if (!res.user || res.user.role !== 'admin') {
                    // a valid non-admin account would just hit 403s on every agent route
                    await sb.fire('api:logout');
                    showError('Admin access required.');
                } else {
                    sb.emit('toast', { type: 'ok', text: `Signed in as ${res.user.email}` });
                    // unlock happens via session:changed so there is one source of truth
                }
            } catch (err) {
                showError('Could not reach the server.');
            } finally {
                setBusy(false);
                $f.find('[name=password]').val('');
            }
        };

        return {
            load() {
                $('body').append(html());

                // Keep focus inside the gate while it is open.
                $(document).on('keydown.login', (e) => {
                    if (e.key !== 'Tab' || $('[data-login]').hasClass('hidden')) return;
                    //const $f = $('[data-login-page]').find('input:not(:disabled), button:not(:disabled)');
                    if (!$f.length) return;
                    const first = $f[0], last = $f[$f.length - 1];
                    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
                    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
                });
                $(document).on('submit.login', '[data-login-page]', submit);

                sb.add('session:changed', apply);

                lock(); // closed until the api module reports a session
                // If api:init already ran before this module loaded we would never hear about it.
                return Promise.resolve(sb.fire('api:init')).catch(() => { });
            },

            unload() {
                $(document).off('.login');
                $('[data-login]').remove();
                $('#app').removeAttr('inert').removeAttr('aria-hidden');
            },
        };
    });
}