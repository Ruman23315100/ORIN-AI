
/* ORIN AI V9.4
   GLOBAL PROFESSIONAL TERMINAL
*/

(function () {
  "use strict";

  function initTerminal() {

    const charts = document.getElementById("charts");
    const market = document.getElementById("market");
    const pair = document.getElementById("pair");
    const frame = document.getElementById("frame");

    if (!charts || !market || !pair || !frame) return;
    if (document.getElementById("orinGlobalTerminal")) return;

    const style = document.createElement("style");

    style.textContent = `
      #orinGlobalTerminal {
        background: #080f19;
        color: #e5edf7;
        border: 1px solid #263749;
        border-radius: 8px;
        overflow: hidden;
        width: 100%;
        font-family: Arial, sans-serif;
      }

      .og-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 12px;
        background: #0b1420;
        border-bottom: 1px solid #263749;
      }

      .og-brand {
        color: #35c5ff;
        font-weight: bold;
        font-size: 18px;
      }

      .og-subtitle {
        color: #91a5ba;
        font-size: 11px;
      }

      .og-layout {
        display: grid;
        grid-template-columns: 190px minmax(0, 1fr) 180px;
        min-width: 0;
      }

      .og-watch,
      .og-analysis {
        background: #0c1520;
        padding: 8px;
        min-width: 0;
      }

      .og-watch {
        border-right: 1px solid #263749;
      }

      .og-analysis {
        border-left: 1px solid #263749;
      }

      .og-center {
        min-width: 0;
        background: #080f19;
      }

      .og-toolbar {
        display: flex;
        align-items: center;
        gap: 4px;
        padding: 6px;
        overflow-x: auto;
        border-bottom: 1px solid #263749;
      }

      #orinGlobalTerminal button {
        background: #101c2a;
        color: #dce8f5;
        border: 1px solid #293b4e;
        border-radius: 5px;
        font-size: 12px;
        padding: 9px;
        margin: 2px;
        white-space: nowrap;
      }

      #orinGlobalTerminal button.og-active {
        background: #07354a;
        color: #36d2ff;
        border-color: #00bfff;
      }

      .og-symbol {
        display: block;
        width: 100%;
        text-align: left;
        padding: 10px !important;
      }

      #ogSearch {
        width: 100%;
        background: #080f19;
        color: white;
        border: 1px solid #293b4e;
        padding: 8px;
        border-radius: 5px;
        box-sizing: border-box;
      }

      .og-title {
        font-size: 13px;
        font-weight: bold;
        color: #c9d9e9;
        margin: 8px 0;
      }

      .og-price {
        color: #35c5ff;
        font-size: 20px;
        font-weight: bold;
        overflow-wrap: anywhere;
      }

      .og-note {
        color: #92a5b8;
        font-size: 11px;
        line-height: 1.6;
      }

      #orinGlobalTerminal #charts {
        display: block !important;
        width: 100% !important;
      }

      #orinGlobalTerminal .orin-pro-chart {
        border: 0 !important;
        border-radius: 0 !important;
        margin: 0 !important;
      }

      .og-footer {
        display: flex;
        justify-content: space-between;
        padding: 8px;
        font-size: 11px;
        color: #91a5ba;
        border-top: 1px solid #263749;
      }

      .og-mobile {
        display: none;
      }

      @media (max-width: 850px) {
        .og-layout {
          grid-template-columns: minmax(0, 1fr);
        }

        .og-watch,
        .og-analysis {
          display: none;
          border: 0;
        }

        .og-watch.og-open,
        .og-analysis.og-open {
          display: block;
        }

        .og-mobile {
          display: inline-block;
        }

        #ogSymbols {
          max-height: 220px;
          overflow-y: auto;
        }
      }
    `;

    document.head.appendChild(style);

    const terminal = document.createElement("div");
    terminal.id = "orinGlobalTerminal";

    terminal.innerHTML = `
      <div class="og-header">
        <div>
          <div class="og-brand">ORIN AI</div>
          <div class="og-subtitle">
            GLOBAL TRADING TERMINAL
          </div>
        </div>
        <div>
          <button id="ogMarketToggle" class="og-mobile">
            ☰
          </button>
          <button id="ogAnalysisToggle" class="og-mobile">
            ƒx
          </button>
        </div>
      </div>

      <div class="og-layout">

        <aside class="og-watch" id="ogWatch">

          <div class="og-title">MARKET WATCH</div>

          <div class="og-toolbar" id="ogMarkets"></div>

          <input
            id="ogSearch"
            placeholder="Search symbol..."
            autocomplete="off"
          >

          <div id="ogSymbols"></div>

        </aside>

        <div class="og-center">

          <div class="og-toolbar">
            <strong id="ogSelected"></strong>
          </div>

          <div class="og-toolbar" id="ogFrames"></div>

          <div id="ogChartHost"></div>

        </div>

        <aside class="og-analysis" id="ogAnalysis">

          <div class="og-title">MARKET ANALYSIS</div>

          <div class="og-price" id="ogPrice">—</div>

          <p class="og-note" id="ogStatus">
            Waiting for provider
          </p>

          <button id="ogConnect">CONNECT DATA</button>

          <button id="ogRunAnalysis">ANALYSIS</button>

          <button id="ogVoice">VOICE</button>

          <p class="og-note" id="ogReport"></p>

          <div class="og-title">ACCOUNT</div>

          <p class="og-note">
            Read-only market analysis.
            Broker execution unavailable.
          </p>

        </aside>

      </div>

      <div class="og-footer">
        <span>ORIN AI V9.4</span>
        <span id="ogClock"></span>
      </div>
    `;

    charts.parentNode.insertBefore(terminal, charts);

    document.getElementById("ogChartHost")
      .appendChild(charts);

    const get = id => document.getElementById(id);

    function changeSelect(select, value) {
      if (select.value === value) return;

      select.value = value;

      select.dispatchEvent(
        new Event("change", { bubbles: true })
      );
    }

    function renderMarkets() {

      const host = get("ogMarkets");
      host.replaceChildren();

      Array.from(market.options).forEach(option => {

        const button = document.createElement("button");

        button.textContent = option.textContent;

        button.classList.toggle(
          "og-active",
          option.value === market.value
        );

        button.onclick = () => {
          changeSelect(market, option.value);
          render();
        };

        host.appendChild(button);
      });
    }

    function renderSymbols() {

      const host = get("ogSymbols");

      const query = get("ogSearch")
        .value.toLowerCase();

      host.replaceChildren();

      Array.from(pair.options).forEach(option => {

        if (!option.textContent.toLowerCase()
          .includes(query)) return;

        const button = document.createElement("button");

        button.className = "og-symbol";
        button.textContent = option.textContent;

        button.classList.toggle(
          "og-active",
          option.value === pair.value
        );

        button.onclick = () => {

          changeSelect(pair, option.value);

          get("ogWatch").classList.remove("og-open");

          render();
        };

        host.appendChild(button);
      });
    }

    function renderFrames() {

      const host = get("ogFrames");
      host.replaceChildren();

      Array.from(frame.options).forEach(option => {

        const button = document.createElement("button");

        button.textContent = option.textContent;

        button.classList.toggle(
          "og-active",
          option.value === frame.value
        );

        button.onclick = () => {
          changeSelect(frame, option.value);
          render();
        };

        host.appendChild(button);
      });
    }

    function render() {

      get("ogSelected").textContent =
        pair.value + " | " + frame.value;

      renderMarkets();
      renderSymbols();
      renderFrames();
    }

    get("ogSearch").addEventListener(
      "input", renderSymbols
    );

    [market, pair, frame].forEach(select => {
      select.addEventListener("change", render);
    });

    get("ogMarketToggle").onclick = () => {
      get("ogWatch").classList.toggle("og-open");
    };

    get("ogAnalysisToggle").onclick = () => {
      get("ogAnalysis").classList.toggle("og-open");
    };

    get("ogConnect").onclick = () => {

      if (
        typeof window.connectLive === "function" &&
        ["Forex", "Crypto"].includes(market.value)
      ) {
        window.connectLive(market.value);
      } else {
        get("ogStatus").textContent =
          "Provider unavailable for this market";
      }
    };

    get("ogRunAnalysis").onclick = () => {

      if (typeof window.scan === "function") {
        window.scan();
      }
    };

    get("ogVoice").onclick = () => {

      if (typeof window.voice === "function") {
        window.voice();
      }
    };

    function syncData() {

      const price = get("price");
      const status = get("liveStatus");
      const report = get("report");

      get("ogPrice").textContent =
        price ? price.textContent : "—";

      get("ogStatus").textContent =
        status ? status.textContent : "Unavailable";

      get("ogReport").textContent =
        report ? report.textContent : "";

      get("ogClock").textContent =
        new Date().toLocaleTimeString();
    }

    render();
    syncData();

    const timer = setInterval(() => {

      if (!terminal.isConnected) {
        clearInterval(timer);
        return;
      }

      syncData();

    }, 1000);

    console.log("ORIN AI V9.4 Terminal Ready");
  }

  if (document.readyState === "complete") {
    initTerminal();
  } else {
    window.addEventListener(
      "load",
      initTerminal,
      { once: true }
    );
  }

})();
/* ORIN AI V9.5 - Terminal Layout Upgrade */
(function () {
  function upgrade() {
    const t = document.getElementById("orinGlobalTerminal");
    if (!t || document.getElementById("orinV95Style")) return;

    const style = document.createElement("style");
    style.id = "orinV95Style";
    style.textContent = `
      #orinGlobalTerminal {
        background:#060d16;
        border:1px solid #294052;
        border-radius:6px;
        color:#e6edf5;
      }
      #orinGlobalTerminal .og-header {
        background:#08111c;
        padding:7px;
      }
      #orinGlobalTerminal .og-layout {
        grid-template-columns:21% minmax(0,1fr) 19%;
      }
      #orinGlobalTerminal .og-watch,
      #orinGlobalTerminal .og-analysis {
        display:block;
        background:#09131e;
        padding:5px;
        overflow:auto;
      }
      #orinGlobalTerminal button {
        padding:5px 7px;
        font-size:11px;
        border-radius:4px;
      }
      #orinGlobalTerminal .og-toolbar {
        padding:3px;
        gap:2px;
      }
      #orinGlobalTerminal .og-symbol {
        padding:8px 5px !important;
      }
      #orinGlobalTerminal .og-title {
        font-size:12px;
      }
      #orinGlobalTerminal.orin-expanded {
        position:fixed !important;
        inset:0 !important;
        width:100vw !important;
        height:100dvh !important;
        z-index:99999;
        display:flex;
        flex-direction:column;
        overflow:auto;
        padding-top:24px;
      }
      #orinGlobalTerminal.orin-expanded .og-layout {
        flex:1;
        min-height:0;
      }
      #orinGlobalTerminal .og-mobile {
        display:inline-block;
      }
      @media (orientation:portrait) {
        #orinGlobalTerminal .og-layout {
          grid-template-columns:minmax(0,1fr);
        }
        #orinGlobalTerminal .og-watch,
        #orinGlobalTerminal .og-analysis {
          display:none;
        }
        #orinGlobalTerminal .og-watch.og-open,
        #orinGlobalTerminal .og-analysis.og-open {
          display:block;
          max-height:240px;
        }
      }
    `;
    document.head.appendChild(style);

    const header = t.querySelector(".og-header");
    const button = document.createElement("button");
    button.textContent = "⛶ Terminal";
    button.onclick = function () {
      const expanded = t.classList.toggle("orin-expanded");
      button.textContent = expanded ? "✕ Close" : "⛶ Terminal";
      window.dispatchEvent(new Event("resize"));
    };
    header.appendChild(button);

    const footer = t.querySelector(".og-footer span");
    if (footer) footer.textContent = "ORIN AI V9.5";
  }

  if (document.readyState === "complete") {
    upgrade();
  } else {
    window.addEventListener("load", upgrade, {once:true});
  }
})();
/* ORIN AI V9.5.1 Adaptive Screen Terminal */
(function () {
  function fitTerminal() {
    const t = document.getElementById("orinGlobalTerminal");
    if (!t || document.getElementById("orinFitStyle")) return;

    const s = document.createElement("style");
    s.id = "orinFitStyle";

    s.textContent = `
      #orinGlobalTerminal.orin-expanded {
        position:fixed !important;
        inset:0 !important;
        width:100% !important;
        height:100dvh !important;
        max-height:100dvh !important;
        padding:24px 0 12px !important;
        margin:0 !important;
        border:0 !important;
        border-radius:0 !important;
        overflow:hidden !important;
        box-sizing:border-box;
      }

      #orinGlobalTerminal.orin-expanded .og-header {
        flex:0 0 auto;
        padding:4px 6px;
      }

      #orinGlobalTerminal.orin-expanded .og-layout {
        flex:1 1 0;
        min-height:0;
        overflow:hidden;
      }

      #orinGlobalTerminal.orin-expanded .og-center {
        display:flex;
        flex-direction:column;
        min-height:0;
        overflow:hidden;
      }

      #orinGlobalTerminal.orin-expanded #ogChartHost,
      #orinGlobalTerminal.orin-expanded #charts {
        display:flex !important;
        flex:1 1 0;
        flex-direction:column;
        min-height:0;
        overflow:hidden;
      }

      #orinGlobalTerminal.orin-expanded .orin-pro-chart {
        display:flex !important;
        flex-direction:column;
        flex:1 1 0;
        min-height:0 !important;
        height:auto !important;
        padding:4px !important;
        overflow:hidden;
      }

      #orinGlobalTerminal.orin-expanded canvas {
        flex:1 1 0 !important;
        height:0 !important;
        min-height:0 !important;
        max-height:100% !important;
        width:100% !important;
        touch-action:none;
      }

      #orinGlobalTerminal.orin-expanded button {
        font-size:10px !important;
        padding:4px 6px !important;
        margin:1px !important;
      }

      #orinGlobalTerminal.orin-expanded .og-footer {
        flex:0 0 auto;
        padding:3px 6px;
        font-size:10px;
      }

      @media (orientation:landscape) {
        #orinGlobalTerminal.orin-expanded .og-layout {
          grid-template-columns:
            20% minmax(0,1fr) 19%;
        }

        #orinGlobalTerminal.orin-expanded .og-watch,
        #orinGlobalTerminal.orin-expanded .og-analysis {
          display:block !important;
          min-height:0;
          overflow:auto;
        }
      }

      @media (orientation:portrait) {
        #orinGlobalTerminal.orin-expanded .og-layout {
          grid-template-columns:minmax(0,1fr);
          position:relative;
        }

        #orinGlobalTerminal.orin-expanded .og-watch,
        #orinGlobalTerminal.orin-expanded .og-analysis {
          display:none;
        }

        #orinGlobalTerminal.orin-expanded .og-watch.og-open,
        #orinGlobalTerminal.orin-expanded .og-analysis.og-open {
          display:block;
          position:absolute;
          inset:0 0 auto 0;
          max-height:70%;
          overflow:auto;
          z-index:10;
        }
      }
    `;

    document.head.appendChild(s);

    const footer = t.querySelector(".og-footer span");
    if (footer) footer.textContent = "ORIN AI V9.5.1";

    window.dispatchEvent(new Event("resize"));
  }

  if (document.readyState === "complete") {
    fitTerminal();
  } else {
    window.addEventListener("load", fitTerminal, {
      once:true
    });
  }
})();
