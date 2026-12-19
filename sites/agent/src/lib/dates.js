// dates: small local-time helpers shared by the calendar and tasks views.
export const DAY = 86400000;
export const pad = (n) => String(n).padStart(2, '0');

export const sod = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const same = (a, b) => sod(a).getTime() === sod(b).getTime();
export const startOfWeek = (d) => addDays(sod(d), -((sod(d).getDay() + 6) % 7)); // weeks start on Monday
export const startOfMonth = (d) => { const x = sod(d); x.setDate(1); return x; };
export const addMonths = (d, n) => { const x = startOfMonth(d); x.setMonth(x.getMonth() + n); return x; };
export const dayDiff = (d) => Math.round((sod(d) - sod(new Date())) / DAY);

export const time = (d) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
export const shortDate = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
export const longDate = (d) => d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
export const monthYear = (d) => d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
export const weekday = (d) => d.toLocaleDateString('en-US', { weekday: 'short' });

export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** 'YYYY-MM-DD' (+ optional 'HH:MM') -> local Date, or null when it isn't a real date. */
export const parse = (date, timeStr = '00:00') => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ''));
    const t = /^(\d{1,2}):(\d{2})$/.exec(String(timeStr || '00:00'));
    if (!m || !t) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3], +t[1], +t[2], 0, 0);
    return Number.isNaN(d.getTime()) || d.getMonth() !== +m[2] - 1 ? null : d;
};

export const relativeDay = (d) => {
    const n = dayDiff(d);
    if (n === 0) return 'Today';
    if (n === 1) return 'Tomorrow';
    if (n === -1) return 'Yesterday';
    if (n > 1 && n < 7) return d.toLocaleDateString('en-US', { weekday: 'long' });
    return shortDate(d);
};

