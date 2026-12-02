import { todayIso } from './dates.js';

export const byDate = (entries, kind) => {
  const m = {};
  for (const e of entries) if (e.kind === kind && e.data.date) m[e.data.date] = e;
  return m;
};

export function nextTogether(entries) {
  const t = todayIso();
  return entries
    .filter((e) => e.kind === 'together' && e.data.date >= t)
    .sort((a, b) => a.data.date.localeCompare(b.data.date))[0];
}

export function upcomingPlans(entries) {
  const t = todayIso();
  return entries
    .filter((e) => e.kind === 'plan' && !e.data.done && e.data.date && e.data.date >= t)
    .sort((a, b) => (a.data.date + (a.data.time || '')).localeCompare(b.data.date + (b.data.time || '')));
}

export const openGroceries = (entries) =>
  entries
    .filter((e) => e.kind === 'grocery' && !e.data.done && !e.data.archived)
    .sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));

export const PLAN_TYPES = [
  { id: 'date', label: 'Date', emoji: '💕' },
  { id: 'trip', label: 'Trip', emoji: '✈️' },
  { id: 'event', label: 'Event', emoji: '🎉' },
  { id: 'idea', label: 'Idea', emoji: '💡' },
  { id: 'todo', label: 'To-do', emoji: '✅' },
];
export const planType = (id) => PLAN_TYPES.find((p) => p.id === id) || PLAN_TYPES[3];
