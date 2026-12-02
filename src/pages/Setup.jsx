import { useState } from 'react';
import {
  signIn, serverDefaults, testServer, newCoupleCode, normalizeCode, isValidCode,
} from '../lib/store.js';
import { shareInvite } from './Settings.jsx';

function joinCodeFromUrl() {
  const m = location.hash.match(/join=([A-Za-z0-9-]+)/);
  return m ? normalizeCode(m[1]) : '';
}

export default function Setup() {
  const defaults = serverDefaults();
  const linkCode = joinCodeFromUrl();
  const [step, setStep] = useState('name');
  const [me, setMe] = useState('');
  const [url, setUrl] = useState(defaults.url);
  const [key, setKey] = useState(defaults.key);
  const [code, setCode] = useState(linkCode);
  const [created, setCreated] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const needServer = !defaults.url || !defaults.key;

  async function finish(couple) {
    setBusy(true);
    setErr('');
    const cleanUrl = url.trim().replace(/\/+$/, '');
    const problem = await testServer(cleanUrl, key.trim(), couple);
    setBusy(false);
    if (problem) {
      setErr(
        /relation|does not exist|schema cache/i.test(problem)
          ? 'The server is reachable but the database table is missing. Run supabase/schema.sql in the Supabase SQL editor.'
          : `Couldn't connect: ${problem}`,
      );
      return false;
    }
    return { mode: 'cloud', url: cleanUrl, key: key.trim(), couple, me: me.trim() };
  }

  async function create() {
    const couple = newCoupleCode();
    const s = await finish(couple);
    if (!s) return;
    setCreated(couple);
    setStep('created');
    window.__pendingSession = s;
  }

  async function join() {
    const couple = normalizeCode(code);
    if (!isValidCode(couple)) {
      setErr('That code doesn’t look right — it should be 16 letters/numbers like ABCD-EFGH-JKLM-NPQR.');
      return;
    }
    const s = await finish(couple);
    if (!s) return;
    history.replaceState(null, '', location.pathname + '#/');
    await signIn(s);
  }

  function demo() {
    signIn({ mode: 'demo', couple: 'DEMO', me: me.trim() || 'Me' });
  }

  return (
    <div className="setup">
      <div className="setup-card">
        <div className="setup-logo">♥</div>
        <h1>Together</h1>

        {step === 'name' && (
          <>
            <p className="muted">Your little shared space — work shifts, days together, plans and groceries.</p>
            <label className="field">
              <span>What’s your name?</span>
              <input
                autoFocus
                value={me}
                placeholder="e.g. Diana"
                onChange={(e) => setMe(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && me.trim() && setStep(needServer ? 'server' : 'space')}
              />
            </label>
            <button
              className="btn btn-primary btn-block"
              disabled={!me.trim()}
              onClick={() => setStep(needServer ? 'server' : 'space')}
            >
              Continue
            </button>
          </>
        )}

        {step === 'server' && (
          <>
            <p className="muted">
              Connect to your Supabase project (Project Settings → API). You only do this once per device.
            </p>
            <label className="field">
              <span>Project URL</span>
              <input value={url} placeholder="https://xxxx.supabase.co" onChange={(e) => setUrl(e.target.value)} />
            </label>
            <label className="field">
              <span>Publishable (anon) key</span>
              <input value={key} placeholder="sb_publishable_… or eyJ…" onChange={(e) => setKey(e.target.value)} />
            </label>
            <button className="btn btn-primary btn-block" disabled={!url.trim() || !key.trim()} onClick={() => setStep('space')}>
              Continue
            </button>
            <button className="btn btn-ghost btn-block" onClick={demo}>
              Just try it (demo, this phone only)
            </button>
          </>
        )}

        {step === 'space' && (
          <>
            {!linkCode && (
              <>
                <p className="muted">First one of you creates your shared space…</p>
                <button className="btn btn-primary btn-block" disabled={busy} onClick={create}>
                  ✨ Create our space
                </button>
                <div className="divider"><span>or join your partner’s</span></div>
              </>
            )}
            {linkCode && <p className="muted">You’ve been invited! Tap join to connect.</p>}
            <label className="field">
              <span>Couple code</span>
              <input
                value={code}
                placeholder="ABCD-EFGH-JKLM-NPQR"
                autoCapitalize="characters"
                onChange={(e) => setCode(normalizeCode(e.target.value))}
              />
            </label>
            <button className={'btn btn-block ' + (linkCode ? 'btn-primary' : '')} disabled={busy || !code} onClick={join}>
              {busy ? 'Connecting…' : 'Join'}
            </button>
            {needServer && (
              <button className="btn btn-ghost btn-block" onClick={() => setStep('server')}>← Back</button>
            )}
          </>
        )}

        {step === 'created' && (
          <>
            <p>Your space is ready! Send this code to your partner — they’ll enter it once on their phone.</p>
            <div className="code-box">{created}</div>
            <button className="btn btn-block" onClick={() => shareInvite(created)}>📤 Share invite</button>
            <button className="btn btn-primary btn-block" onClick={() => signIn(window.__pendingSession)}>
              Start ♥
            </button>
          </>
        )}

        {err && <p className="error">{err}</p>}
      </div>
    </div>
  );
}
