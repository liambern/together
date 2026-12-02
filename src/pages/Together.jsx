import { useState } from 'react';
import { setForDate } from '../lib/store.js';
import { toast } from '../components/ui.jsx';
import { todayIso, addDays, iso, startOfWeek, weekDays, parse, weekdayShortName, relDay, inDays, prettyDate, diffDays } from '../lib/dates.js';
import { byDate, nextTogether, upcomingPlans, planType } from '../lib/selectors.js';

const NEXT = { none: 'locked', locked: 'maybe', maybe: 'none' };

export default function Together({ entries, settings }) {
  const [from, setFrom] = useState(0); // week offset of first shown week
  const today = todayIso();
  const together = byDate(entries, 'together');
  const shifts = byDate(entries, 'shift');
  const plansByDate = {};
  upcomingPlans(entries).forEach((p) => (plansByDate[p.data.date] ||= []).push(p));
  const base = startOfWeek(new Date(), settings.weekStart);
  const weeks = Array.from({ length: 6 }, (_, i) => weekDays(addDays(base, (from + i) * 7)));
  const next = nextTogether(entries);
  const who = settings.workerName || 'Diana';

  const monthPrefix = today.slice(0, 7);
  const thisMonth = Object.values(together).filter(
    (t) => t.data.date.startsWith(monthPrefix) && (t.data.status || 'locked') === 'locked',
  ).length;

  function tap(d) {
    const cur = together[d];
    const state = NEXT[cur ? cur.data.status || 'locked' : 'none'];
    setForDate('together', d, state === 'none' ? null : { status: state });
  }

  function copyWeek(days) {
    const marked = days.filter((d) => together[d]);
    if (!marked.length) return toast('Nothing to copy in that week');
    marked.forEach((d) => setForDate('together', iso(addDays(parse(d), 7)), { status: together[d].data.status || 'locked' }));
    toast(`Copied ${marked.length} day${marked.length > 1 ? 's' : ''} to the next week`);
  }

  const weekLabel = (i, days) => {
    const n = from + i;
    if (n === 0) return 'This week';
    if (n === 1) return 'Next week';
    if (n === -1) return 'Last week';
    return `${prettyDate(days[0]).replace(/^\w+ /, '')} – ${prettyDate(days[6]).replace(/^\w+ /, '')}`;
  };

  return (
    <div className="stack">
      <h1 className="page-title">Our days</h1>

      <div className="card card-love">
        <div className="card-label">Next together</div>
        {next ? (
          <div className="big">{next.data.date === today ? 'Today! 💗' : `${relDay(next.data.date)}`}</div>
        ) : (
          <div className="muted">Tap days below to lock them in</div>
        )}
        <div className="muted">
          {next && diffDays(today, next.data.date) > 1 && inDays(next.data.date) + ' · '}
          {thisMonth} locked day{thisMonth === 1 ? '' : 's'} this month
        </div>
      </div>

      <div className="legend">
        <span>Tap a day:</span>
        <span className="lg lg-locked">🔒 Together</span>
        <span>→</span>
        <span className="lg lg-maybe">💭 Maybe</span>
        <span>→</span>
        <span className="lg">clear</span>
      </div>

      <div className="week-nav">
        <button className="btn btn-small" onClick={() => setFrom(from - 1)}>‹ Earlier</button>
        {from !== 0 && <button className="btn btn-small" onClick={() => setFrom(0)}>Today</button>}
        <button className="btn btn-small" onClick={() => setFrom(from + 1)}>Later ›</button>
      </div>

      {weeks.map((days, i) => (
        <div className="card week" key={days[0]}>
          <div className="week-head">
            <span className="card-label">{weekLabel(i, days)}</span>
            <button className="link-btn" onClick={() => copyWeek(days)} title="Copy these days to the following week">
              copy to next week ↓
            </button>
          </div>
          <div className="week-row">
            {days.map((d) => {
              const t = together[d];
              const st = t ? t.data.status || 'locked' : 'none';
              const s = shifts[d];
              const past = d < today;
              return (
                <button
                  key={d}
                  className={`wd wd-${st}` + (d === today ? ' is-today' : '') + (past ? ' past' : '')}
                  onClick={() => tap(d)}
                  aria-label={`${prettyDate(d)}: ${st === 'none' ? 'not planned' : st}`}
                >
                  <span className="wd-name">{weekdayShortName(d).slice(0, 2)}</span>
                  <span className="wd-num">{parse(d).getDate()}</span>
                  <span className="wd-state">{st === 'locked' ? '🔒' : st === 'maybe' ? '💭' : ''}</span>
                  <span className="wd-shift" title={s ? `${who}: ${s.data.label}` : ''}>{s ? s.data.emoji : ''}</span>
                  {plansByDate[d] && <span className="wd-plan">{planType(plansByDate[d][0].data.type).emoji}</span>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <p className="hint">Small icons show {who}’s shift and any plans that day.</p>
    </div>
  );
}
