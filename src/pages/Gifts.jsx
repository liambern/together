import { Fragment, useState } from 'react';
import { add, update, remove, sameName } from '../lib/store.js';
import { Sheet, Empty } from '../components/ui.jsx';

const US = '__us__'; // shared wishes for the two of you (house, trips…)
const BLANK = { title: '', link: '', price: '', notes: '', love: false };

const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};
const withScheme = (url) => (url && !/^https?:\/\//i.test(url) ? 'https://' + url : url);

export default function Gifts({ entries, settings, session }) {
  const me = session.me || 'Me';
  const people = settings.people?.length ? settings.people : [me];
  const partner = people.find((p) => !sameName(p, me));
  const sides = [people.find((p) => sameName(p, me)) || me, partner, US].filter(Boolean);
  const [side, setSide] = useState(sides[0]);
  const [editing, setEditing] = useState(null); // entry | 'new'
  const [showGot, setShowGot] = useState(false);
  const shared = side === US;
  const mine = sameName(side, me);
  const canEdit = mine || shared;
  const label = (p) => (p === US ? '🏠 Us' : sameName(p, me) ? '🎁 Me' : `🎁 ${p}`);

  const gifts = entries.filter((e) => e.kind === 'gift' && sameName(e.data.owner, side));
  const open = gifts
    .filter((g) => !g.data.got)
    .sort((a, b) => (b.data.love ? 1 : 0) - (a.data.love ? 1 : 0) || (b.created_at || '').localeCompare(a.created_at || ''));
  const got = gifts.filter((g) => g.data.got);

  return (
    <div className="stack">
      <div className="title-row">
        <h1 className="page-title">Gift ideas</h1>
        {canEdit && <button className="btn btn-primary" onClick={() => setEditing('new')}>+ Add</button>}
      </div>

      <div className="seg">
        {sides.map((p, i) => (
          <Fragment key={p}>
            {i === sides.length - 1 && !partner && <span key="ghost" className="seg-btn seg-ghost">Partner</span>}
            <button className={'seg-btn' + (sameName(p, side) ? ' on' : '')} onClick={() => setSide(p)}>
              {label(p)}
            </button>
          </Fragment>
        ))}
      </div>
      <p className="hint">
        {shared
          ? 'Things for both of you — the home, trips, things to share. You can both add and tick off.'
          : mine
            ? 'Things you’d love to get. Your partner can see this list.'
            : `${side} added these. Tap “I’ll get this” to remember — ${side} won’t see it.`}
      </p>
      {!partner && (
        <p className="hint">Your partner’s side appears once they open the app on their phone.</p>
      )}

      {open.length === 0 && (
        <Empty emoji={shared ? '🏠' : '🎁'}>
          {shared ? 'Add things you’d like to get together — a new sofa, plants, a coffee machine…'
            : mine ? 'Add things you wish for — big or small.' : `${side} hasn’t added anything yet.`}
        </Empty>
      )}

      {open.map((g) => {
        const host = hostOf(withScheme(g.data.link));
        return (
          <div key={g.id} className={'card gift' + (!mine && g.data.reserved ? ' is-reserved' : '')}>
            <button className="plan-body" onClick={() => canEdit && setEditing(g)} disabled={!canEdit}>
              <div className="plan-title">{g.data.love ? '❤️ ' : ''}{g.data.title}</div>
              {(g.data.price || host) && (
                <div className="muted small">{[g.data.price, host].filter(Boolean).join(' · ')}</div>
              )}
              {g.data.notes && <div className="plan-notes">{g.data.notes}</div>}
            </button>
            <div className="gift-actions">
              {g.data.link && (
                <a className="btn btn-small" href={withScheme(g.data.link)} target="_blank" rel="noreferrer">Open link ↗</a>
              )}
              {shared && (
                <button
                  className={'btn btn-small' + (g.data.reservedBy ? ' btn-primary' : '')}
                  onClick={() => update(g.id, { reservedBy: g.data.reservedBy ? '' : me })}
                >
                  {!g.data.reservedBy ? 'I’ll get this'
                    : sameName(g.data.reservedBy, me) ? '🛒 You’re getting this' : `🛒 ${g.data.reservedBy} is getting this`}
                </button>
              )}
              {!mine && !shared && (
                <button
                  className={'btn btn-small' + (g.data.reserved ? ' btn-primary' : '')}
                  onClick={() => update(g.id, { reserved: !g.data.reserved })}
                >
                  {g.data.reserved ? '🤫 You’re getting this' : 'I’ll get this'}
                </button>
              )}
              {canEdit && (
                <button className="btn btn-small" onClick={() => update(g.id, { got: true })}>{shared ? 'Bought ✓' : 'Got it 🎉'}</button>
              )}
            </div>
          </div>
        );
      })}

      {got.length > 0 && (
        <details className="history" open={showGot} onToggle={(e) => setShowGot(e.currentTarget.open)}>
          <summary className="muted small">{shared ? 'Already bought' : 'Already received'} ({got.length})</summary>
          <div className="card list">
            {got.map((g) => (
              <div className="item is-done" key={g.id}>
                <span className="item-name">{g.data.title}</span>
                {canEdit && (
                  <button className="link-btn" onClick={() => update(g.id, { got: false })}>put back</button>
                )}
              </div>
            ))}
          </div>
        </details>
      )}

      {editing && (
        <GiftEditor
          key={editing === 'new' ? 'new' : editing.id}
          entry={editing === 'new' ? null : editing}
          owner={side}
          shared={shared}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function GiftEditor({ entry, owner, shared, onClose }) {
  const [f, setF] = useState(entry ? { ...BLANK, ...entry.data } : BLANK);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function save() {
    if (!f.title.trim()) return;
    const data = { ...f, title: f.title.trim(), link: f.link.trim() };
    if (entry) update(entry.id, data);
    else add('gift', { ...data, owner, got: false, reserved: false, reservedBy: '' });
    onClose();
  }
  return (
    <Sheet open title={(entry ? 'Edit ' : 'New ') + (shared ? 'thing for us' : 'wish')} onClose={onClose}>
      <label className="field">
        <span>{shared ? 'What should we get?' : 'What would you like?'}</span>
        <input autoFocus value={f.title} placeholder={shared ? 'A new sofa, a coffee machine, plants…' : 'Noise-cancelling headphones, a pottery class…'} onChange={set('title')} onKeyDown={(e) => e.key === 'Enter' && save()} />
      </label>
      <label className="field">
        <span>Link (optional)</span>
        <input value={f.link} inputMode="url" placeholder="Paste a shop link" onChange={set('link')} />
      </label>
      <div className="two">
        <label className="field"><span>Price (optional)</span><input value={f.price} placeholder="₪250" onChange={set('price')} /></label>
        <label className="field">
          <span>How much?</span>
          <button type="button" className={'chip love-toggle' + (f.love ? ' chip-on' : '')} onClick={() => setF({ ...f, love: !f.love })}>
            {f.love ? '❤️ Really want' : '🙂 Would be nice'}
          </button>
        </label>
      </div>
      <label className="field"><span>Notes</span><textarea rows={3} value={f.notes} placeholder="Size, colour, which one…" onChange={set('notes')} /></label>
      <div className="btn-row">
        {entry && (
          <button className="btn btn-danger" onClick={() => { if (confirm('Delete this wish?')) { remove(entry.id); onClose(); } }}>Delete</button>
        )}
        <button className="btn btn-primary" disabled={!f.title.trim()} onClick={save}>Save</button>
      </div>
    </Sheet>
  );
}
