import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useEffect } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { db, defaultSettings, saveSettings } from './db';
import { SettingsContext } from './hooks';
import { Icon } from './components/Icon';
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
// Pages with charts load on demand to keep the first load small.
const HistoryPage = lazy(() => import('./pages/History'));
const HoursPage = lazy(() => import('./pages/Hours'));
import SettingsPage from './pages/SettingsPage';
import { clearAllData } from './db';

const NAV = [
  { to: '/', label: 'Overview', icon: 'overview' },
  { to: '/log', label: 'Daily log', icon: 'log' },
  { to: '/income', label: 'Income', icon: 'income' },
  { to: '/calendar', label: 'Calendar', icon: 'calendar' },
  { to: '/budget', label: 'Budget', icon: 'budget' },
  { to: '/goals', label: 'Goals', icon: 'goals' },
  { to: '/subscriptions', label: 'Subscriptions', icon: 'subscriptions' },
  { to: '/lent', label: 'Money lent', icon: 'lent' },
  { to: '/wishlist', label: 'Wish list', icon: 'wishlist' },
  { to: '/history', label: 'History', icon: 'history' },
  { to: '/hours', label: 'Work hours', icon: 'hours', optional: true },
  { to: '/settings', label: 'Settings', icon: 'settings' },
];

export default function App() {
  const settings = useLiveQuery(async () => (await db.settings.get('app')) ?? null, []);
  const location = useLocation();

  const theme = settings?.theme ?? defaultSettings().theme;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#111412' : '#8cc187');
  }, [theme]);

  const nav = NAV.filter((n) => !n.optional || settings?.hoursEnabled);
  const current = nav.find((n) => n.to === location.pathname);
  useEffect(() => {
    document.title = current && current.to !== '/' ? `${current.label} · Payday` : 'Payday';
    window.scrollTo(0, 0);
  }, [current]);

  if (settings === undefined) return <div className="loading">Loading…</div>;
  if (!settings || !settings.setupDone) return <Setup existing={settings} />;

  return (
    <SettingsContext.Provider value={settings}>
      <div className="shell">
        <a className="skip" href="#main">
          Skip to content
        </a>
        <aside className="side">
          <div className="brand">
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={32} height={32} />
            <span>Payday</span>
            <button
              type="button"
              className="icon-btn theme-btn"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={() => saveSettings({ theme: theme === 'dark' ? 'light' : 'dark' })}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
            </button>
          </div>
          <nav aria-label="Pages">
            <ul>
              {nav.map((n) => (
                <li key={n.to}>
                  <NavLink to={n.to} end={n.to === '/'}>
                    <Icon name={n.icon} />
                    <span>{n.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <p className="side-note">Your data stays on this device.</p>
        </aside>
        <main id="main" className="main">
          {settings.isSample && (
            <div className="sample-banner" role="status">
              <strong>Sample data.</strong> Everything here is made up so you can look around.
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
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/log" element={<DailyLog />} />
            <Route path="/income" element={<IncomePage />} />
            <Route path="/calendar" element={<CalendarPage />} />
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
          </Suspense>
          <footer className="foot muted">
            Payday is a tracking tool, not financial advice. Your data never leaves this device.
          </footer>
        </main>
      </div>
    </SettingsContext.Provider>
  );
}
