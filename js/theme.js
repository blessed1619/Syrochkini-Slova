(function (global) {
  "use strict";

  /* Тема «Сырочкиных слов». Ключ не пересекается с «Словарником». */
  var KEY = "syrochkini.theme.v1";
  var CUTOFF = new Date(2027, 0, 21, 0, 0, 0, 0).getTime();
  var COLORS = { normal: "#F2F8E6", newyear: "#F4F8E7" };
  var memory = null;
  var timer = null;

  function nowMs() { return Date.now(); }

  function normalizeDate(value) {
    return typeof value === "number" && isFinite(value) ? value : 0;
  }

  function read() {
    if (memory) return memory;
    try {
      var raw = global.localStorage.getItem(KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || (data.choice !== "normal" && data.choice !== "newyear")) return null;
      var saved = { choice: data.choice, chosenAt: normalizeDate(data.chosenAt) };
      memory = saved;
      return saved;
    } catch (e) {
      return null;
    }
  }

  function write(choice, chosenAt) {
    var saved = {
      choice: choice === "normal" ? "normal" : "newyear",
      chosenAt: typeof chosenAt === "number" && isFinite(chosenAt) ? chosenAt : nowMs()
    };
    memory = saved;
    try {
      global.localStorage.setItem(KEY, JSON.stringify(saved));
    } catch (e) { /* data still applies in this session */ }
    return saved;
  }

  function clear() {
    memory = null;
    try { global.localStorage.removeItem(KEY); } catch (e) { /* noop */ }
  }

  function autoFor(now) {
    return now < CUTOFF ? "newyear" : "normal";
  }

  function resolve(now, saved) {
    now = normalizeDate(now) || nowMs();
    saved = saved || read();
    if (!saved) return autoFor(now);
    if (saved.choice === "normal") return "normal";
    if (now < CUTOFF) return "newyear";
    if (normalizeDate(saved.chosenAt) >= CUTOFF) return "newyear";
    return "normal";
  }

  function apply(theme) {
    var value = theme === "newyear" ? "newyear" : "normal";
    var previous = document.documentElement.getAttribute("data-theme");
    document.documentElement.setAttribute("data-theme", value);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", COLORS[value]);
    if (previous && previous !== value && typeof document.dispatchEvent === "function") {
      var event;
      try {
        event = new CustomEvent("themechange", { detail: { theme: value } });
      } catch (e) {
        event = document.createEvent("CustomEvent");
        event.initCustomEvent("themechange", false, false, { theme: value });
      }
      document.dispatchEvent(event);
    }
    return value;
  }

  function current() {
    return resolve(nowMs(), read());
  }

  function refresh() {
    return apply(current());
  }

  function set(choice) {
    write(choice, nowMs());
    return apply(current());
  }

  function setRaw(choice, chosenAt) {
    write(choice, chosenAt);
    return apply(current());
  }

  function reset() {
    clear();
    return apply(autoFor(nowMs()));
  }

  function exportData() {
    var saved = read();
    if (!saved) return { choice: null, chosenAt: null };
    return { choice: saved.choice, chosenAt: saved.chosenAt };
  }

  function importData(data) {
    if (!data || (data.choice !== "normal" && data.choice !== "newyear")) {
      return reset();
    }
    return setRaw(data.choice, normalizeDate(data.chosenAt));
  }

  function init() {
    apply(current());
    if (timer) clearInterval(timer);
    timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) refresh();
    });
    global.addEventListener("focus", refresh);
    global.addEventListener("storage", function (event) {
      if (event.key === KEY) {
        memory = null;
        refresh();
      }
    });
  }

  global.Theme = {
    KEY: KEY,
    CUTOFF: CUTOFF,
    resolve: resolve,
    autoFor: autoFor,
    current: current,
    set: set,
    setRaw: setRaw,
    reset: reset,
    refresh: refresh,
    exportData: exportData,
    importData: importData,
    init: init
  };

  init();
})(window);
