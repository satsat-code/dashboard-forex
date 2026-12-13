# FXPulse — Major Forex & Gold Safe-Haven Dashboard

A single-page web application displaying interactive OHLC candlestick and area charts across **1D (Daily)**, **1W (Weekly)**, **1M (1 Month)**, **6M (6 Month)**, **1Y (1 Year)**, and **2Y (2 Year)** timeframes, plus a **Daily Correlation Matrix** submenu for evaluating cross-pair hedging and Gold (`XAU/USD`) safe-haven relationships.

## Currency Pairs & Safe Haven Included
- **G10 USD Majors (7):** `EUR/USD`, `USD/JPY`, `GBP/USD`, `USD/CHF`, `AUD/USD`, `USD/CAD`, `NZD/USD`
- **Major Crosses (3):** `EUR/GBP`, `EUR/JPY`, `GBP/JPY`
- **Safe-Haven Benchmark (1):** `XAU/USD` (Gold via `GC=F`)

## Run Locally (Live Intraday + Historical Data)
Requires Python 3.10+ (standard library only, no third-party pip packages needed):

```bash
python server.py
```

Then open [http://localhost:8080](http://localhost:8080).

To refresh the pre-fetched local snapshot manually:
```bash
python fetch_data.py
```

## Deploying Online
- **Full Live Intraday Backend (Recommended — e.g. Render, Railway, Fly.io):**
  Deploy this folder as a Python web service with start command `python server.py` (reads the `PORT` environment variable automatically). `/api/forex` serves live Yahoo Finance `5m` (`1D`), `1h` (`1W`), and `1d` (`1M`/`6M`/`1Y`) OHLC data with Frankfurter ECB fallback.
- **Static Hosting (GitHub Pages, Netlify, Vercel, Cloudflare Pages):**
  Upload `index.html`, `styles.css`, `app.js`, `vendor/`, and `data/`. Without `/api/forex`, the page loads the `data/forex_data.js` snapshot and automatically queries Frankfurter (`api.frankfurter.dev`) in the browser for updated daily ECB reference rates.
