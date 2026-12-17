import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { clearAllData, db, defaultSettings, saveSettings } from './db';
import { isBackgroundId, isSafePhoto } from './lib/backgrounds';
import { SettingsContext } from './hooks';
import { Icon, Logo } from './components/Icon';
import { PageError, SaveErrors } from './components/Problems';
import { predictNextPayday } from './lib/money';
import { daysBetween, niceDate, today } from './lib/dates';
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

// The menu, in two groups: day-to-day money, then plans and records.
const NAV = [
  { to: '/', label: 'Overview', icon: 'overview', group: 'Money' },
  { to: '/log', label: 'Daily log', icon: 'log', group: 'Money' },
  { to: '/paydays', label: 'Paydays', icon: 'income', group: 'Money' },
  { to: '/calendar', label: 'Calendar', icon: 'calendar', group: 'Money' },
  { to: '/budget', label: 'Budget', icon: 'budget', group: 'Money' },
  { to: '/goals', label: 'Goals', icon: 'goals', group: 'Plans' },
  { to: '/subscriptions', label: 'Subscriptions', icon: 'subscriptions', group: 'Plans' },
  { to: '/lent', label: 'Money lent', icon: 'lent', group: 'Plans' },
  { to: '/wishlist', label: 'Wish list', icon: 'wishlist', group: 'Plans' },
  { to: '/history', label: 'History', icon: 'history', group: 'Plans' },
  { to: '/settings', label: 'Settings', icon: 'settings', group: 'Plans' },
];

export default function App() {
  const settings = useLiveQuery(async () => (await db.settings.get('app')) ?? null, []);
  const incomes = useLiveQuery(() => db.incomes.toArray(), []) ?? [];
  const location = useLocation();

  const theme = settings?.theme ?? defaultSettings().theme;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0e1310' : '#f6f8f5');
  }, [theme]);

  // The background behind the glass: a painted preset, or the user's own photo.
  const bg = settings?.background === 'photo' && isSafePhoto(settings.backgroundPhoto) ? 'photo' : isBackgroundId(settings?.background) && settings?.background !== 'photo' ? settings.background : 'room';
  const photo = bg === 'photo' ? settings?.backgroundPhoto : null;
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.bg = bg;
    if (photo) root.style.setProperty('--user-photo', `url("${photo}")`);
    else root.style.removeProperty('--user-photo');
  }, [bg, photo]);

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

  const nav = NAV;
  const current = nav.find((n) => n.to === location.pathname);
  // Which way the new page arrives: from below when you go down the menu, from above when you go up.
  const pageIndex = nav.findIndex((n) => n.to === location.pathname);
  const lastIndex = useRef(pageIndex);
  const pageDir = pageIndex === lastIndex.current || pageIndex < 0 || lastIndex.current < 0 ? 'same' : pageIndex > lastIndex.current ? 'down' : 'up';
  useEffect(() => {
    lastIndex.current = pageIndex;
  }, [pageIndex]);
  useEffect(() => {
    document.title = current && current.to !== '/' ? `${current.label} · Payday` : 'Payday';
    window.scrollTo(0, 0);
  }, [current]);

  // After you pick another page, move focus to its title so screen readers announce it
  // and Tab continues from the page, not the menu. Not on the first load.
  const firstPage = useRef(true);
  useEffect(() => {
    if (firstPage.current) {
      firstPage.current = false;
      return;
    }
    let tries = 0;
    const focusTitle = () => {
      const h1 = document.querySelector<HTMLElement>('#main h1');
      if (h1) {
        h1.tabIndex = -1;
        h1.focus({ preventScroll: true });
      } else if (tries++ < 30) requestAnimationFrame(focusTitle); // lazy pages render a moment later
    };
    requestAnimationFrame(focusTitle);
  }, [location.pathname]);

  // The lime pill sits under the current page's link and slides when you pick another page.
  const navRef = useRef<HTMLElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const shellReady = !!settings?.setupDone;
  useLayoutEffect(() => {
    const navEl = navRef.current;
    const pill = pillRef.current;
    if (!navEl || !pill) return;
    const place = () => {
      const a = navEl.querySelector<HTMLAnchorElement>('a.active');
      if (!a) {
        pill.style.opacity = '0';
        return;
      }
      pill.style.opacity = '1';
      pill.style.width = `${a.offsetWidth}px`;
      pill.style.height = `${a.offsetHeight}px`;
      pill.style.transform = `translate(${a.offsetLeft}px, ${a.offsetTop}px)`;
    };
    place();
    // Phones: the menu scrolls sideways, so bring the current page's tab into view.
    const active = navEl.querySelector<HTMLAnchorElement>('a.active');
    if (active && navEl.scrollWidth > navEl.clientWidth) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      navEl.scrollTo({ left: active.offsetLeft - (navEl.clientWidth - active.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
    }
    // First placement is instant; moves after that slide.
    requestAnimationFrame(() => navEl.classList.add('has-pill'));
    const ro = new ResizeObserver(place);
    ro.observe(navEl);
    return () => ro.disconnect();
  }, [location.pathname, shellReady, nav.length]);

  if (settings === undefined)
    return (
      <div className="loading" role="status">
        Loading…
      </div>
    );
  if (!settings || !settings.setupDone) return <Setup existing={settings} />;

  const dark = theme === 'dark';
  const nextPay = predictNextPayday(incomes, settings.incomePattern, settings.incomeEveryDays);
  const daysToPay = nextPay ? daysBetween(today(), nextPay.date) : null;
  const initial = (settings.name || 'You').trim().charAt(0).toUpperCase();
  const groups = [...new Set(nav.map((n) => n.group))];

  return (
    <SettingsContext.Provider value={settings}>
      <div className="shell">
        {/* Hash routing would read "#main" as a page, so move focus by hand. */}
        <a
          className="skip"
          href="#main"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById('main')?.focus();
          }}
        >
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
          <nav className="nav" aria-label="Pages" ref={navRef}>
            <span className="nav-pill" ref={pillRef} aria-hidden="true" />
            {groups.map((g) => (
              <div className="nav-group" key={g}>
                <span className="nav-label">{g}</span>
                {nav
                  .filter((n) => n.group === g)
                  .map((n) => (
                    <NavLink key={n.to} to={n.to} end={n.to === '/'}>
                      <Icon name={n.icon} />
                      {n.label}
                    </NavLink>
                  ))}
              </div>
            ))}
          </nav>
          <div className="side-card">
            <span className="side-card-ico" aria-hidden="true">
              <Icon name="income" />
            </span>
            <b>{nextPay ? (daysToPay! > 0 ? `Payday in ${daysToPay} day${daysToPay === 1 ? '' : 's'}` : daysToPay === 0 ? 'Payday is today' : 'Payday is late') : 'No payday yet'}</b>
            <span>{nextPay ? `Expected ${niceDate(nextPay.date)}. Record it the day it arrives.` : 'Record a payment and Payday predicts the next one.'}</span>
            <Link className="btn btn-line btn-sm" to="/paydays">
              Record a payment
            </Link>
          </div>
          <div className="side-foot">
            <span className="avatar" aria-hidden="true">
              {initial}
            </span>
            <span className="me">
              <b>{settings.name || 'Hello'}</b>
              <span>{settings.currency}</span>
            </span>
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
        <main id="main" className="main" tabIndex={-1}>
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
          <SaveErrors />
          <PageError resetKey={location.pathname}>
          <Suspense
            fallback={
              <div className="loading" role="status">
                Loading…
              </div>
            }
          >
            {/* Keyed by page so the cards rise in again each time you open a page */}
            <div className="page" key={location.pathname} data-dir={pageDir}>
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
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </div>
          </Suspense>
          </PageError>
          <footer className="foot">Payday is a tracking tool, not financial advice. Your data never leaves this device.</footer>
        </main>
      </div>
    </SettingsContext.Provider>
  );
}
