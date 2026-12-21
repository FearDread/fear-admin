// loading: GUI module for an animated spinner over the app.
//   in: loading:show { id, text? }   loading:hide { id }
// Each caller uses its own id; the spinner stays up until every id has been hidden.

const STYLE_ID = 'ld-styles';
const DELAY = 150;   // work faster than this never flashes a spinner
const MIN_SHOW = 300; // once visible, stay long enough to be read

const STYLES = `
  .ld { position: fixed; inset: 0; z-index: 60; display: grid; place-content: center; justify-items: center; gap: 12px; pointer-events: none; }
  .ld[hidden] { display: none; }
  .ld-ring { width: 56px; height: 56px; position: relative; }
  .ld-ring::before, .ld-ring::after { content: ""; position: absolute; border-radius: 50%; border: 3px solid transparent; }
  .ld-ring::before { inset: 0; border-top-color: var(--color-primary); border-right-color: var(--color-primary); animation: ld-spin 900ms linear infinite; }
  .ld-ring::after { inset: 9px; border-bottom-color: var(--color-ai); border-left-color: var(--color-ai); animation: ld-spin 1.4s linear infinite reverse; }
  .ld-text { font-size: 13px; padding: 3px 12px; border-radius: 999px; background: var(--color-surface); color: var(--color-ink-2); border: 1px solid var(--color-line); }
  @keyframes ld-spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) {
    .ld-ring::before, .ld-ring::after { animation-duration: 4s; }
  }
`;

export default function register(FEAR) {
    FEAR.create('loading', (sb) => {
        const active = new Map(); // id -> text, newest last
        let el = null;
        let showTimer = null;
        let hideTimer = null;
        let shownAt = 0;

        const paint = () => {
            el.querySelector('.ld-text').textContent = [...active.values()].pop();
        };

        const show = ({ id = 'default', text = 'Loading…' } = {}) => {
            active.delete(id);
            active.set(id, text);
            clearTimeout(hideTimer);
            if (!el.hidden) return paint();
            if (showTimer) return;
            showTimer = setTimeout(() => {
                showTimer = null;
                shownAt = Date.now();
                paint();
                el.hidden = false;
            }, DELAY);
        };

        const hide = ({ id = 'default' } = {}) => {
            if (!active.delete(id)) return;
            if (active.size) { if (!el.hidden) paint(); return; }
            clearTimeout(showTimer);
            showTimer = null;
            if (el.hidden) return;
            hideTimer = setTimeout(() => { el.hidden = true; }, Math.max(0, MIN_SHOW - (Date.now() - shownAt)));
        };

        return {
            load() {
                if (!document.getElementById(STYLE_ID)) {
                    const style = document.createElement('style');
                    style.id = STYLE_ID;
                    style.textContent = STYLES;
                    document.head.appendChild(style);
                }
                el = document.createElement('div');
                el.className = 'ld';
                el.hidden = true;
                el.setAttribute('role', 'status');
                el.innerHTML = '<div class="ld-ring" aria-hidden="true"></div><div class="ld-text"></div>';
                document.body.appendChild(el); // on <body> so view re-renders don't remove it
                sb.add('loading:show', show);
                sb.add('loading:hide', hide);
            },
            unload() {
                clearTimeout(showTimer);
                clearTimeout(hideTimer);
                showTimer = null;
                active.clear();
                if (el) el.remove();
                el = null;
            },
        };
    });
}