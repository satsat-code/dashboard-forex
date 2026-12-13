(() => {
  "use strict";

  const TIMEFRAMES = ["1D", "1W", "1M", "6M", "1Y", "2Y"];
  const TF_INTERVAL_LABELS = {
    "1D": "5m intraday",
    "1W": "1h intraday",
    "1M": "Daily bars",
    "6M": "Daily bars",
    "1Y": "Daily bars",
    "2Y": "Daily bars",
  };

  // Crisp inline SVG circular currency / safe-haven badges
  const CURRENCY_FLAGS = {
    EUR: `<svg viewBox="0 0 24 24"><rect width="24" height="24" fill="#003399"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="#FFCC00" stroke-width="1.6" stroke-dasharray="1.3 2.1"/></svg>`,
    USD: `<svg viewBox="0 0 24 24"><rect width="24" height="24" fill="#B22234"/><path d="M0 3.5h24M0 7.5h24M0 11.5h24M0 15.5h24M0 19.5h24" stroke="#fff" stroke-width="1.8"/><rect width="12" height="12" fill="#3C3B6E"/><circle cx="4" cy="4" r="0.8" fill="#fff"/><circle cx="8" cy="4" r="0.8" fill="#fff"/><circle cx="6" cy="6.5" r="0.8" fill="#fff"/><circle cx="4" cy="9" r="0.8" fill="#fff"/><circle cx="8" cy="9" r="0.8" fill="#fff"/></svg>`,
    JPY: `<svg viewBox="0 0 24 24"><rect width="24" height="24" fill="#FFFFFF"/><circle cx="12" cy="12" r="5.5" fill="#BC002D"/></svg>`,
    GBP: `<svg viewBox="0 0 24 24"><rect width="24" height="24" fill="#012169"/><path d="M0 0L24 24M24 0L0 24" stroke="#fff" stroke-width="4"/><path d="M0 0L24 24M24 0L0 24" stroke="#C8102E" stroke-width="2"/><path d="M12 0v24M0 12h24" stroke="#fff" stroke-width="6"/><path d="M12 0v24M0 12h24" stroke="#C8102E" stroke-width="3.6"/></svg>`,
    CHF: `<svg viewBox="0 0 24 24"><rect width="24" height="24" fill="#D52B1E"/><rect x="10" y="5" width="4" height="14" fill="#fff"/><rect x="5" y="10" width="14" height="4" fill="#fff"/></svg>`,
    AUD: `<svg viewBox="0 0 24 24"><rect width="24" height="24" fill="#00008B"/><rect x="12" height="11" fill="#012169"/><path d="M0 0l12 11M12 0L0 11" stroke="#fff" stroke-width="2"/><path d="M6 0v11M0 5.5h12" stroke="#fff" stroke-width="3"/><path d="M6 0v11M0 5.5h12" stroke="#C8102E" stroke-width="1.6"/><circle cx="17.5" cy="7" r="1.2" fill="#fff"/><circle cx="19" cy="13" r="1.1" fill="#fff"/><circle cx="15" cy="17" r="1.4" fill="#fff"/><circle cx="6.5" cy="17.5" r="1.6" fill="#fff"/></svg>`,
    CAD: `<svg viewBox="0 0 24 24"><rect width="24" height="24" fill="#FFFFFF"/><rect x="0" width="6" height="24" fill="#FF0000"/><rect x="18" width="6" height="24" fill="#FF0000"/><path d="M12 6l1.4 3.2 2.8-.8-1.2 2.6 2 1.2-3 .8.4 2.2h-1.8v2.8h-1.2v-2.8H9.6l.4-2.2-3-.8 2-1.2-1.2-2.6 2.8.8z" fill="#FF0000"/></svg>`,
    NZD: `<svg viewBox="0 0 24 24"><rect width="24" height="24" fill="#00247D"/><path d="M0 0l11 10M11 0L0 10" stroke="#fff" stroke-width="1.8"/><path d="M5.5 0v10M0 5h11" stroke="#fff" stroke-width="2.8"/><path d="M5.5 0v10M0 5h11" stroke="#CC142B" stroke-width="1.4"/><circle cx="17" cy="7" r="1.3" fill="#CC142B" stroke="#fff" stroke-width="0.6"/><circle cx="19.5" cy="12" r="1.2" fill="#CC142B" stroke="#fff" stroke-width="0.6"/><circle cx="16.5" cy="17.5" r="1.4" fill="#CC142B" stroke="#fff" stroke-width="0.6"/></svg>`,
    XAU: `<svg viewBox="0 0 24 24"><defs><linearGradient id="auG" x1="0" y1="0" x2="24" y2="24"><stop offset="0%" stop-color="#FEF08A"/><stop offset="55%" stop-color="#EAB308"/><stop offset="100%" stop-color="#A16207"/></linearGradient></defs><rect width="24" height="24" fill="url(#auG)"/><text x="12" y="15.5" text-anchor="middle" font-family="Inter,sans-serif" font-size="9.5" font-weight="800" fill="#422006">Au</text></svg>`,
  };

  const state = {
    payload: null,
    activeView: window.location.hash === "#correlation" ? "correlation" : "charts",
    globalTf: "1D",
    globalMode: "candlestick",
    category: "all",
    search: "",
    cardSettings: new Map(), // id -> { tf, mode }
    cardCharts: new Map(),   // id -> { chart, series, resizeObserver, els }
    corrWindowDays: 730,
    corrSelectedCell: null,  // { rowId, colId }
    modalPairId: null,
    modalChart: null,
    modalSeries: null,
    modalResizeObserver: null,
    dataMode: "snapshot", // 'live-api' | 'frankfurter-static' | 'snapshot'
  };

  const dom = {
    feedStatusBadge: document.getElementById("feedStatusBadge"),
    feedStatusText: document.getElementById("feedStatusText"),
    lastUpdatedLabel: document.getElementById("lastUpdatedLabel"),
    refreshBtn: document.getElementById("refreshBtn"),
    sessionStrip: document.getElementById("sessionStrip"),
    submenuTabs: document.getElementById("submenuTabs"),
    submenuPairsPill: document.getElementById("submenuPairsPill"),
    submenuDatasetRange: document.getElementById("submenuDatasetRange"),
    chartsView: document.getElementById("chartsView"),
    correlationView: document.getElementById("correlationView"),
    warningBanner: document.getElementById("warningBanner"),
    warningText: document.getElementById("warningText"),
    warningCloseBtn: document.getElementById("warningCloseBtn"),
    globalTfControls: document.getElementById("globalTfControls"),
    globalModeControls: document.getElementById("globalModeControls"),
    categoryControls: document.getElementById("categoryControls"),
    pairSearchInput: document.getElementById("pairSearchInput"),
    pulseStrongest: document.getElementById("pulseStrongest"),
    pulseWeakest: document.getElementById("pulseWeakest"),
    pulseUsdBias: document.getElementById("pulseUsdBias"),
    pulseCoverage: document.getElementById("pulseCoverage"),
    majorsSection: document.getElementById("majorsSection"),
    crossesSection: document.getElementById("crossesSection"),
    havenSection: document.getElementById("havenSection"),
    majorsGrid: document.getElementById("majorsGrid"),
    crossesGrid: document.getElementById("crossesGrid"),
    havenGrid: document.getElementById("havenGrid"),
    majorsCount: document.getElementById("majorsCount"),
    crossesCount: document.getElementById("crossesCount"),
    havenCount: document.getElementById("havenCount"),
    emptyState: document.getElementById("emptyState"),
    resetFilterBtn: document.getElementById("resetFilterBtn"),
    corrWindowControls: document.getElementById("corrWindowControls"),
    corrGoldHedge: document.getElementById("corrGoldHedge"),
    corrStrongestNeg: document.getElementById("corrStrongestNeg"),
    corrStrongestPos: document.getElementById("corrStrongestPos"),
    corrInspector: document.getElementById("corrInspector"),
    corrSampleMeta: document.getElementById("corrSampleMeta"),
    corrMatrixTable: document.getElementById("corrMatrixTable"),
    goldHedgeList: document.getElementById("goldHedgeList"),
    footerSource: document.getElementById("footerSource"),
    chartModal: document.getElementById("chartModal"),
    modalFlags: document.getElementById("modalFlags"),
    modalTitle: document.getElementById("modalTitle"),
    modalSubtitle: document.getElementById("modalSubtitle"),
    modalPrice: document.getElementById("modalPrice"),
    modalChange: document.getElementById("modalChange"),
    modalCloseBtn: document.getElementById("modalCloseBtn"),
    modalTfTabs: document.getElementById("modalTfTabs"),
    modalModeTabs: document.getElementById("modalModeTabs"),
    modalOhlcReadout: document.getElementById("modalOhlcReadout"),
    modalChartContainer: document.getElementById("modalChartContainer"),
    modalFooterStats: document.getElementById("modalFooterStats"),
  };

  function formatPrice(val, decimals) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return "—";
    return Number(val).toFixed(decimals);
  }

  function formatSigned(val, decimals) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return "—";
    const num = Number(val);
    const sign = num > 0 ? "+" : "";
    return `${sign}${num.toFixed(decimals)}`;
  }

  function formatRangeValue(pair, stats) {
    if (stats.high === null || stats.low === null) return "—";
    if (pair.base === "XAU") {
      return `$${(stats.high - stats.low).toFixed(2)}`;
    }
    return stats.pipsRange !== null ? `${stats.pipsRange.toFixed(1)}p` : "—";
  }

  function formatTimeLabel(t) {
    if (typeof t === "string") return t;
    const d = new Date(Number(t) * 1000);
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  }

  function renderFlagPairHtml(base, quote) {
    return `
      <span class="flag-circle base">${CURRENCY_FLAGS[base] || base}</span>
      <span class="flag-circle quote">${CURRENCY_FLAGS[quote] || quote}</span>
    `;
  }

  function updateMarketSessions() {
    const now = new Date();
    const utcHour = now.getUTCHours() + now.getUTCMinutes() / 60;
    const day = now.getUTCDay();
    const isWeekendClosed = day === 6 || (day === 0 && utcHour < 22) || (day === 5 && utcHour >= 22);

    const sessions = [
      { name: "Sydney", open: !isWeekendClosed && (utcHour >= 22 || utcHour < 7) },
      { name: "Tokyo", open: !isWeekendClosed && utcHour >= 0 && utcHour < 9 },
      { name: "London", open: !isWeekendClosed && utcHour >= 8 && utcHour < 17 },
      { name: "New York", open: !isWeekendClosed && utcHour >= 13 && utcHour < 22 },
    ];

    dom.sessionStrip.innerHTML = sessions
      .map(
        (s) => `
          <span class="session-pill ${s.open ? "open" : ""}">
            <span class="s-dot"></span>${s.name}
          </span>`
      )
      .join("");
  }

  function computeSeriesStats(pair, tf) {
    const bars = (pair.timeframes && pair.timeframes[tf]) || [];
    if (!bars.length) {
      return {
        bars: [],
        open: null,
        close: pair.price,
        high: null,
        low: null,
        diff: null,
        pct: null,
        pipsRange: null,
      };
    }

    const first = bars[0];
    const last = bars[bars.length - 1];
    const startVal = first.open;
    const endVal = pair.price !== null && pair.price !== undefined ? pair.price : last.close;
    let high = -Infinity;
    let low = Infinity;
    for (const b of bars) {
      if (b.high > high) high = b.high;
      if (b.low < low) low = b.low;
    }

    const diff = endVal - startVal;
    const pct = startVal ? (diff / startVal) * 100 : 0;
    const pipUnit = pair.quote === "JPY" ? 0.01 : 0.0001;
    const pipsRange = (high - low) / pipUnit;

    return { bars, open: startVal, close: endVal, high, low, diff, pct, pipsRange };
  }

  function createChartInstance(container, pair, tf, mode, onCrosshair) {
    const isIntraday = tf === "1D" || tf === "1W";
    const isGold = pair.base === "XAU";
    const chart = LightweightCharts.createChart(container, {
      layout: {
        background: { type: "solid", color: "transparent" },
        textColor: "#94a3b8",
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: "rgba(148, 163, 184, 0.07)" },
        horzLines: { color: "rgba(148, 163, 184, 0.07)" },
      },
      crosshair: {
        mode: LightweightCharts.CrosshairMode.Normal,
        vertLine: { color: isGold ? "rgba(234, 179, 8, 0.5)" : "rgba(56, 189, 248, 0.45)", labelBackgroundColor: "#0f172a" },
        horzLine: { color: isGold ? "rgba(234, 179, 8, 0.5)" : "rgba(56, 189, 248, 0.45)", labelBackgroundColor: "#0f172a" },
      },
      rightPriceScale: {
        borderColor: "rgba(148, 163, 184, 0.16)",
        scaleMargins: { top: 0.12, bottom: 0.1 },
      },
      timeScale: {
        borderColor: "rgba(148, 163, 184, 0.16)",
        timeVisible: isIntraday,
        secondsVisible: false,
        rightOffset: 3,
      },
      handleScroll: { mouseWheel: false, pressedMouseMove: true },
      handleScale: { mouseWheel: false, pinch: true },
    });

    const stats = computeSeriesStats(pair, tf);
    const isUp = (stats.diff ?? 0) >= 0;
    const priceFormat = {
      type: "price",
      precision: pair.decimals,
      minMove: Number(Math.pow(10, -pair.decimals).toFixed(pair.decimals)),
    };

    let series;
    if (mode === "candlestick") {
      series = chart.addCandlestickSeries({
        upColor: "#10b981",
        downColor: "#ef4444",
        borderVisible: false,
        wickUpColor: "#10b981",
        wickDownColor: "#ef4444",
        priceFormat,
      });
      series.setData(stats.bars);
    } else {
      const lineColor = isGold ? "#eab308" : isUp ? "#10b981" : "#ef4444";
      series = chart.addAreaSeries({
        lineColor,
        topColor: isGold
          ? "rgba(234, 179, 8, 0.34)"
          : isUp
            ? "rgba(16, 185, 129, 0.34)"
            : "rgba(239, 68, 68, 0.34)",
        bottomColor: isGold
          ? "rgba(234, 179, 8, 0.01)"
          : isUp
            ? "rgba(16, 185, 129, 0.01)"
            : "rgba(239, 68, 68, 0.01)",
        lineWidth: 2,
        priceFormat,
      });
      series.setData(stats.bars.map((b) => ({ time: b.time, value: b.close })));
    }

    chart.timeScale().fitContent();

    if (onCrosshair && stats.bars.length) {
      const barMap = new Map(stats.bars.map((b) => [String(b.time), b]));
      const latestBar = stats.bars[stats.bars.length - 1];
      onCrosshair(latestBar);

      chart.subscribeCrosshairMove((param) => {
        if (!param || !param.time) {
          onCrosshair(latestBar);
          return;
        }
        const key = typeof param.time === "object"
          ? `${param.time.year}-${String(param.time.month).padStart(2, "0")}-${String(param.time.day).padStart(2, "0")}`
          : String(param.time);
        const bar = barMap.get(key) || latestBar;
        onCrosshair(bar);
      });
    }

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          chart.applyOptions({ width: Math.floor(width), height: Math.floor(height) });
        }
      }
    });
    resizeObserver.observe(container);

    return { chart, series, resizeObserver };
  }

  function updateOhlcReadout(el, bar, decimals) {
    if (!bar) {
      el.innerHTML = `<span class="ohlc-values">No bar data</span>`;
      return;
    }
    const dirClass = bar.close >= bar.open ? "text-up" : "text-down";
    el.innerHTML = `
      <span class="ohlc-values">
        <span><b>O</b> ${formatPrice(bar.open, decimals)}</span>
        <span><b>H</b> ${formatPrice(bar.high, decimals)}</span>
        <span><b>L</b> ${formatPrice(bar.low, decimals)}</span>
        <span class="${dirClass}"><b>C</b> ${formatPrice(bar.close, decimals)}</span>
      </span>
      <span>${formatTimeLabel(bar.time)}</span>
    `;
  }

  function getCardSetting(pairId) {
    if (!state.cardSettings.has(pairId)) {
      state.cardSettings.set(pairId, {
        tf: state.globalTf,
        mode: state.globalMode,
      });
    }
    return state.cardSettings.get(pairId);
  }

  function destroyCardCharts() {
    for (const entry of state.cardCharts.values()) {
      entry.resizeObserver.disconnect();
      entry.chart.remove();
    }
    state.cardCharts.clear();
  }

  function buildPairCard(pair) {
    const setting = getCardSetting(pair.id);
    const stats = computeSeriesStats(pair, setting.tf);
    const diff = stats.diff ?? 0;
    const cls = stats.diff === null ? "flat" : diff > 0 ? "up" : diff < 0 ? "down" : "flat";
    const arrow = diff > 0 ? "▲" : diff < 0 ? "▼" : "•";

    const card = document.createElement("article");
    card.className = `pair-card ${pair.category === "haven" ? "haven-card" : ""}`;
    card.dataset.pairId = pair.id;

    card.innerHTML = `
      <div class="card-top">
        <div class="pair-identity">
          <div class="flag-pair">${renderFlagPairHtml(pair.base, pair.quote)}</div>
          <div class="pair-title-block">
            <div class="pair-symbol-row">
              <span class="pair-symbol">${pair.symbol}</span>
              <span class="pair-nick">${pair.nickname}</span>
            </div>
            <div class="pair-fullname">${pair.name}</div>
          </div>
        </div>
        <div class="card-actions-right">
          <div class="price-block">
            <span class="spot-price" data-role="spot">${formatPrice(pair.price, pair.decimals)}</span>
            <span class="change-pill ${cls}" data-role="change">
              ${stats.diff === null ? "—" : `${arrow} ${formatSigned(stats.diff, pair.decimals)} (${stats.pct >= 0 ? "+" : ""}${stats.pct.toFixed(2)}%)`}
            </span>
          </div>
          <button type="button" class="btn-expand" data-role="expand" title="Inspect ${pair.symbol} full-size" aria-label="Expand ${pair.symbol}">
            <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9">
              <path d="M12.5 3.5H16.5V7.5M7.5 16.5H3.5V12.5M16.5 3.5L11.5 8.5M3.5 16.5L8.5 11.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
        </div>
      </div>

      <div class="card-controls">
        <div class="tf-tabs" role="group" aria-label="${pair.symbol} timeframes">
          ${TIMEFRAMES.map(
            (tf) => `<button type="button" class="tf-btn ${setting.tf === tf ? "active" : ""}" data-tf="${tf}">${tf}</button>`
          ).join("")}
        </div>
        <div class="mode-tabs" role="group" aria-label="${pair.symbol} chart style">
          <button type="button" class="mode-btn ${setting.mode === "candlestick" ? "active" : ""}" data-mode="candlestick">Candles</button>
          <button type="button" class="mode-btn ${setting.mode === "area" ? "active" : ""}" data-mode="area">Area</button>
        </div>
      </div>

      <div class="ohlc-readout" data-role="ohlc"></div>
      <div class="chart-host" data-role="chartHost"></div>

      <div class="card-footer">
        <span data-role="sourceLabel">${pair.source} • ${TF_INTERVAL_LABELS[setting.tf]}</span>
        <div class="card-footer-stats" data-role="footerStats">
          <span>H: ${formatPrice(stats.high, pair.decimals)}</span>
          <span>L: ${formatPrice(stats.low, pair.decimals)}</span>
          <span>Rng: ${formatRangeValue(pair, stats)}</span>
        </div>
      </div>
    `;

    const els = {
      spot: card.querySelector('[data-role="spot"]'),
      change: card.querySelector('[data-role="change"]'),
      ohlc: card.querySelector('[data-role="ohlc"]'),
      chartHost: card.querySelector('[data-role="chartHost"]'),
      sourceLabel: card.querySelector('[data-role="sourceLabel"]'),
      footerStats: card.querySelector('[data-role="footerStats"]'),
      tfBtns: card.querySelectorAll(".tf-btn"),
      modeBtns: card.querySelectorAll(".mode-btn"),
      expandBtn: card.querySelector('[data-role="expand"]'),
    };

    const mountChart = () => {
      const existing = state.cardCharts.get(pair.id);
      if (existing) {
        existing.resizeObserver.disconnect();
        existing.chart.remove();
        state.cardCharts.delete(pair.id);
      }

      const cur = getCardSetting(pair.id);
      const st = computeSeriesStats(pair, cur.tf);
      const d = st.diff ?? 0;
      const cCls = st.diff === null ? "flat" : d > 0 ? "up" : d < 0 ? "down" : "flat";
      const arr = d > 0 ? "▲" : d < 0 ? "▼" : "•";

      els.spot.textContent = formatPrice(pair.price, pair.decimals);
      els.change.className = `change-pill ${cCls}`;
      els.change.textContent =
        st.diff === null
          ? "—"
          : `${arr} ${formatSigned(st.diff, pair.decimals)} (${st.pct >= 0 ? "+" : ""}${st.pct.toFixed(2)}%)`;

      els.sourceLabel.textContent = `${pair.source} • ${TF_INTERVAL_LABELS[cur.tf]} (${st.bars.length} pts)`;
      els.footerStats.innerHTML = `
        <span>H: ${formatPrice(st.high, pair.decimals)}</span>
        <span>L: ${formatPrice(st.low, pair.decimals)}</span>
        <span>Rng: ${formatRangeValue(pair, st)}</span>
      `;

      els.chartHost.innerHTML = "";
      if (!st.bars.length) {
        els.chartHost.innerHTML = `<div class="chart-empty">No ${cur.tf} data available for ${pair.symbol}.</div>`;
        updateOhlcReadout(els.ohlc, null, pair.decimals);
        return;
      }

      const instance = createChartInstance(els.chartHost, pair, cur.tf, cur.mode, (bar) => {
        updateOhlcReadout(els.ohlc, bar, pair.decimals);
      });
      state.cardCharts.set(pair.id, { ...instance, els });
    };

    els.tfBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const cur = getCardSetting(pair.id);
        cur.tf = btn.dataset.tf;
        els.tfBtns.forEach((b) => b.classList.toggle("active", b.dataset.tf === cur.tf));
        mountChart();
      });
    });

    els.modeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const cur = getCardSetting(pair.id);
        cur.mode = btn.dataset.mode;
        els.modeBtns.forEach((b) => b.classList.toggle("active", b.dataset.mode === cur.mode));
        mountChart();
      });
    });

    els.expandBtn.addEventListener("click", () => openModal(pair.id));

    return { card, mountChart };
  }

  function updatePulseRibbon() {
    const pairs = (state.payload && state.payload.pairs) || [];
    const tf = state.globalTf;
    document.querySelectorAll(".active-tf-label").forEach((el) => {
      el.textContent = tf;
    });

    const scored = [];
    let usdUp = 0;
    let usdDown = 0;
    for (const p of pairs) {
      const st = computeSeriesStats(p, tf);
      if (st.pct === null) continue;
      scored.push({ pair: p, pct: st.pct });
      if (p.category === "major") {
        const usdMove = p.base === "USD" ? st.pct : -st.pct;
        if (usdMove >= 0) usdUp++;
        else usdDown++;
      }
    }

    scored.sort((a, b) => b.pct - a.pct);
    if (scored.length) {
      const best = scored[0];
      const worst = scored[scored.length - 1];
      dom.pulseStrongest.innerHTML = `
        <span>${best.pair.symbol}</span>
        <span class="mono ${best.pct >= 0 ? "text-up" : "text-down"}">${best.pct >= 0 ? "+" : ""}${best.pct.toFixed(2)}%</span>
      `;
      dom.pulseWeakest.innerHTML = `
        <span>${worst.pair.symbol}</span>
        <span class="mono ${worst.pct >= 0 ? "text-up" : "text-down"}">${worst.pct >= 0 ? "+" : ""}${worst.pct.toFixed(2)}%</span>
      `;
    } else {
      dom.pulseStrongest.textContent = "—";
      dom.pulseWeakest.textContent = "—";
    }

    const totalUsd = usdUp + usdDown;
    if (totalUsd > 0) {
      const label = usdUp > usdDown ? "Bullish USD" : usdUp < usdDown ? "Bearish USD" : "Mixed / Neutral";
      const cls = usdUp > usdDown ? "text-up" : usdUp < usdDown ? "text-down" : "text-accent";
      dom.pulseUsdBias.innerHTML = `
        <span class="${cls}">${label}</span>
        <span class="mono">${usdUp}/${totalUsd} strong</span>
      `;
    } else {
      dom.pulseUsdBias.textContent = "—";
    }

    const activeCount = pairs.filter((p) => p.price !== null).length;
    const warnCount = state.payload && state.payload.warnings ? state.payload.warnings.length : 0;
    dom.pulseCoverage.innerHTML = `
      <span class="${warnCount ? "text-warn" : "text-up"}">${activeCount}/${pairs.length} Pairs Live</span>
      <span class="mono">${warnCount ? `${warnCount} notice` : "All 6 TFs OK"}</span>
    `;
  }

  function renderDashboard() {
    destroyCardCharts();
    dom.majorsGrid.innerHTML = "";
    dom.crossesGrid.innerHTML = "";
    dom.havenGrid.innerHTML = "";

    const pairs = (state.payload && state.payload.pairs) || [];
    const q = state.search.trim().toLowerCase();

    const filtered = pairs.filter((p) => {
      if (state.category !== "all" && p.category !== state.category) return false;
      if (!q) return true;
      return (
        p.symbol.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.nickname.toLowerCase().includes(q) ||
        p.base.toLowerCase().includes(q) ||
        p.quote.toLowerCase().includes(q)
      );
    });

    const majors = filtered.filter((p) => p.category === "major");
    const crosses = filtered.filter((p) => p.category === "cross");
    const havens = filtered.filter((p) => p.category === "haven");

    dom.majorsSection.classList.toggle("hidden", majors.length === 0);
    dom.crossesSection.classList.toggle("hidden", crosses.length === 0);
    dom.havenSection.classList.toggle("hidden", havens.length === 0);
    dom.emptyState.classList.toggle("hidden", filtered.length > 0);

    dom.majorsCount.textContent = `${majors.length} pair${majors.length === 1 ? "" : "s"}`;
    dom.crossesCount.textContent = `${crosses.length} pair${crosses.length === 1 ? "" : "s"}`;
    dom.havenCount.textContent = `${havens.length} pair${havens.length === 1 ? "" : "s"}`;

    const mounts = [];
    for (const p of majors) {
      const { card, mountChart } = buildPairCard(p);
      dom.majorsGrid.appendChild(card);
      mounts.push(mountChart);
    }
    for (const p of crosses) {
      const { card, mountChart } = buildPairCard(p);
      dom.crossesGrid.appendChild(card);
      mounts.push(mountChart);
    }
    for (const p of havens) {
      const { card, mountChart } = buildPairCard(p);
      dom.havenGrid.appendChild(card);
      mounts.push(mountChart);
    }

    requestAnimationFrame(() => {
      mounts.forEach((fn) => fn());
    });

    updatePulseRibbon();
  }

  // ==================== DAILY CORRELATION ENGINE ====================

  function buildDailyReturnsMap(pair, cutoffDateStr) {
    const bars = (pair.timeframes && (pair.timeframes["2Y"] || pair.timeframes["1Y"])) || [];
    const returns = new Map();
    for (let i = 1; i < bars.length; i++) {
      const prev = bars[i - 1];
      const cur = bars[i];
      if (!prev || !cur || !prev.close || !cur.close) continue;
      if (typeof cur.time !== "string" || cur.time < cutoffDateStr) continue;
      returns.set(cur.time, (cur.close - prev.close) / prev.close);
    }
    return returns;
  }

  function computePearson(mapA, mapB) {
    const xs = [];
    const ys = [];
    for (const [dt, valA] of mapA.entries()) {
      if (mapB.has(dt)) {
        xs.push(valA);
        ys.push(mapB.get(dt));
      }
    }
    const n = xs.length;
    if (n < 5) return { r: null, n };

    let sumX = 0;
    let sumY = 0;
    for (let i = 0; i < n; i++) {
      sumX += xs[i];
      sumY += ys[i];
    }
    const meanX = sumX / n;
    const meanY = sumY / n;

    let cov = 0;
    let varX = 0;
    let varY = 0;
    for (let i = 0; i < n; i++) {
      const dx = xs[i] - meanX;
      const dy = ys[i] - meanY;
      cov += dx * dy;
      varX += dx * dx;
      varY += dy * dy;
    }

    const denom = Math.sqrt(varX * varY);
    if (!denom) return { r: 0, n };
    return { r: Math.max(-1, Math.min(1, cov / denom)), n };
  }

  function getHeatmapCellStyle(r) {
    if (r === null || r === undefined) return "background: rgba(15, 23, 42, 0.4); color: #64748b;";
    const mag = Math.min(1, Math.abs(r));
    if (r >= 0) {
      const alpha = (0.08 + mag * 0.62).toFixed(3);
      const text = mag > 0.48 ? "#ecfdf5" : "#cbd5e1";
      return `background: rgba(16, 185, 129, ${alpha}); color: ${text};`;
    }
    const alpha = (0.08 + mag * 0.62).toFixed(3);
    const text = mag > 0.48 ? "#fef2f2" : "#cbd5e1";
    return `background: rgba(239, 68, 68, ${alpha}); color: ${text};`;
  }

  function classifyCorrelation(r) {
    if (r === null) return { label: "Insufficient data", badge: "diversifier", desc: "Not enough overlapping daily sessions." };
    if (r <= -0.6) return { label: "Strong Inverse Hedge", badge: "hedge-strong", desc: "Strong opposite daily moves — high natural hedge efficiency." };
    if (r <= -0.25) return { label: "Moderate Hedge", badge: "hedge-mod", desc: "Tends to move inversely on daily timeframe — useful partial hedge." };
    if (r < 0.25) return { label: "Uncorrelated / Diversifier", badge: "diversifier", desc: "Nearly independent daily returns — reduces portfolio concentration." };
    if (r < 0.6) return { label: "Moderate Co-Mover", badge: "comove", desc: "Moves in the same direction moderately on daily returns." };
    return { label: "Strong Positive Co-Mover", badge: "comove", desc: "High positive co-movement — holding both concentrates directional exposure." };
  }

  function renderCorrelationView() {
    const pairs = (state.payload && state.payload.pairs) || [];
    if (!pairs.length) return;

    // Determine latest date across all pairs' 2Y series
    let maxDate = "";
    let minDate = "9999-99-99";
    for (const p of pairs) {
      const bars = (p.timeframes && (p.timeframes["2Y"] || p.timeframes["1Y"])) || [];
      if (bars.length) {
        const firstT = String(bars[0].time);
        const lastT = String(bars[bars.length - 1].time);
        if (firstT < minDate) minDate = firstT;
        if (lastT > maxDate) maxDate = lastT;
      }
    }

    const endMs = maxDate ? Date.parse(`${maxDate}T00:00:00Z`) : Date.now();
    const cutoffDateStr = new Date(endMs - state.corrWindowDays * 86400 * 1000).toISOString().slice(0, 10);
    const effectiveStart = cutoffDateStr > minDate ? cutoffDateStr : minDate;

    const returnsById = new Map();
    for (const p of pairs) {
      returnsById.set(p.id, buildDailyReturnsMap(p, cutoffDateStr));
    }

    const matrix = [];
    const offDiagonal = [];
    for (let i = 0; i < pairs.length; i++) {
      matrix[i] = [];
      for (let j = 0; j < pairs.length; j++) {
        if (i === j) {
          matrix[i][j] = { r: 1, n: returnsById.get(pairs[i].id).size };
        } else {
          const res = computePearson(returnsById.get(pairs[i].id), returnsById.get(pairs[j].id));
          matrix[i][j] = res;
          if (i < j && res.r !== null) {
            offDiagonal.push({ a: pairs[i], b: pairs[j], r: res.r, n: res.n });
          }
        }
      }
    }

    const windowLabel = state.corrWindowDays >= 730 ? "2Y" : state.corrWindowDays >= 365 ? "1Y" : state.corrWindowDays >= 180 ? "6M" : `${state.corrWindowDays}D`;
    dom.corrSampleMeta.textContent = `Window: ${windowLabel} (${effectiveStart} → ${maxDate})`;

    // Summary insights
    const goldIdx = pairs.findIndex((p) => p.id === "XAUUSD");
    const goldRelations = [];
    if (goldIdx !== -1) {
      for (let j = 0; j < pairs.length; j++) {
        if (j === goldIdx) continue;
        const cell = matrix[goldIdx][j];
        if (cell.r !== null) {
          goldRelations.push({ pair: pairs[j], r: cell.r, n: cell.n });
        }
      }
      goldRelations.sort((a, b) => a.r - b.r);
    }

    if (goldRelations.length) {
      const topHedge = goldRelations[0];
      dom.corrGoldHedge.innerHTML = `
        <span>XAU/USD ↔ ${topHedge.pair.symbol}</span>
        <span class="mono ${topHedge.r < 0 ? "text-down" : "text-up"}">${topHedge.r >= 0 ? "+" : ""}${topHedge.r.toFixed(2)}</span>
      `;
    } else {
      dom.corrGoldHedge.textContent = "—";
    }

    const sortedByR = [...offDiagonal].sort((a, b) => a.r - b.r);
    if (sortedByR.length) {
      const neg = sortedByR[0];
      const pos = sortedByR[sortedByR.length - 1];
      dom.corrStrongestNeg.innerHTML = `
        <span>${neg.a.symbol} ↔ ${neg.b.symbol}</span>
        <span class="mono text-down">${neg.r.toFixed(2)}</span>
      `;
      dom.corrStrongestPos.innerHTML = `
        <span>${pos.a.symbol} ↔ ${pos.b.symbol}</span>
        <span class="mono text-up">+${pos.r.toFixed(2)}</span>
      `;
    }

    // Default selected inspection cell to Gold vs its top inverse hedge
    if (!state.corrSelectedCell && goldIdx !== -1 && goldRelations.length) {
      state.corrSelectedCell = { rowId: "XAUUSD", colId: goldRelations[0].pair.id };
    }

    const updateInspector = () => {
      if (!state.corrSelectedCell) {
        dom.corrInspector.textContent = "Click any matrix cell to inspect correlation details.";
        return;
      }
      const ri = pairs.findIndex((p) => p.id === state.corrSelectedCell.rowId);
      const ci = pairs.findIndex((p) => p.id === state.corrSelectedCell.colId);
      if (ri === -1 || ci === -1) return;
      const cell = matrix[ri][ci];
      const info = classifyCorrelation(cell.r);
      const rTxt = cell.r === null ? "—" : `${cell.r >= 0 ? "+" : ""}${cell.r.toFixed(3)}`;
      dom.corrInspector.innerHTML = `
        <div><strong>${pairs[ri].symbol} ↔ ${pairs[ci].symbol}</strong>: <span class="mono ${cell.r !== null && cell.r < 0 ? "text-down" : "text-up"}">${rTxt}</span> <span class="mono">(${cell.n}d)</span></div>
        <div style="color: var(--text-secondary); margin-top: 2px;">${info.label} — ${info.desc}</div>
      `;
    };
    updateInspector();

    // Build heatmap table
    const thead = `
      <thead>
        <tr>
          <th style="text-align:left; padding: 9px 11px;">Daily Return r</th>
          ${pairs
            .map(
              (p) => `<th data-col="${p.id}" class="${p.id === "XAUUSD" ? "gold-hdr" : ""}">${p.symbol}</th>`
            )
            .join("")}
        </tr>
      </thead>
    `;

    const tbodyRows = pairs
      .map((rowPair, i) => {
        const cells = pairs
          .map((colPair, j) => {
            const cell = matrix[i][j];
            if (i === j) {
              return `<td><div class="corr-cell diag">1.00</div></td>`;
            }
            const isSel =
              state.corrSelectedCell &&
              ((state.corrSelectedCell.rowId === rowPair.id && state.corrSelectedCell.colId === colPair.id) ||
                (state.corrSelectedCell.rowId === colPair.id && state.corrSelectedCell.colId === rowPair.id));
            const valText = cell.r === null ? "—" : `${cell.r >= 0 ? "+" : ""}${cell.r.toFixed(2)}`;
            return `
              <td>
                <button
                  type="button"
                  class="corr-cell ${isSel ? "selected" : ""}"
                  style="${getHeatmapCellStyle(cell.r)}"
                  data-row="${rowPair.id}"
                  data-col="${colPair.id}"
                  title="${rowPair.symbol} vs ${colPair.symbol}: r = ${valText} (${cell.n} days)"
                >${valText}</button>
              </td>
            `;
          })
          .join("");

        return `
          <tr>
            <th scope="row" class="row-header ${rowPair.id === "XAUUSD" ? "gold-hdr" : ""}" data-row="${rowPair.id}">
              ${rowPair.symbol}
            </th>
            ${cells}
          </tr>
        `;
      })
      .join("");

    dom.corrMatrixTable.innerHTML = `${thead}<tbody>${tbodyRows}</tbody>`;

    // Hover & click interactions on heatmap
    const clearHighlights = () => {
      dom.corrMatrixTable.querySelectorAll("th.is-hover").forEach((th) => th.classList.remove("is-hover"));
    };

    dom.corrMatrixTable.querySelectorAll("button.corr-cell").forEach((btn) => {
      btn.addEventListener("mouseenter", () => {
        clearHighlights();
        const rHdr = dom.corrMatrixTable.querySelector(`tbody th[data-row="${btn.dataset.row}"]`);
        const cHdr = dom.corrMatrixTable.querySelector(`thead th[data-col="${btn.dataset.col}"]`);
        if (rHdr) rHdr.classList.add("is-hover");
        if (cHdr) cHdr.classList.add("is-hover");
      });
      btn.addEventListener("mouseleave", clearHighlights);
      btn.addEventListener("click", () => {
        state.corrSelectedCell = { rowId: btn.dataset.row, colId: btn.dataset.col };
        renderCorrelationView();
      });
    });

    // Gold Hedging Breakdown List
    if (!goldRelations.length) {
      dom.goldHedgeList.innerHTML = `<div style="color: var(--text-muted); font-size: 0.85rem;">Gold (XAU/USD) daily series unavailable for correlation breakdown.</div>`;
    } else {
      dom.goldHedgeList.innerHTML = goldRelations
        .map((item) => {
          const info = classifyCorrelation(item.r);
          const pct = Math.min(50, Math.abs(item.r) * 50);
          const fillStyle =
            item.r < 0
              ? `right: 50%; width: ${pct.toFixed(1)}%; background: #ef4444;`
              : `left: 50%; width: ${pct.toFixed(1)}%; background: #10b981;`;
          const rStr = `${item.r >= 0 ? "+" : ""}${item.r.toFixed(2)}`;
          return `
            <div class="gold-hedge-row">
              <div class="gold-pair-label">
                <span>${item.pair.symbol}</span>
              </div>
              <div class="corr-meter" title="Correlation ${rStr} over ${item.n} overlapping trading days">
                <div class="corr-meter-center"></div>
                <div class="corr-meter-fill" style="${fillStyle}"></div>
              </div>
              <div class="mono ${item.r < 0 ? "text-down" : "text-up"}" style="text-align:right; font-weight:700;">${rStr}</div>
              <span class="role-badge ${info.badge}">${info.label}</span>
            </div>
          `;
        })
        .join("");
    }
  }

  function switchView(view) {
    state.activeView = view === "correlation" ? "correlation" : "charts";
    dom.submenuTabs.querySelectorAll(".submenu-tab").forEach((tab) => {
      const isAct = tab.dataset.view === state.activeView;
      tab.classList.toggle("active", isAct);
      tab.setAttribute("aria-selected", String(isAct));
    });

    const isCorr = state.activeView === "correlation";
    dom.chartsView.classList.toggle("hidden", isCorr);
    dom.correlationView.classList.toggle("hidden", !isCorr);

    if (window.location.hash !== `#${state.activeView}`) {
      history.replaceState(null, "", `#${state.activeView}`);
    }

    if (isCorr) {
      renderCorrelationView();
    } else {
      renderDashboard();
    }
  }

  // ==================== MODAL ====================

  function destroyModalChart() {
    if (state.modalResizeObserver) {
      state.modalResizeObserver.disconnect();
      state.modalResizeObserver = null;
    }
    if (state.modalChart) {
      state.modalChart.remove();
      state.modalChart = null;
      state.modalSeries = null;
    }
  }

  function renderModalChart() {
    if (!state.modalPairId || !state.payload) return;
    const pair = state.payload.pairs.find((p) => p.id === state.modalPairId);
    if (!pair) return;

    const setting = getCardSetting(pair.id);
    const stats = computeSeriesStats(pair, setting.tf);
    const d = stats.diff ?? 0;
    const cls = stats.diff === null ? "flat" : d > 0 ? "up" : d < 0 ? "down" : "flat";
    const arrow = d > 0 ? "▲" : d < 0 ? "▼" : "•";

    dom.modalFlags.innerHTML = renderFlagPairHtml(pair.base, pair.quote);
    dom.modalTitle.textContent = `${pair.symbol} (${pair.nickname})`;
    dom.modalSubtitle.textContent = `${pair.name} • ${pair.source} • ${TF_INTERVAL_LABELS[setting.tf]}`;
    dom.modalPrice.textContent = formatPrice(pair.price, pair.decimals);
    dom.modalChange.className = `change-pill ${cls}`;
    dom.modalChange.textContent =
      stats.diff === null
        ? "—"
        : `${arrow} ${formatSigned(stats.diff, pair.decimals)} (${stats.pct >= 0 ? "+" : ""}${stats.pct.toFixed(2)}%)`;

    dom.modalTfTabs.querySelectorAll(".tf-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.tf === setting.tf);
    });
    dom.modalModeTabs.querySelectorAll(".mode-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.mode === setting.mode);
    });

    const rngText = pair.base === "XAU" ? formatRangeValue(pair, stats) : `${stats.pipsRange !== null ? stats.pipsRange.toFixed(1) : "—"} pips`;
    dom.modalFooterStats.innerHTML = `
      <span>Open: ${formatPrice(stats.open, pair.decimals)}</span>
      <span>High: ${formatPrice(stats.high, pair.decimals)}</span>
      <span>Low: ${formatPrice(stats.low, pair.decimals)}</span>
      <span>Range: ${rngText}</span>
      <span>Points: ${stats.bars.length}</span>
    `;

    destroyModalChart();
    dom.modalChartContainer.innerHTML = "";
    if (!stats.bars.length) {
      dom.modalChartContainer.innerHTML = `<div class="chart-empty">No data available for ${setting.tf}.</div>`;
      return;
    }

    const inst = createChartInstance(dom.modalChartContainer, pair, setting.tf, setting.mode, (bar) => {
      updateOhlcReadout(dom.modalOhlcReadout, bar, pair.decimals);
    });
    state.modalChart = inst.chart;
    state.modalSeries = inst.series;
    state.modalResizeObserver = inst.resizeObserver;
  }

  function openModal(pairId) {
    state.modalPairId = pairId;
    dom.chartModal.classList.remove("hidden");
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => renderModalChart());
  }

  function closeModal() {
    state.modalPairId = null;
    destroyModalChart();
    dom.chartModal.classList.add("hidden");
    document.body.style.overflow = "";
  }

  // ==================== DATA LOADING ====================

  function updateStatusBanner(payload) {
    const warnings = payload.warnings || [];
    if (warnings.length) {
      dom.warningText.textContent = warnings.slice(0, 3).join(" | ");
      dom.warningBanner.classList.remove("hidden");
    } else {
      dom.warningBanner.classList.add("hidden");
    }

    if (payload.generatedAt) {
      const dt = new Date(payload.generatedAt);
      dom.lastUpdatedLabel.textContent = `Updated: ${dt.toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })}`;
    }

    const pairs = payload.pairs || [];
    dom.submenuPairsPill.textContent = `${pairs.length} Pairs • 1D–2Y`;

    const sample2y = pairs[0]?.timeframes?.["2Y"] || [];
    if (sample2y.length) {
      dom.submenuDatasetRange.textContent = `Dataset: ${sample2y[0].time} → ${sample2y[sample2y.length - 1].time} (2Y)`;
    }

    const badge = dom.feedStatusBadge;
    badge.classList.toggle("warn", state.dataMode === "snapshot" || warnings.length > 0);
    if (state.dataMode === "live-api") {
      dom.feedStatusText.textContent = "Live Feed • Yahoo Finance";
      dom.footerSource.textContent = "Yahoo Finance Live (5m / 1h / 2Y Daily OHLC)";
    } else if (state.dataMode === "frankfurter-static") {
      dom.feedStatusText.textContent = "Online • Snapshot + ECB Live";
      dom.footerSource.textContent = "Snapshot + Frankfurter ECB Live Daily Rates";
    } else {
      dom.feedStatusText.textContent = "Saved Snapshot";
      dom.footerSource.textContent = "Pre-fetched Yahoo Finance 2Y Snapshot";
    }
  }

  // Static-host fallback: patch daily & spot values for fiat pairs from Frankfurter CORS API
  async function enrichFromFrankfurter(payload) {
    try {
      const end = new Date();
      const start = new Date(end.getTime() - 45 * 86400 * 1000);
      const startStr = start.toISOString().slice(0, 10);
      const endStr = end.toISOString().slice(0, 10);
      const resp = await fetch(`https://api.frankfurter.dev/v1/${startStr}..${endStr}?base=EUR&symbols=USD,JPY,GBP,CHF,AUD,CAD,NZD`);
      if (!resp.ok) return false;
      const data = await resp.json();
      const dates = Object.keys(data.rates || {}).sort();
      if (!dates.length) return false;

      const latestDate = dates[dates.length - 1];
      const latestRates = { EUR: 1, ...data.rates[latestDate] };

      for (const pair of payload.pairs) {
        if (pair.base === "XAU") continue;
        const bRate = latestRates[pair.base];
        const qRate = latestRates[pair.quote];
        if (bRate && qRate) {
          const spot = Number((qRate / bRate).toFixed(pair.decimals + 1));
          const bars2y = pair.timeframes["2Y"] || [];
          const snapLastDate = bars2y.length ? String(bars2y[bars2y.length - 1].time) : "";
          if (latestDate > snapLastDate) {
            pair.price = spot;
            pair.source = "Snapshot + ECB Live";
            for (const tf of ["1M", "6M", "1Y", "2Y"]) {
              const arr = pair.timeframes[tf];
              if (arr && arr.length) {
                arr.push({ time: latestDate, open: spot, high: spot, low: spot, close: spot });
              }
            }
          }
        }
      }
      payload.generatedAt = new Date().toISOString();
      return true;
    } catch {
      return false;
    }
  }

  async function loadForexData(forceRefresh = false) {
    dom.refreshBtn.classList.add("loading");
    dom.refreshBtn.disabled = true;

    try {
      const isHttp = window.location.protocol === "http:" || window.location.protocol === "https:";
      let staticFallbackPayload = null;
      if (isHttp) {
        try {
          const url = forceRefresh ? "/api/forex?refresh=1" : "/api/forex";
          const resp = await fetch(url, { cache: "no-store" });
          if (resp.ok) {
            const ct = resp.headers.get("content-type") || "";
            const isLiveBackend = resp.headers.get("X-FXPulse-Live") === "1";
            if (ct.includes("application/json")) {
              const payload = await resp.json();
              if (payload && Array.isArray(payload.pairs) && payload.pairs.length) {
                if (isLiveBackend) {
                  state.payload = payload;
                  state.dataMode = payload.servedFromSnapshot ? "snapshot" : "live-api";
                  updateStatusBanner(payload);
                  if (state.activeView === "correlation") renderCorrelationView();
                  else renderDashboard();
                  if (state.modalPairId) renderModalChart();
                  return;
                }
                staticFallbackPayload = payload;
              }
            }
          }
        } catch {
          // Fall through to static snapshot + Frankfurter enrichment
        }
      }

      let payload = staticFallbackPayload || (window.__FOREX_SNAPSHOT__ ? structuredClone(window.__FOREX_SNAPSHOT__) : null);
      if (!payload && isHttp) {
        const resp = await fetch("data/forex_data.json", { cache: "no-store" });
        if (resp.ok) payload = await resp.json();
      }

      if (!payload) {
        throw new Error("Could not load live API or local forex snapshot.");
      }

      state.dataMode = "snapshot";
      if (isHttp) {
        const enriched = await enrichFromFrankfurter(payload);
        if (enriched) state.dataMode = "frankfurter-static";
      }

      state.payload = payload;
      updateStatusBanner(payload);
      if (state.activeView === "correlation") renderCorrelationView();
      else renderDashboard();
      if (state.modalPairId) renderModalChart();
    } catch (err) {
      dom.warningText.textContent = `Unable to load forex data: ${err.message}`;
      dom.warningBanner.classList.remove("hidden");
      dom.feedStatusBadge.classList.add("warn");
      dom.feedStatusText.textContent = "Data Load Error";
    } finally {
      dom.refreshBtn.classList.remove("loading");
      dom.refreshBtn.disabled = false;
    }
  }

  function bindEvents() {
    dom.refreshBtn.addEventListener("click", () => loadForexData(true));
    dom.warningCloseBtn.addEventListener("click", () => dom.warningBanner.classList.add("hidden"));

    dom.submenuTabs.addEventListener("click", (e) => {
      const btn = e.target.closest(".submenu-tab");
      if (!btn) return;
      switchView(btn.dataset.view);
    });

    dom.corrWindowControls.addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      state.corrWindowDays = Number(btn.dataset.days);
      dom.corrWindowControls.querySelectorAll(".seg-btn").forEach((b) => {
        b.classList.toggle("active", Number(b.dataset.days) === state.corrWindowDays);
      });
      renderCorrelationView();
    });

    dom.globalTfControls.addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      const tf = btn.dataset.tf;
      state.globalTf = tf;
      dom.globalTfControls.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.tf === tf));
      for (const pair of (state.payload?.pairs || [])) {
        const cur = getCardSetting(pair.id);
        cur.tf = tf;
      }
      renderDashboard();
    });

    dom.globalModeControls.addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      const mode = btn.dataset.mode;
      state.globalMode = mode;
      dom.globalModeControls.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
      for (const pair of (state.payload?.pairs || [])) {
        const cur = getCardSetting(pair.id);
        cur.mode = mode;
      }
      renderDashboard();
    });

    dom.categoryControls.addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      state.category = btn.dataset.cat;
      dom.categoryControls.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.cat === state.category));
      renderDashboard();
    });

    dom.pairSearchInput.addEventListener("input", (e) => {
      state.search = e.target.value;
      renderDashboard();
    });

    dom.resetFilterBtn.addEventListener("click", () => {
      state.category = "all";
      state.search = "";
      dom.pairSearchInput.value = "";
      dom.categoryControls.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.cat === "all"));
      renderDashboard();
    });

    dom.modalCloseBtn.addEventListener("click", closeModal);
    dom.chartModal.addEventListener("click", (e) => {
      if (e.target === dom.chartModal) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !dom.chartModal.classList.contains("hidden")) closeModal();
    });

    dom.modalTfTabs.addEventListener("click", (e) => {
      const btn = e.target.closest(".tf-btn");
      if (!btn || !state.modalPairId) return;
      const cur = getCardSetting(state.modalPairId);
      cur.tf = btn.dataset.tf;
      renderModalChart();
      const cardEl = document.querySelector(`.pair-card[data-pair-id="${state.modalPairId}"]`);
      if (cardEl) {
        const cardBtn = cardEl.querySelector(`.tf-btn[data-tf="${cur.tf}"]`);
        if (cardBtn) cardBtn.click();
      }
    });

    dom.modalModeTabs.addEventListener("click", (e) => {
      const btn = e.target.closest(".mode-btn");
      if (!btn || !state.modalPairId) return;
      const cur = getCardSetting(state.modalPairId);
      cur.mode = btn.dataset.mode;
      renderModalChart();
      const cardEl = document.querySelector(`.pair-card[data-pair-id="${state.modalPairId}"]`);
      if (cardEl) {
        const cardBtn = cardEl.querySelector(`.mode-btn[data-mode="${cur.mode}"]`);
        if (cardBtn) cardBtn.click();
      }
    });
  }

  function init() {
    updateMarketSessions();
    setInterval(updateMarketSessions, 30000);
    bindEvents();
    if (state.activeView === "correlation") {
      dom.submenuTabs.querySelectorAll(".submenu-tab").forEach((tab) => {
        const isAct = tab.dataset.view === "correlation";
        tab.classList.toggle("active", isAct);
        tab.setAttribute("aria-selected", String(isAct));
      });
      dom.chartsView.classList.add("hidden");
      dom.correlationView.classList.remove("hidden");
    }
    loadForexData(false);
  }

  init();
})();
