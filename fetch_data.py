#!/usr/bin/env python3
"""
Fetch and normalize the newest forex & safe-haven gold market data across
1D, 1W, 1M, 6M, 1Y, and 2Y (from 2025/late-2024) timeframes.

Primary source: Yahoo Finance chart API (intraday + 2Y daily OHLC).
Fallback source: Frankfurter ECB API (daily close rates for fiat FX pairs).
"""

from __future__ import annotations

import concurrent.futures
import datetime
import json
import time
import urllib.request
from pathlib import Path
from typing import Any

PAIRS = [
    {
        "id": "EURUSD",
        "symbol": "EUR/USD",
        "base": "EUR",
        "quote": "USD",
        "name": "Euro / US Dollar",
        "nickname": "Fiber",
        "category": "major",
        "decimals": 4,
        "yahoo": "EURUSD=X",
    },
    {
        "id": "USDJPY",
        "symbol": "USD/JPY",
        "base": "USD",
        "quote": "JPY",
        "name": "US Dollar / Japanese Yen",
        "nickname": "Gopher",
        "category": "major",
        "decimals": 3,
        "yahoo": "USDJPY=X",
    },
    {
        "id": "GBPUSD",
        "symbol": "GBP/USD",
        "base": "GBP",
        "quote": "USD",
        "name": "British Pound / US Dollar",
        "nickname": "Cable",
        "category": "major",
        "decimals": 4,
        "yahoo": "GBPUSD=X",
    },
    {
        "id": "USDCHF",
        "symbol": "USD/CHF",
        "base": "USD",
        "quote": "CHF",
        "name": "US Dollar / Swiss Franc",
        "nickname": "Swissie",
        "category": "major",
        "decimals": 4,
        "yahoo": "USDCHF=X",
    },
    {
        "id": "AUDUSD",
        "symbol": "AUD/USD",
        "base": "AUD",
        "quote": "USD",
        "name": "Australian Dollar / US Dollar",
        "nickname": "Aussie",
        "category": "major",
        "decimals": 4,
        "yahoo": "AUDUSD=X",
    },
    {
        "id": "USDCAD",
        "symbol": "USD/CAD",
        "base": "USD",
        "quote": "CAD",
        "name": "US Dollar / Canadian Dollar",
        "nickname": "Loonie",
        "category": "major",
        "decimals": 4,
        "yahoo": "USDCAD=X",
    },
    {
        "id": "NZDUSD",
        "symbol": "NZD/USD",
        "base": "NZD",
        "quote": "USD",
        "name": "New Zealand Dollar / US Dollar",
        "nickname": "Kiwi",
        "category": "major",
        "decimals": 4,
        "yahoo": "NZDUSD=X",
    },
    {
        "id": "EURGBP",
        "symbol": "EUR/GBP",
        "base": "EUR",
        "quote": "GBP",
        "name": "Euro / British Pound",
        "nickname": "Chunnel",
        "category": "cross",
        "decimals": 4,
        "yahoo": "EURGBP=X",
    },
    {
        "id": "EURJPY",
        "symbol": "EUR/JPY",
        "base": "EUR",
        "quote": "JPY",
        "name": "Euro / Japanese Yen",
        "nickname": "Yuppy",
        "category": "cross",
        "decimals": 3,
        "yahoo": "EURJPY=X",
    },
    {
        "id": "GBPJPY",
        "symbol": "GBP/JPY",
        "base": "GBP",
        "quote": "JPY",
        "name": "British Pound / Japanese Yen",
        "nickname": "Geppy",
        "category": "cross",
        "decimals": 3,
        "yahoo": "GBPJPY=X",
    },
    {
        "id": "XAUUSD",
        "symbol": "XAU/USD",
        "base": "XAU",
        "quote": "USD",
        "name": "Gold / US Dollar (Safe Haven)",
        "nickname": "Gold • GC=F",
        "category": "haven",
        "decimals": 2,
        "yahoo": "GC=F",
    },
]

USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
ROOT_DIR = Path(__file__).resolve().parent
DATA_DIR = ROOT_DIR / "data"


def _http_get_json(url: str, timeout: int = 12, retries: int = 2) -> dict[str, Any]:
    last_exc: Exception | None = None
    for attempt in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as exc:
            last_exc = exc
            if attempt < retries:
                time.sleep(0.4 * (attempt + 1))
    assert last_exc is not None
    raise last_exc


def _round_price(val: float, decimals: int) -> float:
    return round(float(val), decimals + 1)


def _parse_yahoo_series(
    raw: dict[str, Any],
    decimals: int,
    daily_dates: bool = False,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    result = raw["chart"]["result"][0]
    meta = result.get("meta", {})
    timestamps = result.get("timestamp") or []
    quote = (result.get("indicators") or {}).get("quote", [{}])[0]
    opens = quote.get("open") or []
    highs = quote.get("high") or []
    lows = quote.get("low") or []
    closes = quote.get("close") or []

    dedup: dict[Any, dict[str, Any]] = {}
    for i, ts in enumerate(timestamps):
        if i >= len(closes):
            continue
        c = closes[i]
        if ts is None or c is None:
            continue
        o = opens[i] if i < len(opens) and opens[i] is not None else c
        h = highs[i] if i < len(highs) and highs[i] is not None else max(o, c)
        l = lows[i] if i < len(lows) and lows[i] is not None else min(o, c)

        o_r = _round_price(o, decimals)
        c_r = _round_price(c, decimals)
        h_r = _round_price(max(h, o_r, c_r), decimals)
        l_r = _round_price(min(l, o_r, c_r), decimals)

        if daily_dates:
            # Shift by +4h so London 23:00 UTC BST bars and NY 05:00 UTC bars align to the same trading date.
            dt = datetime.datetime.fromtimestamp(int(ts) + 4 * 3600, datetime.timezone.utc)
            key: Any = dt.strftime("%Y-%m-%d")
        else:
            key = int(ts)

        dedup[key] = {
            "time": key,
            "open": o_r,
            "high": h_r,
            "low": l_r,
            "close": c_r,
        }

    candles = [dedup[k] for k in sorted(dedup.keys())]
    return candles, meta


def _fetch_yahoo_chart(symbol: str, rng: str, interval: str) -> dict[str, Any]:
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{symbol}?range={rng}&interval={interval}"
    return _http_get_json(url, timeout=14)


def _fetch_frankfurter_fallback(pair: dict[str, Any]) -> dict[str, Any] | None:
    """Fallback 2Y daily close history via Frankfurter ECB API (fiat FX pairs only)."""
    if pair["base"] == "XAU":
        return None

    end_dt = datetime.date.today()
    start_dt = end_dt - datetime.timedelta(days=735)
    base = pair["base"]
    quote = pair["quote"]
    url = f"https://api.frankfurter.dev/v1/{start_dt.isoformat()}..{end_dt.isoformat()}?base={base}&symbols={quote}"
    try:
        raw = _http_get_json(url, timeout=15)
        rates = raw.get("rates", {})
        decimals = pair["decimals"]
        candles = []
        for date_str in sorted(rates.keys()):
            val = rates[date_str].get(quote)
            if val is None:
                continue
            p = _round_price(val, decimals)
            candles.append({
                "time": date_str,
                "open": p,
                "high": p,
                "low": p,
                "close": p,
            })
        if not candles:
            return None

        return {
            "1D": candles[-2:],
            "1W": _slice_daily(candles, 7),
            "1M": _slice_daily(candles, 31),
            "6M": _slice_daily(candles, 184),
            "1Y": _slice_daily(candles, 366),
            "2Y": candles,
            "price": candles[-1]["close"],
            "marketTime": int(time.time()),
            "source": "Frankfurter (ECB Daily)",
            "warning": f"Yahoo Finance unavailable for {pair['symbol']}; using ECB daily reference rates (no intraday).",
        }
    except Exception:
        return None


def _slice_daily(candles_full: list[dict[str, Any]], days: int) -> list[dict[str, Any]]:
    if not candles_full:
        return []
    last_date = datetime.date.fromisoformat(candles_full[-1]["time"])
    cutoff = (last_date - datetime.timedelta(days=days)).isoformat()
    return [c for c in candles_full if c["time"] >= cutoff]


def fetch_pair_data(pair: dict[str, Any]) -> dict[str, Any]:
    sym = pair["yahoo"]
    decimals = pair["decimals"]
    warnings: list[str] = []

    try:
        with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
            f_1d = pool.submit(_fetch_yahoo_chart, sym, "1d", "5m")
            f_1w = pool.submit(_fetch_yahoo_chart, sym, "5d", "1h")
            f_2y = pool.submit(_fetch_yahoo_chart, sym, "2y", "1d")

            raw_1d = f_1d.result()
            raw_1w = f_1w.result()
            raw_2y = f_2y.result()

        candles_1d, meta_1d = _parse_yahoo_series(raw_1d, decimals, daily_dates=False)
        candles_1w, _ = _parse_yahoo_series(raw_1w, decimals, daily_dates=False)
        candles_2y, meta_2y = _parse_yahoo_series(raw_2y, decimals, daily_dates=True)

        # If today's 1D session has very few bars (e.g. weekend/market closed), fallback to 2d/5m last 24h
        if len(candles_1d) < 8:
            try:
                raw_2d = _fetch_yahoo_chart(sym, "2d", "5m")
                c2d, _ = _parse_yahoo_series(raw_2d, decimals, daily_dates=False)
                if len(c2d) > len(candles_1d):
                    cutoff_ts = c2d[-1]["time"] - 86400
                    candles_1d = [c for c in c2d if c["time"] >= cutoff_ts]
            except Exception:
                pass

        candles_1m = _slice_daily(candles_2y, 31)
        candles_6m = _slice_daily(candles_2y, 184)
        candles_1y = _slice_daily(candles_2y, 366)

        price = meta_1d.get("regularMarketPrice") or meta_2y.get("regularMarketPrice")
        if price is None and candles_1d:
            price = candles_1d[-1]["close"]
        elif price is None and candles_2y:
            price = candles_2y[-1]["close"]

        market_time = meta_1d.get("regularMarketTime") or meta_2y.get("regularMarketTime") or int(time.time())
        prev_close = meta_1d.get("chartPreviousClose")
        source_label = "Yahoo Finance (GC=F Gold)" if pair["yahoo"] == "GC=F" else "Yahoo Finance"

        return {
            **{k: pair[k] for k in ("id", "symbol", "base", "quote", "name", "nickname", "category", "decimals")},
            "price": _round_price(price, decimals) if price is not None else None,
            "previousClose": _round_price(prev_close, decimals) if prev_close is not None else None,
            "marketTime": int(market_time),
            "source": source_label,
            "warnings": warnings,
            "timeframes": {
                "1D": candles_1d,
                "1W": candles_1w,
                "1M": candles_1m,
                "6M": candles_6m,
                "1Y": candles_1y,
                "2Y": candles_2y,
            },
        }
    except Exception as exc:
        fallback = _fetch_frankfurter_fallback(pair)
        if fallback:
            return {
                **{k: pair[k] for k in ("id", "symbol", "base", "quote", "name", "nickname", "category", "decimals")},
                "price": fallback["price"],
                "previousClose": None,
                "marketTime": fallback["marketTime"],
                "source": fallback["source"],
                "warnings": [fallback["warning"], f"Primary error: {exc}"],
                "timeframes": {
                    "1D": fallback["1D"],
                    "1W": fallback["1W"],
                    "1M": fallback["1M"],
                    "6M": fallback["6M"],
                    "1Y": fallback["1Y"],
                    "2Y": fallback["2Y"],
                },
            }
        return {
            **{k: pair[k] for k in ("id", "symbol", "base", "quote", "name", "nickname", "category", "decimals")},
            "price": None,
            "previousClose": None,
            "marketTime": int(time.time()),
            "source": "Unavailable",
            "warnings": [f"Failed to gather live data for {pair['symbol']}: {exc}"],
            "timeframes": {"1D": [], "1W": [], "1M": [], "6M": [], "1Y": [], "2Y": []},
        }


def fetch_all_pairs() -> dict[str, Any]:
    started = time.time()
    results: list[dict[str, Any]] = [None] * len(PAIRS)  # type: ignore[list-item]

    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        future_map = {pool.submit(fetch_pair_data, pair): idx for idx, pair in enumerate(PAIRS)}
        for fut in concurrent.futures.as_completed(future_map):
            idx = future_map[fut]
            results[idx] = fut.result()

    all_warnings = []
    for item in results:
        for w in item.get("warnings", []):
            all_warnings.append(f"{item['symbol']}: {w}")

    now_utc = datetime.datetime.now(datetime.timezone.utc)
    return {
        "generatedAt": now_utc.isoformat(),
        "generatedAtUnix": int(now_utc.timestamp()),
        "fetchDurationSec": round(time.time() - started, 2),
        "primarySource": "Yahoo Finance (Intraday 5m/1h & 2Y Daily OHLC)",
        "fallbackSource": "Frankfurter ECB Reference Rates",
        "warnings": all_warnings,
        "pairs": results,
    }


def save_snapshot(payload: dict[str, Any]) -> tuple[Path, Path]:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    json_path = DATA_DIR / "forex_data.json"
    js_path = DATA_DIR / "forex_data.js"

    serialized = json.dumps(payload, separators=(",", ":"))
    json_path.write_text(serialized, encoding="utf-8")
    js_path.write_text(f"window.__FOREX_SNAPSHOT__ = {serialized};\n", encoding="utf-8")
    return json_path, js_path


def main() -> None:
    payload = fetch_all_pairs()
    json_path, js_path = save_snapshot(payload)
    print(f"Fetched {len(payload['pairs'])} pairs in {payload['fetchDurationSec']}s")
    print(f"Saved JSON -> {json_path} ({json_path.stat().st_size:,} bytes)")
    print(f"Saved JS   -> {js_path} ({js_path.stat().st_size:,} bytes)")
    if payload["warnings"]:
        print("Warnings:")
        for w in payload["warnings"]:
            print(" -", w)
    for p in payload["pairs"]:
        counts = {tf: len(bars) for tf, bars in p["timeframes"].items()}
        first_2y = p["timeframes"]["2Y"][0]["time"] if p["timeframes"]["2Y"] else None
        last_2y = p["timeframes"]["2Y"][-1]["time"] if p["timeframes"]["2Y"] else None
        print(f"  {p['symbol']:8s} | price={p['price']} | 2Y={first_2y}..{last_2y} | bars={counts}")


if __name__ == "__main__":
    main()
