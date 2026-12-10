// Shared data store. Every piece of data is an "entry": { id, kind, data, created_by, ... }.
// Two backends: Supabase (shared between your phones) or "demo" (this device only).
import { useSyncExternalStore } from 'react';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY } from '../config.js';
import { defaultWeekStart } from './dates.js';
import { pushWidget } from './native.js';

const LS_SESSION = 'together.session';
const LS_CACHE = 'together.cache';

const read = (k, fallback) => {
  try {
    const v = localStorage.getItem(k);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
};
const write = (k, v) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};

export const DEFAULT_SHIFTS = [
  { id: 'morning', label: 'Morning', emoji: '🌅', start: '07:00', end: '15:00' },
  { id: 'evening', label: 'Evening', emoji: '🌆', start: '15:00', end: '23:00' },
  { id: 'night', label: 'Night', emoji: '🌙', start: '23:00', end: '07:00' },
  { id: 'off', label: 'Day off', emoji: '🏖️', start: '', end: '' },
];

export const DEFAULT_SETTINGS = {
  workerName: 'Diana',
  anniversary: '',
  weekStart: null, // null = follow phone locale
  shiftTypes: DEFAULT_SHIFTS,
  people: [], // the two of you, by name — filled in automatically as each phone opens the app
};

/** Names are typed by hand on each phone, so compare loosely. */
export const sameName = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();

/** Rename a person everywhere (shared people list + their gift wishes). */
export function renamePerson(oldName, newName) {
  if (!newName || sameName(oldName, newName)) return;
  const { data } = settingsOf(entries);
  const people = data.people || [];
  if (people.some((p) => sameName(p, oldName))) {
    saveSettings({ people: people.map((p) => (sameName(p, oldName) ? newName : p)) });
  }
  entries
    .filter((e) => e.kind === 'gift' && sameName(e.data.owner, oldName))
    .forEach((e) => update(e.id, { owner: newName }));
}

// ---------------------------------------------------------------- state
let session = read(LS_SESSION, null); // { mode: 'cloud'|'demo', url, key, couple, me }
let entries = read(LS_CACHE, []);
let status = 'idle'; // idle | syncing | ok | offline
let snap = makeSnap();
const subs = new Set();

function makeSnap() {
  return { session, entries, status };
}
function emit() {
  snap = makeSnap();
  subs.forEach((f) => f());
}
function subscribe(f) {
  subs.add(f);
  return () => subs.delete(f);
}
export function useStore() {
  return useSyncExternalStore(subscribe, () => snap);
}
export const getSession = () => session;

export function serverDefaults() {
  return { url: SUPABASE_URL, key: SUPABASE_KEY };
}

// ---------------------------------------------------------------- derived
export function settingsOf(list) {
  const s = list
    .filter((e) => e.kind === 'settings')
    .sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''))[0];
  const data = { ...DEFAULT_SETTINGS, ...(s ? s.data : {}) };
  if (data.weekStart === null || data.weekStart === undefined || data.weekStart === '')
    data.weekStart = defaultWeekStart();
  data.weekStart = Number(data.weekStart);
  return { entry: s, data };
}
export const ofKind = (list, kind) => list.filter((e) => e.kind === kind);

// ---------------------------------------------------------------- backend
let client = null;
let channel = null;
let pollTimer = null;

async function sha(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function setStatus(s) {
  if (status !== s) {
    status = s;
    emit();
  }
}

function setEntries(list) {
  entries = list;
  write(LS_CACHE, entries);
  emit();
  scheduleWidget();
}

let widgetTimer = null;
function scheduleWidget() {
  clearTimeout(widgetTimer);
  widgetTimer = setTimeout(() => pushWidget(session, entries), 400);
}

export async function refresh() {
  if (!session || session.mode !== 'cloud' || !client) return;
  setStatus('syncing');
  const { data, error } = await client.from('entries').select('*').eq('couple', session.couple);
  if (error) {
    console.warn('refresh failed', error);
    setStatus('offline');
    return;
  }
  setEntries(data);
  setStatus('ok');
}

async function connect() {
  disconnect();
  if (!session) return;
  if (session.mode === 'demo') {
    setStatus('ok');
    scheduleWidget();
    return;
  }
  client = createClient(session.url, session.key, {
    global: { headers: { 'x-couple': session.couple } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const room = 'together-' + (await sha(session.couple));
  channel = client
    .channel(room, { config: { broadcast: { self: false } } })
    .on('broadcast', { event: 'changed' }, () => refresh())
    .subscribe();
  await refresh();
  pollTimer = setInterval(() => {
    if (document.visibilityState === 'visible') refresh();
  }, 90_000);
}

function disconnect() {
  clearInterval(pollTimer);
  if (channel && client) client.removeChannel(channel);
  channel = null;
  client = null;
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refresh();
  });
  window.addEventListener('online', () => refresh());
}

function ping() {
  channel?.send({ type: 'broadcast', event: 'changed', payload: {} });
}

let onError = (msg) => console.warn(msg);
export function setErrorHandler(f) {
  onError = f;
}

async function remote(op) {
  if (!session || session.mode !== 'cloud') return;
  const { error } = await op(client.from('entries'));
  if (error) {
    console.warn(error);
    onError(navigator.onLine ? "Couldn't save — check your connection" : "You're offline — change not saved");
    refresh();
    return;
  }
  ping();
}

// ---------------------------------------------------------------- public API
export function start() {
  if (session) connect();
}

export async function signIn(next) {
  session = next;
  write(LS_SESSION, session);
  entries = [];
  write(LS_CACHE, entries);
  emit();
  await connect();
}

export function updateSession(patch) {
  session = { ...session, ...patch };
  write(LS_SESSION, session);
  emit();
}

export function signOut() {
  disconnect();
  session = null;
  entries = [];
  write(LS_SESSION, null);
  write(LS_CACHE, null);
  emit();
  pushWidget(null, []);
}

/** Checks that the server is reachable and the database table exists. */
export async function testServer(url, key, couple) {
  const c = createClient(url, key, {
    global: { headers: { 'x-couple': couple } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await c.from('entries').select('id').eq('couple', couple).limit(1);
  return error ? error.message || 'Could not reach the server' : null;
}

const now = () => new Date().toISOString();

export function add(kind, data) {
  const e = {
    id: crypto.randomUUID(),
    couple: session.couple,
    kind,
    data,
    created_by: session.me || '',
    created_at: now(),
    updated_at: now(),
  };
  setEntries([...entries, e]);
  remote((t) => t.insert(e));
  return e;
}

export function update(id, patch) {
  const old = entries.find((e) => e.id === id);
  if (!old) return;
  const e = { ...old, data: { ...old.data, ...patch }, updated_at: now() };
  setEntries(entries.map((x) => (x.id === id ? e : x)));
  remote((t) => t.update({ data: e.data, updated_at: e.updated_at }).eq('id', id));
}

export function remove(id) {
  setEntries(entries.filter((e) => e.id !== id));
  remote((t) => t.delete().eq('id', id));
}

export function saveSettings(patch) {
  const { entry } = settingsOf(entries);
  if (entry) update(entry.id, patch);
  else add('settings', { ...patch });
}

/** One entry per date for these kinds (shift, together). data=null removes. */
export function setForDate(kind, date, data) {
  const existing = entries.filter((e) => e.kind === kind && e.data.date === date);
  existing.slice(1).forEach((e) => remove(e.id));
  const e = existing[0];
  if (!data) {
    if (e) remove(e.id);
  } else if (e) {
    update(e.id, { ...data, date });
  } else {
    add(kind, { ...data, date });
  }
}

// ---------------------------------------------------------------- couple codes
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
export function newCoupleCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const chars = [...bytes].map((b) => ALPHABET[b % 32]).join('');
  return chars.match(/.{4}/g).join('-');
}
export function normalizeCode(s) {
  const raw = (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return raw.match(/.{1,4}/g)?.join('-') || '';
}
export const isValidCode = (s) => /^[A-Z0-9]{4}(-[A-Z0-9]{4}){3}$/.test(s);
