import { useState } from 'react';
import { add, update, remove } from '../lib/store.js';
import { Empty, toast } from '../components/ui.jsx';

const norm = (s) => s.trim().toLowerCase();

export default function Groceries({ entries }) {
  const [text, setText] = useState('');
  const items = entries.filter((e) => e.kind === 'grocery');
  const open = items.filter((e) => !e.data.done && !e.data.archived).sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
  const done = items.filter((e) => e.data.done && !e.data.archived);
  const archived = items.filter((e) => e.data.archived);

  const q = norm(text);
  const suggestions = archived
    .filter((e) => !q || norm(e.data.name).includes(q))
    .sort((a, b) => (b.data.count || 1) - (a.data.count || 1) || a.data.name.localeCompare(b.data.name))
    .slice(0, q ? 6 : 10);

  function addItem(name) {
    name = name.trim();
    if (!name) return;
    const same = items.find((e) => norm(e.data.name) === norm(name));
    if (same && !same.data.archived && !same.data.done) {
      toast(`${same.data.name} is already on the list`);
    } else if (same) {
      update(same.id, { name, done: false, archived: false, count: (same.data.count || 1) + 1 });
    } else {
      add('grocery', { name, done: false, archived: false, count: 1 });
    }
    setText('');
  }

  function clearDone() {
    done.forEach((e) => update(e.id, { archived: true, done: false }));
  }

  return (
    <div className="stack">
      <h1 className="page-title">Groceries</h1>

      <form className="add-bar" onSubmit={(e) => { e.preventDefault(); addItem(text); }}>
        <input value={text} placeholder="Add an item…" onChange={(e) => setText(e.target.value)} aria-label="New item" />
        <button className="btn btn-primary" disabled={!text.trim()}>Add</button>
      </form>

      {suggestions.length > 0 && (
        <div className="chips chips-scroll">
          {suggestions.map((s) => (
            <button key={s.id} className="chip" onClick={() => addItem(s.data.name)}>+ {s.data.name}</button>
          ))}
        </div>
      )}

      {open.length === 0 && done.length === 0 && <Empty emoji="🧺">The list is empty. Add what you need!</Empty>}

      {open.length > 0 && (
        <div className="card list">
          {open.map((e) => (
            <div className="item" key={e.id}>
              <button className="check" aria-label={`Got ${e.data.name}`} onClick={() => update(e.id, { done: true })} />
              <span className="item-name" onClick={() => update(e.id, { done: true })}>{e.data.name}</span>
              {e.created_by && <span className="muted small">{e.created_by}</span>}
              <button className="icon-btn small" aria-label={`Remove ${e.data.name}`} onClick={() => update(e.id, { archived: true })}>✕</button>
            </div>
          ))}
        </div>
      )}

      {done.length > 0 && (
        <div className="card list">
          <div className="week-head">
            <span className="card-label">In the cart ({done.length})</span>
            <button className="link-btn" onClick={clearDone}>Clear</button>
          </div>
          {done.map((e) => (
            <div className="item is-done" key={e.id}>
              <button className="check on" aria-label={`Put back ${e.data.name}`} onClick={() => update(e.id, { done: false })}>✓</button>
              <span className="item-name" onClick={() => update(e.id, { done: false })}>{e.data.name}</span>
            </div>
          ))}
        </div>
      )}

      {archived.length > 0 && (
        <details className="history">
          <summary className="muted small">Remembered items ({archived.length})</summary>
          <div className="chips">
            {archived.map((e) => (
              <span key={e.id} className="chip chip-static">
                {e.data.name}
                <button className="chip-x" aria-label={`Forget ${e.data.name}`} onClick={() => remove(e.id)}>✕</button>
              </span>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
