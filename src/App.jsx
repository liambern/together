import { useEffect } from 'react';
import { useStore, settingsOf, setErrorHandler, saveSettings, sameName } from './lib/store.js';
import { browserTimeZone } from './lib/calendar.js';
import { useRoute, go } from './lib/router.js';
import { listenForRoutes } from './lib/native.js';
import { Toasts, toast } from './components/ui.jsx';
import Setup from './pages/Setup.jsx';
import Home from './pages/Home.jsx';
import Work from './pages/Work.jsx';
import Together from './pages/Together.jsx';
import Plans from './pages/Plans.jsx';
import Groceries from './pages/Groceries.jsx';
import Settings from './pages/Settings.jsx';
import Gifts from './pages/Gifts.jsx';

setErrorHandler((m) => toast(m));

export default function App() {
  const { session, entries, status } = useStore();
  const route = useRoute();
  const settings = settingsOf(entries).data;

  useEffect(() => listenForRoutes(go), []);

  // Calendar feeds need the couple's time zone; remember it once data has loaded.
  const needsTimeZone = session?.mode === 'cloud' && status === 'ok' && !settings.timeZone;
  useEffect(() => {
    const tz = browserTimeZone();
    if (needsTimeZone && tz) saveSettings({ timeZone: tz });
  }, [needsTimeZone]);

  // Remember who the two of you are (used for the two sides of Gifts).
  const me = (session?.me || '').trim();
  const people = settings.people || [];
  const needsPerson = session?.mode === 'cloud' && status === 'ok' && me && !people.some((p) => sameName(p, me));
  useEffect(() => {
    if (needsPerson) saveSettings({ people: [...people, me] });
  }, [needsPerson]);

  if (!session) {
    return (
      <>
        <Setup />
        <Toasts />
      </>
    );
  }

  const tabs = [
    { path: '/', label: 'Home', icon: '🏠' },
    { path: '/work', label: settings.workerName || 'Work', icon: '💼' },
    { path: '/together', label: 'Together', icon: '💞' },
    { path: '/plans', label: 'Plans', icon: '🗓️' },
    { path: '/groceries', label: 'Groceries', icon: '🛒' },
    { path: '/gifts', label: 'Gifts', icon: '🎁' },
  ];

  const props = { entries, settings, session };
  let page;
  switch (route) {
    case '/work': page = <Work {...props} />; break;
    case '/together': page = <Together {...props} />; break;
    case '/plans': page = <Plans {...props} />; break;
    case '/groceries': page = <Groceries {...props} />; break;
    case '/settings': page = <Settings {...props} />; break;
    case '/gifts': page = <Gifts {...props} />; break;
    default: page = <Home {...props} />;
  }

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" onClick={() => go('/')}>
          <span className="brand-heart">♥</span> Together
        </button>
        <div className="topbar-right">
          {session.mode === 'demo' && <span className="pill pill-warn">Demo</span>}
          {status === 'offline' && <span className="pill pill-warn">Offline</span>}
          <button className="icon-btn" aria-label="Settings" onClick={() => go('/settings')}>⚙️</button>
        </div>
      </header>
      <main className="content" key={route}>{page}</main>
      <nav className="tabbar">
        {tabs.map((t) => (
          <button
            key={t.path}
            className={'tab' + (route === t.path ? ' active' : '')}
            onClick={() => go(t.path)}
          >
            <span className="tab-icon">{t.icon}</span>
            <span className="tab-label">{t.label}</span>
          </button>
        ))}
      </nav>
      <Toasts />
    </div>
  );
}
