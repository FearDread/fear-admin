import { esc } from '../lib/format.js';
import { icon } from '../lib/icons.js';
import { crud } from '../lib/crud.js';
import * as D from '../lib/dates.js';

const $ = window.jQuery;
const VIEW_KEY = 'fear.agent.tasks.view.v1';
const FILTER_KEY = 'fear.agent.tasks.filters.v1';
const PRIORITIES = [['low', 'Low'], ['normal', 'Normal'], ['high', 'High']];
const STATUSES = [['todo', 'To do'], ['doing', 'In progress'], ['done', 'Done']];
const PRIO_RANK = { low: 1, normal: 2, high: 3 };

const oneOf = (v, list, fallback) => (list.some(([k]) => k === v) ? v : fallback);
const defaultFilters = () => ({ q: '', status: 'open', due: '', priority: '' });

const norm = (raw) => {
    const done = !!raw.isComplete || raw.status === 'done';
    const due = raw.dueAt ? new Date(raw.dueAt) : null;
    return {
        id: String(raw._id || raw.id),
        title: String(raw.task || '').trim() || '(untitled)',
        done,
        status: done ? 'done' : raw.status === 'doing' ? 'doing' : 'todo',
        priority: oneOf(raw.priority, PRIORITIES, 'normal'),
        due: due && !Number.isNaN(due.getTime()) ? due : null,
        notes: String(raw.notes || ''),
        createdAt: raw.createdAt ? new Date(raw.createdAt) : null,
    };
};

// what gets sent: isComplete is kept in step with status so older code that only reads isComplete still works
const payload = (t) => ({
    task: t.title,
    isComplete: t.status === 'done',
    status: t.status,
    priority: t.priority,
    dueAt: t.due ? t.due.toISOString() : null,
    notes: t.notes,
});

const bucketOf = (t) => {
    if (t.done) return 'done';
    if (!t.due) return 'none';
    const n = D.dayDiff(t.due);
    return n < 0 ? 'overdue' : n === 0 ? 'today' : 'upcoming';
};
const BUCKETS = [['overdue', 'Overdue'], ['today', 'Today'], ['upcoming', 'Upcoming'], ['none', 'No date'], ['done', 'Completed']];

export default function register(FEAR) {
    FEAR.create('tasks', (sb) => {
        const api = crud(sb, 'task');
        let view = null;
        let mounted = false;
        let tasks = [];
        let loading = false;
        let error = '';
        let mode = 'list';
        let filters = defaultFilters();
        let editing = null;
        let busy = false;
        let dragId = '';
        let pending = null;

        try {
            const v = localStorage.getItem(VIEW_KEY);
            if (v === 'list' || v === 'board') mode = v;
            const f = JSON.parse(localStorage.getItem(FILTER_KEY));
            if (f && typeof f === 'object') filters = { ...defaultFilters(), ...f, q: '' };
        } catch { /* storage blocked or corrupt */ }
        const saveFilters = () => { try { localStorage.setItem(FILTER_KEY, JSON.stringify({ ...filters, q: '' })); } catch { /* ignore */ } };

        const toast = (type, text) => sb.emit('toast', { type, text }).catch(() => { });

        /* ----- filtering ----- */

        const matches = (t) => {
            if (filters.q && !(`${t.title} ${t.notes}`).toLowerCase().includes(filters.q.toLowerCase())) return false;
            if (filters.status === 'open' && t.done) return false;
            if (filters.status === 'done' && !t.done) return false;
            if (filters.priority && t.priority !== filters.priority) return false;
            if (filters.due) {
                if (filters.due === 'none') { if (t.due) return false; }
                else {
                    if (!t.due) return false;
                    const n = D.dayDiff(t.due);
                    if (filters.due === 'overdue' && !(n < 0 && !t.done)) return false;
                    if (filters.due === 'today' && n !== 0) return false;
                    if (filters.due === 'week' && !(n >= 0 && n <= 7)) return false;
                }
            }
            return true;
        };
        const byUrgency = (a, b) =>
            (a.due ? +a.due : Infinity) - (b.due ? +b.due : Infinity)
            || PRIO_RANK[b.priority] - PRIO_RANK[a.priority]
            || (+(b.createdAt || 0) - +(a.createdAt || 0));
        const isFiltered = () => !!(filters.q || filters.due || filters.priority || filters.status !== 'open');

        /* ----- pieces ----- */

        const prio = (p) => `<span class="task-prio prio-${p}" title="${esc(oneOf(p, PRIORITIES, 'normal') && PRIORITIES.find(([k]) => k === p)[1])} priority" role="img" aria-label="${esc(p)} priority"><i></i><i></i><i></i></span>`;

        const duePill = (t) => {
            if (!t.due) return '';
            const n = D.dayDiff(t.due);
            const tone = t.done ? '' : n < 0 ? 'pill-bad' : n === 0 ? 'pill-warn' : '';
            const text = !t.done && n < 0 ? `${-n}d overdue` : D.relativeDay(t.due);
            return `<span class="pill ${tone}">${esc(text)}</span>`;
        };

        const row = (t) => `
          <li class="task${t.done ? ' is-done' : ''}" data-id="${esc(t.id)}">
            <button type="button" class="task-check" role="checkbox" aria-checked="${t.done}" aria-label="${t.done ? 'Mark as not done' : 'Mark as done'}: ${esc(t.title)}">${t.done ? icon('check') : ''}</button>
            <button type="button" class="task-title grow">${esc(t.title)}</button>
            ${t.status === 'doing' ? '<span class="pill pill-ok"><i class="dot"></i>In progress</span>' : ''}
            ${prio(t.priority)}
            ${duePill(t)}
          </li>`;

        const card = (t) => `
          <article class="task-card${t.done ? ' is-done' : ''}" draggable="true" data-id="${esc(t.id)}">
            <button type="button" class="task-title">${esc(t.title)}</button>
            ${t.notes ? `<p class="muted task-note">${esc(t.notes)}</p>` : ''}
            <div class="task-card-foot">
              ${prio(t.priority)}${duePill(t)}
              <span class="grow"></span>
              ${t.status !== 'todo' ? `<button type="button" class="icon-btn task-move" data-dir="-1" aria-label="Move back">${icon('chevron-left')}</button>` : ''}
              ${t.status !== 'done' ? `<button type="button" class="icon-btn task-move" data-dir="1" aria-label="Move forward">${icon('chevron-right')}</button>` : ''}
            </div>
          </article>`;

        const listView = (shown) => {
            const groups = BUCKETS.map(([k, label]) => [k, label, shown.filter((t) => bucketOf(t) === k).sort(byUrgency)]).filter(([, , l]) => l.length);
            if (!groups.length) return empty();
            return groups.map(([k, label, list]) => `
          <section class="card card-quiet task-group task-group-${k}" aria-label="${label}">
            <h2 class="eyebrow">${label} <span class="meta">${list.length}</span></h2>
            <ul class="rows">${list.map(row).join('')}</ul>
          </section>`).join('');
        };

        const boardView = (shown) => `
          <div class="board">${STATUSES.map(([k, label]) => {
            const list = shown.filter((t) => t.status === k).sort(byUrgency);
            return `
            <section class="board-col" data-status="${k}" aria-label="${label}">
              <h2 class="eyebrow">${label} <span class="meta">${list.length}</span></h2>
              <div class="board-list">${list.map(card).join('') || '<p class="muted board-empty">Drop a task here</p>'}</div>
            </section>`;
        }).join('')}</div>`;

        const empty = () => `
          <section class="card card-quiet"><div class="pad">
            <p class="muted">${tasks.length ? 'No tasks match these filters.' : 'No tasks yet. Add your first one above.'}</p>
            ${isFiltered() && tasks.length ? '<button type="button" class="btn btn-sm tf-clear">Clear filters</button>' : ''}
          </div></section>`;

        const summary = () => {
            const open = tasks.filter((t) => !t.done);
            const overdue = open.filter((t) => t.due && D.dayDiff(t.due) < 0).length;
            const today = open.filter((t) => t.due && D.dayDiff(t.due) === 0).length;
            const done = tasks.length - open.length;
            return `
          <p class="task-summary" aria-live="polite">
            <span><b class="mono">${open.length}</b> open</span>
            ${overdue ? `<button type="button" class="task-sum-btn is-bad" data-quick="overdue"><b class="mono">${overdue}</b> overdue</button>` : ''}
            ${today ? `<button type="button" class="task-sum-btn is-warn" data-quick="today"><b class="mono">${today}</b> due today</button>` : ''}
            <span class="muted"><b class="mono">${done}</b> done</span>
          </p>`;
        };

        // the part that changes while you type or filter; repainted on its own so inputs keep focus
        const resultsHtml = () => {
            const shown = tasks.filter(matches);
            return `${summary()}${mode === 'board' ? boardView(shown) : listView(shown)}`;
        };
        const paintResults = () => { if (mounted) $('#view-tasks .tasks-results').html(resultsHtml()); };

        const editor = () => {
            const f = editing;
            return `
          <div class="modal task-backdrop" role="dialog" aria-modal="true" aria-labelledby="task-h">
            <form class="modal-box" id="task-form" novalidate autocomplete="off">
              <h2 id="task-h">${icon('check-square')} ${f.id ? 'Edit task' : 'New task'}</h2>
              <label class="field"><span>Task</span><input class="task-f-title" name="title" value="${esc(f.title)}" maxlength="200" required></label>
              <div class="ev-dates">
                <label class="field"><span>Due date</span><input type="date" name="due" value="${esc(f.due)}"></label>
                <label class="field"><span>Priority</span><select name="priority">${PRIORITIES.map(([k, l]) => `<option value="${k}"${f.priority === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
                <label class="field"><span>Status</span><select name="status">${STATUSES.map(([k, l]) => `<option value="${k}"${f.status === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
              </div>
              <label class="field"><span>Notes</span><textarea name="notes" rows="3">${esc(f.notes)}</textarea></label>
              <p class="form-error task-error" role="alert"></p>
              <div class="form-actions">
                <button type="submit" class="btn btn-primary task-save">${icon('check')} <span>Save</span></button>
                <button type="button" class="btn btn-ghost task-cancel">Cancel</button>
                ${f.id ? `<button type="button" class="btn btn-ghost task-delete" style="margin-left:auto">${icon('trash-2')} Delete</button>` : ''}
              </div>
            </form>
          </div>`;
        };

        const template = () => `
      <div class="page tasks">
        <header class="page-head row-between">
          <div><h1>Tasks</h1><p class="muted">Things to do, with due dates and priorities.</p></div>
          <div class="row">
            <div class="seg" role="group" aria-label="View">
              <button type="button" class="seg-opt task-view${mode === 'list' ? ' is-on' : ''}" data-view="list" aria-pressed="${mode === 'list'}">${icon('list')} List</button>
              <button type="button" class="seg-opt task-view${mode === 'board' ? ' is-on' : ''}" data-view="board" aria-pressed="${mode === 'board'}">${icon('layout-dashboard')} Board</button>
            </div>
            <button type="button" class="btn btn-ghost task-refresh" aria-label="Reload tasks">${icon('refresh-cw', loading ? 'spin' : '')}</button>
            <button type="button" class="btn btn-primary task-new">${icon('plus')} New task</button>
          </div>
        </header>

        ${error ? `<div class="callout" role="alert">${icon('alert-triangle')}<div><strong>Couldn't reach tasks.</strong> ${esc(error)}</div>
          <button type="button" class="btn btn-sm task-refresh">Retry</button></div>` : ''}

        <form class="card card-quiet task-quick" autocomplete="off">
          <input class="task-quick-input" placeholder="Add a task and press Enter" maxlength="200" aria-label="New task">
          <button type="submit" class="btn btn-sm">${icon('plus')} Add</button>
        </form>

        <div class="task-filters" role="search">
          <input class="tf tf-q" type="search" placeholder="Search tasks" value="${esc(filters.q)}" aria-label="Search tasks">
          <select class="tf tf-status" aria-label="Status">${[['open', 'Open'], ['done', 'Done'], ['all', 'All']].map(([k, l]) => `<option value="${k}"${filters.status === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
          <select class="tf tf-due" aria-label="Due">${[['', 'Any date'], ['overdue', 'Overdue'], ['today', 'Today'], ['week', 'Next 7 days'], ['none', 'No date']].map(([k, l]) => `<option value="${k}"${filters.due === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
          <select class="tf tf-priority" aria-label="Priority">${[['', 'Any priority'], ...PRIORITIES].map(([k, l]) => `<option value="${k}"${filters.priority === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
          <button type="button" class="btn btn-sm btn-ghost tf-clear">Clear</button>
        </div>

        <div class="tasks-results">${resultsHtml()}</div>
        ${editing ? editor() : ''}
      </div>`;

        /* ----- rendering and data ----- */

        const draw = () => {
            if (!mounted) return Promise.resolve();
            return Promise.resolve(view.render({})).then(() => {
                if (editing && editing.focus) { editing.focus = false; $('#view-tasks .task-f-title').trigger('focus'); }
            });
        };

        const load = async () => {
            if (loading) return;
            loading = true; error = '';
            draw();
            try { tasks = (await api.list({ sort: 'createdAt', order: 'desc' })).map(norm); }
            catch (e) { error = e.message; }
            loading = false;
            await draw();
            if (pending && !error) { pending = null; openNew(); }
        };

        const replace = (t) => { tasks = tasks.some((x) => x.id === t.id) ? tasks.map((x) => (x.id === t.id ? t : x)) : [t, ...tasks]; };

        /** Optimistic change: update the screen first, undo it if the server says no. */
        const change = async (id, patch) => {
            const before = tasks.find((t) => t.id === id);
            if (!before) return;
            const next = { ...before, ...patch };
            next.done = next.status === 'done';
            replace(next);
            paintResults();
            try {
                const doc = await api.update(id, payload(next));
                if (doc && (doc._id || doc.id)) replace(norm(doc));
            } catch (e) {
                replace(before);
                toast('bad', `Couldn't update the task: ${e.message}`);
            }
            paintResults();
        };

        const quickAdd = async (title) => {
            const text = title.trim();
            if (!text) return;
            $('#view-tasks .task-quick button').prop('disabled', true);
            try {
                const doc = await api.create(payload({ title: text, status: 'todo', priority: 'normal', due: null, notes: '' }));
                replace(norm(doc && (doc._id || doc.id) ? doc : { task: text, _id: `tmp${Date.now()}` }));
                $('#view-tasks .task-quick-input').val('');
            } catch (e) {
                toast('bad', `Couldn't add the task: ${e.message}`);
            }
            $('#view-tasks .task-quick button').prop('disabled', false);
            paintResults();
            $('#view-tasks .task-quick-input').trigger('focus');
        };

        /* ----- editor ----- */

        const openNew = () => { editing = { id: '', title: '', due: '', priority: 'normal', status: 'todo', notes: '', focus: true }; draw(); };
        const openEdit = (id) => {
            const t = tasks.find((x) => x.id === id);
            if (!t) return;
            editing = { id: t.id, title: t.title, due: t.due ? D.ymd(t.due) : '', priority: t.priority, status: t.status, notes: t.notes, focus: true };
            draw();
        };
        const closeEditor = () => { editing = null; busy = false; draw(); };

        const save = async () => {
            if (busy || !editing) return;
            const $f = $('#task-form');
            const v = (n) => String($f.find(`[name="${n}"]`).val() || '');
            const fail = (m) => $('#view-tasks .task-error').text(m);
            const title = v('title').trim();
            if (!title) return fail('Give the task a title.');
            let due = null;
            if (v('due')) {
                due = D.parse(v('due'), '12:00'); // noon, so a time-zone shift can't move it to another day
                if (!due) return fail('Enter a valid due date.');
            }
            const next = { id: editing.id, title, due, priority: oneOf(v('priority'), PRIORITIES, 'normal'), status: oneOf(v('status'), STATUSES, 'todo'), notes: v('notes').trim() };
            busy = true;
            fail('');
            $('#view-tasks .task-save').prop('disabled', true).find('span').text('Saving…');
            try {
                const doc = editing.id ? await api.update(editing.id, payload(next)) : await api.create(payload(next));
                replace(norm(doc && (doc._id || doc.id) ? doc : { ...payload(next), _id: editing.id }));
                toast('ok', editing.id ? 'Task updated' : 'Task created');
                closeEditor();
            } catch (e) {
                busy = false;
                $('#view-tasks .task-save').prop('disabled', false).find('span').text('Save');
                fail(e.message);
            }
        };

        const remove = async (btn) => {
            if (busy || !editing || !editing.id) return;
            const $b = $(btn);
            if (!$b.data('armed')) { $b.data('armed', true).addClass('btn-danger').contents().last().replaceWith(' Click again to delete'); return; }
            busy = true;
            try {
                await api.remove(editing.id);
                tasks = tasks.filter((t) => t.id !== editing.id);
                toast('ok', 'Task deleted');
                closeEditor();
            } catch (e) {
                busy = false;
                $('#view-tasks .task-error').text(e.message);
            }
        };

        /* ----- events ----- */

        const idOf = (el) => String($(el).closest('[data-id]').data('id'));
        const filterEvent = (key) => (e) => { filters[key] = e.currentTarget.value; saveFilters(); paintResults(); };
        let searchTimer = null;

        const events = {
            'click .task-view': (e) => {
                mode = String($(e.currentTarget).data('view'));
                try { localStorage.setItem(VIEW_KEY, mode); } catch { /* ignore */ }
                draw();
            },
            'click .task-new': () => openNew(),
            'click .task-refresh': () => load(),
            'submit .task-quick': (e) => { e.preventDefault(); quickAdd(String($('#view-tasks .task-quick-input').val())); },
            'click .task-check': (e) => { const t = tasks.find((x) => x.id === idOf(e.currentTarget)); if (t) change(t.id, { status: t.done ? 'todo' : 'done' }); },
            'click .task-title': (e) => openEdit(idOf(e.currentTarget)),
            'click .task-move': (e) => {
                const t = tasks.find((x) => x.id === idOf(e.currentTarget));
                if (!t) return;
                const i = STATUSES.findIndex(([k]) => k === t.status) + Number($(e.currentTarget).data('dir'));
                if (STATUSES[i]) change(t.id, { status: STATUSES[i][0] });
            },
            'input .tf-q': (e) => {
                const v = e.currentTarget.value;
                clearTimeout(searchTimer);
                searchTimer = setTimeout(() => { filters.q = v; paintResults(); }, 120);
            },
            'change .tf-status': filterEvent('status'),
            'change .tf-due': filterEvent('due'),
            'change .tf-priority': filterEvent('priority'),
            'click .tf-clear': () => { filters = defaultFilters(); saveFilters(); draw(); },
            'click .task-sum-btn': (e) => { filters = { ...defaultFilters(), due: String($(e.currentTarget).data('quick')) }; saveFilters(); draw(); },
            // board drag and drop (the arrows on each card do the same for keyboard and touch)
            'dragstart .task-card': (e) => {
                dragId = idOf(e.currentTarget);
                const dt = e.originalEvent && e.originalEvent.dataTransfer;
                if (dt) { dt.effectAllowed = 'move'; dt.setData('text/plain', dragId); }
                $(e.currentTarget).addClass('is-drag');
            },
            'dragend .task-card': (e) => { dragId = ''; $(e.currentTarget).removeClass('is-drag'); $('#view-tasks .board-col').removeClass('is-over'); },
            'dragover .board-col': (e) => { e.preventDefault(); $(e.currentTarget).addClass('is-over'); },
            'dragleave .board-col': (e) => { $(e.currentTarget).removeClass('is-over'); },
            'drop .board-col': (e) => {
                e.preventDefault();
                $(e.currentTarget).removeClass('is-over');
                const status = String($(e.currentTarget).data('status'));
                const t = tasks.find((x) => x.id === dragId);
                dragId = '';
                if (t && t.status !== status) change(t.id, { status });
            },
            'submit #task-form': (e) => { e.preventDefault(); save(); },
            'click .task-cancel': () => closeEditor(),
            'click .task-delete': (e) => remove(e.currentTarget),
            'mousedown .task-backdrop': (e) => { if ($(e.target).is('.task-backdrop')) closeEditor(); },
        };

        const onKey = (e) => { if (e.key === 'Escape' && editing && mounted) closeEditor(); };

        const mount = () => {
            view = sb.View({ el: '#view-tasks', template, events });
            mounted = true;
            $(document).on('keydown.tasks', onKey);
            draw();
            load();
        };
        const unmount = () => {
            if (!mounted) return;
            mounted = false;
            clearTimeout(searchTimer);
            $(document).off('keydown.tasks', onKey);
            editing = null;
            view.destroy();
        };

        return {
            load() {
                sb.add('view:mount', (m) => { if (m.name === 'tasks') mount(); });
                sb.add('route:start', (m) => { if (mounted && m.path !== 'tasks') unmount(); });
                // other views can start a task: sb.emit('tasks:new')
                sb.add('tasks:new', () => {
                    location.hash = 'tasks';
                    if (mounted && !loading) openNew();
                    else pending = true;
                    return null;
                });
            },
            unload() { unmount(); },
        };
    });
}