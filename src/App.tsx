import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useEffect, useRef } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { clearAllData, db, defaultSettings, saveSettings } from './db';
import { SettingsContext } from './hooks';
import { Icon, Logo } from './components/Icon';
import Setup from './pages/Setup';
import Overview from './pages/Overview';
import DailyLog from './pages/DailyLog';
import IncomePage from './pages/Income';
import CalendarPage from './pages/Calendar';
import BudgetPage from './pages/Budget';
import GoalsPage from './pages/Goals';
import SubscriptionsPage from './pages/Subscriptions';
import LentPage from './pages/Lent';
import WishlistPage from './pages/Wishlist';
import SettingsPage from './pages/SettingsPage';

// Pages with charts load on demand to keep the first load small.
const HistoryPage = lazy(() => import('./pages/History'));
const HoursPage = lazy(() => import('./pages/Hours'));

// Same order and icons as the original sage dashboard.
const NAV = [
  { to: '/', label: 'Overview', icon: 'overview' },
  { to: '/paydays', label: 'Paydays', icon: 'income' },
  { to: '/calendar', label: 'Calendar', icon: 'calendar' },
  { to: '/log', label: 'Daily log', icon: 'log' },
  { to: '/budget', label: 'Budget', icon: 'budget' },
  { to: '/goals', label: 'Goals', icon: 'goals' },
  { to: '/subscriptions', label: 'Subscriptions', icon: 'subscriptions' },
  { to: '/lent', label: 'Money lent', icon: 'lent' },
  { to: '/wishlist', label: 'Wish list', icon: 'wishlist' },
  { to: '/history', label: 'History', icon: 'history' },
  { to: '/hours', label: 'Hours', icon: 'hours', optional: true },
  { to: '/settings', label: 'Settings', icon: 'settings' },
];

export default function App() {
  const settings = useLiveQuery(async () => (await db.settings.get('app')) ?? null, []);
  const location = useLocation();

  const theme = settings?.theme ?? defaultSettings().theme;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#080a09' : '#f3f6f2');
  }, [theme]);

  // The soft light on a card follows the pointer (as on the original sage dashboard).
  useEffect(() => {
    if (!window.matchMedia?.('(hover: hover)').matches) return;
    let el: HTMLElement | null = null;
    let x = 0;
    let y = 0;
    let queued = false;
    const onMove = (ev: PointerEvent) => {
      el = (ev.target as Element | null)?.closest?.('.card') as HTMLElement | null;
      if (!el) return;
      x = ev.clientX;
      y = ev.clientY;
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${Math.round(x - r.left)}px`);
        el.style.setProperty('--my', `${Math.round(y - r.top)}px`);
      });
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    return () => document.removeEventListener('pointermove', onMove);
  }, []);

  const themeBtn = useRef<HTMLButtonElement>(null);
  function toggleTheme(dark: boolean) {
    const root = document.documentElement;
    const btn = themeBtn.current;
    root.classList.add('theming');
    btn?.classList.remove('is-flip');
    void btn?.offsetWidth; // restart the spin
    btn?.classList.add('is-flip');
    saveSettings({ theme: dark ? 'light' : 'dark' });
    setTimeout(() => root.classList.remove('theming'), 450);
    setTimeout(() => btn?.classList.remove('is-flip'), 650);
  }

  const nav = NAV.filter((n) => !n.optional || settings?.hoursEnabled);
  const current = nav.find((n) => n.to === location.pathname);
  useEffect(() => {
    document.title = current && current.to !== '/' ? `${current.label} · Payday` : 'Payday';
    window.scrollTo(0, 0);
  }, [current]);

  if (settings === undefined) return <div className="loading">Loading…</div>;
  if (!settings || !settings.setupDone) return <Setup existing={settings} />;

  const dark = theme === 'dark';

  return (
    <SettingsContext.Provider value={settings}>
      <div className="shell">
        <a className="skip" href="#main">
          Skip to content
        </a>
        <header className="side">
          <div className="brand">
            <Logo />
            <div>
              <b>Payday</b>
              <span>Paydays, tracked</span>
            </div>
          </div>
          <div className="me">Hello{settings.name ? `, ${settings.name}` : ''}</div>
          <nav className="nav" aria-label="Pages">
            {nav.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === '/'}>
                <Icon name={n.icon} />
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="side-foot">
            <button
              ref={themeBtn}
              type="button"
              className="theme-btn"
              aria-pressed={dark}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={dark ? 'Light mode' : 'Dark mode'}
              onClick={() => toggleTheme(dark)}
            >
              <Icon name={dark ? 'sun' : 'moon'} />
            </button>
            <Link className="add-btn" to="/log">
              Add an expense
            </Link>
          </div>
        </header>
        <main id="main" className="main">
          {settings.isSample && (
            <div className="sample-banner" role="status">
              <span>
                <strong>Sample data.</strong> Everything here is made up so you can look around.
              </span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={async () => {
                  await clearAllData();
                  await saveSettings({ isSample: false, setupDone: false });
                }}
              >
                Clear it and start my own
              </button>
            </div>
          )}
          <Suspense fallback={<div className="loading">Loading…</div>}>
            {/* Keyed by page so the cards rise in again each time you open a page */}
            <div className="page" key={location.pathname}>
            <Routes>
              <Route path="/" element={<Overview />} />
              <Route path="/paydays" element={<IncomePage />} />
              <Route path="/income" element={<Navigate to="/paydays" replace />} />
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/log" element={<DailyLog />} />
              <Route path="/budget" element={<BudgetPage />} />
              <Route path="/goals" element={<GoalsPage />} />
              <Route path="/subscriptions" element={<SubscriptionsPage />} />
              <Route path="/lent" element={<LentPage />} />
              <Route path="/wishlist" element={<WishlistPage />} />
              <Route path="/history" element={<HistoryPage />} />
              {settings.hoursEnabled && <Route path="/hours" element={<HoursPage />} />}
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </div>
          </Suspense>
          <footer className="foot">Payday is a tracking tool, not financial advice. Your data never leaves this device.</footer>
        </main>
      </div>
    </SettingsContext.Provider>
  );
}
