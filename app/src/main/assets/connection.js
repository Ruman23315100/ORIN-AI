/* ORIN AI V9.1
   Persistent Forex Connection Engine */

(function () {
  "use strict";

  const PREF = "orin_forex_auto_connect";
  let retryTimer = null;
  let enabled = false;

  function readPreference() {
    try {
      return localStorage.getItem(PREF) !== "off";
    } catch (e) {
      return false;
    }
  }

  function savePreference(value) {
    enabled = value;

    try {
      localStorage.setItem(
        PREF,
        value ? "on" : "off"
      );
    } catch (e) {
      console.warn("Preference storage unavailable");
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
    const node = document.getElementById(
      "forexStatus"
    );

    if (node) node.textContent = message;
  }

  function cancelRetry() {
    clearTimeout(retryTimer);
    retryTimer = null;
  }

  function scheduleRetry(delay) {
    cancelRetry();

    if (!enabled || document.hidden) return;

    retryTimer = setTimeout(
      reconnect,
      delay
    );
  }

  function reconnect() {
    cancelRetry();

    if (!enabled || document.hidden) return;

    if (typeof stopped !== "undefined" && stopped) {
      savePreference(false);
      return;
    }

    if (!hasSavedKey()) {
      status("No saved API key - configure once");
      return;
    }

    if (typeof live !== "undefined" && live) {
      return;
    }

    if (typeof scannerModule === "function") {
      const scanner = scannerModule();

      if (
        scanner &&
        scanner.getStatus().running
      ) return;
    }

    if (navigator.onLine === false) {
      status("Key saved - waiting for network");
      return;
    }

    const remaining =
      60000 - (Date.now() - lastRequestAt);

    if (remaining > 0) {
      status("Key saved - waiting for API cooldown");

      scheduleRetry(remaining + 500);
      return;
    }

    status("Saved key found - connecting");

    try {
      window.connectLive("Forex");

      if (!live && enabled) {
        status(
          "Key saved - connection failed. Retrying later"
        );

        scheduleRetry(120000);
      }
    } catch (e) {
      status("Key saved - connection unavailable");

      scheduleRetry(120000);
    }
  }

  function init() {
    enabled = readPreference();

    const originalConnect = window.connectLive;

    if (typeof originalConnect !== "function") {
      return;
    }

    window.connectLive = function (type) {
      cancelRetry();

      if (type === "Forex" && !stopped) {
        savePreference(true);
      } else {
        savePreference(false);
      }

      return originalConnect.apply(
        this,
        arguments
      );
    };

    document.addEventListener(
      "click",
      function (event) {
        const button = event.target.closest(
          "button"
        );

        if (!button) return;

        const action = button.getAttribute(
          "onclick"
        ) || "";

        if (
          /disconnectLive|startScanner|stop\(|demo\(/i
            .test(action)
        ) {
          savePreference(false);
          cancelRetry();
        }
      },
      true
    );

    document.addEventListener(
      "change",
      function (event) {
        if (
          ["market", "pair", "frame"]
            .includes(event.target.id)
        ) {
          savePreference(false);
          cancelRetry();
        }
      },
      true
    );

    document.addEventListener(
      "visibilitychange",
      function () {
        if (document.hidden) {
          cancelRetry();
        } else if (enabled) {
          scheduleRetry(1500);
        }
      }
    );

    window.addEventListener(
      "online",
      function () {
        if (enabled) scheduleRetry(1500);
      }
    );

    window.addEventListener(
      "offline",
      cancelRetry
    );

    const forexStatus =
      document.getElementById("forexStatus");

    if (forexStatus) {
      const panel = forexStatus.closest(
        "section"
      );

      if (panel) {
        const removeButton =
          document.createElement("button");

        removeButton.type = "button";

        removeButton.textContent =
          "REMOVE API KEY";

        removeButton.addEventListener(
          "click",
          function () {
            if (!confirm("Remove saved Forex API key?")) {
              return;
            }

            savePreference(false);
            cancelRetry();

            window.disconnectLive();

            try {
              window.OrinAndroid.clearForexKey();

              status(
                hasSavedKey()
                  ? "Key removal failed"
                  : "Saved API key removed"
              );
            } catch (e) {
              status("Key removal unavailable");
            }
          }
        );

        panel.appendChild(removeButton);
      }
    }

    if (hasSavedKey()) {
      status(
        enabled
          ? "Saved API key detected"
          : "Key saved - manually disconnected"
      );

      if (enabled) scheduleRetry(1500);
    } else {
      status("No saved API key - configure once");
    }
  }

  window.OrinConnection = {
    version: "9.1.0",
    hasSavedKey: hasSavedKey,
    reconnect: reconnect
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

/* END ORIN CONNECTION ENGINE */
