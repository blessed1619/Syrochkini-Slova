/* Движок тренировки: выбор слов, очередь вопросов, повторение ошибок. */
(function (global) {
  "use strict";

  var ALPHABET = (global.Keyboard && global.Keyboard.ALPHABET) ||
    "абвгдеёжзийклмнопрстуфхцчшщъыьэюя";

  function db() { return global.SLOVA_DB; }

  function formsIndex() {
    var list = [];
    if (!db()) return list;
    db().entries.forEach(function (e) {
      e.forms.forEach(function (f) {
        list.push({
          fid: e.id + ":" + f,
          entryId: e.id,
          form: f,
          initial: f.charAt(0),
          entry: e
        });
      });
    });
    return list;
  }

  function letterSet(mode, from, to, list) {
    var set = {};
    if (mode === "all") {
      ALPHABET.split("").forEach(function (l) { set[l] = true; });
      return set;
    }
    if (mode === "range") {
      var i = ALPHABET.indexOf(from);
      var j = ALPHABET.indexOf(to);
      if (i < 0) i = 0;
      if (j < 0) j = ALPHABET.length - 1;
      if (i > j) { var t = i; i = j; j = t; }
      for (var k = i; k <= j; k++) set[ALPHABET.charAt(k)] = true;
      return set;
    }
    (list || []).forEach(function (l) { set[l] = true; });
    return set;
  }

  function settings() {
    return global.Store.state.settings;
  }

  function pool(opt) {
    opt = opt || {};
    var s = settings();
    var letters = letterSet(s.letters.mode, s.letters.from, s.letters.to, s.letters.list);
    var prog = global.Store.state.progress;
    var topic = s.topic || "all";
    var res = formsIndex().filter(function (x) {
      if (!letters[x.initial]) return false;
      if (topic !== "all" && (!x.entry || x.entry.topic !== topic)) return false;
      var r = prog[x.fid];
      if (s.onlyMistakes && !(r && r.wrong > 0)) return false;
      if (s.onlyUnmastered && global.SRS.isMastered(r)) return false;
      if (opt.exclude && opt.exclude[x.fid]) return false;
      return true;
    });
    return res;
  }

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function makeItem(fid, extra) {
    var idx = formsIndex();
    var src = null;
    for (var i = 0; i < idx.length; i++) if (idx[i].fid === fid) { src = idx[i]; break; }
    if (!src) return null;
    var prog = global.Store.state.progress[fid];
    var base = prog ? prog.attempts : 0;
    /* Своя проверяемая буква у слова из базы (или ручной выбор в карточке). */
    var forced = global.Store.state.overrides[fid] || (src.entry && src.entry.gap) || null;
    var gap = global.Ortho.makeGap(src.form, base + (extra || 0), forced);
    shuffle(gap.options);
    return {
      fid: fid,
      entryId: src.entryId,
      form: src.form,
      gapIndex: gap.index,
      letter: gap.letter,
      pattern: gap.pattern,
      options: gap.options,
      attempt: extra || 0,
      repeat: (extra || 0) > 0
    };
  }

  function topicTitle(id) {
    var d = db();
    if (!d || !d.meta || !Array.isArray(d.meta.topics)) return "";
    for (var i = 0; i < d.meta.topics.length; i++) {
      if (d.meta.topics[i].id === id) return d.meta.topics[i].title;
    }
    return "";
  }

  function lettersLabel() {
    var s = settings().letters;
    if (s.mode === "all") return "все слова";
    if (s.mode === "range") return "буквы " + s.from.toUpperCase() + "–" + s.to.toUpperCase();
    if (s.mode === "single") return "буква " + (s.list[0] || "—").toUpperCase();
    if (!s.list.length) return "буквы не выбраны";
    return "буквы " + s.list.map(function (l) { return l.toUpperCase(); }).join(", ");
  }

  function configLabel() {
    var s = settings();
    var parts = [];
    if (s.topic && s.topic !== "all") parts.push(topicTitle(s.topic));
    var l = lettersLabel();
    if (l !== "все слова") parts.push(l);
    return parts.length ? parts.join(" · ") : "все слова";
  }

  function create(count, opts) {
    opts = opts || {};
    var s = settings();
    var list;
    if (opts.fids && opts.fids.length) {
      var byId = {};
      formsIndex().forEach(function (x) { byId[x.fid] = x; });
      list = opts.fids.map(function (fid) { return byId[fid]; }).filter(Boolean);
    } else {
      list = pool();
    }
    var take = opts.fids && opts.fids.length ? list.length : Math.max(1, Math.min(count || s.count, list.length));
    var srs = s.srs;

    if (opts.fids && opts.fids.length) {
      if (s.shuffle) shuffle(list);
    } else if (srs) {
      var due = [], later = [];
      list.forEach(function (x) {
        var r = global.Store.state.progress[x.fid];
        if (global.SRS.isDue(r)) due.push(x); else later.push(x);
      });
      due.sort(function (a, b) {
        return (global.Store.state.progress[a.fid].due || 0) - (global.Store.state.progress[b.fid].due || 0);
      });
      if (s.shuffle) shuffle(later);
      else later.sort(function (a, b) { return a.form.localeCompare(b.form, "ru"); });
      list = due.concat(later);
    } else if (s.shuffle) {
      shuffle(list);
    } else {
      list.sort(function (a, b) { return a.form.localeCompare(b.form, "ru"); });
    }

    var chosen = list.slice(0, take);
    var queue = chosen.map(function (x) { return makeItem(x.fid, 0); }).filter(Boolean);

    return {
      id: "s" + Date.now().toString(36),
      startedAt: Date.now(),
      planned: queue.length,
      done: 0,
      queue: queue,
      answers: [],
      answered: false,
      config: {
        count: take,
        mode: s.answerMode,
        topic: s.topic || "all",
        letters: configLabel(),
        srs: s.srs,
        shuffle: s.shuffle
      }
    };
  }

  function current() {
    var s = global.Store.state.session;
    if (!s || !s.queue || !s.queue.length) return null;
    return s.queue[0];
  }

  function save() {
    global.Store.touch();
  }

  function answer(given) {
    var s = global.Store.state.session;
    var it = current();
    if (!s || !it) return null;
    if (s.answered) return null;

    var res = global.Ortho.check(given, it.letter);
    var ok = !!res.ok;

    var st = global.Store.state;
    if (!st.progress[it.fid]) st.progress[it.fid] = global.SRS.newRecord();
    global.SRS.grade(st.progress[it.fid], ok);
    st.totals.answers++;
    if (ok) st.totals.correct++;

    s.answers.push({
      fid: it.fid,
      form: it.form,
      gapIndex: it.gapIndex,
      letter: it.letter,
      given: String(given || "").trim().toLowerCase(),
      ok: ok,
      yo: !!res.yo,
      repeat: !!it.repeat,
      at: Date.now()
    });

    if (!ok && s.config.srs) {
      var extra = (it.attempt || 0) + 1;
      if (extra <= 3) {
        var rep = makeItem(it.fid, extra);
        if (rep) {
          var gap = 3 + Math.min(it.attempt || 0, 2);
          var at = Math.min(1 + gap, s.queue.length);
          s.queue.splice(at, 0, rep);
        }
      }
    }

    s.answered = true;
    save();
    return { ok: ok, yo: !!res.yo, item: it, answer: String(given || "") };
  }

  function next() {
    var s = global.Store.state.session;
    if (!s || !s.answered) return false;
    s.queue.shift();
    s.done++;
    s.answered = false;
    save();
    return s.queue.length > 0;
  }

  function finish() {
    var st = global.Store.state;
    var s = st.session;
    if (!s) return null;
    var first = s.answers.filter(function (a) { return !a.repeat; });
    var planned = s.planned || first.length;
    var correct = first.filter(function (a) { return a.ok; }).length;
    var hist = {
      id: s.id,
      at: Date.now(),
      total: planned,
      correct: correct,
      wrong: Math.max(0, planned - correct),
      mode: s.config.mode === "input" ? "input" : "choice",
      seconds: Math.round((Date.now() - s.startedAt) / 1000),
      letters: s.config.letters || ""
    };
    st.history.push(hist);
    if (st.history.length > 120) st.history = st.history.slice(-120);
    st.session = null;
    global.Store.saveNow();
    return hist;
  }

  function abort() {
    global.Store.state.session = null;
    global.Store.saveNow();
  }

  function progress() {
    var s = global.Store.state.session;
    if (!s) return { done: 0, total: 0, pct: 0 };
    var answeredFirst = s.answers.filter(function (a) { return !a.repeat; }).length;
    var total = s.planned || 1;
    return {
      done: answeredFirst,
      total: s.planned,
      pct: Math.min(100, Math.round(100 * answeredFirst / total))
    };
  }

  function remaining() {
    var s = global.Store.state.session;
    return s && s.queue ? s.queue.length : 0;
  }

  function mistakesOfSession() {
    var s = global.Store.state.session;
    if (!s) return [];
    var seen = {}, res = [];
    s.answers.forEach(function (a) {
      if (a.ok || seen[a.fid]) return;
      seen[a.fid] = true;
      res.push(a);
    });
    return res;
  }

  global.Quiz = {
    formsIndex: formsIndex,
    pool: pool,
    create: create,
    current: current,
    answer: answer,
    next: next,
    finish: finish,
    abort: abort,
    progress: progress,
    remaining: remaining,
    lettersLabel: lettersLabel,
    configLabel: configLabel,
    topicTitle: topicTitle,
    mistakesOfSession: mistakesOfSession,
    ALPHABET: ALPHABET
  };
})(window);