// Calendar feeds (one-way: app -> Google Calendar). See supabase/calendar.sql.

/** Read-only feed token: sha256("<couple code>:calendar") as hex. It can't be turned back into the couple code. */
export async function calendarToken(couple) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${couple}:calendar`));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** feed: 'work' (shifts) or 'us' (days together + plans) */
export function feedUrl(session, token, feed) {
  return `${session.url}/rest/v1/rpc/calendar?token=${token}&feed=${feed}&apikey=${encodeURIComponent(session.key)}`;
}

/** Opens Google Calendar's "Add calendar from URL" prompt for this feed. */
export function googleSubscribeUrl(url) {
  return 'https://calendar.google.com/calendar/r?cid=' + encodeURIComponent(url.replace(/^https:/, 'webcal:'));
}

/** 'ok' | 'missing' (calendar.sql not run yet) | 'error' */
export async function checkFeed(url) {
  try {
    const res = await fetch(url);
    if (res.ok) return 'ok';
    const body = await res.text();
    return /could not find the function|PGRST202/i.test(body) ? 'missing' : 'error';
  } catch {
    return 'error';
  }
}

export const browserTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
};
