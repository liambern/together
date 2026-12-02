import { go } from '../lib/router.js';
import { todayIso, addDays, iso, startOfWeek, weekDays, relDay, inDays, diffDays, parse, weekdayShortName } from '../lib/dates.js';
import { byDate, nextTogether, upcomingPlans, openGroceries, planType } from '../lib/selectors.js';
import { timeRange } from '../components/ui.jsx';

export default function Home({ entries, settings, session }) {
  const today = todayIso();
  const tomorrow = iso(addDays(new Date(), 1));
  const shifts = byDate(entries, 'shift');
  const together = byDate(entries, 'together');
  const next = nextTogether(entries);
  const plans = upcomingPlans(entries).slice(0, 3);
  const groceries = openGroceries(entries);
  const week = weekDays(startOfWeek(new Date(), settings.weekStart));
  const who = settings.workerName || 'Diana';
  const daysTogether = settings.anniversary ? diffDays(settings.anniversary, today) : null;

  const shiftLine = (d) => {
    const s = shifts[d];
    if (!s) return <span className="muted">Nothing entered</span>;
    return (
      <span>
        {s.data.emoji} <b>{s.data.label}</b> {timeRange(s.data) && <span className="muted">· {timeRange(s.data)}</span>}
      </span>
    );
  };

  return (
    <div className="stack">
      <section className="hero">
        <div className="hero-hello">Hi {session.me || 'there'} 👋</div>
        {daysTogether !== null && daysTogether >= 0 && (
          <div className="hero-sub">💞 {daysTogether.toLocaleString()} days together</div>
        )}
      </section>

      <button className="card card-love" onClick={() => go('/together')}>
        <div className="card-label">Next time together</div>
        {next ? (
          <>
            <div className="big">
              {next.data.date === today ? 'Today! 💗' : relDay(next.data.date)}
            </div>
            <div className="muted">
              {diffDays(today, next.data.date) > 1 && inDays(next.data.date) + ' · '}
              {next.data.status === 'maybe' ? '💭 maybe' : '🔒 locked'}
            </div>
          </>
        ) : (
          <div className="muted">No days locked in yet — tap to pick some</div>
        )}
      </button>

      <button className="card" onClick={() => go('/work')}>
        <div className="card-label">{who}’s work</div>
        <div className="row-line"><span className="row-key">Today</span>{shiftLine(today)}</div>
        <div className="row-line"><span className="row-key">Tomorrow</span>{shiftLine(tomorrow)}</div>
      </button>

      <button className="card" onClick={() => go('/together')}>
        <div className="card-label">This week</div>
        <div className="week-strip">
          {week.map((d) => {
            const t = together[d];
            return (
              <div key={d} className={'ws-day' + (d === today ? ' is-today' : '') + (t ? ' is-' + (t.data.status || 'locked') : '')}>
                <div className="ws-name">{weekdayShortName(d).slice(0, 2)}</div>
                <div className="ws-num">{parse(d).getDate()}</div>
                <div className="ws-shift">{shifts[d]?.data.emoji || ''}</div>
                <div className="ws-heart">{t ? (t.data.status === 'maybe' ? '💭' : '💗') : ''}</div>
              </div>
            );
          })}
        </div>
      </button>

      <button className="card" onClick={() => go('/plans')}>
        <div className="card-label">Coming up</div>
        {plans.length ? (
          plans.map((p) => (
            <div className="row-line" key={p.id}>
              <span className="row-key">{relDay(p.data.date)}</span>
              <span>{planType(p.data.type).emoji} {p.data.title}{p.data.time ? <span className="muted"> · {p.data.time}</span> : ''}</span>
            </div>
          ))
        ) : (
          <div className="muted">No plans yet</div>
        )}
      </button>

      <button className="card" onClick={() => go('/groceries')}>
        <div className="card-label">Groceries</div>
        {groceries.length ? (
          <div>
            <b>{groceries.length}</b> to buy
            <span className="muted"> · {groceries.slice(0, 4).map((g) => g.data.name).join(', ')}{groceries.length > 4 ? '…' : ''}</span>
          </div>
        ) : (
          <div className="muted">List is empty ✨</div>
        )}
      </button>
    </div>
  );
}
