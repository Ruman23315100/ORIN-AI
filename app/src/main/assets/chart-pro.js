/* =========================================
   ORIN AI V9.2
   PROFESSIONAL CHART ENGINE
   ========================================= */

(function () {
  "use strict";

  const VERSION = "9.2.0";
  const states = new Map();

  function create(tag, text) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function ema(rows, period) {
    const k = 2 / (period + 1);
    let value = rows[0][4];

    return rows.map(row => {
      value = row[4] * k + value * (1 - k);
      return value;
    });
  }

  function formatPrice(value) {
    return Number(value).toFixed(
      Math.abs(value) >= 100 ? 2 : 5
    );
  }

  function makeChart(name, rows, wide) {
    const data = rows
      .map(r => r.slice(0, 5).map(Number))
      .filter(r =>
        r.length === 5 &&
        r.every(Number.isFinite) &&
        r[2] >= Math.max(r[1], r[4]) &&
        r[3] <= Math.min(r[1], r[4])
      );

    const container =
      document.getElementById("charts");

    if (!container || !data.length) return;

    const demo = /DEMO/i.test(name);

    const key = name;
    const previous = states.get(key);

    const state = {
      count: previous
        ? previous.count
        : 40,

      offset: previous
        ? previous.offset
        : 0,

      mode: previous
        ? previous.mode
        : "candle",

      indicators: previous
        ? previous.indicators
        : true,

      levels: previous
        ? previous.levels
        : false,

      crosshair: null
    };

    states.set(key, state);

    if (states.size > 40) {
      states.delete(
        states.keys().next().value
      );
    }

    const box = create("div");

    box.className = "chart orin-pro-chart";

    if (wide) {
      box.style.gridColumn = "1 / -1";
    }

    const heading = create("h3", name);

    const source = create(
      "small",
      demo
        ? "SIMULATED DATA"
        : "PROVIDER DATA - MAY BE DELAYED"
    );

    source.style.color =
      demo ? "#facc15" : "#38bdf8";

    const canvas = create("canvas");

    canvas.style.cssText =
      "width:100%;height:300px;" +
      "display:block;touch-action:none;" +
      "background:#080e19;border-radius:8px;";

    const toolbar = create("div");

    toolbar.style.cssText =
      "display:flex;flex-wrap:wrap;" +
      "gap:4px;margin:8px 0;";

    const details = create(
      "div",
      "Touch chart to inspect candle"
    );

    details.style.cssText =
      "font-size:12px;color:#94a3b8;" +
      "padding:8px;overflow-wrap:anywhere;";

    const ctx = canvas.getContext("2d");

    const ema9 = ema(data, 9);
    const ema21 = ema(data, 21);
    const ema50 = ema(data, 50);

    let geometry = null;

    function draw() {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;

      if (!width || !height) return;

      const ratio = Math.min(
        window.devicePixelRatio || 1,
        3
      );

      canvas.width =
        Math.round(width * ratio);

      canvas.height =
        Math.round(height * ratio);

      ctx.setTransform(
        ratio, 0, 0, ratio, 0, 0
      );

      ctx.fillStyle = "#080e19";
      ctx.fillRect(0, 0, width, height);

      state.count = clamp(
        state.count,
        5,
        Math.max(5, data.length)
      );

      state.offset = clamp(
        state.offset,
        0,
        Math.max(
          0,
          data.length - state.count
        )
      );

      const end =
        data.length - state.offset;

      const start = Math.max(
        0,
        end - state.count
      );

      const visible =
        data.slice(start, end);

      if (!visible.length) return;

      const left = 8;
      const right = Math.max(
        left + 10,
        width - 72
      );

      const top = 18;
      const bottom = height - 28;

      let high = Math.max(
        ...visible.map(r => r[2])
      );

      let low = Math.min(
        ...visible.map(r => r[3])
      );

      if (state.indicators) {
        const values = [
          ...ema9.slice(start, end),
          ...ema21.slice(start, end),
          ...ema50.slice(start, end)
        ];

        high = Math.max(high, ...values);
        low = Math.min(low, ...values);
      }

      const padding =
        (high - low || 0.00001) * 0.08;

      high += padding;
      low -= padding;

      const range = high - low;

      const step =
        (right - left) / visible.length;

      const X = i =>
        left + step * (i + 0.5);

      const Y = price =>
        bottom -
        (price - low) / range *
        (bottom - top);

      geometry = {
        visible, left, right,
        top, bottom, step, X, Y
      };

      ctx.font = "10px Arial";
      ctx.lineWidth = 1;

      for (let i = 0; i <= 5; i++) {
        const y =
          top + (bottom - top) * i / 5;

        const price =
          high - range * i / 5;

        ctx.strokeStyle = "#243041";

        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
        ctx.stroke();

        ctx.fillStyle = "#94a3b8";

        ctx.fillText(
          formatPrice(price),
          right + 4,
          y + 3
        );
      }

      visible.forEach((row, i) => {
        if (i % Math.max(
          1,
          Math.ceil(visible.length / 4)
        ) !== 0) return;

        const x = X(i);

        ctx.strokeStyle = "#202b3a";

        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.lineTo(x, bottom);
        ctx.stroke();

        const time = demo
          ? String(row[0])
          : new Date(
              row[0] < 1e12
                ? row[0] * 1000
                : row[0]
            ).toLocaleTimeString(
              [],
              {
                hour: "2-digit",
                minute: "2-digit"
              }
            );

        ctx.fillStyle = "#94a3b8";

        ctx.fillText(
          time,
          x - 12,
          height - 8
        );
      });

      ctx.save();

      ctx.beginPath();

      ctx.rect(
        left,
        top,
        right - left,
        bottom - top
      );

      ctx.clip();

      if (state.mode === "line") {
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2;
        ctx.beginPath();

        visible.forEach((row, i) => {
          if (i === 0) {
            ctx.moveTo(X(i), Y(row[4]));
          } else {
            ctx.lineTo(X(i), Y(row[4]));
          }
        });

        ctx.stroke();

      } else {
        visible.forEach((row, i) => {
          const [, o, h, l, c] = row;

          const color =
            c >= o
              ? "#22c99a"
              : "#ef5350";

          ctx.strokeStyle = color;
          ctx.fillStyle = color;
          ctx.lineWidth = 1;

          ctx.beginPath();
          ctx.moveTo(X(i), Y(h));
          ctx.lineTo(X(i), Y(l));
          ctx.stroke();

          const bodyWidth =
            Math.max(1, step * 0.65);

          ctx.fillRect(
            X(i) - bodyWidth / 2,
            Math.min(Y(o), Y(c)),
            bodyWidth,
            Math.max(
              1,
              Math.abs(Y(o) - Y(c))
            )
          );
        });
      }

      function drawLine(values, color) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();

        visible.forEach((row, i) => {
          const y = Y(values[start + i]);

          if (i === 0) {
            ctx.moveTo(X(i), y);
          } else {
            ctx.lineTo(X(i), y);
          }
        });

        ctx.stroke();
      }

      if (state.indicators) {
        drawLine(ema9, "#facc15");
        drawLine(ema21, "#38bdf8");
        drawLine(ema50, "#c084fc");
      }

      if (state.levels) {
        const recent = visible.slice(-20);

        const resistance = Math.max(
          ...recent.map(r => r[2])
        );

        const support = Math.min(
          ...recent.map(r => r[3])
        );

        [
          [resistance, "#ef5350", "R"],
          [support, "#22c99a", "S"]
        ].forEach(item => {
          ctx.strokeStyle = item[1];
          ctx.fillStyle = item[1];
          ctx.setLineDash([5, 4]);

          ctx.beginPath();
          ctx.moveTo(left, Y(item[0]));
          ctx.lineTo(right, Y(item[0]));
          ctx.stroke();

          ctx.setLineDash([]);

          ctx.fillText(
            item[2],
            left + 4,
            Y(item[0]) - 4
          );
        });
      }

      const last =
        visible[visible.length - 1][4];

      ctx.strokeStyle = "#38bdf8";
      ctx.setLineDash([4, 4]);

      ctx.beginPath();
      ctx.moveTo(left, Y(last));
      ctx.lineTo(right, Y(last));
      ctx.stroke();

      ctx.setLineDash([]);

      if (state.crosshair) {
        const i = clamp(
          state.crosshair.index,
          0,
          visible.length - 1
        );

        const row = visible[i];

        ctx.strokeStyle = "#a8b5c7";
        ctx.setLineDash([3, 3]);

        ctx.beginPath();
        ctx.moveTo(X(i), top);
        ctx.lineTo(X(i), bottom);
        ctx.moveTo(left, Y(row[4]));
        ctx.lineTo(right, Y(row[4]));
        ctx.stroke();

        ctx.setLineDash([]);

        details.textContent =
          "O: " + formatPrice(row[1]) +
          "  H: " + formatPrice(row[2]) +
          "  L: " + formatPrice(row[3]) +
          "  C: " + formatPrice(row[4]);
      }

      ctx.restore();
    }

    function zoom(factor) {
      state.count = clamp(
        Math.round(state.count * factor),
        5,
        Math.max(5, data.length)
      );

      state.crosshair = null;
      draw();
    }

    function button(label, action) {
      const b = create("button", label);

      b.type = "button";

      b.style.cssText =
        "font-size:11px;padding:8px;" +
        "margin:2px;min-width:36px;";

      b.addEventListener("click", action);

      toolbar.appendChild(b);

      return b;
    }

    button("Zoom +", () => zoom(0.8));
    button("Zoom -", () => zoom(1.25));

    button("Reset", () => {
      state.count = 40;
      state.offset = 0;
      state.crosshair = null;
      draw();
    });

    button("Candle / Line", () => {
      state.mode =
        state.mode === "candle"
          ? "line"
          : "candle";

      draw();
    });

    button("EMA", () => {
      state.indicators =
        !state.indicators;

      draw();
    });

    button("S / R", () => {
      state.levels = !state.levels;
      draw();
    });

    let expanded = false;

    const fullButton = button(
      "Fullscreen",
      () => {
        expanded = !expanded;

        if (expanded) {
          box.style.position = "fixed";
          box.style.inset = "0";
          box.style.zIndex = "99999";
          box.style.margin = "0";
          box.style.background = "#080e19";
          box.style.overflow = "auto";

          canvas.style.height = "65vh";

          fullButton.textContent = "Close";

        } else {
          box.style.position = "";
          box.style.inset = "";
          box.style.zIndex = "";
          box.style.margin = "";
          box.style.background = "";
          box.style.overflow = "";

          canvas.style.height = "300px";

          fullButton.textContent =
            "Fullscreen";
        }

        requestAnimationFrame(draw);
      }
    );

    const pointers = new Map();

    let dragX = null;
    let pinchDistance = null;

    canvas.addEventListener(
      "pointerdown",
      event => {
        canvas.setPointerCapture(
          event.pointerId
        );

        pointers.set(
          event.pointerId,
          {
            x: event.clientX,
            y: event.clientY
          }
        );

        if (pointers.size === 1) {
          dragX = event.clientX;

          if (geometry) {
            const x = event.clientX -
              canvas.getBoundingClientRect().left;

            state.crosshair = {
              index: Math.floor(
                (x - geometry.left) /
                geometry.step
              )
            };

            draw();
          }
        }

        if (pointers.size === 2) {
          const p = [...pointers.values()];

          pinchDistance = Math.hypot(
            p[0].x - p[1].x,
            p[0].y - p[1].y
          );
        }
      }
    );

    canvas.addEventListener(
      "pointermove",
      event => {
        if (!pointers.has(event.pointerId)) {
          return;
        }

        pointers.set(
          event.pointerId,
          {
            x: event.clientX,
            y: event.clientY
          }
        );

        if (pointers.size === 2) {
          const p = [...pointers.values()];

          const distance = Math.hypot(
            p[0].x - p[1].x,
            p[0].y - p[1].y
          );

          if (
            pinchDistance &&
            distance > 0 &&
            Math.abs(
              distance - pinchDistance
            ) > 12
          ) {
            zoom(pinchDistance / distance);
            pinchDistance = distance;
          }

          return;
        }

        if (
          dragX === null ||
          !geometry
        ) return;

        const delta =
          event.clientX - dragX;

        const shift = Math.trunc(
          delta / geometry.step
        );

        if (shift !== 0) {
          state.offset += shift;
          state.crosshair = null;

          dragX += shift * geometry.step;

          draw();
        }
      }
    );

    function release(event) {
      pointers.delete(event.pointerId);

      pinchDistance = null;

      dragX = pointers.size === 1
        ? [...pointers.values()][0].x
        : null;
    }

    canvas.addEventListener(
      "pointerup", release
    );

    canvas.addEventListener(
      "pointercancel", release
    );

    canvas.addEventListener(
      "wheel",
      event => {
        event.preventDefault();

        zoom(
          event.deltaY > 0
            ? 1.2
            : 0.8
        );
      },
      { passive: false }
    );

    const legend = create(
      "small",
      "EMA 9: Gold | EMA 21: Blue | EMA 50: Purple"
    );

    box.append(
      heading,
      source,
      toolbar,
      canvas,
      legend,
      details
    );

    container.appendChild(box);

    if (typeof ResizeObserver !== "undefined") {
      const observer =
        new ResizeObserver(draw);

      observer.observe(canvas);

      const cleanup =
        new MutationObserver(() => {
          if (!box.isConnected) {
            observer.disconnect();
            cleanup.disconnect();
          }
        });

      cleanup.observe(container, {
        childList: true
      });
    }

    requestAnimationFrame(draw);
  }

  function init() {
    if (typeof window.chart !== "function") {
      console.warn(
        "ORIN original chart unavailable"
      );

      return;
    }

    const originalChart = window.chart;

    window.chart = function (
      name, rows, wide = false
    ) {
      try {
        makeChart(name, rows, wide);
      } catch (error) {
        console.warn(
          "Pro chart fallback",
          error
        );

        originalChart(
          name, rows, wide
        );
      }
    };

    if (
      typeof live !== "undefined" &&
      !live &&
      !stopped &&
      typeof window.drawDemo === "function"
    ) {
      window.drawDemo();
    }
  }

  window.OrinChartPro = {
    version: VERSION,
    create: makeChart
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

/* END ORIN AI PROFESSIONAL CHART ENGINE */
/* ORIN AI V9.3 - SINGLE CHART TERMINAL */

(function () {
  "use strict";

  function upgradeTerminal() {
    const charts = document.getElementById("charts");
    if (!charts) return;

    const original = window.chart;
    if (typeof original !== "function") return;

    const style = document.createElement("style");

    style.textContent = `
      #charts {
        display: grid !important;
        grid-template-columns: minmax(0, 1fr) !important;
        width: 100%;
        gap: 0 !important;
      }

      #charts .orin-pro-chart {
        width: 100%;
        min-width: 0;
        grid-column: 1 / -1;
        background: #080e19;
        border: 1px solid #243041;
        border-radius: 10px;
        padding: 8px;
        box-sizing: border-box;
      }

      .orin-pro-chart h3 {
        font-size: 15px !important;
        margin: 8px 0 !important;
        letter-spacing: .3px;
      }

      .orin-pro-chart canvas {
        width: 100% !important;
        height: 54vh !important;
        min-height: 240px;
        touch-action: none !important;
        border-radius: 4px !important;
      }

      .orin-pro-chart button {
        background: #111b29 !important;
        color: #dce7f4 !important;
        border: 1px solid #29394b !important;
        border-radius: 6px !important;
        padding: 8px !important;
        font-size: 14px !important;
        min-width: 36px;
        margin: 2px !important;
      }

      .orin-pro-chart[data-expanded="true"] canvas {
        height: 70vh !important;
      }

      @media (orientation: landscape) {
        .orin-pro-chart canvas {
          height: 65vh !important;
        }
      }
    `;

    document.head.appendChild(style);

    function compactTools(box) {
      const icons = {
        "Reset": "↺",
        "Candle / Line": "▥",
        "EMA": "ƒx",
        "S / R": "↔",
        "Fullscreen": "⛶",
        "Close": "✕"
      };

      box.querySelectorAll("button").forEach(b => {
        const label = b.textContent.trim();

        if (label === "Zoom +" || label === "Zoom -") {
          b.style.display = "none";
          return;
        }

        if (icons[label]) {
          b.title = label;
          b.setAttribute("aria-label", label);
          b.textContent = icons[label];
        }
      });

      box.dataset.expanded =
        box.style.position === "fixed"
          ? "true" : "false";
    }

    window.chart = function (name, rows, wide) {
      const selected =
        document.getElementById("pair")?.value;

      const symbol =
        String(name).split("|")[0].trim();

      if (selected && symbol !== selected) return;

      charts.replaceChildren();

      original.call(this, name, rows, true);

      const box = charts.querySelector(".orin-pro-chart");

      if (box) {
        compactTools(box);

        const observer = new MutationObserver(() => {
          compactTools(box);
        });

        observer.observe(box, {
          childList: true,
          subtree: true
        });

        const cleanup = new MutationObserver(() => {
          if (!box.isConnected) {
            observer.disconnect();
            cleanup.disconnect();
          }
        });

        cleanup.observe(charts, {
          childList: true
        });
      }
    };

    if (
      typeof live !== "undefined" &&
      !live &&
      !stopped &&
      typeof window.drawDemo === "function"
    ) {
      window.drawDemo();
    }

    console.log("ORIN AI V9.3 Terminal Ready");
  }

  if (document.readyState === "complete") {
    upgradeTerminal();
  } else {
    window.addEventListener(
      "load",
      upgradeTerminal,
      { once: true }
    );
  }
})();
       
/* ORIN AI V9.9 ADVANCED CHART CONTROLS */
(function () {
  "use strict";

  function initChartUpgrade() {
    if (document.getElementById("orinChartV99")) return;

    const style = document.createElement("style");
    style.id = "orinChartV99";

    style.textContent = `
      .orin-pro-chart {
        width: 100%;
        min-width: 0;
        box-sizing: border-box;
      }

      .orin-pro-chart canvas {
        max-width: 100%;
      }

      .orin-pro-chart button {
        min-width: 34px;
        min-height: 34px;
        flex-shrink: 0;
      }

      .orin-pro-chart button[data-orin-zoom] {
        display: inline-flex !important;
        align-items: center;
        justify-content: center;
        font-size: 18px;
        color: #00c8ff;
        border-color: #294354;
      }
    `;

    document.head.appendChild(style);

    function upgradeControls() {
      document.querySelectorAll(
        ".orin-pro-chart button"
      ).forEach(button => {
        const label = button.textContent.trim();

        if (label === "Zoom +" || label === "Zoom -") {
          button.dataset.orinZoom = "true";
          button.title = label;
          button.setAttribute("aria-label", label);
        }
      });
    }

    upgradeControls();

    const observer = new MutationObserver(
      upgradeControls
    );

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    console.log("ORIN AI V9.9 Chart Controls Ready");
  }

  if (document.readyState === "complete") {
    initChartUpgrade();
  } else {
    window.addEventListener(
      "load", initChartUpgrade, { once: true }
    );
  }
})();
