// Language and day / dark mode: the device decides until the reader chooses with a button.
// Loaded in <head> so both apply before first paint.

// Language. The page is written in English, its French texts are listed at the end of index.html.
// Order: a link that asks for one (?lang=fr, also used by /fr/), the reader's choice, the device.
(() => {
  const STORAGE_KEY = "portfolio-language";
  const ATTRIBUTES = ["title", "aria-label", "alt", "content", "data-text", "data-done", "data-title-dark", "data-title-day"];
  const root = document.documentElement;
  const address = new URL(location.href);
  const asked = address.searchParams.get("lang");
  const known = (language) => (language === "fr" || language === "en" ? language : null);

  // Storage can be blocked: the button still works, the choice is just not remembered
  const read = (storage) => {
    try {
      return known(window[storage].getItem(STORAGE_KEY));
    } catch (error) {
      return null;
    }
  };

  const save = (storage, language) => {
    try {
      window[storage].setItem(STORAGE_KEY, language);
      return true;
    } catch (error) {
      return false;
    }
  };

  // Back to the plain address, without ?lang
  const tidy = () => {
    address.searchParams.delete("lang");
    history.replaceState(history.state, "", address.pathname + address.search + location.hash);
  };

  // A link only decides for its own tab, the button decides for good
  if (known(asked) && save("sessionStorage", asked)) tidy();

  let language = known(asked) || read("sessionStorage") || read("localStorage") || (/^fr\b/i.test(navigator.language) ? "fr" : "en");
  let texts = [];

  // French: nothing is painted until the texts are in place, at the end of the page
  root.classList.toggle("wait", language === "fr");
  document.addEventListener("DOMContentLoaded", () => root.classList.remove("wait"));

  const apply = () => {
    const button = document.querySelector("#lang");
    const other = language === "fr" ? "en" : "fr";

    root.lang = language;
    texts.forEach((text) => text.write(text[language]));
    button.lang = button.hreflang = other;
    button.href = `?lang=${other}`;
  };

  // Lists every text of the page that has a translation, once
  const collect = (french) => {
    const add = (en, translation, write) => {
      if (translation) texts.push({ en, fr: en.replace(/\S[^]*\S|\S/, () => translation), write });
    };
    const clean = (text) => text.replace(/[ \n\t]+/g, " ").replace(/^ | $/g, "");
    const nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);

    while (nodes.nextNode()) {
      const node = nodes.currentNode;

      if (!node.parentNode.closest("script, style, pre")) add(node.data, french[clean(node.data)], (text) => (node.data = text));
    }

    document.querySelectorAll(ATTRIBUTES.map((name) => `[${name}]`)).forEach((el) => {
      // Link previews keep their own language
      if (el.matches("[property]")) return;

      ATTRIBUTES.forEach((name) => {
        const value = el.getAttribute(name);

        if (value) add(value, french[`${name}=${value}`] || french[clean(value)], (text) => el.setAttribute(name, text));
      });
    });
  };

  // The reader stays on the same line: texts above it are longer or shorter in the other language
  const keepPlace = (change) => {
    const top = document.querySelector("#hd").offsetHeight;
    const line =
      scrollY > 20 &&
      [...document.querySelectorAll("main :is(h3, p, li, .chip, .ct)")].find((el) => {
        const box = el.getBoundingClientRect();

        return box.width && box.top >= top + 60;
      });
    const before = line && line.getBoundingClientRect().top;

    root.style.overflowAnchor = "none";
    change();
    if (line) scrollBy({ top: line.getBoundingClientRect().top - before, behavior: "instant" });
    requestAnimationFrame(() => requestAnimationFrame(() => (root.style.overflowAnchor = "")));
  };

  // Called once by index.html, with the French texts
  window.siteLanguage = (french) => {
    collect(french);
    if (language === "fr") apply();
    root.classList.remove("wait");

    document.querySelector("#lang").addEventListener("click", (event) => {
      // Opened in a new tab: the link does it
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

      event.preventDefault();
      language = language === "fr" ? "en" : "fr";
      save("localStorage", language);
      save("sessionStorage", language);
      if (address.searchParams.has("lang")) tidy();
      keepPlace(apply);
      document.dispatchEvent(new Event("site-language"));
    });
  };
})();

// Day / dark mode
(() => {
  const STORAGE_KEY = "portfolio-theme";
  const root = document.documentElement;

  // Lets the styles know that scripts run (see .js in css/circuit.css)
  root.classList.add("js");

  // Opening: the name types first, the rest follows (see .intro in css/circuit.css).
  // Not for links to a section, nor for readers who prefer less motion.
  if (!location.hash && window.Highlight && CSS.highlights && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    root.classList.add("intro");
  }

  // Storage can be blocked (private browsing, strict settings): the toggle then
  // still works, the choice is just not remembered.
  const readTheme = () => {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      return null;
    }
  };

  const saveTheme = (theme) => {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (error) {
      // Not remembered, see above.
    }
  };

  const isDark = () => root.getAttribute("data-theme") === "dark";

  const applyTheme = (theme) => {
    if (theme === "dark") {
      root.setAttribute("data-theme", "dark");
    } else {
      root.removeAttribute("data-theme");
    }

    const button = document.querySelector("[data-theme-toggle]");
    const bar = document.querySelector('meta[name="theme-color"]');

    if (bar) {
      bar.content = isDark() ? "#1f1613" : "#ffffff";
    }

    if (button) {
      button.setAttribute("aria-pressed", String(isDark()));
      button.title = isDark() ? button.dataset.titleDay : button.dataset.titleDark;
    }
  };

  const device = matchMedia("(prefers-color-scheme: dark)");
  const wantedTheme = () => readTheme() || (device.matches ? "dark" : "day");

  applyTheme(wantedTheme());

  // The device can switch in the evening: follow it, unless the reader has chosen
  device.addEventListener?.("change", () => applyTheme(wantedTheme()));

  document.addEventListener("DOMContentLoaded", () => {
    const button = document.querySelector("[data-theme-toggle]");

    if (!button) {
      return;
    }

    button.hidden = false;
    applyTheme(isDark() ? "dark" : "day");
    // Its hint exists in both languages
    document.addEventListener("site-language", () => applyTheme(isDark() ? "dark" : "day"));

    button.addEventListener("click", () => {
      const theme = isDark() ? "day" : "dark";
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

      saveTheme(theme);

      if (calm || !document.startViewTransition) {
        applyTheme(theme);
        return;
      }

      // The new colours open as a circle from the button
      const box = button.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      const radius = Math.hypot(Math.max(x, innerWidth - x), innerHeight);

      document
        .startViewTransition(() => applyTheme(theme))
        .ready.then(() =>
          root.animate(
            { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
            { duration: 750, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" },
          ),
        )
        .catch(() => {});
    });
  });

  // Keep other open tabs in step, and pages restored by Back.
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY) {
      applyTheme(wantedTheme());
    }
  });

  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      applyTheme(wantedTheme());
    }
  });
})();
