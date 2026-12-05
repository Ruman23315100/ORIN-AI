/* ORIN AI V10
   VERIFIED MARKET DATA ENGINE */

(function () {
  "use strict";

  const VERSION = "10.0.0";

  const MAX_RECEIPT_AGE = 120000;

  const SOURCES = {
    Forex: "Twelve Data",
    Crypto: "Binance Spot"
  };

  let lastSnapshot = null;

  function get(id) {
    return document.getElementById(id);
  }

  function normalize(value) {
    return String(value || "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "");
  }

  function validateCandles(candles) {
    if (!Array.isArray(candles)) {
      return [];
    }

    return candles
      .filter(row =>
        Array.isArray(row) &&
        row.length >= 5 &&
        row.slice(0, 5).every(value =>
          value !== null &&
          value !== "" &&
          Number.isFinite(Number(value))
        )
      )
      .map(row =>
        row.slice(0, 5).map(Number)
      )
      .filter(row =>
        row[0] > 0 &&
        row[1] > 0 &&
        row[3] > 0 &&
        row[4] > 0 &&
        row[2] >= Math.max(row[1], row[4]) &&
        row[3] <= Math.min(row[1], row[4])
      )
      .sort((a, b) => a[0] - b[0])
      .filter((row, index, all) =>
        index === 0 ||
        row[0] !== all[index - 1][0]
      );
  }

  function unavailable(reason) {
    return {
      success: false,
      state: "OFFLINE",
      reason: reason,
      candles: []
    };
  }

  function readSnapshot() {
    const market = get("market");
    const pair = get("pair");
    const frame = get("frame");
    const mode = get("chartMode");

    if (
      typeof stopped !== "undefined" &&
      stopped
    ) {
      return unavailable("Emergency stop active");
    }

    if (
      mode &&
      /SIMULATED|DEMO/i.test(mode.textContent)
    ) {
      return {
        success: false,
        state: "DEMO",
        reason: "Simulated data only",
        candles: []
      };
    }

    if (
      typeof live === "undefined" ||
      !live ||
      typeof connected === "undefined" ||
      !connected ||
      typeof latestMarketData === "undefined" ||
      !latestMarketData
    ) {
      return unavailable("Provider disconnected");
    }

    const data = latestMarketData;

    if (data.success !== true) {
      return unavailable("Invalid provider response");
    }

    if (!market || !pair || !frame) {
      return unavailable("Market selection missing");
    }

    const expectedSource = SOURCES[market.value];

    if (
      !expectedSource ||
      data.source !== expectedSource
    ) {
      return unavailable("Provider mismatch");
    }

    if (
      normalize(data.symbol) !==
      normalize(pair.value)
    ) {
      return unavailable("Symbol mismatch");
    }

    if (data.timeframe !== frame.value) {
      return unavailable("Timeframe mismatch");
    }

    const candles = validateCandles(data.candles);

    if (!candles.length) {
      return unavailable("No valid candles");
    }

    const receivedAt = Number(data.receivedAt);

    if (
      !Number.isFinite(receivedAt) ||
      receivedAt <= 0
    ) {
      return unavailable("Receipt time unavailable");
    }

    const age = Date.now() - receivedAt;

    if (
      age < -5000 ||
      age > MAX_RECEIPT_AGE
    ) {
      return {
        success: false,
        state: "STALE",
        reason: "Provider response is outdated",
        candles: []
      };
    }

    const last = candles[candles.length - 1];

    return {
      success: true,
      state: "PROVIDER DATA",
      source: data.source,
      market: market.value,
      symbol: pair.value,
      timeframe: frame.value,
      receivedAt: receivedAt,
      candleTime: last[0],
      open: last[1],
      high: last[2],
      low: last[3],
      close: last[4],
      price: last[4],
      candleCount: candles.length,
      candles: candles,
      mayBeDelayed: true
    };
  }

  function setText(id, value) {
    const node = get(id);

    if (
      node &&
      node.textContent !== String(value)
    ) {
      node.textContent = String(value);
    }
  }

  function updatePanel() {
    lastSnapshot = readSnapshot();

    const data = lastSnapshot;

    setText("orinDataState", data.state);

    setText(
      "orinDataSource",
      data.success ? data.source : "--"
    );

    setText(
      "orinDataSymbol",
      data.success
        ? data.symbol + " | " + data.timeframe
        : "--"
    );

    setText(
      "orinDataPrice",
      data.success ? data.price : "--"
    );

    setText(
      "orinDataCandles",
      data.success ? data.candleCount : "0"
    );

    setText(
      "orinDataUpdated",
      data.success
        ? new Date(data.receivedAt)
            .toLocaleTimeString()
        : "--"
    );

    setText(
      "orinDataMessage",
      data.success
        ? "Provider data received. Market data may be delayed."
        : data.reason
    );

    const state = get("orinDataState");

    if (state) {
      state.style.color = data.success
        ? "#00d99b"
        : "#facc15";
    }
  }

  function createPanel() {
    if (get("orinMarketDataPanel")) return;

    const host = get("orinGlobalTerminal");

    if (!host) return;

    const panel = document.createElement("div");

    panel.id = "orinMarketDataPanel";

    panel.innerHTML = `
      <div class="omd-title">
        MARKET DATA ENGINE V10
      </div>

      <div class="omd-grid">

        <div>
          <small>Status</small>
          <strong id="orinDataState">OFFLINE</strong>
        </div>

        <div>
          <small>Provider</small>
          <strong id="orinDataSource">--</strong>
        </div>

        <div>
          <small>Market</small>
          <strong id="orinDataSymbol">--</strong>
        </div>

        <div>
          <small>Last close</small>
          <strong id="orinDataPrice">--</strong>
        </div>

        <div>
          <small>Valid candles</small>
          <strong id="orinDataCandles">0</strong>
        </div>

        <div>
          <small>Received</small>
          <strong id="orinDataUpdated">--</strong>
        </div>

      </div>

      <div id="orinDataMessage"></div>
    `;

    host.insertAdjacentElement(
      "afterend",
      panel
    );
  }

  function installStyle() {
    if (get("orinMarketDataStyle")) return;

    const style = document.createElement("style");

    style.id = "orinMarketDataStyle";

    style.textContent = `
      #orinMarketDataPanel {
        background: #09141f;
        border: 1px solid #294354;
        border-radius: 10px;
        padding: 12px;
        margin: 10px 0;
        color: #e5edf7;
        box-sizing: border-box;
        width: 100%;
      }

      .omd-title {
        color: #00c8ff;
        font-size: 14px;
        font-weight: bold;
        margin-bottom: 12px;
      }

      .omd-grid {
        display: grid;
        grid-template-columns:
          repeat(2, minmax(0, 1fr));
        gap: 8px;
      }

      .omd-grid > div {
        background: #101e2c;
        border: 1px solid #263749;
        border-radius: 7px;
        padding: 9px;
        min-width: 0;
      }

      .omd-grid small {
        display: block;
        color: #91a5ba;
        font-size: 11px;
        margin-bottom: 5px;
      }

      .omd-grid strong {
        display: block;
        font-size: 13px;
        overflow-wrap: anywhere;
      }

      #orinDataMessage {
        margin-top: 10px;
        color: #91a5ba;
        font-size: 12px;
        line-height: 1.5;
      }

      @media (orientation: landscape) {
        .omd-grid {
          grid-template-columns:
            repeat(3, minmax(0, 1fr));
        }
      }
    `;

    document.head.appendChild(style);
  }

  function init() {
    installStyle();
    createPanel();
    updatePanel();

    const timer = setInterval(() => {
      if (document.hidden) return;

      createPanel();
      updatePanel();
    }, 1000);

    window.addEventListener(
      "pagehide",
      () => clearInterval(timer),
      { once: true }
    );

    console.log(
      "ORIN AI V10 Market Data Engine Ready"
    );
  }

  window.OrinMarketData = {
    version: VERSION,

    getSnapshot: function () {
      return readSnapshot();
    },

    validateCandles: validateCandles,

    isAvailable: function () {
      return readSnapshot().success === true;
    }
  };

  if (document.readyState === "complete") {
    init();
  } else {
    window.addEventListener(
      "load",
      init,
      { once: true }
    );
  }

})();

/* END ORIN AI V10 MARKET DATA ENGINE */
