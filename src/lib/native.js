// Bridge to the Android app (home-screen widgets). Does nothing in a normal browser.
import { Capacitor, registerPlugin } from '@capacitor/core';
import { todayIso, addDays, iso } from './dates.js';

export const isNative = Capacitor.isNativePlatform();
const Widget = isNative ? registerPlugin('TogetherWidget') : null;

/** Data the widgets show. The Android side computes the same shape when it refreshes on its own. */
export function buildSnapshot(entries) {
  const today = todayIso();
  const until = iso(addDays(new Date(), 30));
  const s = entries.find((e) => e.kind === 'settings');
  const workerName = (s && s.data.workerName) || 'Diana';
  const together = entries
    .filter((e) => e.kind === 'together' && e.data.date >= today)
    .map((e) => ({ date: e.data.date, status: e.data.status || 'locked' }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 30);
  const shifts = entries
    .filter((e) => e.kind === 'shift' && e.data.date >= today && e.data.date <= until)
    .map((e) => ({
      date: e.data.date,
      label: e.data.label || '',
      emoji: e.data.emoji || '',
      start: e.data.start || '',
      end: e.data.end || '',
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const groceries = entries
    .filter((e) => e.kind === 'grocery' && !e.data.done && !e.data.archived)
    .sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''))
    .map((e) => e.data.name);
  return { workerName, together, shifts, groceries };
}

export function pushWidget(session, entries) {
  if (!Widget) return;
  const cloud = session && session.mode === 'cloud';
  Widget.update({
    url: cloud ? session.url : '',
    key: cloud ? session.key : '',
    couple: cloud ? session.couple : '',
    snapshot: JSON.stringify(buildSnapshot(entries || [])),
  }).catch((e) => console.warn('widget update failed', e));
}

/** Widgets open the app on a specific page. */
export function listenForRoutes(go) {
  if (!Widget) return;
  window.__openRoute = (r) => {
    go(r);
    Widget.consumeRoute().catch(() => {});
  };
  Widget.consumeRoute()
    .then((res) => res && res.route && go(res.route))
    .catch(() => {});
}
