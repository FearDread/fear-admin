// calendar: month / week / day / agenda views over the /event routes, with a mini month and an upcoming list.
// Layout and behaviour follow faivra's calendar module; colours and type come from the index-D1DfO-qg.css tokens.
// Events: { title, description, start, end, allDay, color }  (models/events.js)
import { esc } from '../lib/format.js';
import { icon } from '../lib/icons.js';
import { crud } from '../lib/crud.js';
import * as D from '../lib/dates.js';

const $ = window.jQuery;
const VIEW_KEY = 'fear.agent.calendar.view.v1';
const VIEWS = [['month', 'Month'], ['week', 'Week'], ['day', 'Day'], ['agenda', 'Agenda']];
const TONES = [['azure', 'Blue'], ['green', 'Green'], ['amber', 'Amber'], ['red', 'Red'], ['grey', 'Grey']];
const DAY_START = 6;   // first hour shown in the week and day grids
const DAY_END = 22;    // last hour shown (exclusive)
const HOUR_PX = 48;
const MONTH_CHIPS = 3; // events shown per day cell before "+N more"

const hourLabel = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;

const norm = (raw) => {
    const s = new Date(raw.start);
    if (Number.isNaN(s.getTime())) return null;
    let e = new Date(raw.end || raw.start);
    if (Number.isNaN(e.getTime()) || e < s) e = new Date(+s + 3600e3);
    return {
        id: String(raw._id || raw.id),
        title: String(raw.title || '(untitled)'),
        description: String(raw.description || ''),
        s, e,
        allDay: !!raw.allDay,
        color: TONES.some(([k]) => k === raw.color) ? raw.color : 'azure',
    };
};

export default function register(FEAR) {
    FEAR.create('calendar', (sb) => {
        const api = crud(sb, 'event');
        let view = null;
        let mounted = false;
        let events = [];
        let loading = false;
        let error = '';
        let mode = 'month';
        let anchor = D.sod(new Date());
        let miniMonth = D.startOfMonth(anchor);
        let editing = null;      // the open editor's field values, or null
        let busy = false;
        let pending = null;      // calendar:new that arrived before the view mounted
        let wantScroll = true;   // scroll the time grid to the working day after the next render
        let tick = null;

        try { const v = localStorage.getItem(VIEW_KEY); if (VIEWS.some(([k]) => k === v)) mode = v; } catch { /* storage blocked */ }

        const toast = (type, text) => sb.emit('toast', { type, text }).catch(() => { });

        /* ----- data helpers ----- */

        const onDay = (ev, day) => {
            const end = D.addDays(day, 1);
            if (ev.allDay) return ev.s < end && ev.e >= day;
            return ev.s < end && (ev.e > day || D.same(ev.s, day));
        };
        const eventsOn = (day) => events
            .filter((ev) => onDay(ev, day))
            .sort((a, b) => (b.allDay - a.allDay) || (a.s - b.s));

        const visibleDays = () => {
            if (mode === 'week') { const s = D.startOfWeek(anchor); return Array.from({ length: 7 }, (_, i) => D.addDays(s, i)); }
            if (mode === 'day') return [anchor];
            return [];
        };

        const rangeLabel = () => {
            if (mode === 'month') return D.monthYear(anchor);
            if (mode === 'day') return D.longDate(anchor);
            if (mode === 'agenda') return `Next 30 days from ${D.shortDate(anchor)}`;
            const [a, b] = [D.startOfWeek(anchor), D.addDays(D.startOfWeek(anchor), 6)];
            return a.getMonth() === b.getMonth()
                ? `${D.shortDate(a)} to ${b.getDate()}, ${b.getFullYear()}`
                : `${D.shortDate(a)} to ${D.shortDate(b)}, ${b.getFullYear()}`;
        };

        /* ----- pieces ----- */

        const chip = (ev) => `
          <button type="button" class="cal-chip tone-${ev.color}" data-ev="${esc(ev.id)}" title="${esc(ev.title)}">
            ${ev.allDay ? '' : `<span class="cal-chip-t">${esc(D.time(ev.s))}</span>`}<span class="cal-chip-n">${esc(ev.title)}</span>
          </button>`;

        const monthView = () => {
            const gridStart = D.startOfWeek(D.startOfMonth(anchor));
            const today = new Date();
            const heads = Array.from({ length: 7 }, (_, i) => `<span class="cal-wd">${esc(D.weekday(D.addDays(gridStart, i)))}</span>`).join('');
            const cells = Array.from({ length: 42 }, (_, i) => {
                const day = D.addDays(gridStart, i);
                const list = eventsOn(day);
                const out = day.getMonth() !== anchor.getMonth();
                return `
              <div class="cal-cell${out ? ' is-out' : ''}${D.same(day, today) ? ' is-today' : ''}" data-day="${D.ymd(day)}">
                <span class="cal-cell-n">${day.getDate()}</span>
                ${list.slice(0, MONTH_CHIPS).map(chip).join('')}
                ${list.length > MONTH_CHIPS ? `<button type="button" class="cal-more" data-goto-day="${D.ymd(day)}">+${list.length - MONTH_CHIPS} more</button>` : ''}
              </div>`;
            }).join('');
            return `<div class="cal-month"><div class="cal-wds">${heads}</div><div class="cal-cells">${cells}</div></div>`;
        };

        // overlapping events share a day column side by side
        const lanes = (list) => {
            const sorted = [...list].sort((a, b) => a.cs - b.cs || b.ce - a.ce);
            const out = new Map();
            let cluster = [];
            let laneEnds = [];
            let clusterEnd = 0;
            const flush = () => { cluster.forEach((c) => out.set(c.ev.id, { lane: c.lane, lanes: laneEnds.length })); cluster = []; laneEnds = []; };
            sorted.forEach((ev) => {
                if (cluster.length && ev.cs >= clusterEnd) flush();
                let lane = laneEnds.findIndex((end) => end <= ev.cs);
                if (lane < 0) lane = laneEnds.length;
                laneEnds[lane] = ev.ce;
                cluster.push({ ev, lane });
                clusterEnd = Math.max(clusterEnd, +ev.ce);
            });
            flush();
            return out;
        };

        const minutesIn = (d, day) => Math.min(Math.max((d - day) / 60000, DAY_START * 60), DAY_END * 60);
        const top = (mins) => ((mins - DAY_START * 60) / 60) * HOUR_PX;

        const column = (day) => {
            const timed = eventsOn(day).filter((ev) => !ev.allDay).map((ev) => {
                const dayEnd = D.addDays(day, 1);
                return { ...ev, cs: Math.max(+ev.s, +day), ce: Math.min(Math.max(+ev.e, +ev.s + 15 * 60e3), +dayEnd) };
            });
            const pos = lanes(timed);
            const blocks = timed.map((ev) => {
                const a = minutesIn(new Date(ev.cs), day);
                const b = Math.max(minutesIn(new Date(ev.ce), day), a + 20);
                if (a >= DAY_END * 60 || b <= DAY_START * 60) return '';
                const p = pos.get(ev.id) || { lane: 0, lanes: 1 };
                return `
              <button type="button" class="cal-block tone-${ev.color}" data-ev="${esc(ev.id)}"
                style="top:${top(a)}px;height:${Math.max(18, top(b) - top(a) - 2)}px;left:${(p.lane / p.lanes) * 100}%;width:calc(${100 / p.lanes}% - 3px)">
                <b>${esc(ev.title)}</b><span>${esc(D.time(ev.s))} to ${esc(D.time(ev.e))}</span>
              </button>`;
            }).join('');
            const now = new Date();
            const nowMins = now.getHours() * 60 + now.getMinutes();
            const line = D.same(day, now) && nowMins >= DAY_START * 60 && nowMins < DAY_END * 60
                ? `<i class="cal-now" style="top:${top(nowMins)}px"></i>` : '';
            return `<div class="cal-col" data-slot-day="${D.ymd(day)}">${blocks}${line}</div>`;
        };

        const timeGrid = (days) => {
            const today = new Date();
            const hours = Array.from({ length: DAY_END - DAY_START }, (_, i) => DAY_START + i);
            const allDay = days.map((d) => eventsOn(d).filter((e) => e.allDay));
            return `
          <div class="cal-tg" style="--n:${days.length};--hp:${HOUR_PX}px">
            <div class="cal-tg-head"><span></span>${days.map((d) => `
              <button type="button" class="cal-tg-day${D.same(d, today) ? ' is-today' : ''}" data-goto-day="${D.ymd(d)}">
                <span class="meta">${esc(D.weekday(d))}</span><b>${d.getDate()}</b></button>`).join('')}</div>
            ${allDay.some((a) => a.length) ? `<div class="cal-tg-allday"><span class="meta">All day</span>${allDay.map((a) => `<div>${a.map(chip).join('')}</div>`).join('')}</div>` : ''}
            <div class="cal-scroll">
              <div class="cal-tg-body" style="height:${(DAY_END - DAY_START) * HOUR_PX}px">
                <div class="cal-hours">${hours.map((h) => `<span style="top:${(h - DAY_START) * HOUR_PX}px">${hourLabel(h)}</span>`).join('')}</div>
                ${days.map(column).join('')}
              </div>
            </div>
          </div>`;
        };

        const agendaView = () => {
            const rows = Array.from({ length: 30 }, (_, i) => D.addDays(anchor, i))
                .map((day) => ({ day, list: eventsOn(day) })).filter((r) => r.list.length);
            if (!rows.length) return `<div class="cal-empty"><p class="muted">Nothing scheduled in the next 30 days.</p><button type="button" class="btn btn-sm cal-new">${icon('plus')} New event</button></div>`;
            return `<div class="cal-agenda">${rows.map(({ day, list }) => `
              <section>
                <h3 class="meta">${esc(D.relativeDay(day))}<span> ${esc(D.longDate(day))}</span></h3>
                <ul class="rows">${list.map((ev) => `
                  <li><button type="button" class="cal-agenda-row tone-${ev.color}" data-ev="${esc(ev.id)}">
                    <i class="cal-dot"></i>
                    <span class="mono cal-agenda-t">${ev.allDay ? 'All day' : `${esc(D.time(ev.s))} to ${esc(D.time(ev.e))}`}</span>
                    <span class="grow">${esc(ev.title)}</span>
                  </button></li>`).join('')}</ul>
              </section>`).join('')}</div>`;
        };

        const mini = () => {
            const start = D.startOfWeek(miniMonth);
            const today = new Date();
            const heads = Array.from({ length: 7 }, (_, i) => `<span>${esc(D.weekday(D.addDays(start, i)).slice(0, 1))}</span>`).join('');
            const days = Array.from({ length: 42 }, (_, i) => {
                const d = D.addDays(start, i);
                const has = events.some((ev) => onDay(ev, d));
                const cls = [d.getMonth() !== miniMonth.getMonth() ? 'is-out' : '', D.same(d, today) ? 'is-today' : '', D.same(d, anchor) ? 'is-sel' : '', has ? 'has' : ''].filter(Boolean).join(' ');
                return `<button type="button" class="mini-day ${cls}" data-pick="${D.ymd(d)}" aria-label="${esc(D.longDate(d))}${has ? ', has events' : ''}">${d.getDate()}</button>`;
            }).join('');
            return `
          <section class="card card-quiet cal-mini" aria-label="Jump to a date">
            <h2 class="eyebrow row-between">${esc(D.monthYear(miniMonth))}
              <span class="row" style="gap:2px">
                <button type="button" class="icon-btn mini-nav" data-dir="-1" aria-label="Previous month">${icon('chevron-left')}</button>
                <button type="button" class="icon-btn mini-nav" data-dir="1" aria-label="Next month">${icon('chevron-right')}</button>
              </span></h2>
            <div class="mini-grid"><div class="mini-wds">${heads}</div><div class="mini-days">${days}</div></div>
          </section>`;
        };

        const upcoming = () => {
            const now = new Date();
            const list = events.filter((ev) => ev.e >= now).sort((a, b) => a.s - b.s).slice(0, 6);
            return `
          <section class="card card-quiet" aria-labelledby="cal-up">
            <h2 class="eyebrow" id="cal-up">Upcoming</h2>
            ${list.length ? `<ul class="rows">${list.map((ev) => `
              <li><button type="button" class="cal-agenda-row tone-${ev.color}" data-ev="${esc(ev.id)}">
                <i class="cal-dot"></i>
                <span class="grow"><span class="cal-up-n">${esc(ev.title)}</span>
                <span class="meta">${esc(D.relativeDay(ev.s))}${ev.allDay ? '' : ` ${esc(D.time(ev.s))}`}</span></span>
              </button></li>`).join('')}</ul>` : '<p class="muted pad">No upcoming events.</p>'}
          </section>`;
        };

        const editor = () => {
            const f = editing;
            return `
          <div class="modal ev-backdrop" role="dialog" aria-modal="true" aria-labelledby="ev-title-h">
            <form class="modal-box ev-box" id="ev-form" novalidate autocomplete="off">
              <h2 id="ev-title-h">${icon('calendar')} ${f.id ? 'Edit event' : 'New event'}</h2>
              <label class="field"><span>Title</span><input class="ev-title" name="title" value="${esc(f.title)}" maxlength="120" required></label>
              <label class="ev-check"><input type="checkbox" name="allDay" class="ev-allday" ${f.allDay ? 'checked' : ''}> All day</label>
              <div class="ev-dates">
                <label class="field"><span>Starts</span><input type="date" name="startDate" value="${esc(f.startDate)}"></label>
                <label class="field ev-time${f.allDay ? ' hidden' : ''}"><span>Time</span><input type="time" name="startTime" value="${esc(f.startTime)}"></label>
                <label class="field"><span>Ends</span><input type="date" name="endDate" value="${esc(f.endDate)}"></label>
                <label class="field ev-time${f.allDay ? ' hidden' : ''}"><span>Time</span><input type="time" name="endTime" value="${esc(f.endTime)}"></label>
              </div>
              <fieldset class="ev-tones"><legend>Colour</legend>
                ${TONES.map(([k, label]) => `<label class="ev-tone tone-${k}" title="${label}"><input type="radio" name="color" value="${k}" ${f.color === k ? 'checked' : ''}><i></i><span class="sr-only">${label}</span></label>`).join('')}
              </fieldset>
              <label class="field"><span>Notes</span><textarea name="description" rows="3">${esc(f.description)}</textarea></label>
              <p class="form-error ev-error" role="alert"></p>
              <div class="form-actions">
                <button type="submit" class="btn btn-primary ev-save">${icon('check')} <span>Save</span></button>
                <button type="button" class="btn btn-ghost ev-cancel">Cancel</button>
                ${f.id ? `<button type="button" class="btn btn-ghost ev-delete" style="margin-left:auto">${icon('trash-2')} Delete</button>` : ''}
              </div>
            </form>
          </div>`;
        };

        const template = () => `
      <div class="page cal">
        <header class="page-head row-between">
          <div class="cal-title"><h1>${esc(rangeLabel())}</h1></div>
          <div class="row">
            <div class="cal-nav" role="group" aria-label="Navigate">
              <button type="button" class="icon-btn cal-prev" aria-label="Previous">${icon('chevron-left')}</button>
              <button type="button" class="btn btn-sm cal-today">Today</button>
              <button type="button" class="icon-btn cal-next" aria-label="Next">${icon('chevron-right')}</button>
            </div>
            <div class="seg" role="group" aria-label="View">
              ${VIEWS.map(([k, label]) => `<button type="button" class="seg-opt cal-view${mode === k ? ' is-on' : ''}" data-view="${k}" aria-pressed="${mode === k}">${label}</button>`).join('')}
            </div>
            <button type="button" class="btn btn-ghost cal-refresh" aria-label="Reload events">${icon('refresh-cw', loading ? 'spin' : '')}</button>
            <button type="button" class="btn btn-primary cal-new">${icon('plus')} New event</button>
          </div>
        </header>

        ${error ? `<div class="callout" role="alert">${icon('alert-triangle')}<div><strong>Couldn't load events.</strong> ${esc(error)}</div>
          <button type="button" class="btn btn-sm cal-refresh">Retry</button></div>` : ''}

        <div class="cal-layout">
          <section class="card graph-stage card-quiet cal-main" aria-busy="${loading}">
            ${mode === 'month' ? monthView() : mode === 'agenda' ? agendaView() : timeGrid(visibleDays())}
          </section>
          <aside class="cal-side">${mini()}${upcoming()}</aside>
        </div>
        ${editing ? editor() : ''}
      </div>`;

        /* ----- rendering ----- */

        const afterRender = (scrollTop) => {
            const sc = $('#view-calendar .cal-scroll')[0];
            if (sc) {
                if (wantScroll) {
                    const h = new Date().getHours();
                    sc.scrollTop = Math.max(0, (Math.min(Math.max(h, 8), DAY_END - 6) - 1 - DAY_START) * HOUR_PX);
                    wantScroll = false;
                } else if (scrollTop != null) sc.scrollTop = scrollTop;
            }
            if (editing && editing.focus) { editing.focus = false; $('#view-calendar .ev-title').trigger('focus'); }
        };
        const draw = () => {
            if (!mounted) return Promise.resolve();
            const sc = $('#view-calendar .cal-scroll')[0];
            const keep = sc ? sc.scrollTop : null;
            return Promise.resolve(view.render({})).then(() => afterRender(keep));
        };

        const load = async () => {
            if (loading) return;
            loading = true; error = '';
            draw();
            try { events = (await api.list({ sort: 'start', order: 'asc' })).map(norm).filter(Boolean); }
            catch (e) { error = e.message; }
            loading = false;
            await draw();
            if (pending && !error) { const p = pending; pending = null; openNew(p.date); }
        };

        /* ----- editor ----- */

        const openNew = (date) => {
            const s = date ? new Date(date) : (() => { const x = new Date(); x.setMinutes(0, 0, 0); x.setHours(x.getHours() + 1); return x; })();
            const e = new Date(+s + 3600e3);
            editing = { id: '', title: '', description: '', allDay: false, color: 'azure', startDate: D.ymd(s), startTime: D.hm(s), endDate: D.ymd(e), endTime: D.hm(e), focus: true };
            draw();
        };
        const openEdit = (id) => {
            const ev = events.find((x) => x.id === id);
            if (!ev) return;
            editing = { id: ev.id, title: ev.title, description: ev.description, allDay: ev.allDay, color: ev.color, startDate: D.ymd(ev.s), startTime: D.hm(ev.s), endDate: D.ymd(ev.e), endTime: D.hm(ev.e), focus: true };
            draw();
        };
        const closeEditor = () => { editing = null; busy = false; draw(); };

        const readForm = () => {
            const $f = $('#ev-form');
            const v = (n) => String($f.find(`[name="${n}"]`).val() || '');
            const allDay = $f.find('[name=allDay]').is(':checked');
            const s = D.parse(v('startDate'), allDay ? '00:00' : v('startTime'));
            const e = D.parse(v('endDate'), allDay ? '23:59' : v('endTime'));
            return { title: v('title').trim(), description: v('description').trim(), allDay, color: $f.find('[name=color]:checked').val() || 'azure', s, e };
        };

        const save = async () => {
            if (busy || !editing) return;
            const f = readForm();
            const fail = (msg) => $('#view-calendar .ev-error').text(msg);
            if (!f.title) return fail('Give the event a title.');
            if (!f.s || !f.e) return fail('Enter a valid start and end date.');
            if (f.e < f.s) return fail('The event can\'t end before it starts.');

            busy = true;
            fail('');
            $('#view-calendar .ev-save').prop('disabled', true).find('span').text('Saving…');
            const payload = { title: f.title, description: f.description, allDay: f.allDay, color: f.color, start: f.s.toISOString(), end: f.e.toISOString() };
            try {
                const doc = editing.id ? await api.update(editing.id, payload) : await api.create(payload);
                const ev = norm(doc && (doc._id || doc.id) ? doc : { ...payload, _id: editing.id });
                if (ev) events = [...events.filter((x) => x.id !== ev.id), ev];
                anchor = D.sod(f.s);
                miniMonth = D.startOfMonth(anchor);
                toast('ok', editing.id ? 'Event updated' : 'Event created');
                closeEditor();
            } catch (e) {
                busy = false;
                $('#view-calendar .ev-save').prop('disabled', false).find('span').text('Save');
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
                events = events.filter((x) => x.id !== editing.id);
                toast('ok', 'Event deleted');
                closeEditor();
            } catch (e) {
                busy = false;
                $('#view-calendar .ev-error').text(e.message);
            }
        };

        /* ----- navigation ----- */

        const setMode = (m) => { mode = m; wantScroll = true; try { localStorage.setItem(VIEW_KEY, m); } catch { /* ignore */ } };
        const goTo = (d) => { anchor = D.sod(d); miniMonth = D.startOfMonth(anchor); };
        const step = (dir) => {
            if (mode === 'month') anchor = D.addMonths(anchor, dir);
            else anchor = D.addDays(anchor, dir * (mode === 'week' ? 7 : mode === 'day' ? 1 : 30));
            goTo(anchor);
            draw();
        };

        const events_ = {
            'click .cal-prev': () => step(-1),
            'click .cal-next': () => step(1),
            'click .cal-today': () => { goTo(new Date()); wantScroll = true; draw(); },
            'click .cal-view': (e) => { setMode(String($(e.currentTarget).data('view'))); draw(); },
            'click .cal-refresh': () => load(),
            'click .cal-new': () => {
                const d = new Date(anchor);
                if (!D.same(anchor, new Date())) d.setHours(9, 0, 0, 0); else { d.setTime(Date.now()); d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 1); }
                openNew(d);
            },
            'click [data-ev]': (e) => { e.stopPropagation(); openEdit(String($(e.currentTarget).data('ev'))); },
            'click [data-goto-day]': (e) => {
                e.stopPropagation();
                const d = D.parse(String($(e.currentTarget).data('gotoDay')));
                if (!d) return;
                goTo(d); setMode('day'); draw();
            },
            'click [data-pick]': (e) => { const d = D.parse(String($(e.currentTarget).data('pick'))); if (d) { goTo(d); draw(); } },
            'click .mini-nav': (e) => { miniMonth = D.addMonths(miniMonth, Number($(e.currentTarget).data('dir'))); draw(); },
            // empty space: start an event there
            'click .cal-cell': (e) => {
                const d = D.parse(String($(e.currentTarget).data('day')));
                if (d) { d.setHours(9, 0, 0, 0); openNew(d); }
            },
            'click .cal-col': (e) => {
                const $c = $(e.currentTarget);
                const day = D.parse(String($c.data('slotDay')));
                if (!day) return;
                const y = e.pageY - $c.offset().top;
                const mins = Math.round(((DAY_START * 60) + (y / HOUR_PX) * 60) / 30) * 30;
                day.setHours(0, mins, 0, 0);
                openNew(day);
            },
            'submit #ev-form': (e) => { e.preventDefault(); save(); },
            'click .ev-cancel': () => closeEditor(),
            'click .ev-delete': (e) => remove(e.currentTarget),
            'mousedown .ev-backdrop': (e) => { if ($(e.target).is('.ev-backdrop')) closeEditor(); },
            'change .ev-allday': (e) => { $('#view-calendar .ev-time').toggleClass('hidden', e.currentTarget.checked); },
        };

        const onKey = (e) => { if (e.key === 'Escape' && editing && mounted) closeEditor(); };

        const mount = () => {
            view = sb.View({ el: '#view-calendar', template, events: events_ });
            mounted = true;
            wantScroll = true;
            $(document).on('keydown.calendar', onKey);
            draw();
            load();
            tick = setInterval(() => { if (!editing && !document.hidden) draw(); }, 60000); // moves the "now" line
        };
        const unmount = () => {
            if (!mounted) return;
            mounted = false;
            clearInterval(tick);
            $(document).off('keydown.calendar', onKey);
            editing = null;
            view.destroy();
        };

        return {
            load() {
                sb.add('view:mount', (m) => { if (m.name === 'calendar') mount(); });
                sb.add('route:start', (m) => { if (mounted && m.path !== 'calendar') unmount(); });
                // other views can start an event: sb.emit('calendar:new', { date })
                sb.add('calendar:new', (req) => {
                    const date = req && req.date ? new Date(req.date) : null;
                    location.hash = 'calendar';
                    if (mounted && !loading) openNew(date);
                    else pending = { date };
                    return null;
                });
            },
            unload() { unmount(); },
        };
    });
}