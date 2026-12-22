import { esc } from '../lib/format.js';
import { icon } from '../lib/icons.js';

const $ = window.jQuery;

const STATUSES = ['lead', 'onboarding', 'active', 'paused', 'churned'];

const STATUS_PILL = {
    lead: '',
    onboarding: 'pill-warn',
    active: 'pill-ok',
    paused: 'pill-warn',
    churned: 'pill-bad',
};

const emptyCustomer = () => ({
    _id: null,
    businessName: '',
    industry: '',
    status: 'lead',
    website: {
        url: '',
        domain: '',
        sslEnabled: true,
        hostingProvider: '',
        platform: '',
    },
    contact: {
        name: '',
        role: '',
        email: '',
        phone: '',
    },
    address: {
        street: '',
        city: '',
        state: '',
        postalCode: '',
        country: 'US',
    },
    notes: '',
});

export default function register(FEAR) {
    FEAR.create('customers', (sb) => {
        let mounted = false;
        let items = [];
        let pagination = { page: 1, limit: 20, total: 0, totalPages: 0 };
        let filters = { status: '', search: '', page: 1 };
        let editing = null;
        let loading = false;
        let listError = '';
        let lastFocus = null;
        let searchTimer = null;
        let listSeq = 0;

        const notify = (type, text) => sb.emit('toast', { type, text }).catch(() => { });

        const buildQuery = () => {
            const params = new URLSearchParams();
            if (filters.status) params.set('status', filters.status);
            if (filters.search.trim()) params.set('keyword', filters.search.trim());
            params.set('page', String(filters.page));
            params.set('limit', String(pagination.limit));
            const qs = params.toString();
            return qs ? `?${qs}` : '';
        };

        const renderRows = () => {
            if (!mounted) return;
            const $list = $('[data-cust-list]');
            const $meta = $('[data-cust-meta]');
            const $pager = $('[data-cust-pager]');

            $meta.text(
                loading
                    ? 'Loading customers…'
                    : `${pagination.total} customer${pagination.total === 1 ? '' : 's'}`
            );

            if (listError) {
                $list.html(`<li class="muted">${esc(listError)}</li>`);
                $pager.empty();
                return;
            }

            if (!items.length) {
                $list.html(`<li class="muted">${loading ? 'Fetching records…' : 'No matching customers.'}</li>`);
                $pager.empty();
                return;
            }

            $list.html(items.map((c) => {
                const pill = STATUS_PILL[c.status] || '';
                const site = c.website || {};
                const contact = c.contact || {};
                const domain = site.domain || site.url || '';
                return `
                  <li class="cust-row" data-id="${esc(c._id)}">
                    <div class="grow cust-main">
                      <button type="button" class="task-title cust-name" data-cust-edit="${esc(c._id)}">${esc(c.businessName)}</button>
                      <div class="cust-sub muted">
                        ${domain ? `<a class="mono" href="${esc(site.url || `https://${domain}`)}" target="_blank" rel="noopener noreferrer">${esc(domain)}</a>` : ''}
                        ${c.industry ? `<span>${esc(c.industry)}</span>` : ''}
                        ${contact.name ? `<span>${esc(contact.name)}${contact.email ? ` · ${esc(contact.email)}` : ''}</span>` : ''}
                      </div>
                    </div>
                    ${site.url ? `<span class="pill ${site.sslEnabled ? 'pill-ok' : 'pill-warn'}"><i class="dot"></i>${site.sslEnabled ? 'SSL' : 'No SSL'}</span>` : ''}
                    <span class="pill ${pill}"><i class="dot"></i>${esc(c.status)}</span>
                    <button type="button" class="icon-btn" data-cust-edit="${esc(c._id)}" title="Edit customer" aria-label="Edit ${esc(c.businessName)}">${icon('settings')}</button>
                    <button type="button" class="icon-btn" data-cust-del="${esc(c._id)}" title="Delete customer" aria-label="Delete ${esc(c.businessName)}">${icon('circle-alert')}</button>
                  </li>`;
            }).join(''));

            if (pagination.totalPages > 1) {
                $pager.html(`
                  <button type="button" class="btn btn-sm" data-cust-page="${pagination.page - 1}" ${pagination.page <= 1 ? 'disabled' : ''}>Previous</button>
                  <span class="muted mono">Page ${pagination.page} / ${pagination.totalPages}</span>
                  <button type="button" class="btn btn-sm" data-cust-page="${pagination.page + 1}" ${pagination.page >= pagination.totalPages ? 'disabled' : ''}>Next</button>`);
            } else {
                $pager.empty();
            }
        };

        const renderShell = () => {
            const $host = $('#view-customers');
            if (!$host.length) return;
            $host.html(`
              <div class="page">
                <div class="page-head">
                  <div>
                    <h1>Customers</h1>
                    <p class="muted">Small business accounts, domains, SSL status, and primary contacts.</p>
                  </div>
                  <div class="row">
                    <button type="button" class="btn" data-cust-refresh>${icon('search')} Refresh</button>
                    <button type="button" class="btn btn-primary" data-cust-new>${icon('plus')} New customer</button>
                  </div>
                </div>

                <div class="task-filters">
                  <input class="tf tf-q" type="search" data-cust-search value="${esc(filters.search)}" placeholder="Search business, domain, contact, or email…" aria-label="Search customers">
                  <select class="tf" data-cust-status aria-label="Filter by status">
                    <option value="">All statuses</option>
                    ${STATUSES.map((s) => `<option value="${s}"${filters.status === s ? ' selected' : ''}>${s}</option>`).join('')}
                  </select>
                  <span class="muted mono" data-cust-meta></span>
                </div>

                <div class="panel">
                  <ul class="rows" data-cust-list></ul>
                  <div class="row row-between cust-pager" data-cust-pager></div>
                </div>
              </div>

              <div class="modal hidden" data-cust-modal role="dialog" aria-modal="true" aria-label="Customer editor">
                <form class="modal-box ev-box" data-cust-form autocomplete="off">
                  <h2 data-cust-modal-title>New customer</h2>
                  <div class="ev-dates">
                    <label class="field"><span>Business name</span><input name="businessName" required maxlength="150"></label>
                    <label class="field"><span>Industry</span><input name="industry" maxlength="100"></label>
                    <label class="field">
                      <span>Status</span>
                      <select name="status">
                        ${STATUSES.map((s) => `<option value="${s}">${s}</option>`).join('')}
                      </select>
                    </label>
                  </div>

                  <div class="ev-dates">
                    <label class="field"><span>Website URL</span><input name="websiteUrl" type="url" placeholder="https://example.com" required></label>
                    <label class="field"><span>Hosting provider</span><input name="hostingProvider" maxlength="100"></label>
                    <label class="field"><span>Platform</span><input name="platform" maxlength="80"></label>
                  </div>

                  <div class="ev-dates">
                    <label class="field"><span>Contact name</span><input name="contactName" required maxlength="120"></label>
                    <label class="field"><span>Role</span><input name="contactRole" maxlength="80"></label>
                  </div>
                  <div class="ev-dates">
                    <label class="field"><span>Contact email</span><input name="contactEmail" type="email" required></label>
                    <label class="field"><span>Phone</span><input name="contactPhone" maxlength="30"></label>
                  </div>

                  <div class="ev-dates">
                    <label class="field"><span>Street</span><input name="street" maxlength="150"></label>
                    <label class="field"><span>City</span><input name="city" maxlength="100"></label>
                    <label class="field"><span>State</span><input name="state" maxlength="50"></label>
                    <label class="field"><span>Postal code</span><input name="postalCode" maxlength="20"></label>
                    <label class="field"><span>Country</span><input name="country" maxlength="2" value="US"></label>
                  </div>

                  <label class="field"><span>Notes</span><textarea name="notes" rows="3" maxlength="2000"></textarea></label>
                  <p class="form-error" role="alert" data-cust-error></p>
                  <div class="form-actions">
                    <button type="submit" class="btn btn-primary">${icon('check')} Save</button>
                    <button type="button" class="btn btn-ghost" data-cust-close>Cancel</button>
                  </div>
                </form>
              </div>`);
            renderRows();
        };

        const loadList = () => {
            const seq = ++listSeq;
            loading = true;
            listError = '';

            console.log('customers == ', items);
            renderRows();
            
            return sb.fire('api:customers', { path: buildQuery() })
                .then((res) => {
                    console.log('customer result == ', res);
                    if (seq !== listSeq) return; // a newer search is in flight
                    if (!res.ok) throw new Error(res.message || 'Failed to load customers');

                    const rows = Array.isArray(res.data?.result) ? res.data.result : [];
                    const p = res.data.pagination || {};
                    const totalPages = p.totalPages ?? 1;
                    console.log('customer rows == ', rows);
                    // e.g. deleted the last row on the last page
                    if (!rows.length && filters.page > 1) {
                        filters.page = Math.max(1, Math.min(filters.page - 1, totalPages));
                        return loadList();
                    }

                    items = rows;
                    pagination = {
                        page: p.currentPage ?? filters.page,
                        limit: p.itemsPerPage ?? pagination.limit,
                        total: p.totalItems ?? rows.length,
                        totalPages,
                    };
                    loading = false;
                    renderRows();
                })
                .catch((err) => {
                    if (seq !== listSeq) return;
                    loading = false;
                    items = [];
                    listError = (err && err.message) || 'Failed to load customers';
                    renderRows();
                });
        };

        const openModal = (record) => {
            lastFocus = document.activeElement;
            editing = record ? { ...emptyCustomer(), ...record } : emptyCustomer();
            const $modal = $('[data-cust-modal]');
            const $form = $('[data-cust-form]');
            const site = editing.website || {};
            const contact = editing.contact || {};
            const addr = editing.address || {};

            $('[data-cust-modal-title]').text(editing._id ? `Edit ${editing.businessName}` : 'New customer');
            $('[data-cust-error]').text('');
            $form.find('[name=businessName]').val(editing.businessName || '');
            $form.find('[name=industry]').val(editing.industry || '');
            $form.find('[name=status]').val(editing.status || 'lead');
            $form.find('[name=websiteUrl]').val(site.url || '');
            $form.find('[name=hostingProvider]').val(site.hostingProvider || '');
            $form.find('[name=platform]').val(site.platform || '');
            $form.find('[name=contactName]').val(contact.name || '');
            $form.find('[name=contactRole]').val(contact.role || '');
            $form.find('[name=contactEmail]').val(contact.email || '');
            $form.find('[name=contactPhone]').val(contact.phone || '');
            $form.find('[name=street]').val(addr.street || '');
            $form.find('[name=city]').val(addr.city || '');
            $form.find('[name=state]').val(addr.state || '');
            $form.find('[name=postalCode]').val(addr.postalCode || '');
            $form.find('[name=country]').val(addr.country || 'US');
            $form.find('[name=notes]').val(editing.notes || '');

            $modal.removeClass('hidden');
            $form.find('[name=businessName]').trigger('focus');
        };

        const closeModal = () => {
            editing = null;
            $('[data-cust-modal]').addClass('hidden');
            if (lastFocus && lastFocus.focus) lastFocus.focus();
        };

        const readPayload = ($form) => {
            const val = (name) => String($form.find(`[name=${name}]`).val() || '').trim();
            return {
                businessName: val('businessName'),
                industry: val('industry'),
                status: val('status') || 'lead',
                website: {
                    url: val('websiteUrl'),
                    hostingProvider: val('hostingProvider'),
                    platform: val('platform'),
                },
                contact: {
                    name: val('contactName'),
                    role: val('contactRole'),
                    email: val('contactEmail'),
                    phone: val('contactPhone'),
                },
                address: {
                    street: val('street'),
                    city: val('city'),
                    state: val('state'),
                    postalCode: val('postalCode'),
                    country: (val('country') || 'US').toUpperCase(),
                },
                notes: val('notes'),
            };
        };

        const formatValidationError = (res) => {
            const details = res.data?.errors;
            if (details && typeof details === 'object') {
                const first = Object.values(details)[0];
                if (first) return String([].concat(first)[0]);
            }
            return res.message || 'Could not save customer';
        };

        const bind = () => {
            $(document)
                .off('.customers')
                .on('click.customers', '[data-cust-refresh]', () => loadList())
                .on('click.customers', '[data-cust-new]', () => openModal(null))
                .on('click.customers', '[data-cust-close]', () => closeModal())
                .on('mousedown.customers', '[data-cust-modal]', (e) => {
                    if ($(e.target).is('[data-cust-modal]')) closeModal();
                })
                .on('keydown.customers', (e) => {
                    if (e.key === 'Escape' && mounted && !$('[data-cust-modal]').hasClass('hidden')) {
                        closeModal();
                    }
                })
                .on('change.customers', '[data-cust-status]', (e) => {
                    filters.status = String($(e.currentTarget).val() || '');
                    filters.page = 1;
                    loadList();
                })
                .on('input.customers', '[data-cust-search]', (e) => {
                    filters.search = String($(e.currentTarget).val() || '');
                    filters.page = 1;
                    clearTimeout(searchTimer);
                    searchTimer = setTimeout(() => loadList(), 220);
                })
                .on('click.customers', '[data-cust-page]', (e) => {
                    const nextPage = Number($(e.currentTarget).data('cust-page'));
                    if (nextPage >= 1 && nextPage <= pagination.totalPages) {
                        filters.page = nextPage;
                        loadList();
                    }
                })
                .on('click.customers', '[data-cust-edit]', (e) => {
                    const id = String($(e.currentTarget).attr('data-cust-edit'));
                    sb.fire('api:customers', { path: `/${encodeURIComponent(id)}` })
                        .then((res) => {
                            if (!res.ok || !res.data?.result) {
                                notify('bad', res.message || 'Customer not found');
                                return;
                            }
                            if (mounted) openModal(res.data.result);
                        })
                        .catch(() => notify('bad', 'Could not load customer'));
                })
                .on('click.customers', '[data-cust-del]', (e) => {
                    const id = String($(e.currentTarget).attr('data-cust-del'));
                    const match = items.find((c) => c._id === id);
                    const label = match ? match.businessName : 'this customer';
                    if (!window.confirm(`Delete ${label}?`)) return;
                    sb.fire('api:customers', { path: `/${encodeURIComponent(id)}`, method: 'DELETE' })
                        .then((res) => {
                            if (!res.ok) {
                                notify('bad', res.message || 'Failed to delete customer');
                                return;
                            }
                            notify('ok', `Deleted ${label}`);
                            loadList();
                        })
                        .catch(() => notify('bad', 'Failed to delete customer'));
                })
                .on('submit.customers', '[data-cust-form]', (e) => {
                    e.preventDefault();
                    const $form = $(e.currentTarget);
                    const $submit = $form.find('[type=submit]').prop('disabled', true);
                    const isEdit = !!(editing && editing._id);
                    const req = {
                        path: isEdit ? `/${encodeURIComponent(editing._id)}` : '',
                        method: isEdit ? 'PUT' : 'POST',
                        body: readPayload($form),
                    };
                    $('[data-cust-error]').text('');
                    sb.fire('api:customers', req)
                        .then((res) => {
                            $submit.prop('disabled', false);
                            if (!res.ok) {
                                $('[data-cust-error]').text(formatValidationError(res));
                                return;
                            }
                            closeModal();
                            notify('ok', isEdit ? 'Customer updated' : 'Customer created');
                            loadList();
                        })
                        .catch(() => {
                            $submit.prop('disabled', false);
                            $('[data-cust-error]').text('Could not save customer');
                        });
                });
        };

        return {
            load() {
                bind();
                sb.add('view:mount', (m) => {
                    mounted = m && m.name === 'customers';
                    if (mounted) {
                        renderShell();
                        loadList();
                    }
                });
                sb.add('customers:new', () => {
                    if (mounted) openModal(null);
                });
            },
            unload() {
                mounted = false;
                clearTimeout(searchTimer);
                $(document).off('.customers');
            },
        };
    });
}