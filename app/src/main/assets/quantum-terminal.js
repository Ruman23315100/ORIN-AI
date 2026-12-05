
/* ORIN AI V9.6 QUANTUM TERMINAL */
(function () {
  "use strict";

  function initQuantum() {
    const t = document.getElementById("orinGlobalTerminal");
    if (!t || document.getElementById("quantumStyle")) return;

    const get = id => document.getElementById(id);

    const style = document.createElement("style");
    style.id = "quantumStyle";

    style.textContent = `
      #orinGlobalTerminal {
        --q-bg:#050b13;
        --q-panel:#09141f;
        --q-border:#294354;
        --q-blue:#00c8ff;
        --q-green:#00df91;
        --q-red:#ff405d;
        background:var(--q-bg);
        color:#e7f2ff;
        font-family:Arial,sans-serif;
        border:1px solid var(--q-border);
      }

      #orinGlobalTerminal .og-header {
        background:#07111b;
        border-bottom:1px solid var(--q-border);
        gap:5px;
        padding:6px;
      }

      #orinGlobalTerminal .og-brand {
        color:var(--q-blue);
        font-size:18px;
        letter-spacing:1px;
      }

      #orinGlobalTerminal .og-subtitle {
        font-size:9px;
        color:#a4b9cd;
      }

      #orinGlobalTerminal .og-layout {
        grid-template-columns:
          22% minmax(0,1fr) 22%;
        gap:4px;
      }

      #orinGlobalTerminal .og-watch,
      #orinGlobalTerminal .og-analysis {
        background:var(--q-panel);
        border:1px solid var(--q-border);
        border-radius:6px;
        padding:5px;
        min-width:0;
      }

      #orinGlobalTerminal .og-center {
        background:#050c15;
        min-width:0;
      }

      #orinGlobalTerminal button {
        background:#0b1825;
        border:1px solid #30485d;
        color:#e7f2ff;
        border-radius:4px;
        box-shadow:none;
      }

      #orinGlobalTerminal button.og-active {
        background:#07374a;
        border-color:var(--q-blue);
        color:#6ce5ff;
        box-shadow:inset 0 0 8px #00bfff22;
      }

      #orinGlobalTerminal .og-toolbar {
        display:flex;
        flex-wrap:nowrap;
        overflow-x:auto;
        flex-shrink:0;
        scrollbar-width:none;
        background:#08121d;
        border-bottom:1px solid #243848;
      }

      #orinGlobalTerminal .og-toolbar button {
        flex-shrink:0;
        white-space:nowrap;
      }

      #orinGlobalTerminal .og-symbol {
        display:block;
        width:100%;
        text-align:left;
        margin:2px 0;
        border-bottom:1px solid #203342;
        font-size:11px;
      }

      #orinGlobalTerminal input {
        width:100%;
        background:#07111b;
        border:1px solid #30485d;
        font-size:11px;
        padding:7px;
        margin:4px 0;
      }

      .q-nav {
        display:flex;
        gap:4px;
        overflow-x:auto;
        scrollbar-width:none;
        flex-shrink:0;
        padding:4px;
        background:#07111b;
        border-bottom:1px solid #294354;
      }

      .q-nav button {
        white-space:nowrap;
        flex-shrink:0;
      }

      .q-nav button:first-child {
        border-color:#00c8ff !important;
        color:#00c8ff !important;
      }

      .q-card {
        border:1px solid #294354;
        border-radius:5px;
        padding:7px;
        margin:5px 0;
        background:#08121d;
        font-size:11px;
      }

      .q-card-title {
        color:#00c8ff;
        font-size:11px;
        font-weight:bold;
        margin-bottom:7px;
      }

      .q-row {
        display:flex;
        justify-content:space-between;
        gap:4px;
        padding:5px 0;
        border-bottom:1px solid #1a2c3c;
      }

      .q-muted {
        color:#91a8bc;
        font-size:10px;
        line-height:1.5;
      }

      .q-status {
        color:#facc15;
        font-size:10px;
        padding:4px 6px;
        border:1px solid #294354;
        border-radius:4px;
      }

      .q-quote {
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:6px;
        padding:5px;
        background:#08121d;
        border-bottom:1px solid #294354;
        font-size:10px;
        flex-shrink:0;
      }

      #qCurrentPrice {
        color:#00c8ff;
        font-weight:bold;
      }

      #orinGlobalTerminal.orin-expanded {
        background:#050b13 !important;
        overflow:hidden !important;
      }

      #orinGlobalTerminal.orin-expanded .og-center {
        min-height:0;
        display:flex;
        flex-direction:column;
      }

      #orinGlobalTerminal.orin-expanded
      .orin-pro-chart {
        flex:1 1 0;
        min-height:0 !important;
      }

      #orinGlobalTerminal.orin-expanded
      .og-footer {
        background:#07111b;
        border-top:1px solid #294354;
        color:#a4b9cd;
      }

      @media (orientation:landscape) {
        #orinGlobalTerminal.orin-expanded
        .og-layout {
          grid-template-columns:
            22% minmax(0,1fr) 22%;
        }

        #orinGlobalTerminal.orin-expanded
        .og-watch,
        #orinGlobalTerminal.orin-expanded
        .og-analysis {
          display:block !important;
          overflow:auto;
          min-height:0;
        }
      }

      @media (orientation:portrait) {
        #orinGlobalTerminal.orin-expanded
        .og-layout {
          grid-template-columns:minmax(0,1fr);
        }

        #orinGlobalTerminal.orin-expanded
        .og-watch.og-open,
        #orinGlobalTerminal.orin-expanded
        .og-analysis.og-open {
          background:#09141f;
          max-height:75%;
          box-shadow:0 8px 30px #0009;
        }
      }
    `;

    document.head.appendChild(style);

    const subtitle = t.querySelector(".og-subtitle");

    if (subtitle) {
      subtitle.textContent = "QUANTUM TRADING TERMINAL";
    }

    const header = t.querySelector(".og-header");

    const connection = document.createElement("span");
    connection.id = "qConnection";
    connection.className = "q-status";
    connection.textContent = "DATA OFFLINE";

    if (header) header.appendChild(connection);

    const nav = document.createElement("div");
    nav.className = "q-nav";

    function addButton(label, action) {
      const b = document.createElement("button");
      b.textContent = label;
      b.addEventListener("click", action);
      nav.appendChild(b);
    }

    function showPanel(id, other) {
      const p = get(id);
      const o = get(other);

      if (o) o.classList.remove("og-open");
      if (p) p.classList.toggle("og-open");
    }

    addButton("▥ Chart", () => {
      ["ogWatch","ogAnalysis"].forEach(id => {
        const p = get(id);
        if (p) p.classList.remove("og-open");
      });
    });

    addButton("▤ Market", () => {
      showPanel("ogWatch","ogAnalysis");
    });

    addButton("◎ AI Analysis", () => {
      const p = get("ogAnalysis");
      if (p) p.classList.add("og-open");

      const w = get("ogWatch");
      if (w) w.classList.remove("og-open");

      if (typeof window.scan === "function") {
        window.scan();
      }
    });

    addButton("◉ Voice", () => {
      if (typeof window.voice === "function") {
        window.voice();
      }
    });

    addButton("⟳ Connect", () => {
      const b = get("ogConnect");
      if (b) b.click();
    });

    const layout = t.querySelector(".og-layout");

    if (layout) t.insertBefore(nav, layout);

    const watch = get("ogWatch");

    if (watch) {
      const news = document.createElement("div");
      news.className = "q-card";

      news.innerHTML = `
        <div class="q-card-title">
          MARKET NEWS
        </div>
        <div class="q-muted">
          Economic calendar provider
          not connected.
        </div>
      `;

      watch.appendChild(news);
    }

    const center = t.querySelector(".og-center");
    const chartHost = get("ogChartHost");

    if (center && chartHost) {
      const quote = document.createElement("div");
      quote.className = "q-quote";

      quote.innerHTML = `
        <span id="qSymbol">—</span>
        <span id="qCurrentPrice">—</span>
        <span id="qSource">OFFLINE</span>
      `;

      center.insertBefore(quote, chartHost);
    }

    const analysis = get("ogAnalysis");

    if (analysis) {
      const card = document.createElement("div");
      card.className = "q-card";

      card.innerHTML = `
        <div class="q-card-title">
          ORIN AI INTELLIGENCE
        </div>
        <div class="q-row">
          <span>Engine</span>
          <span>Rule-based</span>
        </div>
        <div class="q-row">
          <span>Market</span>
          <span id="qAnalysisMarket">—</span>
        </div>
        <div class="q-row">
          <span>Timeframe</span>
          <span id="qAnalysisFrame">—</span>
        </div>
        <div class="q-row">
          <span>External AI</span>
          <span>Not linked</span>
        </div>
        <div class="q-muted">
          Analysis is not a guaranteed prediction.
        </div>
      `;

      analysis.prepend(card);

      const trade = document.createElement("div");
      trade.className = "q-card";

      trade.innerHTML = `
        <div class="q-card-title">
          TRADE PANEL
        </div>
        <div class="q-row">
          <span>Broker</span>
          <span>Offline</span>
        </div>
        <div class="q-row">
          <span>Balance</span>
          <span>Unavailable</span>
        </div>
        <div class="q-row">
          <span>Execution</span>
          <span>Disabled</span>
        </div>
        <div class="q-muted">
          Authorized broker API required.
        </div>
      `;

      analysis.appendChild(trade);
    }

    function setText(id, value) {
      const node = get(id);
      if (node) node.textContent = value;
    }

    function syncQuantum() {
      const pair = get("pair");
      const frame = get("frame");
      const market = get("market");
      const price = get("price");
      const mode = get("chartMode");

      const symbol = pair ? pair.value : "—";
      const tf = frame ? frame.value : "—";

      const modeText = mode
        ? mode.textContent : "";

      let hasData = false;

      if (
        typeof live !== "undefined" &&
        typeof latestMarketData !== "undefined"
      ) {
        hasData = Boolean(live && latestMarketData);
      }

      const simulated = /SIMULATED|DEMO/i.test(modeText);

      const available = hasData && !simulated;

      setText("qSymbol", symbol + " · " + tf);

      setText(
        "qCurrentPrice",
        available && price
          ? price.textContent : "—"
      );

      setText(
        "qSource",
        available
          ? "PROVIDER DATA"
          : simulated ? "DEMO" : "OFFLINE"
      );

      setText(
        "qConnection",
        available
          ? "● DATA ACTIVE"
          : simulated ? "● DEMO" : "● OFFLINE"
      );

      connection.style.color =
        available ? "#00df91" : "#facc15";

      setText(
        "qAnalysisMarket",
        market ? market.value : "—"
      );

      setText("qAnalysisFrame", tf);
    }

    const footer = t.querySelector(".og-footer span");

    if (footer) {
      footer.textContent = "ORIN AI V9.6 QUANTUM";
    }

    syncQuantum();

    const timer = setInterval(() => {
      if (!t.isConnected) {
        clearInterval(timer);
        return;
      }
      syncQuantum();
    }, 1000);
    /* ORIN AI V9.7 Adaptive Layout */
    const adaptiveStyle = document.createElement("style");
    adaptiveStyle.id = "orinV97Adaptive";

    adaptiveStyle.textContent = `
      #orinGlobalTerminal.orin-expanded {
        position: fixed !important;
        inset: 0 !important;
        width: 100% !important;
        height: 100dvh !important;
        max-height: 100dvh !important;
        display: flex !important;
        flex-direction: column !important;
        box-sizing: border-box !important;
        overflow: hidden !important;
        z-index: 99999 !important;
        border-radius: 0 !important;
      }

      #orinGlobalTerminal.orin-expanded .og-layout {
        flex: 1 1 0 !important;
        min-height: 0 !important;
        overflow: hidden !important;
      }

      #orinGlobalTerminal.orin-expanded .og-center {
        display: flex !important;
        flex-direction: column !important;
        min-height: 0 !important;
        overflow: hidden !important;
      }

      #orinGlobalTerminal.orin-expanded #ogChartHost {
        flex: 1 1 0 !important;
        min-height: 0 !important;
        overflow: hidden !important;
      }

      #orinGlobalTerminal.orin-expanded .og-header,
      #orinGlobalTerminal.orin-expanded .og-footer,
      #orinGlobalTerminal.orin-expanded .q-nav {
        flex-shrink: 0 !important;
      }

      @media (orientation: landscape) {
        #orinGlobalTerminal.orin-expanded .og-layout {
          display: grid !important;
          grid-template-columns:
            22% minmax(0, 1fr) 22% !important;
        }

        #orinGlobalTerminal.orin-expanded .og-watch,
        #orinGlobalTerminal.orin-expanded .og-analysis {
          display: block !important;
          overflow-y: auto !important;
        }
      }

      @media (orientation: portrait) {

        #orinGlobalTerminal .og-layout {
          display: grid !important;
          grid-template-columns: minmax(0, 1fr) !important;
          position: relative !important;
          width: 100% !important;
        }

        #orinGlobalTerminal .og-center {
          grid-column: 1 / -1 !important;
          width: 100% !important;
          min-width: 0 !important;
        }

        #orinGlobalTerminal #ogChartHost {
          width: 100% !important;
          min-width: 0 !important;
        }

        #orinGlobalTerminal .og-watch,
        #orinGlobalTerminal .og-analysis {
          display: none !important;
        }

        #orinGlobalTerminal .og-watch.og-open,
        #orinGlobalTerminal .og-analysis.og-open {
          display: block !important;
          position: absolute !important;
          top: 0;
          left: 0;
          right: 0;
          max-height: 75vh;
          overflow-y: auto;
          z-index: 100;
          background: #09141f;
        }

        #orinGlobalTerminal .og-toolbar {
          display: flex !important;
          overflow-x: auto !important;
          flex-wrap: nowrap !important;
        }

        #orinGlobalTerminal canvas {
          max-width: 100% !important;
        }
      }

        
    `;

    document.head.appendChild(adaptiveStyle);

    if (footer) {
      footer.textContent = "ORIN AI V9.7 PROFESSIONAL";
    }

    window.dispatchEvent(new Event("resize"));

    console.log("ORIN AI V9.6 Quantum Ready");
  }

  if (document.readyState === "complete") {
    initQuantum();
  } else {
    window.addEventListener(
      "load", initQuantum, { once:true }
    );
  }
})();
