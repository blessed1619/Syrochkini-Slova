/* Движок тренировки ударений: выбор ударной гласной, очередь, повтор ошибок. */
(function (global) {
  "use strict";

  var VOWELS = "аеёиоуыэюя";
  var SECTION_ORDER = ["noun", "adj", "verb", "part", "ger", "adv"];
  var SECTION_TITLE = {
    noun: "Существительные",
    adj: "Прилагательные",
    verb: "Глаголы",
    part: "Причастия",
    ger: "Деепричастия",
    adv: "Наречия"
  };

  var cache = null;

  function db() { return global.ACCENTS_DB; }

  function accState() { return global.Store.state.accents; }

  function isVowel(ch) {
    return VOWELS.indexOf(ch) !== -1;
  }

  function vowelPositions(form) {
    var out = [];
    for (var i = 0; i < form.length; i++) {
      if (isVowel(form.charAt(i))) out.push(i);
    }
    return out;
  }

  function index() {
    if (cache) return cache;
    var list = [];
    var d = db();
    if (!d || !Array.isArray(d.entries)) return list;
    d.entries.forEach(function (e) {
      if (!e || !Array.isArray(e.forms)) return;
      e.forms.forEach(function (f) {
        list.push({
          fid: f.form + "#" + f.stress,
          entryId: e.id,
          form: f.form,
          stress: f.stress,
          note: f.note || "",
          hint: f.hint || "",
          section: e.section,
          entry: e
        });
      });
    });
    cache = list;
    return list;
  }

  function byId() {
    var map = {};
    index().forEach(function (x) { map[x.fid] = x; });
    return map;
  }

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function settings() { return accState().settings; }

  function pool() {
    var s = settings();
    var prog = accState().progress;
    return index().filter(function (x) {
      if (s.onlyMistakes && !(prog[x.fid] && prog[x.fid].wrong > 0)) return false;
      return true;
    });
  }

  function makeItem(fid, extra) {
    var src = byId()[fid];
    if (!src) return null;
    return {
      fid: src.fid,
      entryId: src.entryId,
      form: src.form,
      stress: src.stress,
      note: src.note,
      hint: src.hint,
      section: src.section,
      attempt: extra || 0,
      repeat: (extra || 0) > 0
    };
  }

  function create(count, opts) {
    opts = opts || {};
    var s = settings();
    var list;
    if (opts.fids && opts.fids.length) {
      var map = byId();
      list = opts.fids.map(function (fid) { return map[fid]; }).filter(Boolean);
    } else {
      list = pool();
    }
    if (!list.length) return null;

    var take = opts.fids && opts.fids.length
      ? list.length
      : Math.max(1, Math.min(count || s.count, list.length));

    if (opts.fids && opts.fids.length) {
      if (s.shuffle) shuffle(list);
    } else if (s.srs) {
      var due = [], later = [];
      list.forEach(function (x) {
        var r = accState().progress[x.fid];
        if (global.SRS.isDue(r)) due.push(x); else later.push(x);
      });
      due.sort(function (a, b) {
        return (accState().progress[a.fid].due || 0) - (accState().progress[b.fid].due || 0);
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
      id: "a" + Date.now().toString(36),
      startedAt: Date.now(),
      planned: queue.length,
      done: 0,
      queue: queue,
      answers: [],
      answered: false,
      config: {
        count: take,
        mode: "accent",
        srs: s.srs,
        shuffle: s.shuffle
      }
    };
  }

  function current() {
    var s = accState().session;
    if (!s || !s.queue || !s.queue.length) return null;
    return s.queue[0];
  }

  function answer(pos) {
    var s = accState().session;
    var it = current();
    if (!s || !it || s.answered) return null;
    if (typeof pos !== "number" || vowelPositions(it.form).indexOf(pos) === -1) return null;

    var ok = pos === it.stress;
    var st = accState();
    if (!st.progress[it.fid]) st.progress[it.fid] = global.SRS.newRecord();
    global.SRS.grade(st.progress[it.fid], ok);
    st.totals.answers++;
    if (ok) st.totals.correct++;

    if (!Array.isArray(s.answers)) s.answers = [];
    s.answers.push({
      fid: it.fid,
      form: it.form,
      stress: it.stress,
      given: pos,
      ok: ok,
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
    global.Store.touch();
    return { ok: ok, item: it, given: pos };
  }

  function next() {
    var s = accState().session;
    if (!s || !s.answered) return false;
    s.queue.shift();
    s.done++;
    s.answered = false;
    global.Store.touch();
    return s.queue.length > 0;
  }

  function finish() {
    var st = accState();
    var s = st.session;
    if (!s) return null;
    var answers = Array.isArray(s.answers) ? s.answers : [];
    var first = answers.filter(function (a) { return !a.repeat; });
    var planned = s.planned || first.length;
    var correct = first.filter(function (a) { return a.ok; }).length;
    var hist = {
      id: s.id,
      at: Date.now(),
      total: planned,
      correct: correct,
      wrong: Math.max(0, planned - correct),
      seconds: Math.round((Date.now() - s.startedAt) / 1000),
      mode: "accent"
    };
    st.history.push(hist);
    if (st.history.length > 120) st.history = st.history.slice(-120);
    st.session = null;
    global.Store.saveNow();
    return hist;
  }

  function abort() {
    accState().session = null;
    global.Store.saveNow();
  }

  function progress() {
    var s = accState().session;
    if (!s) return { done: 0, total: 0, pct: 0 };
    var answers = Array.isArray(s.answers) ? s.answers : [];
    var answeredFirst = answers.filter(function (a) { return !a.repeat; }).length;
    var total = s.planned || 1;
    return {
      done: answeredFirst,
      total: s.planned,
      pct: Math.min(100, Math.round(100 * answeredFirst / total))
    };
  }

  function remaining() {
    var s = accState().session;
    return s && s.queue ? s.queue.length : 0;
  }

  function mistakesOfSession() {
    var s = accState().session;
    if (!s) return [];
    var answers = Array.isArray(s.answers) ? s.answers : [];
    var seen = {}, res = [];
    answers.forEach(function (a) {
      if (a.ok || seen[a.fid]) return;
      seen[a.fid] = true;
      res.push(a);
    });
    return res;
  }

  function stressed(form, stress) {
    if (typeof stress !== "number" || stress < 0 || stress >= form.length) return form;
    return form.slice(0, stress) + form.charAt(stress).toUpperCase() + form.slice(stress + 1);
  }

  function overall() {
    var list = index();
    var prog = accState().progress;
    var mastered = 0, learning = 0, due = 0, tried = 0, errors = 0;
    list.forEach(function (x) {
      var r = prog[x.fid];
      if (!r || !r.attempts) return;
      tried++;
      errors += r.wrong || 0;
      if (global.SRS.isMastered(r)) mastered++;
      else learning++;
      if (global.SRS.isDue(r)) due++;
    });
    var t = accState().totals;
    return {
      total: list.length,
      mastered: mastered,
      learning: learning,
      fresh: list.length - tried,
      due: due,
      errors: errors,
      answers: t.answers,
      correct: t.correct,
      accuracy: t.answers ? Math.round(100 * t.correct / t.answers) : 0
    };
  }

  function problemWords(limit) {
    var prog = accState().progress;
    var res = [];
    index().forEach(function (x) {
      var r = prog[x.fid];
      if (!r || !r.wrong) return;
      res.push({
        fid: x.fid,
        form: x.form,
        stress: x.stress,
        note: x.note,
        hint: x.hint,
        section: x.section,
        rec: r
      });
    });
    res.sort(function (a, b) {
      if (b.rec.wrong !== a.rec.wrong) return b.rec.wrong - a.rec.wrong;
      return (a.rec.last || 0) - (b.rec.last || 0);
    });
    return limit ? res.slice(0, limit) : res;
  }

  function sectionStats() {
    var map = {};
    SECTION_ORDER.forEach(function (id) {
      map[id] = { id: id, title: SECTION_TITLE[id], total: 0, mastered: 0, errors: 0 };
    });
    var prog = accState().progress;
    index().forEach(function (x) {
      var row = map[x.section];
      if (!row) return;
      row.total++;
      var r = prog[x.fid];
      if (r && r.attempts) {
        row.errors += r.wrong || 0;
        if (global.SRS.isMastered(r)) row.mastered++;
      }
    });
    return SECTION_ORDER.map(function (id) { return map[id]; });
  }

  global.Accents = {
    VOWELS: VOWELS,
    SECTION_TITLE: SECTION_TITLE,
    index: index,
    byId: byId,
    isVowel: isVowel,
    vowelPositions: vowelPositions,
    pool: pool,
    create: create,
    current: current,
    answer: answer,
    next: next,
    finish: finish,
    abort: abort,
    progress: progress,
    remaining: remaining,
    mistakesOfSession: mistakesOfSession,
    stressed: stressed,
    overall: overall,
    problemWords: problemWords,
    sectionStats: sectionStats,
    settings: settings
  };
})(window);
