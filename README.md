# Budgy

Budgy is a local-first iPhone app for tracking income, expenses, and account balances. Add transactions yourself and see where your money goes without linking a bank.

## What you can do

- **Home:** Review day-by-day spending, the seven-day overview, and daily income. Tap **+** to add an income or expense entry.
- **Stats:** Compare 7- and 30-day spending and income, see net cash flow, and break spending down by category.
- **Search:** Find entries by note, category, date, amount, or account. Tap a result to edit it.
- **Accounts:** Track Cash, Bank, and Credit Card accounts. Balances are calculated from the starting amounts and saved transactions, not fetched from financial institutions.
- **Settings:** Choose a currency, default expense account, and Stats period, or hide account balances.

Budgy has a charcoal dark theme, a frosted floating tab bar, and animations that respect the system’s Reduce Motion setting.

## Install on iPhone

1. Sign in to GitHub with access to this private repository and open [Releases](https://github.com/AnalogCadence/BUDGY/releases).
2. Open the most recent version and download its `Budgy-<version>-unsigned.ipa` from **Assets**.
3. Sign the IPA with your sideloading tool before installing. For updates, install over the existing app rather than uninstalling it.

Transactions and accounts are stored on your device. Uninstalling the app or clearing its storage can erase your records.

## Run from source

Budgy uses Expo SDK 56 and React Native. Use Node.js 22.13 or later, then run:

```sh
npm ci
npm start
```

GitHub Actions builds an unsigned iPhone IPA when a version tag is pushed. Ordinary pushes to `main` do not publish a release.
