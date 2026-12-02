import { useState } from 'react';
import { setForDate } from '../lib/store.js';
import { go } from '../lib/router.js';
import { todayIso, monthGrid, monthTitle, parse, weekDays, startOfWeek, weekdayShortName, relDay } from '../lib/dates.js';
import { byDate } from '../lib/selectors.js';
import { Sheet, timeRange } from '../components/ui.jsx';

export default function Work({ entries, settings }) {
  const who = settings.workerName || 'Diana';
  const types = settings.shiftTypes || [];
  const [offset, setOffset] = useState(0);
  const [brush, setBrush] = useState(types[0]?.id || 'clear');
  const [editing, setEditing] = useState(null); // iso date
  const now = new Date();
  const view = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const grid = monthGrid(view.getFullYear(), view.getMonth(), settings.weekStart);
  const heads = weekDays(startOfWeek(new Date(), settings.weekStart)).map((d) => weekdayShortName(d).slice(0, 2));
  const shifts = byDate(entries, 'shift');
  const together = byDate(entries, 'together');
  const today = todayIso();

  function tap(d) {
    const cur = shifts[d];
    if (brush === 'clear') return setForDate('shift', d, null);
    const t = types.find((x) => x.id === brush);
    if (!t) return;
    if (cur && cur.data.typeId === t.id) return setEditing(d);
    setForDate('shift', d, { typeId: t.id, label: t.label, emoji: t.emoji, start: t.start, end: t.end, note: '' });
  }

  const upcoming = Object.values(shifts)
    .filter((s) => s.data.date >= today)
    .sort((a, b) => a.data.date.localeCompare(b.data.date))
    .slice(0, 10);

  return (
    <div className="stack">
      <h1 className="page-title">{who}’s work</h1>

      <div className="chips" role="radiogroup" aria-label="Shift to paint">
        {types.map((t) => (
          <button key={t.id} className={'chip' + (brush === t.id ? ' chip-on' : '')} onClick={() => setBrush(t.id)}>
            {t.emoji} {t.label}
          </button>
        ))}
        <button className={'chip' + (brush === 'clear' ? ' chip-on' : '')} onClick={() => setBrush('clear')}>
          🧽 Clear
        </button>
        <button className="chip chip-ghost" onClick={() => go('/settings')}>✏️ Edit types</button>
      </div>
      <p className="hint">Pick a shift, then tap days to fill them in. Tap a filled day again to change its times.</p>

      <div className="card cal">
        <div className="cal-head">
          <button className="icon-btn" onClick={() => setOffset(offset - 1)} aria-label="Previous month">‹</button>
          <button className="cal-title" onClick={() => setOffset(0)}>{monthTitle(view)}</button>
          <button className="icon-btn" onClick={() => setOffset(offset + 1)} aria-label="Next month">›</button>
        </div>
        <div className="cal-grid">
          {heads.map((h, i) => <div key={i} className="cal-dow">{h}</div>)}
          {grid.map((d) => {
            const s = shifts[d];
            const out = parse(d).getMonth() !== view.getMonth();
            return (
              <button
                key={d}
                className={'cal-day' + (out ? ' out' : '') + (d === today ? ' is-today' : '') + (s ? ' has-shift' : '')}
                onClick={() => tap(d)}
              >
                <span className="cal-num">{parse(d).getDate()}</span>
                <span className="cal-emoji">{s ? s.data.emoji || '•' : ''}</span>
                {together[d] && <span className="cal-dot" title="Together" />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="card">
        <div className="card-label">Upcoming</div>
        {upcoming.length ? (
          upcoming.map((s) => (
            <button className="row-line row-btn" key={s.id} onClick={() => setEditing(s.data.date)}>
              <span className="row-key">{relDay(s.data.date)}</span>
              <span>
                {s.data.emoji} {s.data.label}
                {timeRange(s.data) && <span className="muted"> · {timeRange(s.data)}</span>}
                {s.data.note && <span className="muted"> · {s.data.note}</span>}
              </span>
            </button>
          ))
        ) : (
          <div className="muted">Nothing entered yet</div>
        )}
      </div>

      {editing && shifts[editing] && (
        <ShiftEditor key={editing} date={editing} entry={shifts[editing]} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}

function ShiftEditor({ date, entry, onClose }) {
  const [form, setForm] = useState({ ...entry.data });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <Sheet open title={`${form.emoji} ${form.label} · ${relDay(date)}`} onClose={onClose}>
      <div className="two">
        <label className="field"><span>Start</span><input type="time" value={form.start} onChange={set('start')} /></label>
        <label className="field"><span>End</span><input type="time" value={form.end} onChange={set('end')} /></label>
      </div>
      <label className="field"><span>Note</span><input value={form.note || ''} placeholder="optional" onChange={set('note')} /></label>
      <div className="btn-row">
        <button className="btn btn-danger" onClick={() => { setForDate('shift', date, null); onClose(); }}>Remove</button>
        <button className="btn btn-primary" onClick={() => { setForDate('shift', date, form); onClose(); }}>Save</button>
      </div>
    </Sheet>
  );
}
