<p align="center"><img src="logo.svg" width="72" alt="FinTrack Nelli logo"></p>

# [FinTrack Nelli](https://finance.denelli.in/)

A personal finance manager that runs fully in your browser: track expenses by
category and month, and track loans with real reducing-balance EMI math,
the full amortization schedule and remaining balance after every payment.
Your data never leaves your device (localStorage).

**Live site:** https://finance.denelli.in/

## What it does

- **Dashboard** - this month's spend, category breakdown bars, monthly EMI
  outflow across active loans, total loan balance left, recent expenses.
- **Expenses** - date, amount, category and note; month tabs; delete; Indian
  Rupee formatting with lakh/crore grouping.
- **Loans & EMI** - principal, annual rate, tenure and first EMI month; live
  EMI preview while typing; full month-by-month amortization schedule
  (EMI, interest, principal, balance); mark EMIs paid, undo, and watch the
  balance and progress bar move.
- **Real calculations** - EMI uses the standard reducing-balance formula
  `P·r·(1+r)^n / ((1+r)^n − 1)` with monthly rests; the last EMI is trued up
  so the balance lands on exactly zero.
- **States** - loading boot state, empty states everywhere, inline validation
  errors, and a storage-failure warning instead of silent data loss.

## Tech

Static site, no build step, no backend, no tracking: `index.html`,
`style.css`, `app.js`. Data persists in `localStorage` under one key.

## Development

Open `index.html` over any static server, e.g. `python3 -m http.server`.

© 2026 denelli.in · Copyright, strictly prohibited.

## License
Licensed under the GNU Lesser General Public License v3.0 or later (see [COPYING](COPYING) for GPL-3.0 and [COPYING.lesser](COPYING.lesser) for LGPL-3.0). Copyright (c) 2026 Shamil Habeeb.
