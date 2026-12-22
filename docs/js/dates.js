// Local days as 'YYYY-MM-DD' strings.
const p2 = n => String(n).padStart(2, '0');
export const dayStr = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return dayStr(d); };
export const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
/** 1 = Monday … 7 = Sunday */
export const weekday = s => toDate(s).getDay() || 7;
export const monday = s => addDays(s, 1 - weekday(s));
export const hhmm = (d = new Date()) => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
export const fmtDay = (s, o = { weekday: 'short', day: 'numeric', month: 'short' }) => toDate(s).toLocaleDateString(undefined, o);
export const dayName = (wd, style = 'long') => toDate(addDays('2026-01-05', wd - 1)).toLocaleDateString(undefined, { weekday: style });
export const relDay = (s, today = dayStr()) => s === today ? 'Today' : s === addDays(today, -1) ? 'Yesterday' : s === addDays(today, 1) ? 'Tomorrow' : fmtDay(s, { weekday: 'long', day: 'numeric', month: 'long' });

/** 'HH:mm' in the phone's own time format. */
export const clock = t => new Date(`2026-01-01T${t}`).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
