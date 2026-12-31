// Health check form: POSTs to contact.endpoint, or opens the visitor's email app if none is set
import { contact } from '../data.js';

export default function (gui, $) {
    gui.create('contact', (sb) => ({
        load() {
            $(document).on('submit.contact', '.cp', function (e) {
                e.preventDefault();
                const form = this, say = (t) => $(form).find('.status').text(t);
                if (!form.checkValidity()) { form.reportValidity(); return; }
                const data = Object.fromEntries(new FormData(form));

                if (!contact.endpoint) {
                    const body = Object.entries(data).map(([k, v]) => `${k}: ${v}`).join('\n');
                    location.href = `mailto:${contact.email}?subject=Website%20health%20check&body=${encodeURIComponent(body)}`;
                    say('Send the draft in your email app to finish your request.');
                    return;
                }
                say('Sending…');
                sb.fetch(contact.endpoint, { method: 'POST', contentType: 'application/json', data: JSON.stringify(data) })
                    .then(() => { form.reset(); say('Request sent.'); })
                    .catch(() => say(`Not sent. Email ${contact.email} instead.`));
            });
        },
        unload() { $(document).off('.contact'); }
    }));
}
