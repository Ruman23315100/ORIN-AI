
/* ORIN AI V10.2
   Persistent Forex & Crypto Connection Engine */

(function () {
  "use strict";

  const VERSION = "10.2.0";
  const PREF = "orin_connection_v10_2";
  const LEGACY = "orin_forex_auto_connect";
  const REQUEST = "orin_last_market_request";
  const COOLDOWN = 60000;
  const RETRY = 120000;
  const TICK = 2000;

  const get = id => document.getElementById(id);
  const supported = m => m === "Forex" || m === "Crypto";

  let enabled = false;
  let initialized = false;
  let connecting = false;
  let selecting = false;
  let attemptAfter = 0;
  let retryTimer = null;

  let originalConnect;
  let originalRefresh;
  let originalDisconnect;

  function read(key) {
    try {
      return localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (_) {}
  }

  function selected() {
    return {
      market: get("market")?.value || "",
      pair: get("pair")?.value || "",
      frame: get("frame")?.value || ""
    };
  }

  function hasSavedKey() {
    try {
      return Boolean(
        window.OrinAndroid?.hasForexKey()
      );
    } catch (_) {
      return false;
    }
  }

  function isStopped() {
    return typeof stopped !== "undefined" &&
      Boolean(stopped);
  }

  function isLive() {
    return typeof live !== "undefined" &&
      Boolean(live);
  }

  function riskAllowed() {
    try {
      return !window.OrinRisk ||
        window.OrinRisk.status().allowed === true;
    } catch (_) {
      return false;
    }
  }

  function isScannerRunning() {
    try {
      return Boolean(
        window.OrinScanner?.getStatus().running
      );
    } catch (_) {
      return true;
    }
  }

  function activeForSelection() {
    const s = selected();

    return isLive() &&
      provider === s.market &&
      connected &&
      latestMarketData &&
      latestMarketData.symbol === s.pair &&
      latestMarketData.timeframe === s.frame;
  }

  function persist() {
    write(
      PREF,
      JSON.stringify({
        enabled,
        ...selected()
      })
    );

    write(
      LEGACY,
      enabled ? "on" : "off"
    );
  }

  function rememberRequest() {
    if (
      typeof lastRequestAt === "number" &&
      lastRequestAt > 0
    ) {
      write(
        REQUEST,
        String(lastRequestAt)
      );
    }
  }

  function cooldownRemaining() {
    const previous = Number(lastRequestAt) || 0;

    return Math.max(
      0,
      COOLDOWN -
      Math.max(0, Date.now() - previous)
    );
  }

  function status(message) {
    const market = selected().market;

    const node = get(
      market === "Crypto"
        ? "cryptoStatus"
        : "forexStatus"
    );

    if (supported(market) && node) {
      node.textContent = message;
    }

    const general = get("liveStatus");

    if (general) {
      general.textContent = message;
    }
  }

  function cancelRetry() {
    if (retryTimer !== null) {
      clearTimeout(retryTimer);
    }

    retryTimer = null;
  }

  function schedule(delay = TICK) {
    cancelRetry();

    if (!enabled || document.hidden) return;

    retryTimer = setTimeout(
      reconnect,
      delay
    );
  }

  function disableAutoConnection(message) {
    enabled = false;
    attemptAfter = 0;

    cancelRetry();
    persist();

    if (message) status(message);
  }

  function setSelection(market, pair, frame) {
    const m = get("market");
    const p = get("pair");
    const f = get("frame");

    if (
      !m || !p || !f ||
      !supported(market)
    ) return;

    selecting = true;

    try {
      if (m.value !== market) {
        m.value = market;

        m.dispatchEvent(
          new Event("change", {
            bubbles: true
          })
        );
      }

      if (
        pair &&
        Array.from(p.options).some(
          o => o.value === pair
        )
      ) {
        if (p.value !== pair) {
          p.value = pair;

          p.dispatchEvent(
            new Event("change", {
              bubbles: true
            })
          );
        }
      }

      const wantedFrame =
        market === "Forex" &&
        (frame || f.value) === "M3"
          ? "M5"
          : frame;

      if (
        wantedFrame &&
        Array.from(f.options).some(
          o => o.value === wantedFrame
        )
      ) {
        if (f.value !== wantedFrame) {
          f.value = wantedFrame;

          f.dispatchEvent(
            new Event("change", {
              bubbles: true
            })
          );
        }
      }

    } finally {
      selecting = false;
    }
  }

  function reconnect() {
    cancelRetry();

    if (
      !enabled ||
      document.hidden ||
      connecting
    ) return;

    if (isStopped()) {
      disableAutoConnection(
        "Emergency stop active"
      );
      return;
    }

    if (
      !riskAllowed() ||
      isScannerRunning()
    ) {
      schedule(10000);
      return;
    }

    const s = selected();

    if (!supported(s.market)) {
      schedule(10000);
      return;
    }

    if (navigator.onLine === false) {
      if (isLive()) {
        originalDisconnect.call(
          window,
          false
        );
      }

      status(
        "Network offline - auto reconnect enabled"
      );

      schedule(10000);
      return;
    }

    if (activeForSelection()) {
      attemptAfter = 0;

      if (cooldownRemaining() === 0) {
        window.refreshLive();
      }

      schedule();
      return;
    }

    if (
      s.market === "Forex" &&
      !hasSavedKey()
    ) {
      status(
        "Forex API key required - configure once"
      );

      schedule(10000);
      return;
    }

    const api = window.OrinAndroid;

    const method =
      s.market === "Forex"
        ? "getForexCandles"
        : "getCryptoCandles";

    if (
      !api ||
      typeof api[method] !== "function"
    ) {
      status(
        "Android market engine unavailable"
      );

      schedule(10000);
      return;
    }

    const remaining = Math.max(
      cooldownRemaining(),
      attemptAfter - Date.now()
    );

    if (remaining > 0) {
      status(
        "Auto reconnect in " +
        Math.ceil(remaining / 1000) +
        "s"
      );

      schedule(
        Math.min(TICK, remaining + 50)
      );

      return;
    }

    connecting = true;

    try {
      status(
        "Connecting to " + s.market + "..."
      );

      originalConnect.call(
        window,
        s.market
      );

      rememberRequest();

      if (!activeForSelection()) {
        attemptAfter = Date.now() + RETRY;

        status(
          "Connection unavailable - automatic retry scheduled"
        );

      } else {
        attemptAfter = 0;
        persist();
      }

    } catch (_) {
      attemptAfter = Date.now() + RETRY;

      status(
        "Connection unavailable - automatic retry scheduled"
      );

    } finally {
      connecting = false;
      schedule();
    }
  }

  function createRemoveKeyButton() {
    const panel = get("forexStatus")
      ?.closest("section");

    if (
      !panel ||
      get("orinRemoveForexKey")
    ) return;

    const button =
      document.createElement("button");

    button.id = "orinRemoveForexKey";
    button.type = "button";
    button.textContent = "REMOVE API KEY";

    button.addEventListener(
      "click",
      () => {
        if (
          !confirm(
            "Remove saved Forex API key?"
          )
        ) return;

        if (selected().market === "Forex") {
          disableAutoConnection();

          originalDisconnect.call(window);
        }

        try {
          window.OrinAndroid.clearForexKey();

          get("forexStatus").textContent =
            hasSavedKey()
              ? "API key removal failed"
              : "Saved API key removed";

        } catch (_) {
          get("forexStatus").textContent =
            "API key removal unavailable";
        }
      }
    );

    panel.appendChild(button);
  }

  function init() {
    if (initialized) return;

    originalConnect = window.connectLive;
    originalRefresh = window.refreshLive;
    originalDisconnect = window.disconnectLive;

    if (
      [
        originalConnect,
        originalRefresh,
        originalDisconnect
      ].some(
        fn => typeof fn !== "function"
      )
    ) return;

    initialized = true;

    let saved = null;

    try {
      saved = JSON.parse(read(PREF));
    } catch (_) {}

    enabled =
      saved &&
      typeof saved.enabled === "boolean"
        ? saved.enabled
        : (
            read(LEGACY) !== "off" &&
            hasSavedKey()
          );

    const last = Number(read(REQUEST));

    if (
      last > 0 &&
      last <= Date.now() &&
      Date.now() - last < COOLDOWN
    ) {
      lastRequestAt = Math.max(
        lastRequestAt,
        last
      );
    }

    window.connectLive = function (type) {
      if (!supported(type)) return;

      if (
        isStopped() ||
        !riskAllowed()
      ) {
        return originalConnect.apply(
          this,
          arguments
        );
      }

      const changedMarket =
        selected().market !== type;

      if (changedMarket) {
        setSelection(type);
      } else {
        setSelection(
          type,
          selected().pair,
          selected().frame
        );
      }

      if (!enabled || changedMarket) {
        attemptAfter = 0;
      }

      enabled = true;

      persist();

      if (activeForSelection()) {
        schedule();
        return;
      }

      reconnect();
    };

    window.refreshLive = function (...args) {
      if (document.hidden) return;

      if (
        enabled &&
        isLive() &&
        cooldownRemaining() > 0
      ) return;

      const wasLive = isLive();

      try {
        return originalRefresh.apply(
          this,
          args
        );

      } finally {
        rememberRequest();

        if (
          enabled &&
          wasLive &&
          !isLive() &&
          !document.hidden
        ) {
          attemptAfter =
            Date.now() + RETRY;

          status(
            "Connection lost - automatic retry scheduled"
          );

          schedule();
        }
      }
    };

    window.disconnectLive =
      function (redraw = true) {

        if (
          redraw &&
          !connecting &&
          !selecting &&
          !document.hidden
        ) {
          disableAutoConnection();
        }

        rememberRequest();

        return originalDisconnect.apply(
          this,
          arguments
        );
      };

    [
      "stop",
      "demo",
      "startScanner"
    ].forEach(name => {

      const previous = window[name];

      if (
        typeof previous !== "function"
      ) return;

      window[name] = function (...args) {
        disableAutoConnection();

        return previous.apply(
          this,
          args
        );
      };
    });

    document.addEventListener(
      "click",
      event => {
        const button =
          event.target?.closest?.("button");

        if (!button) return;

        const action =
          button.getAttribute("onclick") || "";

        if (
          button.id === "mtfStart" ||
          button.id === "riskEmergency" ||
          /disconnectLive|startScanner|stop\s*\(|demo\s*\(/i
            .test(action)
        ) {
          disableAutoConnection();
        }
      },
      true
    );

    document.addEventListener(
      "change",
      event => {
        if (
          selecting ||
          !["market", "pair", "frame"]
            .includes(event.target?.id)
        ) return;

        if (enabled) {
          attemptAfter = 0;
          persist();
          schedule(300);
        }
      }
    );

    document.addEventListener(
      "visibilitychange",
      () => {
        rememberRequest();

        if (document.hidden) {
          cancelRetry();
        } else {
          schedule(300);
        }
      }
    );

    window.addEventListener(
      "pagehide",
      () => {
        rememberRequest();
        cancelRetry();
      }
    );

    window.addEventListener(
      "pageshow",
      () => schedule(300)
    );

    window.addEventListener(
      "online",
      () => schedule(300)
    );

    window.addEventListener(
      "offline",
      () => {
        if (enabled && isLive()) {
          originalDisconnect.call(
            window,
            false
          );
        }

        if (enabled) {
          status(
            "Network offline - auto reconnect enabled"
          );
        }

        schedule(10000);
      }
    );

    createRemoveKeyButton();

    if (
      enabled &&
      saved &&
      supported(saved.market)
    ) {
      setSelection(
        saved.market,
        saved.pair,
        saved.frame
      );
    }

    if (enabled) {
      persist();
      schedule(500);

    } else if (
      hasSavedKey() &&
      get("forexStatus")
    ) {
      get("forexStatus").textContent =
        "API key saved - auto connection off";
    }

    console.log(
      "ORIN AI V10.2 Connection Engine Ready"
    );
  }

  window.OrinConnection = {
    version: VERSION,

    hasSavedKey,

    reconnect,

    enable() {
      if (
        isStopped() ||
        !supported(selected().market) ||
        !riskAllowed()
      ) return false;

      window.connectLive(
        selected().market
      );

      return true;
    },

    disable() {
      disableAutoConnection();

      if (originalDisconnect) {
        originalDisconnect.call(window);
      }
    },

    getStatus() {
      return {
        version: VERSION,
        enabled,
        initialized,
        keySaved: hasSavedKey(),
        connecting,
        liveMode: isLive(),
        market: selected().market,
        scannerRunning: isScannerRunning(),
        stopped: isStopped(),
        online: navigator.onLine !== false,
        cooldown: cooldownRemaining(),
        retryPending: retryTimer !== null
      };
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

/* END ORIN AI V10.2 CONNECTION ENGINE */
