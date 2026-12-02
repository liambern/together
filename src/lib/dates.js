// All dates in the app are local calendar days stored as 'YYYY-MM-DD'.
const pad = (n) => String(n).padStart(2, '0');

export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (d, n) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() + n);
  return x;
};
export const todayIso = () => iso(new Date());
export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);

const LOCALE = 'en-GB';
const fmt = (opts) => new Intl.DateTimeFormat(LOCALE, opts);
const weekdayLong = fmt({ weekday: 'long' });
const weekdayShort = fmt({ weekday: 'short' });
const dayMonth = fmt({ weekday: 'short', day: 'numeric', month: 'short' });
const monthYear = fmt({ month: 'long', year: 'numeric' });

export const weekdayName = (s) => weekdayLong.format(parse(s));
export const weekdayShortName = (s) => weekdayShort.format(parse(s));
export const prettyDate = (s) => dayMonth.format(parse(s));
export const monthTitle = (d) => monthYear.format(d);

/** "Today", "Tomorrow", "Friday", "Sat 14 Dec" … */
export function relDay(s) {
  const n = diffDays(todayIso(), s);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  if (n > 1 && n < 7) return weekdayName(s);
  return prettyDate(s);
}

/** "in 3 days", "today", "2 weeks ago" … */
export function inDays(s) {
  const n = diffDays(todayIso(), s);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n > 1) return `in ${n} days`;
  if (n === -1) return 'yesterday';
  return `${-n} days ago`;
}

export function defaultWeekStart() {
  try {
    const loc = new Intl.Locale(navigator.language || 'en');
    const info = loc.getWeekInfo ? loc.getWeekInfo() : loc.weekInfo;
    if (info && info.firstDay) return info.firstDay % 7; // 7 (Sunday) -> 0
  } catch {}
  return 1;
}

/** Start of the week containing d. weekStart: 0 = Sunday … 6 = Saturday */
export function startOfWeek(d, weekStart) {
  const back = (d.getDay() - weekStart + 7) % 7;
  return addDays(d, -back);
}

export function weekDays(start) {
  return Array.from({ length: 7 }, (_, i) => iso(addDays(start, i)));
}

/** 6x7 grid of iso dates covering the given month */
export function monthGrid(year, month, weekStart) {
  const first = new Date(year, month, 1);
  const start = startOfWeek(first, weekStart);
  return Array.from({ length: 42 }, (_, i) => iso(addDays(start, i)));
}
