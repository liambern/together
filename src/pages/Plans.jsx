import { useState } from 'react';
import { add, update, remove } from '../lib/store.js';
import { todayIso, relDay } from '../lib/dates.js';
import { PLAN_TYPES, planType } from '../lib/selectors.js';
import { Sheet, Empty } from '../components/ui.jsx';

const BLANK = { title: '', type: 'date', date: '', time: '', place: '', notes: '', done: false };

export default function Plans({ entries }) {
  const [tab, setTab] = useState('upcoming');
  const [editing, setEditing] = useState(null); // entry | 'new'
  const today = todayIso();
  const plans = entries.filter((e) => e.kind === 'plan');

  const sortKey = (p) => (p.data.date || '9999') + (p.data.time || '');
  let list;
  if (tab === 'upcoming')
    list = plans.filter((p) => !p.data.done && p.data.date && p.data.date >= today).sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
  else if (tab === 'someday')
    list = plans.filter((p) => !p.data.done && (!p.data.date || p.data.date < today)).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  else list = plans.filter((p) => p.data.done).sort((a, b) => sortKey(b).localeCompare(sortKey(a)));

  return (
    <div className="stack">
      <div className="title-row">
        <h1 className="page-title">Plans</h1>
        <button className="btn btn-primary" onClick={() => setEditing('new')}>+ New</button>
      </div>

      <div className="seg">
        {[['upcoming', 'Upcoming'], ['someday', 'Ideas & someday'], ['done', 'Done']].map(([id, label]) => (
          <button key={id} className={'seg-btn' + (tab === id ? ' on' : '')} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {list.length === 0 && (
        <Empty emoji={tab === 'done' ? '🎈' : '🗺️'}>
          {tab === 'upcoming' ? 'No dated plans yet. Add a date night!' : tab === 'someday' ? 'Collect ideas for things to do together.' : 'Nothing done yet.'}
        </Empty>
      )}

      {list.map((p) => (
        <div key={p.id} className={'card plan' + (p.data.done ? ' is-done' : '')}>
          <button
            className={'check' + (p.data.done ? ' on' : '')}
            aria-label={p.data.done ? 'Mark not done' : 'Mark done'}
            onClick={() => update(p.id, { done: !p.data.done })}
          >
            {p.data.done ? '✓' : ''}
          </button>
          <button className="plan-body" onClick={() => setEditing(p)}>
            <div className="plan-title">{planType(p.data.type).emoji} {p.data.title}</div>
            <div className="muted small">
              {[p.data.date && relDay(p.data.date), p.data.time, p.data.place].filter(Boolean).join(' · ')}
              {p.created_by && <span> · by {p.created_by}</span>}
            </div>
            {p.data.notes && <div className="plan-notes">{p.data.notes}</div>}
          </button>
        </div>
      ))}

      {editing && (
        <PlanEditor
          key={editing === 'new' ? 'new' : editing.id}
          entry={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function PlanEditor({ entry, onClose }) {
  const [f, setF] = useState(entry ? { ...BLANK, ...entry.data } : BLANK);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function save() {
    if (!f.title.trim()) return;
    const data = { ...f, title: f.title.trim() };
    if (entry) update(entry.id, data);
    else add('plan', data);
    onClose();
  }
  return (
    <Sheet open title={entry ? 'Edit plan' : 'New plan'} onClose={onClose}>
      <label className="field">
        <span>What</span>
        <input autoFocus value={f.title} placeholder="Sushi night, beach trip…" onChange={set('title')} onKeyDown={(e) => e.key === 'Enter' && save()} />
      </label>
      <div className="chips">
        {PLAN_TYPES.map((t) => (
          <button key={t.id} className={'chip' + (f.type === t.id ? ' chip-on' : '')} onClick={() => setF({ ...f, type: t.id })}>
            {t.emoji} {t.label}
          </button>
        ))}
      </div>
      <div className="two">
        <label className="field"><span>Date</span><input type="date" value={f.date} onChange={set('date')} /></label>
        <label className="field"><span>Time</span><input type="time" value={f.time} onChange={set('time')} /></label>
      </div>
      <label className="field"><span>Where</span><input value={f.place} placeholder="optional" onChange={set('place')} /></label>
      <label className="field"><span>Notes</span><textarea rows={3} value={f.notes} placeholder="optional" onChange={set('notes')} /></label>
      <div className="btn-row">
        {entry && (
          <button className="btn btn-danger" onClick={() => { if (confirm('Delete this plan?')) { remove(entry.id); onClose(); } }}>
            Delete
          </button>
        )}
        <button className="btn btn-primary" disabled={!f.title.trim()} onClick={save}>Save</button>
      </div>
    </Sheet>
  );
}
