# Payday

**Know where your money goes between one payday and the next.**

Payday is a free, open-source budgeting app for people whose income doesn't arrive like clockwork: freelancers, hourly workers, anyone paid "about every four weeks". It works out what's left of your last payment, how much you can spend per day until the next one, and predicts when that next one will come from your real payment history.

It runs entirely in your browser. No account, no server, no tracking.

<!-- Screenshots: add images to docs/ and link them here -->
| Overview | Daily log | Phone |
|---|---|---|
| _screenshot coming_ | _screenshot coming_ | _screenshot coming_ |

## Features

- **Overview**: balance, money left from your last payment, a daily spending pace until the next payday (after upcoming bills), spending by category.
- **Daily log**: add an expense in seconds, with quick picks for the things you buy often. Edit or delete any entry.
- **Paydays**: record each payment; the next payday is predicted from the average gap between past ones (with a ± margin).
- **Calendar**: your bills by date, payments received and the predicted payday.
- **Budget**: optional plans per category, compared with what you spent since payday.
- **Goals**: savings targets with progress and "about X a month" to get there.
- **Subscriptions & bills**: monthly and yearly cost, one tap to log a bill as paid.
- **Money lent**: who owes you what, and what's been paid back.
- **Wish list**: things you want, with a photo, price and money set aside so far.
- **History**: income, spending, money lent and what you kept, month by month.
- **Work hours** (optional): for hourly workers, hours per week vs. your goal and the money missed hours cost you.
- Light and dark mode, works on phones and computers, installable as an app and usable offline.
- **Export / import** a JSON backup, or export CSV files for a spreadsheet.

## Privacy

Everything you enter is stored only in your browser on your device (IndexedDB). Payday has no server and no analytics; nothing is sent anywhere. The flip side: if you clear your browser's site data or lose your device, your data is gone. Use **Settings → Export backup** from time to time and keep the file somewhere safe. Each device and browser has its own separate data.

## Not financial advice

Payday is a tracking tool. It does arithmetic on the numbers you type in; it doesn't know your full situation. For loans, investments, taxes or other big decisions, talk to a qualified professional.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev      # open the address it prints, e.g. http://localhost:5173
```

On the first screen choose **Try it with sample data** to look around with made-up numbers (a banner shows while sample data is loaded; one click clears it), or set up your own.

Other commands:

```bash
npm test         # unit tests for the money maths
npm run build    # production build in dist/
npm run preview  # serve the production build locally
```

## Put it on GitHub Pages

1. Create a new repository on GitHub (for example `payday`) and push this folder to its `main` branch.
2. In the repository, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. The workflow in `.github/workflows/deploy.yml` runs the tests, builds the app and publishes it. After a minute or two it's live at `https://<your-user>.github.io/<repo-name>/`.

Every push to `main` redeploys. The app uses hash URLs (`#/log`), so page reloads work on GitHub Pages without extra setup.

## How it's built

React + TypeScript with Vite, React Router (hash routing), Dexie for IndexedDB, Recharts for charts, plain CSS, and vite-plugin-pwa for offline use. Type is [Switzer](https://www.fontshare.com/fonts/switzer) by Indian Type Foundry (free for personal and commercial use under the ITF Free Font License), bundled so the app works offline. The money maths lives in `src/lib/money.ts` and is covered by tests in `src/lib/money.test.ts`.

```
src/
  App.tsx            layout, menu, routes
  db.ts              local database (Dexie)
  lib/money.ts       pace, payday prediction, totals (pure functions)
  lib/backup.ts      JSON backup and CSV export
  lib/sample.ts      made-up sample data
  pages/             one file per page
  styles.css         the whole look, light and dark
```

## Licence

MIT. See [LICENSE](LICENSE).
