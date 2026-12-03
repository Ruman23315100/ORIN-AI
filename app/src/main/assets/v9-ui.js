/* ========================================
   ORIN AI V9
   Navigation & Theme Engine
   ======================================== */

(function () {
  "use strict";

  const themeKey = "orin_v9_theme";

  const themes = [
    ["ocean", "Ocean Elite"],
    ["galaxy", "Galaxy Pro"],
    ["royal", "Royal Gold"],
    ["arctic", "Arctic Premium"],
    ["ruby", "Ruby Fusion"],
    ["emerald", "Emerald Pro"],
    ["sunset", "Sunset Ultra"],
    ["titanium", "Titanium RGB"],
    ["pink", "Neon Pink"],
    ["sapphire", "Sapphire Blue"],
    ["diamond", "Diamond Luxury"],
    ["aurora", "Aurora Intelligence"]
  ];

  const tabs = [
    ["home", "⌂", "Home"],
    ["charts", "▥", "Charts"],
    ["trading", "↗", "Trading"],
    ["assistant", "✦", "ORIN AI"],
    ["history", "◷", "History"]
  ];

  const pages = {};
  const buttons = {};

  let activePage = "home";
  let initialized = false;

  function create(tag, cls, text) {
    const node = document.createElement(tag);

    if (cls) node.className = cls;

    if (text !== undefined) {
      node.textContent = text;
    }

    return node;
  }

  function getSavedTheme() {
    try {
      return localStorage.getItem(themeKey) || "ocean";
    } catch (error) {
      return "ocean";
    }
  }

  function setTheme(name) {
    if (!themes.some(t => t[0] === name)) {
      name = "ocean";
    }

    document.documentElement.setAttribute(
      "data-v9-theme",
      name
    );

    const color = getComputedStyle(
      document.documentElement
    ).getPropertyValue("--v9-primary").trim();

    if (color) {
      document.documentElement.style.setProperty(
        "--neon",
        color
      );
    }

    const terminal = document.getElementById(
      "terminal"
    );

    if (terminal) {
      terminal.classList.remove("animated");
    }

    const select = document.getElementById(
      "v9ThemeSelect"
    );

    if (select) select.value = name;

    try {
      localStorage.setItem(themeKey, name);
    } catch (error) {
      console.warn("Theme storage unavailable");
    }
  }

  function openPage(name) {
    if (!pages[name]) return;

    activePage = name;

    Object.keys(pages).forEach(key => {
      pages[key].hidden = key !== name;
    });

    Object.keys(buttons).forEach(key => {
      const selected = key === name;

      buttons[key].classList.toggle(
        "active",
        selected
      );

      buttons[key].setAttribute(
        "aria-current",
        selected ? "page" : "false"
      );
    });

    window.scrollTo(0, 0);
  }

  function makePage(name, title) {
    const page = create("div", "v9-page");

    page.id = "v9-page-" + name;
    page.hidden = true;

    page.appendChild(
      create("h2", "v9-title", title)
    );

    pages[name] = page;

    return page;
  }

  function makeCard(title, description) {
    const card = create("div", "v9-card");

    card.appendChild(
      create("h3", "", title)
    );

    if (description) {
      card.appendChild(
        create("p", "v9-muted", description)
      );
    }

    return card;
  }

  function makeButton(label, action) {
    const button = create(
      "button",
      "v9-button",
      label
    );

    button.type = "button";
    button.addEventListener("click", action);

    return button;
  }

  function makeNavigation() {
    const nav = create(
      "nav",
      "v9-navigation"
    );

    nav.setAttribute(
      "aria-label",
      "Main navigation"
    );

    tabs.forEach(tab => {
      const button = create(
        "button",
        "v9-nav-item"
      );

      button.type = "button";

      const icon = create(
        "span",
        "v9-nav-icon",
        tab[1]
      );

      icon.setAttribute("aria-hidden", "true");

      button.append(
        icon,
        create("span", "", tab[2])
      );

      button.addEventListener(
        "click",
        () => openPage(tab[0])
      );

      buttons[tab[0]] = button;
      nav.appendChild(button);
    });

    return nav;
  }

  function makeHeader() {
    const header = create(
      "header",
      "v9-header"
    );

    const brand = create("div");

    brand.append(
      create("div", "v9-brand", "ORIN AI"),
      create(
        "div",
        "v9-subtitle",
        "SIGNATURE LUXURY EDITION"
      )
    );

    header.append(
      brand,
      makeButton(
        "⚙ Settings",
        () => openPage("settings")
      )
    );

    return header;
  }

  function makeHome() {
    const hero = create("div", "v9-hero");

    hero.append(
      create(
        "div",
        "v9-gold",
        "INTELLIGENT TRADING TERMINAL"
      ),
      create(
        "h2",
        "v9-title",
        "Welcome, Friend!"
      ),
      create(
        "p",
        "v9-muted",
        "Your Intelligent Trading Companion"
      )
    );

    pages.home.appendChild(hero);

    const grid = create("div", "v9-grid");

    [
      ["Today's P/L", "—"],
      ["Total Trades", "—"],
      ["Win Rate", "—"],
      ["Account Balance", "—"]
    ].forEach(item => {
      const card = create("div", "v9-stat");

      card.append(
        create("div", "v9-muted", item[0]),
        create(
          "div",
          "v9-stat-value",
          item[1]
        )
      );

      grid.appendChild(card);
    });

    pages.home.appendChild(grid);

    pages.home.appendChild(
      makeCard(
        "Trading Performance",
        "Verified performance integration pending."
      )
    );

    const quick = makeCard("Quick Access");

    quick.append(
      makeButton(
        "Market Charts",
        () => openPage("charts")
      ),
      makeButton(
        "Trading Center",
        () => openPage("trading")
      ),
      makeButton(
        "ORIN Assistant",
        () => openPage("assistant")
      )
    );

    pages.home.appendChild(quick);
  }

  function makeSettings() {
    const card = makeCard(
      "Premium Appearance",
      "Choose your preferred multi-color theme."
    );

    const select = create("select");

    select.id = "v9ThemeSelect";

    themes.forEach(theme => {
      select.add(
        new Option(theme[1], theme[0])
      );
    });

    select.addEventListener(
      "change",
      () => setTheme(select.value)
    );

    card.appendChild(select);
    pages.settings.appendChild(card);
  }

  function makeAssistant() {
    const card = makeCard(
      "ORIN AI Companion",
      "Your personal intelligent assistant."
    );

    const avatar = create(
      "div",
      "v9-ai-avatar",
      "ORIN AI"
    );

    card.appendChild(avatar);

    card.appendChild(
      create(
        "p",
        "v9-muted",
        "Conversational AI and screen vision are not connected yet."
      )
    );

    card.appendChild(
      makeButton(
        "Market Analysis",
        () => openPage("trading")
      )
    );

    pages.assistant.appendChild(card);
  }

  function moveExistingPanels(nodes) {
    nodes.forEach(node => {
      if (node.nodeType !== 1) return;

      if (node.matches("h1, small")) {
        node.hidden = true;
        pages.home.appendChild(node);
        return;
      }

      const heading = node.querySelector("h3");

      const title = heading
        ? heading.textContent.trim().toUpperCase()
        : "";

      let destination = "trading";

      if (
        node.classList.contains("workspace") ||
        title === "MARKET TERMINAL" ||
        title === "MARKET PRICE"
      ) {
        destination = "charts";
      } else if (
        title === "LIVE CRYPTO ENGINE" ||
        title === "LIVE FOREX ENGINE" ||
        title === "API CONNECTION CENTER" ||
        title === "NEON THEME SETTINGS"
      ) {
        destination = "settings";
      } else if (
        title.includes("HISTORY")
      ) {
        destination = "history";
      }

      node.classList.add("v9-card");

      pages[destination].appendChild(node);

      if (title === "NEON THEME SETTINGS") {
        node.hidden = true;
        node.style.display = "none";
      }

      if (
        title === "TRADING CONTROL"
      ) {
        node.querySelectorAll("button").forEach(
          button => {
            if (
              /BUY\s*\/\s*CALL|SELL\s*\/\s*PUT/i
                .test(button.textContent)
            ) {
              button.hidden = true;
              button.style.display = "none";
            }
          }
        );
      }

      if (
        !title &&
        node.tagName === "SECTION" &&
        node.textContent.includes("VIRTUAL BALANCE")
      ) {
        node.querySelectorAll("p, h2").forEach(
          item => {
            item.hidden = true;
            item.style.display = "none";
          }
        );
      }
    });

    const scannerHistory = document.getElementById(
      "scannerHistory"
    );

    if (scannerHistory) {
      const card = makeCard(
        "Scanner Analysis History"
      );

      const panel = scannerHistory.parentElement;

      if (panel) {
        Array.from(
          panel.querySelectorAll("button")
        ).forEach(button => {
          if (
            /REFRESH HISTORY|CLEAR HISTORY/i
              .test(button.textContent)
          ) {
            card.appendChild(button);
          }
        });

        Array.from(
          panel.querySelectorAll("h3")
        ).forEach(heading => {
          if (
            heading.textContent.trim() ===
            "ANALYSIS HISTORY"
          ) {
            heading.hidden = true;
            heading.style.display = "none";
          }
        });
      }

      card.appendChild(scannerHistory);
      pages.history.appendChild(card);
    }
  }

  function init() {
    if (initialized) return;

    const terminal = document.getElementById(
      "terminal"
    );

    if (!terminal) return;

    const existing = Array.from(
      terminal.children
    );

    initialized = true;

    document.body.classList.add("orin-v9");
    terminal.classList.add("v9-shell");

    terminal.appendChild(makeHeader());

    [
      ["home", "Dashboard"],
      ["charts", "Market Charts"],
      ["trading", "Trading Center"],
      ["assistant", "ORIN Assistant"],
      ["history", "All History"],
      ["settings", "Settings"]
    ].forEach(item => {
      terminal.appendChild(
        makePage(item[0], item[1])
      );
    });

    makeHome();
    makeSettings();
    makeAssistant();

    moveExistingPanels(existing);

    document.body.appendChild(
      makeNavigation()
    );

    setTheme(getSavedTheme());
    openPage("home");
  }

  window.OrinV9 = {
    init: init,
    openPage: openPage,
    setTheme: setTheme,
    getActivePage: () => activePage,
    version: "9.0.0"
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

/* END ORIN AI V9 NAVIGATION ENGINE */
