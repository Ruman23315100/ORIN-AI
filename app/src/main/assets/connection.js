
/* =================================================
   ORIN AI V10.0
   SMART PERSISTENT CONNECTION ENGINE
================================================= */

(function () {
  "use strict";

  const VERSION = "10.0.0";
  const PREF = "orin_forex_auto_connect";

  const API_COOLDOWN = 60000;
  const RETRY_DELAY = 120000;
  const CHANGE_DELAY = 1500;

  let retryTimer = null;
  let enabled = false;
  let connecting = false;
  let initialized = false;

  let originalConnect = null;

  function get(id) {
    return document.getElementById(id);
  }

  function readPreference() {
    try {
      return localStorage.getItem(PREF) !== "off";
    } catch (e) {
      return false;
    }
  }

  function savePreference(value) {
    enabled = Boolean(value);

    try {
      localStorage.setItem(
        PREF,
        enabled ? "on" : "off"
      );
    } catch (e) {
      console.warn(
        "ORIN preference storage unavailable"
      );
    }
  }

  function hasSavedKey() {
    try {
      return Boolean(
        window.OrinAndroid &&
        window.OrinAndroid.hasForexKey()
      );
    } catch (e) {
      return false;
    }
  }

  function status(message) {
    const node = get("forexStatus");

    if (node) {
      node.textContent = message;
    }
  }

  function selectedMarket() {
    const market = get("market");

    return market ? market.value : "";
  }

  function isStopped() {
    return (
      typeof stopped !== "undefined" &&
      Boolean(stopped)
    );
  }

  function isLive() {
    return (
      typeof live !== "undefined" &&
      Boolean(live)
    );
  }

  function isScannerRunning() {
    try {
      if (typeof scannerModule === "function") {
        const scanner = scannerModule();

        if (
          scanner &&
          typeof scanner.getStatus === "function"
        ) {
          return Boolean(
            scanner.getStatus().running
          );
        }
      }
    } catch (e) {
      console.warn("Scanner status unavailable");
      return true;
    }

    return false;
  }

  function cooldownRemaining() {
    try {
      if (
        typeof lastRequestAt !== "undefined" &&
        Number.isFinite(Number(lastRequestAt))
      ) {
        return Math.max(
          0,
          API_COOLDOWN -
          (Date.now() - Number(lastRequestAt))
        );
      }
    } catch (e) {
      console.warn("Cooldown status unavailable");
    }

    return 0;
  }

  function cancelRetry() {
    if (retryTimer !== null) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
  }

  function disableAutoConnection(message) {
    savePreference(false);
    cancelRetry();

    if (message) {
      status(message);
    }
  }

  function scheduleRetry(delay) {
    cancelRetry();

    if (
      !enabled ||
      document.hidden ||
      isStopped() ||
      selectedMarket() !== "Forex"
    ) {
      return;
    }

    retryTimer = setTimeout(
      reconnect,
      Math.max(500, delay)
    );
  }

  function reconnect() {
    cancelRetry();

    if (
      !enabled ||
      connecting ||
      document.hidden
    ) {
      return;
    }

    if (isStopped()) {
      disableAutoConnection(
        "Emergency stop active"
      );
      return;
    }

    if (selectedMarket() !== "Forex") {
      return;
    }

    if (!hasSavedKey()) {
      status(
        "No saved API key - configure once"
      );
      return;
    }

    if (isLive()) {
      return;
    }

    if (isScannerRunning()) {
      status(
        "Auto connection paused - scanner active"
      );

      scheduleRetry(15000);
      return;
    }

    if (navigator.onLine === false) {
      status(
        "API key saved - waiting for network"
      );
      return;
    }

    const remaining = cooldownRemaining();

    if (remaining > 0) {
      status(
        "API cooldown - " +
        Math.ceil(remaining / 1000) +
        " seconds"
      );

      scheduleRetry(remaining + 500);
      return;
    }

    if (
      typeof originalConnect !== "function"
    ) {
      status("Connection engine unavailable");
      return;
    }

    connecting = true;

    status(
      "Saved API key found - connecting"
    );

    try {
      originalConnect.call(window, "Forex");

      if (!isLive() && enabled) {
        status(
          "Connection failed - retry scheduled"
        );

        scheduleRetry(RETRY_DELAY);
      }

    } catch (e) {
      console.warn(
        "ORIN connection attempt failed"
      );

      status(
        "Connection unavailable - retry scheduled"
      );

      scheduleRetry(RETRY_DELAY);

    } finally {
      connecting = false;
    }
  }

  function handleSelectionChange(event) {
    const target = event.target;

    if (!target) return;

    if (
      !["market", "pair", "frame"]
        .includes(target.id)
    ) {
      return;
    }

    cancelRetry();

    if (selectedMarket() !== "Forex") {
      disableAutoConnection();
      return;
    }

    if (
      !enabled ||
      !hasSavedKey() ||
      isStopped()
    ) {
      return;
    }

    status(
      "Market selection updated - reconnect pending"
    );

    scheduleRetry(CHANGE_DELAY);
  }

  function handleManualAction(event) {
    const target = event.target;

    if (
      !target ||
      typeof target.closest !== "function"
    ) {
      return;
    }

    const button = target.closest("button");

    if (!button) return;

    const action =
      button.getAttribute("onclick") || "";

    if (
      /disconnectLive|startScanner|stop\s*\(|demo\s*\(/i
        .test(action)
    ) {
      disableAutoConnection();
    }
  }

  function createRemoveKeyButton() {
    const forexStatus = get("forexStatus");

    if (!forexStatus) return;

    const panel =
      forexStatus.closest("section");

    if (
      !panel ||
      get("orinRemoveForexKey")
    ) {
      return;
    }

    const button =
      document.createElement("button");

    button.id = "orinRemoveForexKey";
    button.type = "button";
    button.textContent = "REMOVE API KEY";

    button.addEventListener(
      "click",
      function () {

        if (
          !confirm(
            "Remove saved Forex API key?"
          )
        ) {
          return;
        }

        disableAutoConnection();

        try {
          if (
            typeof window.disconnectLive ===
            "function"
          ) {
            window.disconnectLive();
          }

          if (!window.OrinAndroid) {
            status(
              "Android secure storage unavailable"
            );
            return;
          }

          window.OrinAndroid.clearForexKey();

          status(
            hasSavedKey()
              ? "API key removal failed"
              : "Saved API key removed"
          );

        } catch (e) {
          status(
            "API key removal unavailable"
          );
        }
      }
    );

    panel.appendChild(button);
  }

  function init() {
    if (initialized) return;

    originalConnect = window.connectLive;

    if (
      typeof originalConnect !== "function"
    ) {
      console.warn(
        "ORIN main connection engine not found"
      );
      return;
    }

    initialized = true;
    enabled = readPreference();

    window.connectLive = function (type) {
      cancelRetry();

      if (
        type === "Forex" &&
        !isStopped()
      ) {
        savePreference(true);
      } else {
        savePreference(false);
      }

      try {
        const result = originalConnect.apply(
          this,
          arguments
        );

        if (
          type === "Forex" &&
          enabled &&
          hasSavedKey() &&
          !isLive()
        ) {
          scheduleRetry(
            Math.max(
              CHANGE_DELAY,
              cooldownRemaining() + 500
            )
          );
        }

        return result;

      } catch (e) {
        if (
          type === "Forex" &&
          enabled &&
          hasSavedKey()
        ) {
          scheduleRetry(RETRY_DELAY);
        }

        throw e;
      }
    };

    document.addEventListener(
      "click",
      handleManualAction,
      true
    );

    document.addEventListener(
      "change",
      handleSelectionChange,
      true
    );

    document.addEventListener(
      "visibilitychange",
      function () {
        if (document.hidden) {
          cancelRetry();
        } else if (enabled) {
          scheduleRetry(CHANGE_DELAY);
        }
      }
    );

    window.addEventListener(
      "online",
      function () {
        if (enabled) {
          status(
            "Network restored - checking connection"
          );

          scheduleRetry(CHANGE_DELAY);
        }
      }
    );

    window.addEventListener(
      "offline",
      function () {
        cancelRetry();

        if (enabled) {
          status(
            "Network offline - API key retained"
          );
        }
      }
    );

    createRemoveKeyButton();

    if (hasSavedKey()) {
      if (enabled) {
        status(
          "Secure API key detected"
        );

        scheduleRetry(CHANGE_DELAY);

      } else {
        status(
          "API key saved - auto connection off"
        );
      }

    } else {
      status(
        "No saved API key - configure once"
      );
    }

    console.log(
      "ORIN AI V10.0 Connection Engine Ready"
    );
  }

  window.OrinConnection = {
    version: VERSION,

    hasSavedKey: hasSavedKey,

    reconnect: reconnect,

    enable: function () {
      if (
        isStopped() ||
        selectedMarket() !== "Forex"
      ) {
        return false;
      }

      savePreference(true);
      scheduleRetry(CHANGE_DELAY);

      return true;
    },

    disable: function () {
      disableAutoConnection(
        "Auto connection disabled"
      );
    },

    getStatus: function () {
      return {
        version: VERSION,
        enabled: enabled,
        initialized: initialized,
        keySaved: hasSavedKey(),
        connecting: connecting,
        liveMode: isLive(),
        market: selectedMarket(),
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

/* =================================================
   END ORIN AI V10.0 CONNECTION ENGINE
================================================= */
