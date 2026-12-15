/* Локальное хранилище: IndexedDB → localStorage → память.
   Данные пользователя никогда не живут только в памяти, если браузер это позволяет. */
(function (global) {
  "use strict";

  /* Ключи полностью отдельные от «Словарника»: прогресс двух приложений
     никогда не смешивается, даже если они открыты на одном устройстве. */
  var KEY = "syrochkini.state.v1";
  var BACKUP = "syrochkini.state.backup";
  var DB_NAME = "syrochkini-slova";
  var STORE_NAME = "kv";
  var SCHEMA = 1;
  var APP_ID = "syrochkini";

  var state = null;
  var mode = "memory";
  var db = null;
  var saveTimer = null;
  var readyResolve, readyReject;
  var ready = new Promise(function (res, rej) { readyResolve = res; readyReject = rej; });
  var lastError = null;

  function defaults() {
    return {
      v: SCHEMA,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      settings: {
        count: 10,
        topic: "all",
        letters: { mode: "all", from: "а", to: "я", list: [] },
        shuffle: true,
        answerMode: "choice",
        srs: true,
        onlyMistakes: false,
        onlyUnmastered: false,
        showKeyboard: true,
        keyboardLayout: "alphabet"
      },
      progress: {},
      history: [],
      session: null,
      overrides: {},
      totals: { answers: 0, correct: 0 },
      accents: {
        settings: { count: 10, shuffle: true, srs: true, onlyMistakes: false },
        progress: {},
        history: [],
        session: null,
        totals: { answers: 0, correct: 0 }
      }
    };
  }

  function clone(o) {
    return JSON.parse(JSON.stringify(o));
  }

  function isObj(x) {
    return x && typeof x === "object" && !Array.isArray(x);
  }

  function num(x, def) {
    return typeof x === "number" && isFinite(x) ? x : def;
  }

  function knownForms() {
    var set = {};
    var db = global.SLOVA_DB;
    if (!db || !db.entries) return set;
    db.entries.forEach(function (e) {
      e.forms.forEach(function (f) {
        set[e.id + ":" + f] = { entry: e, form: f };
      });
    });
    return set;
  }

  function maxWords() {
    var db = global.SLOVA_DB;
    var n = db && db.meta ? db.meta.form_count : 0;
    return n > 0 ? n : 143;
  }

  function maxAccents() {
    var db = global.ACCENTS_DB;
    var n = db && db.meta ? db.meta.form_count : 0;
    return n > 0 ? n : 88;
  }

  function topicIds() {
    var db = global.SLOVA_DB;
    var ids = { all: true };
    if (db && db.meta && Array.isArray(db.meta.topics)) {
      db.meta.topics.forEach(function (t) { if (t && t.id) ids[t.id] = true; });
    }
    return ids;
  }

  /* Проверка форм ударений по загруженной базе. */
  function knownAccentForms() {
    var set = {};
    var db = global.ACCENTS_DB;
    if (!db || !Array.isArray(db.entries)) return set;
    db.entries.forEach(function (e) {
      if (!e || !Array.isArray(e.forms)) return;
      e.forms.forEach(function (f) {
        set[f.form + "#" + f.stress] = { entry: e, form: f };
      });
    });
    return set;
  }

  /* База ударений считается доступной, только если загружен непустой список. */
  function accentDbAvailable() {
    var db = global.ACCENTS_DB;
    if (!db || !Array.isArray(db.entries) || !db.entries.length) return false;
    for (var i = 0; i < db.entries.length; i++) {
      if (!db.entries[i] || !Array.isArray(db.entries[i].forms)) return false;
    }
    return true;
  }

  /* Приведение любых входных данных к безопасной схеме. */
  function sanitize(raw) {
    var base = defaults();
    if (!isObj(raw)) return base;

    var s = base;
    if (isObj(raw.settings)) {
      var st = raw.settings;
      s.settings.count = Math.max(4, Math.min(maxWords(), Math.round(num(st.count, 10))));
      var topics = topicIds();
      s.settings.topic = (typeof st.topic === "string" && topics[st.topic]) ? st.topic : "all";
      if (isObj(st.letters)) {
        var lm = ["range", "single", "multi", "all"];
        s.settings.letters.mode = lm.indexOf(st.letters.mode) !== -1 ? st.letters.mode : "all";
        s.settings.letters.from = typeof st.letters.from === "string" ? st.letters.from : "а";
        s.settings.letters.to = typeof st.letters.to === "string" ? st.letters.to : "я";
        s.settings.letters.list = Array.isArray(st.letters.list)
          ? st.letters.list.filter(function (x) { return typeof x === "string"; })
          : [];
      }
      s.settings.shuffle = st.shuffle !== false;
      s.settings.answerMode = st.answerMode === "input" ? "input" : "choice";
      s.settings.srs = st.srs !== false;
      s.settings.onlyMistakes = !!st.onlyMistakes;
      s.settings.onlyUnmastered = !!st.onlyUnmastered;
      s.settings.showKeyboard = st.showKeyboard !== false;
      s.settings.keyboardLayout = st.keyboardLayout === "ytsuken" ? "ytsuken" : "alphabet";
    }

    var forms = knownForms();
    if (isObj(raw.progress)) {
      Object.keys(raw.progress).forEach(function (fid) {
        if (!forms[fid]) return;
        var r = raw.progress[fid];
        if (!isObj(r)) return;
        s.progress[fid] = {
          attempts: Math.max(0, Math.round(num(r.attempts, 0))),
          correct: Math.max(0, Math.round(num(r.correct, 0))),
          wrong: Math.max(0, Math.round(num(r.wrong, 0))),
          streak: Math.max(0, Math.round(num(r.streak, 0))),
          box: Math.max(0, Math.min(5, Math.round(num(r.box, 0)))),
          due: num(r.due, 0),
          last: num(r.last, 0)
        };
      });
    }

    if (Array.isArray(raw.history)) {
      s.history = raw.history.slice(-120).filter(isObj).map(function (h) {
        return {
          id: String(h.id || ""),
          at: num(h.at, 0),
          total: Math.max(0, Math.round(num(h.total, 0))),
          correct: Math.max(0, Math.round(num(h.correct, 0))),
          wrong: Math.max(0, Math.round(num(h.wrong, 0))),
          mode: h.mode === "input" ? "input" : "choice",
          seconds: Math.max(0, Math.round(num(h.seconds, 0))),
          letters: typeof h.letters === "string" ? h.letters.slice(0, 40) : ""
        };
      });
    }

    if (isObj(raw.overrides)) {
      Object.keys(raw.overrides).forEach(function (fid) {
        if (!forms[fid]) return;
        var v = raw.overrides[fid];
        if (typeof v === "string" && v.length === 1) s.overrides[fid] = v;
      });
    }

    if (isObj(raw.totals)) {
      s.totals.answers = Math.max(0, Math.round(num(raw.totals.answers, 0)));
      s.totals.correct = Math.max(0, Math.round(num(raw.totals.correct, 0)));
    }

    if (isObj(raw.session) && Array.isArray(raw.session.queue) && raw.session.queue.length) {
      var sess = raw.session;
      var queue = sess.queue.filter(function (it) {
        return isObj(it) && forms[it.fid] && typeof it.gapIndex === "number" && typeof it.letter === "string";
      });
      if (queue.length) {
        s.session = {
          id: String(sess.id || ""),
          startedAt: num(sess.startedAt, Date.now()),
          planned: Math.max(queue.length, Math.round(num(sess.planned, queue.length))),
          done: Math.max(0, Math.round(num(sess.done, 0))),
          queue: queue,
          answers: Array.isArray(sess.answers) ? sess.answers.filter(isObj).slice(-500) : [],
          config: isObj(sess.config) ? sess.config : {}
        };
      }
    }

    /* ---------- Ударения: отдельная ветка, не связанная со словами ---------- */
    var accForms = knownAccentForms();
    var accDb = accentDbAvailable();
    if (isObj(raw.accents)) {
      var ra = raw.accents;

      if (isObj(ra.settings)) {
        var ast = ra.settings;
        s.accents.settings.count = Math.max(4, Math.min(maxAccents(), Math.round(num(ast.count, 10))));
        s.accents.settings.shuffle = ast.shuffle !== false;
        s.accents.settings.srs = ast.srs !== false;
        s.accents.settings.onlyMistakes = !!ast.onlyMistakes;
      }

      if (!accDb) {
        /* База временно недоступна: сохраняем данные как есть, чтобы не потерять
           прогресс. При следующей загрузке с доступной базой они будут проверены. */
        s.accents.progress = isObj(ra.progress) ? ra.progress : {};
        s.accents.history = Array.isArray(ra.history) ? ra.history.slice(-120) : [];
        s.accents.session = isObj(ra.session) ? ra.session : null;
        s.accents.totals = isObj(ra.totals) ? ra.totals : { answers: 0, correct: 0 };
      } else {
        if (isObj(ra.progress)) {
          Object.keys(ra.progress).forEach(function (fid) {
            if (!accForms[fid]) return;
            var r = ra.progress[fid];
            if (!isObj(r)) return;
            s.accents.progress[fid] = {
              attempts: Math.max(0, Math.round(num(r.attempts, 0))),
              correct: Math.max(0, Math.round(num(r.correct, 0))),
              wrong: Math.max(0, Math.round(num(r.wrong, 0))),
              streak: Math.max(0, Math.round(num(r.streak, 0))),
              box: Math.max(0, Math.min(5, Math.round(num(r.box, 0)))),
              due: num(r.due, 0),
              last: num(r.last, 0)
            };
          });
        }

        if (Array.isArray(ra.history)) {
          s.accents.history = ra.history.slice(-120).filter(isObj).map(function (h) {
            return {
              id: String(h.id || ""),
              at: num(h.at, 0),
              total: Math.max(0, Math.round(num(h.total, 0))),
              correct: Math.max(0, Math.round(num(h.correct, 0))),
              wrong: Math.max(0, Math.round(num(h.wrong, 0))),
              seconds: Math.max(0, Math.round(num(h.seconds, 0))),
              mode: "accent"
            };
          });
        }

        if (isObj(ra.totals)) {
          s.accents.totals.answers = Math.max(0, Math.round(num(ra.totals.answers, 0)));
          s.accents.totals.correct = Math.max(0, Math.round(num(ra.totals.correct, 0)));
        }

        if (isObj(ra.session) && Array.isArray(ra.session.queue) && ra.session.queue.length) {
          var as = ra.session;
          var aq = [];
          as.queue.forEach(function (it) {
            if (!isObj(it) || !accForms[it.fid]) return;
            var src = accForms[it.fid];
            aq.push({
              fid: it.fid,
              entryId: src.entry.id,
              form: src.form.form,
              stress: src.form.stress,
              note: src.form.note || "",
              hint: src.form.hint || "",
              section: src.entry.section,
              attempt: Math.max(0, Math.round(num(it.attempt, 0))),
              repeat: !!it.repeat
            });
          });
          var aa = [];
          if (Array.isArray(as.answers)) {
            as.answers.slice(-500).forEach(function (a) {
              if (!isObj(a) || !accForms[a.fid]) return;
              aa.push({
                fid: String(a.fid),
                form: String(a.form || ""),
                stress: Math.max(0, Math.round(num(a.stress, 0))),
                given: Math.max(0, Math.round(num(a.given, 0))),
                ok: !!a.ok,
                repeat: !!a.repeat,
                at: num(a.at, 0)
              });
            });
          }
          if (aq.length) {
            s.accents.session = {
              id: String(as.id || ""),
              startedAt: num(as.startedAt, Date.now()),
              planned: Math.max(aq.length, Math.round(num(as.planned, aq.length))),
              done: Math.max(0, Math.round(num(as.done, 0))),
              queue: aq,
              answers: aa,
              answered: !!(as.answered && aa.length),
              config: isObj(as.config) ? as.config : {}
            };
          }
        }
      }
    }

    s.createdAt = num(raw.createdAt, s.createdAt);
    s.updatedAt = num(raw.updatedAt, Date.now());
    return s;
  }

  /* ---------- IndexedDB ---------- */
  function openDB() {
    return new Promise(function (resolve, reject) {
      var done = false;
      function fail(e) { if (!done) { done = true; reject(e); } }
      function ok(v) { if (!done) { done = true; resolve(v); } }
      setTimeout(function () { fail(new Error("timeout")); }, 2000);
      try {
        if (!global.indexedDB) return fail(new Error("no indexedDB"));
        var req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () {
          var d = req.result;
          if (!d.objectStoreNames.contains(STORE_NAME)) d.createObjectStore(STORE_NAME);
        };
        req.onsuccess = function () { ok(req.result); };
        req.onerror = function () { fail(req.error || new Error("idb error")); };
        req.onblocked = function () { fail(new Error("idb blocked")); };
      } catch (e) {
        fail(e);
      }
    });
  }

  function idbGet(key) {
    return new Promise(function (resolve, reject) {
      try {
        var tx = db.transaction(STORE_NAME, "readonly");
        var req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error); };
      } catch (e) { reject(e); }
    });
  }

  function idbSet(key, val) {
    return new Promise(function (resolve, reject) {
      try {
        var tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(val, key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error); };
        tx.onabort = function () { reject(tx.error); };
      } catch (e) { reject(e); }
    });
  }

  /* ---------- localStorage ---------- */
  function lsAvailable() {
    try {
      var k = "syrochkini.probe";
      global.localStorage.setItem(k, "1");
      global.localStorage.removeItem(k);
      return true;
    } catch (e) { return false; }
  }

  function lsRead() {
    try {
      return global.localStorage.getItem(KEY);
    } catch (e) { return null; }
  }

  function lsWrite(text) {
    try {
      var prev = global.localStorage.getItem(KEY);
      if (prev) {
        try { global.localStorage.setItem(BACKUP, prev); } catch (e) { /* переполнение — не критично */ }
      }
      global.localStorage.setItem(KEY, text);
      return true;
    } catch (e) {
      lastError = e;
      return false;
    }
  }

  /* ---------- Инициализация ---------- */
  function init() {
    var rawText = null;

    openDB().then(function (d) {
      db = d;
      mode = "indexeddb";
      return idbGet(KEY).catch(function () { return null; });
    }).then(function (val) {
      if (val) {
        rawText = typeof val === "string" ? val : JSON.stringify(val);
      } else if (lsAvailable()) {
        rawText = lsRead();
        if (!rawText) mode = "localstorage";
      }
      finish(rawText);
    }).catch(function (e) {
      lastError = e;
      db = null;
      if (lsAvailable()) {
        mode = "localstorage";
        rawText = lsRead();
        if (!rawText) {
          try { rawText = global.localStorage.getItem(BACKUP); } catch (err) { rawText = null; }
        }
      } else {
        mode = "memory";
      }
      finish(rawText);
    });
  }

  function finish(rawText) {
    var parsed = null;
    if (rawText) {
      try {
        parsed = JSON.parse(rawText);
        if (parsed && parsed.app === APP_ID && parsed.state) parsed = parsed.state;
      } catch (e) {
        parsed = null;
        lastError = e;
      }
    }
    state = sanitize(parsed);
    if (!parsed) {
      state.createdAt = Date.now();
      saveNow();
    }
    readyResolve({ mode: mode, fresh: !parsed, error: lastError });
  }

  /* ---------- Сохранение ---------- */
  function saveNow() {
    if (!state) return Promise.resolve(false);
    state.updatedAt = Date.now();
    var text = JSON.stringify(state);
    if (db && mode === "indexeddb") {
      return idbSet(KEY, text).then(function () {
        /* Вторая локальная копия — на случай, если IndexedDB станет недоступен.
           Данные не покидают устройство. */
        if (lsAvailable()) lsWrite(text);
        return true;
      }).catch(function () {
        if (lsAvailable() && lsWrite(text)) { mode = "localstorage"; return true; }
        mode = "memory";
        lastError = new Error("Не удалось сохранить данные");
        return false;
      });
    }
    if (mode === "localstorage") {
      if (lsWrite(text)) return Promise.resolve(true);
      var ok = lsAvailable() && lsWrite(text);
      if (!ok) mode = "memory";
      return Promise.resolve(ok);
    }
    return Promise.resolve(false);
  }

  function touch() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveTimer = null;
      saveNow();
    }, 350);
  }

  function flush() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    return saveNow();
  }

  function reset() {
    var s = defaults();
    s.createdAt = state ? state.createdAt : Date.now();
    state = s;
    /* Полный сброс не должен оставлять старую копию в localStorage/бэкапе. */
    try {
      global.localStorage.removeItem(KEY);
      global.localStorage.removeItem(BACKUP);
    } catch (e) { /* хранилище недоступно — не критично */ }
    return saveNow();
  }

  /* Сброс только прогресса ударений: словарные слова и их статистика не меняются. */
  function resetAccents() {
    if (!state) return Promise.resolve(false);
    var fresh = defaults().accents;
    state.accents = fresh;
    return saveNow();
  }

  /* ---------- Экспорт / импорт ---------- */
  function exportObject() {
    return {
      app: APP_ID,
      appTitle: "Сырочкины слова",
      schema: SCHEMA,
      exportedAt: new Date().toISOString(),
      words: global.SLOVA_DB ? global.SLOVA_DB.meta.version : 1,
      theme: global.Theme ? global.Theme.exportData() : null,
      state: clone(state)
    };
  }

  function exportText() {
    return JSON.stringify(exportObject(), null, 2);
  }

  function parseImport(text) {
    var data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      return { ok: false, error: "Файл не похож на резервную копию: это не JSON." };
    }
    if (data && data.app && data.app !== APP_ID) {
      return { ok: false, error: "Это копия другого приложения. Для «Сырочкиных слов» нужна своя резервная копия." };
    }
    if (data && data.app === APP_ID && data.state) {
      var s = sanitize(data.state);
      var n = Object.keys(s.progress).length;
      return { ok: true, state: s, words: n, exportedAt: data.exportedAt || null, theme: data.theme || null };
    }
    if (data && isObj(data) && isObj(data.progress) && isObj(data.settings)) {
      var s2 = sanitize(data);
      return { ok: true, state: s2, words: Object.keys(s2.progress).length, exportedAt: null, theme: null };
    }
    return { ok: false, error: "В файле нет данных «Сырочкиных слов»." };
  }

  function applyImport(s) {
    state = s;
    state.updatedAt = Date.now();
    return saveNow();
  }

  function storageLabel() {
    if (mode === "indexeddb") return "IndexedDB";
    if (mode === "localstorage") return "localStorage";
    return "только память";
  }

  /* Просим браузер не вытеснять хранилище при нехватке места. */
  function persist() {
    try {
      if (!global.navigator.storage || !global.navigator.storage.persist) {
        return Promise.resolve(false);
      }
      if (!/^https?:$/.test(global.location.protocol)) {
        return Promise.resolve(false);
      }
      return global.navigator.storage.persisted().then(function (already) {
        if (already) return true;
        return global.navigator.storage.persist().then(function (ok) {
          return !!ok;
        });
      }).catch(function () { return false; });
    } catch (e) {
      return Promise.resolve(false);
    }
  }

  global.Store = {
    ready: ready,
    init: init,
    get state() { return state; },
    defaults: defaults,
    sanitize: sanitize,
    saveNow: saveNow,
    touch: touch,
    flush: flush,
    reset: reset,
    resetAccents: resetAccents,
    exportText: exportText,
    parseImport: parseImport,
    applyImport: applyImport,
    storageLabel: storageLabel,
    persist: persist,
    mode: function () { return mode; },
    lastError: function () { return lastError; }
  };
})(window);