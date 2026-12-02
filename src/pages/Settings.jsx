import { useState } from 'react';
import { saveSettings, updateSession, signOut, refresh, useStore } from '../lib/store.js';
import { APP_DOWNLOAD_URL } from '../config.js';
import { isNative } from '../lib/native.js';
import { toast } from '../components/ui.jsx';

export async function shareInvite(code) {
  const link = `${location.origin}${location.pathname}#join=${code}`;
  const text = `Join me on Together ♥\nCode: ${code}\n${link}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Together', text });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(text);
    toast('Invite copied — paste it in a message');
  } catch {
    prompt('Copy this invite:', text);
  }
}

/** Text input that saves when you leave the field (avoids a server write per keystroke). */
function LazyInput({ value, onSave, ...rest }) {
  const [v, setV] = useState(value || '');
  const [orig, setOrig] = useState(value || '');
  if ((value || '') !== orig) {
    setOrig(value || '');
    setV(value || '');
  }
  return <input {...rest} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== (value || '') && onSave(v)} />;
}

const DAYS = [['', 'Automatic'], ['0', 'Sunday'], ['1', 'Monday'], ['6', 'Saturday']];

export default function Settings({ entries, settings, session }) {
  const { status } = useStore();
  const types = settings.shiftTypes || [];
  const rawWeekStart = (entries.find((e) => e.kind === 'settings')?.data.weekStart ?? '') + '';

  const setType = (i, patch) => saveSettings({ shiftTypes: types.map((t, j) => (j === i ? { ...t, ...patch } : t)) });
  const addType = () =>
    saveSettings({ shiftTypes: [...types, { id: crypto.randomUUID().slice(0, 8), label: 'New shift', emoji: '⭐', start: '09:00', end: '17:00' }] });
  const delType = (i) => saveSettings({ shiftTypes: types.filter((_, j) => j !== i) });

  return (
    <div className="stack">
      <h1 className="page-title">Settings</h1>

      <div className="card">
        <div className="card-label">You (this phone)</div>
        <label className="field">
          <span>Your name</span>
          <LazyInput value={session.me} onSave={(v) => updateSession({ me: v.trim() })} />
        </label>
      </div>

      <div className="card">
        <div className="card-label">Shared by both of you</div>
        <label className="field">
          <span>Whose work schedule?</span>
          <LazyInput value={settings.workerName} onSave={(v) => saveSettings({ workerName: v.trim() || 'Diana' })} />
        </label>
        <label className="field">
          <span>Together since (shows a day counter)</span>
          <input type="date" value={settings.anniversary || ''} onChange={(e) => saveSettings({ anniversary: e.target.value })} />
        </label>
        <label className="field">
          <span>Week starts on</span>
          <select value={rawWeekStart} onChange={(e) => saveSettings({ weekStart: e.target.value === '' ? null : Number(e.target.value) })}>
            {DAYS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>

      <div className="card">
        <div className="card-label">Shift types</div>
        {types.map((t, i) => (
          <div className="shift-type" key={t.id}>
            <LazyInput className="emoji-input" value={t.emoji} aria-label="Emoji" onSave={(v) => setType(i, { emoji: v })} />
            <LazyInput className="grow" value={t.label} aria-label="Name" onSave={(v) => setType(i, { label: v })} />
            <input type="time" value={t.start} aria-label="Start" onChange={(e) => setType(i, { start: e.target.value })} />
            <input type="time" value={t.end} aria-label="End" onChange={(e) => setType(i, { end: e.target.value })} />
            <button className="icon-btn small" aria-label={`Delete ${t.label}`} onClick={() => delType(i)}>✕</button>
          </div>
        ))}
        <button className="btn btn-small" onClick={addType}>+ Add shift type</button>
        <p className="hint">Changing a type doesn’t change days you already filled in.</p>
      </div>

      <div className="card">
        <div className="card-label">Invite your partner</div>
        {session.mode === 'cloud' ? (
          <>
            <div className="code-box">{session.couple}</div>
            <button className="btn btn-block" onClick={() => shareInvite(session.couple)}>📤 Share invite</button>
            <p className="hint">Anyone with this code can see your space — only share it with each other.</p>
          </>
        ) : (
          <p className="muted">You’re in demo mode — data stays on this phone. Leave and connect a server to share.</p>
        )}
      </div>

      <div className="card">
        <div className="card-label">Sync</div>
        <div className="row-line">
          <span className="row-key">Status</span>
          <span>{session.mode === 'demo' ? 'Demo (this phone only)' : status === 'offline' ? '⚠️ Offline' : status === 'syncing' ? 'Syncing…' : '✅ Connected'}</span>
        </div>
        {session.mode === 'cloud' && <button className="btn btn-small" onClick={() => refresh().then(() => toast('Up to date'))}>Sync now</button>}
      </div>

      {!isNative && APP_DOWNLOAD_URL && (
        <a className="card card-link" href={APP_DOWNLOAD_URL} target="_blank" rel="noreferrer">
          <div className="card-label">Android app</div>
          <div>📲 Get the app with home-screen widgets →</div>
        </a>
      )}

      <button
        className="btn btn-danger btn-block"
        onClick={() => confirm('Disconnect this phone? Your shared data stays safe on the server.') && signOut()}
      >
        Disconnect this phone
      </button>
    </div>
  );
}
