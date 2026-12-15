/* Сырочкины слова — интерфейс и маршрутизация. */
(function () {
  "use strict";

  var S = null;
  var main = document.getElementById("main");
  var lastResult = null;
  var wordsQuery = "";
  var wordsLetter = "";
  var wordsStatus = "";
  var wordsTopic = "";
  var wordsReveal = true;
  var statsScope = "all";
  var swReg = null;
  var swReloading = false;
  var hadSWController = false;
  var installPrompt = null;
  var lastSWCheck = 0;
  var persisted = null;

  var LETTER_NAMES = {};

  function db() { return window.SLOVA_DB; }
  function esc(s) { return UI.esc(s); }
  function go(hash) {
    if (location.hash === hash) route();
    else location.hash = hash;
  }

  /* ---------- Инициализация ---------- */
  function init() {
    fillTabIcons();
    registerSW();
    setupInstall();
    Store.init();
    Store.ready.then(function (res) {
      S = Store.state;
      if (res && res.mode === "memory") {
        UI.toast("Браузер не разрешил сохранить прогресс. Загляни в «Настройки» и скачай резервную копию.", "err");
      }
      Store.persist().then(function (ok) {
        persisted = ok;
        if (currentRoute() === "settings") renderSettings();
      });
      window.addEventListener("hashchange", route);
      document.addEventListener("themechange", function () {
        if (currentRoute() === "settings") renderSettings();
      });
      window.addEventListener("pagehide", function () { Store.flush(); });
      document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "hidden") Store.flush();
        else if (swReg) checkForUpdate(swReg, false);
      });
      document.addEventListener("keydown", onKey);
      document.addEventListener("click", onClick);
      main.addEventListener("input", onInput);
      main.addEventListener("change", onChange);
      route();
    });
  }

  /* ---------- PWA: service worker и обновления ---------- */
  function registerSW() {
    if (!("serviceWorker" in navigator)) return;
    if (!/^https?:$/.test(location.protocol)) return; /* на file:// service worker недоступен */

    hadSWController = !!navigator.serviceWorker.controller;

    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (!hadSWController) {
        hadSWController = true;
        return; /* первая установка: страницу не перезагружаем */
      }
      if (swReloading) return;
      swReloading = true;
      window.location.reload();
    });

    try {
      navigator.serviceWorker.register("sw.js").then(function (reg) {
        swReg = reg;
        if (reg.waiting && navigator.serviceWorker.controller) {
          showUpdateBar(reg);
        }
        reg.addEventListener("updatefound", function () {
          var fresh = reg.installing;
          if (!fresh) return;
          fresh.addEventListener("statechange", function () {
            if (fresh.state === "installed" && navigator.serviceWorker.controller) {
              showUpdateBar(reg);
            }
          });
        });
        checkForUpdate(reg, true);
      }).catch(function () { /* офлайн-режим не критичен для работы */ });
    } catch (e) { /* игнорируем */ }
  }

  function checkForUpdate(reg, force) {
    if (!reg) return;
    var now = Date.now();
    if (!force && now - lastSWCheck < 3600000) return;
    lastSWCheck = now;
    try {
      reg.update().catch(function () {});
    } catch (e) { /* игнорируем */ }
  }

  function showUpdateBar(reg) {
    if (document.getElementById("update-bar")) return;
    var bar = document.createElement("div");
    bar.id = "update-bar";
    bar.className = "update-bar";
    bar.setAttribute("role", "status");
    bar.innerHTML =
      '<div class="update-text"><b>Есть новая версия</b><span>Прогресс и настройки останутся на месте.</span></div>' +
      '<button class="btn btn-primary btn-update" type="button" data-act="update-app">Обновить</button>' +
      '<button class="update-close" type="button" data-act="update-dismiss" aria-label="Напомнить позже">' + UI.icon("x") + "</button>";
    document.body.appendChild(bar);
  }

  function setupInstall() {
    window.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault();
      installPrompt = e;
      if (currentRoute() === "settings") renderSettings();
    });
    window.addEventListener("appinstalled", function () {
      installPrompt = null;
      UI.toast("Ура! Приложение установлено на главный экран", "ok");
      if (currentRoute() === "settings") renderSettings();
    });
  }

  function isStandalone() {
    return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      window.navigator.standalone === true;
  }

  function isIOS() {
    var ua = navigator.userAgent || "";
    return /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function fillTabIcons() {
    var map = { home: "home", words: "book", stats: "chart", settings: "settings", mistakes: "alert", accents: "spark" };
    document.querySelectorAll(".tabbar a").forEach(function (a) {
      var k = a.getAttribute("data-nav");
      var ico = a.querySelector(".tab-ico");
      if (ico && map[k]) ico.innerHTML = UI.icon(map[k]);
    });
  }

  /* ---------- Маршрутизация ---------- */
  var ROUTES = {
    "": "home",
    "#/": "home",
    "#/quiz": "quiz",
    "#/result": "result",
    "#/stats": "stats",
    "#/words": "words",
    "#/mistakes": "mistakes",
    "#/settings": "settings",
    "#/accents": "accents",
    "#/accents/quiz": "accents-quiz",
    "#/accents/result": "accents-result",
    "#/accents/stats": "accents-stats",
    "#/accents/words": "accents-words",
    "#/accents/settings": "accents-settings",
    "#/accents/mistakes": "accents-mistakes"
  };

  function currentRoute() {
    return ROUTES[location.hash] || "home";
  }

  function route() {
    S = Store.state;
    var name = currentRoute();
    var accent = name.indexOf("accents") === 0;
    if (S.session && (!S.session.queue || !S.session.queue.length)) {
      S.session = null;
      Store.saveNow();
    }
    if (name === "quiz" && !(S.session && S.session.queue.length)) {
      location.hash = "#/";
      return;
    }
    if (name === "result" && !lastResult) {
      location.hash = "#/";
      return;
    }
    if (name === "accents-quiz" && !(S.accents && S.accents.session && S.accents.session.queue.length)) {
      location.hash = "#/accents";
      return;
    }
    if (name === "accents-result" && !AccentsUI.hasResult()) {
      location.hash = "#/accents";
      return;
    }
    document.body.classList.toggle("quiz-mode", name === "quiz" || name === "accents-quiz");
    var navName = accent ? "accents" : name;
    document.querySelectorAll("[data-nav]").forEach(function (a) {
      a.classList.toggle("active", a.getAttribute("data-nav") === navName);
    });

    if (accent) AccentsUI.render(name);
    else if (name === "home") renderHome();
    else if (name === "quiz") renderQuiz();
    else if (name === "result") renderResult();
    else if (name === "stats") renderStats();
    else if (name === "words") renderWords();
    else if (name === "mistakes") renderMistakes();
    else if (name === "settings") renderSettings();

    UI.scrollTop();
  }

  /* ---------- Общие данные ---------- */
  function allForms() { return Quiz.formsIndex(); }

  function formById(fid) {
    var arr = allForms();
    for (var i = 0; i < arr.length; i++) if (arr[i].fid === fid) return arr[i];
    return null;
  }

  function progressOf(fid) { return S.progress[fid] || null; }

  function overall() {
    var total = db().meta.form_count;
    var prog = S.progress;
    var mastered = 0, learning = 0, due = 0, tried = 0;
    Object.keys(prog).forEach(function (fid) {
      var r = prog[fid];
      if (!r.attempts) return;
      tried++;
      if (SRS.isMastered(r)) mastered++;
      else learning++;
      if (SRS.isDue(r)) due++;
    });
    return {
      total: total,
      mastered: mastered,
      learning: learning,
      fresh: total - tried,
      due: due,
      accuracy: S.totals.answers ? Math.round(100 * S.totals.correct / S.totals.answers) : 0
    };
  }

  function greeting() {
    var h = new Date().getHours();
    if (h >= 5 && h < 12) return "Доброе утро";
    if (h >= 12 && h < 18) return "Добрый день";
    if (h >= 18 && h < 23) return "Добрый вечер";
    return "Доброй ночи";
  }

  function ruDate(d) {
    try {
      return d.toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" });
    } catch (e) {
      return UI.fmtDate(d.getTime());
    }
  }

  function ringSVG(pct, cls) {
    var C = 2 * Math.PI * 70;
    var off = C * (1 - Math.max(0, Math.min(1, pct / 100)));
    return '<svg class="ring ' + (cls || "") + '" viewBox="0 0 168 168" aria-hidden="true">' +
      '<circle class="track" cx="84" cy="84" r="70" fill="none" stroke-width="11"/>' +
      '<circle class="fill" cx="84" cy="84" r="70" fill="none" stroke-width="11" ' +
      'stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/></svg>';
  }

  function topicTitle(id) {
    var d = db();
    if (!d || !d.meta || !Array.isArray(d.meta.topics)) return "";
    for (var i = 0; i < d.meta.topics.length; i++) {
      if (d.meta.topics[i].id === id) return d.meta.topics[i].title;
    }
    return "";
  }

  function sourceName(id) {
    var list = (db() && db().meta && db().meta.sources) || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].title;
    return id;
  }

  function shortSource(id) {
    if (id === "sr") return "«Школа России»";
    if (id === "persp") return "«Перспектива»";
    if (id === "21vek") return "«Начальная школа XXI века»";
    return id;
  }

  function starsList(st) {
    var acc = (window.Accents && window.ACCENTS_DB) ? Accents.overall() : { mastered: 0 };
    return [
      { id: "first", icon: "star", title: "Первый шаг", hint: "Заверши первую тренировку", on: S.history.length >= 1 },
      { id: "five", icon: "star", title: "Пять тренировок", hint: "Позанимайся пять раз", on: S.history.length >= 5 },
      { id: "words25", icon: "book", title: "25 слов", hint: "Выучи 25 словарных слов", on: st.mastered >= 25 },
      { id: "acc10", icon: "spark", title: "10 ударений", hint: "Выучи 10 слов с ударением", on: acc.mastered >= 10 }
    ];
  }

  function starsHtml(st) {
    var list = starsList(st);
    var got = list.filter(function (x) { return x.on; }).length;
    return '<div class="section-head"><h2>Мои звёздочки</h2><span class="small muted">' + got + " из " + list.length + "</span></div>" +
      '<div class="stars-row">' + list.map(function (x) {
        return '<div class="star-card' + (x.on ? " on" : "") + '">' +
          '<div class="star-ico">' + UI.icon(x.icon) + "</div>" +
          "<b>" + esc(x.title) + "</b><span>" + esc(x.hint) + "</span>" +
        "</div>";
      }).join("") + "</div>";
  }

  /* ---------- Главная ---------- */
  function renderHome() {
    var st = overall();
    var pct = st.total ? Math.round(100 * st.mastered / st.total) : 0;
    var session = S.session;
    var hist = S.history.slice(-4).reverse();

    var resumeHtml = "";
    if (session && session.queue.length) {
      var pr = Quiz.progress();
      resumeHtml = '<div class="resume">' +
        '<div class="qi">' + UI.icon("play") + "</div>" +
        '<div style="flex:1"><b>Тренировка ждёт!</b><div class="small muted">' + pr.done + " из " + pr.total + " слов · " + esc(session.config.letters || "") + "</div></div>" +
        '<button class="btn btn-soft" data-act="continue">Продолжить</button>' +
      "</div>";
    }

    var lastHtml = "";
    if (hist.length) {
      lastHtml = '<div class="section-head"><h2>Последние тренировки</h2><a class="small muted" href="#/stats">Все успехи</a></div>' +
        '<div class="history">' + hist.map(histRow).join("") + "</div>";
    }

    var accentCount = (window.ACCENTS_DB && window.ACCENTS_DB.meta && typeof window.ACCENTS_DB.meta.form_count === "number")
      ? window.ACCENTS_DB.meta.form_count : 0;
    var accentPromo = '<section class="card accent-promo">' +
      '<div class="accent-promo-text">' +
        '<div class="eyebrow">Второй тренажёр</div>' +
        '<h2>Где поставить ударение?</h2>' +
        '<p class="lead">' + accentCount + ' слов и форм. Нажми на ударную гласную — если ошибочно, я подскажу и помогу запомнить.</p>' +
      '</div>' +
      '<a class="btn btn-primary" href="#/accents">К ударениям</a>' +
    '</section>';

    var frogLine;
    if (st.mastered >= st.total && st.total > 0) frogLine = "Вот это да! Все слова из словарика выучены. Я тобой горжусь!";
    else if (st.due) frogLine = "Пора повторить " + st.due + " " + UI.plural(st.due, ["слово", "слова", "слов"]) + ". Начнём?";
    else if (st.mastered) frogLine = "Ты уже выучила " + st.mastered + " " + UI.plural(st.mastered, ["слово", "слова", "слов"]) + ". Продолжим?";
    else frogLine = "Я лягушка Сырочка. Давай учить слова вместе — по одной букве за раз!";
    var frogMood = (st.mastered >= st.total && st.total > 0) ? "cheer" : (st.due ? "wave" : "happy");

    var startLabel = session && session.queue.length ? "Начать новую тренировку" : "Начать тренировку";

    main.innerHTML =
      '<div class="screen home">' +
        '<div class="home-head home-greeting">' +
          '<div class="date">' + esc(ruDate(new Date())) + "</div>" +
          '<div class="greeting-row">' +
            '<div class="greeting-text">' +
              "<h1>" + greeting() + "!</h1>" +
              '<p class="lead">' + esc(frogLine) + "</p>" +
            "</div>" +
            UI.frog(frogMood, "home-frog") +
          "</div>" +
        "</div>" +

        '<section class="card hero">' +
          '<div class="hero-text">' +
            '<div class="eyebrow">Мой прогресс</div>' +
            '<h2>' + st.mastered + " из " + st.total + " " + UI.plural(st.total, ["слова", "слов", "слов"]) + " выучено</h2>" +
            '<p class="lead">' + (st.due ? "Пора повторить: " + st.due + ". " : "") + "Правильных ответов — " + st.accuracy + "%." + "</p>" +
            '<div class="bar hero-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></div>' +
            '<div class="hero-actions">' +
              '<button class="btn btn-primary btn-big" data-act="start">' + UI.icon("play") + startLabel + "</button>" +
              '<a class="btn btn-ghost" href="#/settings">Настроить</a>' +
            "</div>" +
          "</div>" +
          '<div class="ring-wrap">' + ringSVG(pct) +
            '<div class="ring-label"><div class="big">' + pct + '%</div><div class="cap">выучено</div></div>' +
          "</div>" +
        "</section>" +

        accentPromo +
        resumeHtml +
        starsHtml(st) +

        '<div class="tiles">' +
          '<div class="tile"><div class="k">' + st.total + '</div><div class="t">слов и форм в словарике</div></div>' +
          '<div class="tile"><div class="k">' + st.due + '</div><div class="t">пора повторить</div></div>' +
          '<div class="tile"><div class="k">' + st.accuracy + '%</div><div class="t">правильных ответов</div></div>' +
        "</div>" +

        '<div class="quick">' +
          '<a href="#/words"><div class="qi">' + UI.icon("book") + '</div><b>Словарик</b><span class="muted">' + st.total + " " + UI.plural(st.total, ["слово", "слова", "слов"]) + " с подсказками</span></a>" +
          '<a href="#/stats"><div class="qi">' + UI.icon("chart") + '</div><b>Мои успехи</b><span class="muted">по буквам и темам</span></a>' +
          '<a href="#/mistakes"><div class="qi">' + UI.icon("alert") + '</div><b>Повторить</b><span class="muted">' + Object.keys(S.progress).filter(function (f) { return S.progress[f].wrong > 0; }).length + " " + UI.plural(Object.keys(S.progress).filter(function (f) { return S.progress[f].wrong > 0; }).length, ["трудное слово", "трудных слова", "трудных слов"]) + "</span></a>" +
          '<a href="#/settings"><div class="qi">' + UI.icon("settings") + '</div><b>Настройки</b><span class="muted">' + S.settings.count + " слов за раз</span></a>" +
        "</div>" +

        lastHtml +
      "</div>";
  }

  function histRow(h) {
    var pct = h.total ? Math.round(100 * h.correct / h.total) : 0;
    return '<div class="hist-row">' +
      '<div class="d">' + esc(UI.fmtDateTime(h.at)) + "</div>" +
      '<div class="res">' + h.correct + " / " + h.total + "</div>" +
      '<div class="pct">' + pct + "% · " + esc(h.letters || "") + "</div>" +
    "</div>";
  }

  /* ---------- Квиз ---------- */
  function wordMarkup(form, index, state) {
    var out = "";
    for (var i = 0; i < form.length; i++) {
      var ch = form.charAt(i);
      if (i === index) {
        if (state === "filled" || state === "bad") {
          out += '<span class="ch mark' + (state === "bad" ? " bad" : "") + '">' + esc(ch) + "</span>";
        } else {
          out += '<span class="gap">' + esc(ch) + "</span>";
        }
      } else if (ch === " ") {
        out += '<span class="ch">&nbsp;</span>';
      } else {
        out += '<span class="ch">' + esc(ch) + "</span>";
      }
    }
    return out;
  }

  function renderQuiz() {
    var session = S.session;
    var it = Quiz.current();
    if (!session || !it) { go("#/"); return; }
    var pr = Quiz.progress();
    var answered = !!session.answered;
    var last = answered ? session.answers[session.answers.length - 1] : null;
    var ok = last && last.ok;
    var entry = it.entryId ? db().entries.filter(function (e) { return e.id === it.entryId; })[0] : null;

    var context = "";
    if (entry && entry.meaning) {
      context = '<div class="quiz-context">' + esc(entry.meaning) + "</div>";
    } else {
      context = '<div class="quiz-context plain">слово из словарика</div>';
    }

    var wordSize = it.form.length > 16 ? " xlong" : it.form.length > 12 ? " long" : "";
    var wordState = answered ? (ok ? "filled" : "bad") : "empty";
    var hint = answered ? "" : (S.settings.answerMode === "input" ? "Впиши пропущенную букву" : "Выбери пропущенную букву");

    var body = "";
    if (!answered) {
      if (S.settings.answerMode === "input") {
        var coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
        var im = coarse && S.settings.showKeyboard ? "none" : "text";
        body = '<div class="answer-input-row">' +
            '<input class="answer-input" id="answer" type="text" inputmode="' + im + '" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="1" aria-label="Пропущенная буква" value="">' +
            '<button class="btn btn-primary" data-act="submit-answer" type="button">Проверить</button>' +
          "</div>" +
          (S.settings.showKeyboard ? keyboardHTML() : "");
      } else {
        body = '<div class="options">' + it.options.map(function (l, i) {
          return '<button class="opt" data-act="choose" data-letter="' + esc(l) + '" type="button" aria-label="Буква ' + esc(l) + '">' +
            '<span class="key">' + (i + 1) + "</span>" + esc(l) + "</button>";
        }).join("") + "</div>";
      }
    } else if (S.settings.answerMode === "input") {
      body = "";
    } else {
      body = '<div class="options">' + it.options.map(function (l) {
        var cls = "opt";
        if (l === it.letter) cls += " correct";
        else if (last && l === last.given && !ok) cls += " wrong";
        else cls += " dim";
        return '<button class="' + cls + '" disabled type="button">' + esc(l) + "</button>";
      }).join("") + "</div>";
    }

    var dc = Ortho.doubles(it.form);
    var note = "";
    if (dc.length) note = " · удвоенная согласная: " + dc.join(", ");

    var feedback = "";
    if (answered) {
      var extraNote = "";
      if (entry && entry.note) extraNote += '<div class="feedback-note">' + esc(entry.note) + "</div>";
      if (entry && entry.example) extraNote += '<div class="feedback-example">Например: ' + esc(entry.example) + "</div>";
      feedback = '<div class="feedback ' + (ok ? "ok" : "bad") + '">' +
        '<div class="fico frog-wrap">' + UI.frog(ok ? "happy" : "support", "feedback-frog") + "</div>" +
        '<div class="feedback-text">' +
          "<b>" + (ok ? "Верно! Здорово!" : "Почти получилось!") + "</b>" +
          "<p>" + (ok
            ? "Так и пишется." + (last && last.yo ? " Здесь пишется буква ё." : "")
            : "Правильная буква — «" + esc(it.letter) + "». Запомни, как пишется всё слово.") + "</p>" +
          '<div class="word-note">' + wordMarkup(it.form, it.gapIndex, "filled") +
            '<span class="pattern-chip">' + esc(it.pattern) + note + "</span></div>" +
          extraNote +
        "</div>" +
      "</div>";
    }

    main.innerHTML =
      '<div class="screen quiz-shell">' +
        '<div class="quiz-top">' +
          '<button class="icon-btn" data-act="exit-quiz" type="button" aria-label="Выйти из тренировки">' + UI.icon("x") + "</button>" +
          '<div class="quiz-count">' + Math.min(pr.done + (answered ? 0 : 1), pr.total) + " / " + pr.total + "</div>" +
          '<div class="quiz-progress"><div class="bar"><i style="width:' + pr.pct + '%"></i></div></div>' +
          (it.repeat ? '<span class="badge accent">повтор</span>' : "") +
        "</div>" +

        '<div class="card quiz-card">' +
          context +
          '<div class="word' + wordSize + (answered ? " filled" : "") + '">' + wordMarkup(it.form, it.gapIndex, wordState) + "</div>" +
          '<p class="quiz-hint">' + esc(hint) + "</p>" +
          body +
          feedback +
          (answered ? '<div class="quiz-actions"><button class="btn btn-primary" data-act="next" type="button">Дальше' + UI.icon("arrow") + "</button></div>" : "") +
        "</div>" +
      "</div>";

    if (!answered && S.settings.answerMode === "input") {
      var inp = document.getElementById("answer");
      if (inp) {
        inp.focus();
        inp.addEventListener("keydown", function (e) {
          if (e.key === "Enter") {
            e.preventDefault();
            submitAnswer();
          }
        });
      }
    }
  }

  function keyboardHTML() {
    var layout = S && S.settings && S.settings.keyboardLayout === "ytsuken" ? "ytsuken" : "alphabet";
    var rows = window.Keyboard
      ? Keyboard.rows(layout)
      : [String(Quiz.ALPHABET || "").split("")];
    function key(l) {
      return '<button type="button" data-act="key" data-letter="' + l + '">' + l + "</button>";
    }
    if (layout === "ytsuken") {
      return '<div class="keyboard keyboard-ytsuken" role="group" aria-label="Экранная клавиатура">' +
        rows.map(function (row) {
          return '<div class="keyboard-row">' + row.map(key).join("") + "</div>";
        }).join("") + "</div>";
    }
    var flat = [];
    rows.forEach(function (row) { flat = flat.concat(row); });
    return '<div class="keyboard keyboard-alphabet" role="group" aria-label="Экранная клавиатура">' +
      flat.map(key).join("") + "</div>";
  }

  function submitAnswer() {
    var inp = document.getElementById("answer");
    if (!inp) return;
    var val = inp.value.trim();
    if (!val) {
      inp.classList.add("shake");
      setTimeout(function () { inp.classList.remove("shake"); }, 340);
      return;
    }
    doAnswer(val);
  }

  function doAnswer(given) {
    var res = Quiz.answer(given);
    if (!res) return;
    renderQuiz();
  }

  function nextQuestion() {
    var more = Quiz.next();
    if (more) {
      route();
      renderQuiz();
    } else {
      finishQuiz();
    }
  }

  function finishQuiz() {
    var session = S.session;
    var mistakes = Quiz.mistakesOfSession();
    var answers = session ? session.answers.slice() : [];
    var planned = session ? session.planned : 0;
    var hist = Quiz.finish();
    lastResult = { hist: hist, mistakes: mistakes, answers: answers, planned: planned };
    go("#/result");
  }

  /* ---------- Результат ---------- */
  function renderResult() {
    if (!lastResult) { go("#/"); return; }
    var h = lastResult.hist;
    var pct = h.total ? Math.round(100 * h.correct / h.total) : 0;
    var unique = {};
    var wrong = [];
    lastResult.answers.forEach(function (a) {
      if (a.repeat) return;
      if (!a.ok && !unique[a.fid]) {
        unique[a.fid] = true;
        wrong.push(a);
      }
    });

    var wrongHtml = "";
    if (wrong.length) {
      wrongHtml = '<div class="section-head" style="margin-top:26px"><h2>Давай повторим эти слова</h2><span class="small muted">' + wrong.length + "</span></div>" +
        '<div class="result-list">' + wrong.map(function (w) {
          return '<div class="result-row">' +
            '<span class="w">' + wordMarkup(w.form, typeof w.gapIndex === "number" ? w.gapIndex : w.form.indexOf(w.letter), "filled") + "</span>" +
            '<span class="badge warn" style="margin-left:auto">повторить</span>' +
            "</div>";
        }).join("") + "</div>";
    }

    var praise, mood;
    if (pct >= 90) { praise = "Вот это да! Ты настоящий знаток слов!"; mood = "cheer"; }
    else if (pct >= 70) { praise = "Здорово! Ещё чуть-чуть — и все слова будут твоими."; mood = "happy"; }
    else if (pct >= 50) { praise = "Хорошая работа! Трудные слова мы ещё повторим — и они запомнятся."; mood = "happy"; }
    else { praise = "Ничего страшного! Сейчас потренируем слова, которые не получились, и всё получится."; mood = "support"; }

    main.innerHTML =
      '<div class="screen quiz-shell">' +
        '<div class="card pad result-card" style="margin-top:10px">' +
          '<div class="result-head">' +
            '<div class="score-wrap">' + ringSVG(pct, "score-ring") + '<div class="score-label">' + pct + "%</div></div>" +
            '<div class="result-text">' +
              '<div class="result-frog-row">' + UI.frog(mood, "result-frog") +
                "<div>" +
                  '<div class="eyebrow">Мой результат</div>' +
                  '<h1 style="margin-top:6px">' + h.correct + " из " + h.total + " правильно</h1>" +
                "</div>" +
              "</div>" +
              '<p class="lead">' + praise + "</p>" +
              '<div class="row wrap small muted" style="margin-top:10px">' +
                "<span>" + pct + "% правильных ответов</span><span>·</span><span>" + esc(UI.fmtDuration(h.seconds)) + "</span>" +
                (lastResult.answers.filter(function (a) { return a.repeat; }).length ? "<span>·</span><span>повторений: " + lastResult.answers.filter(function (a) { return a.repeat; }).length + "</span>" : "") +
              "</div>" +
              '<div class="result-actions">' +
                '<button class="btn btn-primary" data-act="new-session">Ещё тренировка</button>' +
                (wrong.length ? '<button class="btn btn-soft" data-act="retry-mistakes">Повторить эти слова</button>' : "") +
                '<button class="btn btn-ghost" data-act="home">На главную</button>' +
              "</div>" +
            "</div>" +
          "</div>" +
        "</div>" +
        wrongHtml +
      "</div>";
  }

  /* ---------- Статистика ---------- */
  function answerStatsHtml() {
    var scope = statsScope === "words" || statsScope === "accents" ? statsScope : "all";
    var v = Stats.view(S, scope);
    var barLabel = "Верных ответов " + v.correctPct + "%, с ошибкой " + v.wrongPct + "%";
    var scopes = [
      { k: "all", t: "Всё вместе", s: "Всё" },
      { k: "words", t: "Словарик", s: "Слова" },
      { k: "accents", t: "Ударения", s: "Удар." }
    ];
    return '<div class="section-head"><h2>Мои ответы</h2><span class="small muted">за всё время</span></div>' +
      '<div class="card pad answer-card">' +
        '<div class="segmented stats-scope" role="tablist" aria-label="Раздел статистики">' +
          scopes.map(function (sc) {
            return '<button role="tab" aria-label="' + sc.t + '" aria-selected="' + (scope === sc.k ? "true" : "false") + '" data-act="stats-scope" data-scope="' + sc.k + '" class="' + (scope === sc.k ? "active" : "") + '">' +
              '<span class="scope-long">' + sc.t + '</span><span class="scope-short">' + sc.s + "</span></button>";
          }).join("") +
        "</div>" +
        '<div class="answer-head">' +
          '<div><div class="answer-total">' + v.answers + '</div><div class="small muted">ответов · ' + esc(Stats.label(scope)) + "</div></div>" +
          '<div class="answer-acc"><div class="answer-pct">' + v.correctPct + '%</div><div class="small muted">верных</div></div>' +
        "</div>" +
        '<div class="answer-bar" role="img" aria-label="' + esc(barLabel) + '">' +
          (v.correct ? '<i class="ok" style="width:' + v.correctPct + '%"></i>' : "") +
          (v.wrong ? '<i class="bad" style="width:' + v.wrongPct + '%"></i>' : "") +
        "</div>" +
        '<div class="answer-legend">' +
          '<div class="item ok"><span class="dot"></span><span class="lbl">Верные</span><b class="n">' + v.correct + '</b><span class="pct">' + v.correctPct + "%</span></div>" +
          '<div class="item bad"><span class="dot"></span><span class="lbl">С ошибкой</span><b class="n">' + v.wrong + '</b><span class="pct">' + v.wrongPct + "%</span></div>" +
        "</div>" +
        '<div class="note">' + (v.answers ? "" : "Пока нет ответов. ") + "Здесь считаются все ответы, включая повторы. Если просто открыть вопрос или нажать на ответ ещё раз, он не прибавится.</div>" +
      "</div>";
  }

  function renderStats() {
    var st = overall();
    var letters = db().meta.letter_counts;
    var letterRows = Object.keys(letters).map(function (L) {
      var total = 0, mastered = 0;
      allForms().forEach(function (f) {
        if (f.initial !== L) return;
        total++;
        if (SRS.isMastered(S.progress[f.fid])) mastered++;
      });
      var pct = total ? Math.round(100 * mastered / total) : 0;
      return '<div class="letter-cell">' +
        '<div class="top"><span class="L">' + esc(L) + '</span><span class="n">' + mastered + "/" + total + "</span></div>" +
        '<div class="bar"><i style="width:' + pct + '%"></i></div>' +
      "</div>";
    }).join("");

    var hist = S.history.slice().reverse();
    var histHtml = hist.length
      ? '<div class="history">' + hist.map(histRow).join("") + "</div>"
      : '<div class="empty">Пока нет завершённых тренировок. Первая — совсем рядом!</div>';

    var mistakeCount = Object.keys(S.progress).filter(function (f) { return S.progress[f].wrong > 0; }).length;

    main.innerHTML =
      '<div class="screen">' +
        '<div class="home-head"><div class="date">Мои успехи</div><h1>Как идут дела</h1>' +
        '<p class="lead">Слово считается выученным, когда несколько раз подряд получилось ответить правильно с перерывами. Это не просто число правильных ответов, а настоящая память!</p></div>' +

        '<div class="kpis">' +
          '<div class="card kpi"><div class="k">' + st.total + '</div><div class="t">слов и форм в словарике</div><div class="sub">' + db().meta.entry_count + " словарных групп</div></div>" +
          '<div class="card kpi"><div class="k">' + st.mastered + '</div><div class="t">выучено</div><div class="sub">' + (st.total ? Math.round(100 * st.mastered / st.total) : 0) + "% от словарика</div></div>" +
          '<div class="card kpi"><div class="k">' + (st.total - st.mastered) + '</div><div class="t">ещё учить</div><div class="sub">' + st.learning + " уже начато, " + st.fresh + " новых</div></div>" +
          '<div class="card kpi"><div class="k">' + st.accuracy + '%</div><div class="t">правильных ответов</div><div class="sub">' + S.totals.correct + " из " + S.totals.answers + " ответов</div></div>" +
        "</div>" +

        '<div class="section-head"><h2>Выученные слова по буквам</h2><span class="small muted">выучено / всего</span></div>' +
        '<div class="card pad"><div class="letter-table">' + letterRows + "</div>" +
          '<div class="note">Слов с ошибками: ' + mistakeCount + ". Пора повторить: " + st.due + ".</div>" +
        "</div>" +

        answerStatsHtml() +

        '<div class="section-head"><h2>История занятий</h2><span class="small muted">' + S.history.length + " " + UI.plural(S.history.length, ["занятие", "занятия", "занятий"]) + "</span></div>" +
        histHtml +
      "</div>";
  }

  /* ---------- Список слов ---------- */
  function statusOfWord(fid) {
    var r = S.progress[fid];
    return SRS.statusOf(r);
  }

  function filteredWords() {
    var q = wordsQuery.trim().toLowerCase().replace(/ё/g, "е");
    return allForms().filter(function (f) {
      if (wordsLetter && f.initial !== wordsLetter) return false;
      if (wordsTopic && f.entry.topic !== wordsTopic) return false;
      if (wordsStatus && statusOfWord(f.fid) !== wordsStatus) return false;
      if (q) {
        var hay = (f.form + " " + f.entry.forms.join(" ") + " " + (f.entry.meaning || "") + " " + (f.entry.example || "")).toLowerCase().replace(/ё/g, "е");
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function renderWords() {
    var list = filteredWords();
    var letters = Object.keys(db().meta.letter_counts);
    var topics = db().meta.topics || [];
    var statuses = [
      { k: "", t: "Все" },
      { k: "new", t: "Новые" },
      { k: "learning", t: "Учу" },
      { k: "review", t: "Повторяю" },
      { k: "mastered", t: "Знаю!" }
    ];

    var rows = list.map(function (f) {
      var st = statusOfWord(f.fid);
      var r = S.progress[f.fid];
      var acc = r && r.attempts ? Math.round(100 * r.correct / r.attempts) : null;
      var shown = wordsReveal ? f.form : f.form.charAt(0) + "…";
      var other = f.entry.forms.filter(function (x) { return x !== f.form; }).slice(0, 3).join(", ");
      var meta = other || f.entry.meaning || "";
      return '<button class="word-item" data-act="word-open" data-fid="' + esc(f.fid) + '" type="button">' +
        '<span class="dot ' + st + '"></span>' +
        '<span style="flex:1;min-width:0">' +
          '<span class="wform">' + esc(shown) + "</span>" +
          '<span class="wmeta"> · ' + esc(meta) + "</span>" +
        "</span>" +
        (acc !== null ? '<span class="small muted">' + acc + "%</span>" : '<span class="small muted">—</span>') +
      "</button>";
    }).join("");

    main.innerHTML =
      '<div class="screen">' +
        '<div class="home-head" style="margin-bottom:18px"><div class="date">Словарик</div><h1>Мои словарные слова</h1>' +
        '<p class="lead">' + db().meta.form_count + " " + UI.plural(db().meta.form_count, ["словоформа", "словоформы", "словоформ"]) + " из " + db().meta.entry_count + " " + UI.plural(db().meta.entry_count, ["словарной группы", "словарных групп", "словарных групп"]) + " для 4 класса. Слова собраны по трём основным программам — списки в разных учебниках немного различаются.</p></div>" +

        '<div class="filters">' +
          '<div class="search">' + UI.icon("search") +
            '<input id="word-search" type="search" placeholder="Найти слово или значение" value="' + esc(wordsQuery) + '" aria-label="Поиск по словарику">' +
          "</div>" +
          '<div class="chips">' + statuses.map(function (st) {
            return '<button class="chip' + (wordsStatus === st.k ? " active" : "") + '" data-act="filter-status" data-status="' + st.k + '">' + st.t + "</button>";
          }).join("") + "</div>" +
          '<div class="chips">' +
            '<button class="chip topic' + (wordsTopic === "" ? " active" : "") + '" data-act="filter-topic" data-topic="">Все темы</button>' +
            topics.map(function (t) {
              return '<button class="chip topic' + (wordsTopic === t.id ? " active" : "") + '" data-act="filter-topic" data-topic="' + esc(t.id) + '">' + esc(t.title) + "</button>";
            }).join("") +
          "</div>" +
          '<div class="chips">' +
            '<button class="chip letter' + (wordsLetter === "" ? " active" : "") + '" data-act="filter-letter" data-letter="">Все буквы</button>' +
            letters.map(function (L) {
              return '<button class="chip letter' + (wordsLetter === L ? " active" : "") + '" data-act="filter-letter" data-letter="' + esc(L) + '">' + esc(L.toUpperCase()) + "</button>";
            }).join("") +
          "</div>" +
        "</div>" +

        '<div class="row" style="margin-bottom:6px">' +
          '<span class="small muted">Найдено: ' + list.length + "</span>" +
          '<span class="spacer"></span>' +
          '<button class="btn btn-quiet small" data-act="toggle-reveal">' + (wordsReveal ? "Скрыть написание" : "Показать написание") + "</button>" +
        "</div>" +

        '<div class="card" style="padding:6px 18px"><div class="wordlist">' + (rows || '<div class="empty">' + UI.frog("think", "empty-frog") + '<h3>Ничего не найдено</h3><p class="small">Попробуй другой запрос или выбери другую тему.</p></div>') + "</div></div>" +
      "</div>";
  }

  /* ---------- Ошибки ---------- */
  function mistakeList() {
    var res = [];
    Object.keys(S.progress).forEach(function (fid) {
      var r = S.progress[fid];
      if (!r.wrong) return;
      var f = formById(fid);
      if (!f) return;
      res.push({ fid: fid, form: f.form, entry: f.entry, rec: r });
    });
    res.sort(function (a, b) {
      if (b.rec.wrong !== a.rec.wrong) return b.rec.wrong - a.rec.wrong;
      return (a.rec.last || 0) - (b.rec.last || 0);
    });
    return res;
  }

  function renderMistakes() {
    var list = mistakeList();
    var due = list.filter(function (x) { return SRS.isDue(x.rec); }).length;

    var rows = list.map(function (x) {
      var st = SRS.statusOf(x.rec);
      return '<button class="word-item" data-act="word-open" data-fid="' + esc(x.fid) + '" type="button">' +
        '<span class="dot ' + st + '"></span>' +
        '<span style="flex:1;min-width:0"><span class="wform">' + esc(x.form) + "</span>" +
          '<span class="wmeta"> · ошибок: ' + x.rec.wrong + " · " + esc(SRS.statusTitle[st]) + "</span></span>" +
        (SRS.isDue(x.rec) ? '<span class="badge accent">пора повторить</span>' : '<span class="badge">' + esc(UI.fmtDue(x.rec.due)) + "</span>") +
      "</button>";
    }).join("");

    main.innerHTML =
      '<div class="screen">' +
        '<div class="home-head" style="margin-bottom:18px"><div class="date">Повторение</div><h1>Трудные слова</h1>' +
        '<p class="lead">' + (list.length ? "Эти слова будут возвращаться в тренировку, пока не получится отвечать на них уверенно. Сейчас пора повторить " + due + "." : "Здесь появятся слова, в которых были ошибки. Это не наказание, а подсказка, что стоит потренировать.") + "</p></div>" +

        (list.length ?
          '<div class="row wrap" style="margin-bottom:18px">' +
            '<button class="btn btn-primary" data-act="train-mistakes">' + UI.icon("play") + "Потренировать трудные слова</button>" +
            '<span class="small muted">' + list.length + " " + UI.plural(list.length, ["слово", "слова", "слов"]) + "</span>" +
          "</div>" : "") +

        (list.length ? '<div class="card" style="padding:6px 18px"><div class="wordlist">' + rows + "</div></div>" :
          '<div class="card empty">' + UI.frog("happy", "empty-frog") + '<h3>Здесь пока пусто</h3><p class="small">Если слово не получится, оно попадёт сюда — и мы его потренируем.</p>' +
          '<div style="margin-top:16px"><button class="btn btn-soft" data-act="start">Начать тренировку</button></div></div>') +
      "</div>";
  }

  /* ---------- Настройки ---------- */
  function renderSettings() {
    var s = S.settings;
    var present = Object.keys(db().meta.letter_counts);
    var topics = db().meta.topics || [];
    var rangeLetters = String(Quiz.ALPHABET || "").split("");
    var poolSize = Quiz.pool().length;
    var modeNames = { single: "Одна", multi: "Несколько", range: "Диапазон", all: "Все" };
    var standalone = isStandalone();
    var swReady = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
    var themeNow = (window.Theme && Theme.current()) || "newyear";
    var maxCount = db().meta.form_count;

    var installBlock;
    if (standalone) {
      installBlock = '<div class="note">Приложение открыто как обычная программа. Новые версии будут появляться сами — когда выйдет обновление, появится кнопка «Обновить».</div>';
    } else if (installPrompt) {
      installBlock = '<div class="data-actions"><button class="btn btn-soft" data-act="install" type="button">' + UI.icon("download") + "Установить приложение</button></div>";
    } else if (isIOS()) {
      installBlock = '<div class="note">iPhone и iPad: открой сайт в Safari, нажми «Поделиться» → «На экран „Домой“». Приложение откроется без адресной строки.</div>';
    } else {
      installBlock = '<div class="note">Открой меню браузера и выбери «Установить приложение» (Chrome) или «Добавить на главный экран». После установки адресная строка исчезнет.</div>';
    }

    var picker = "";
    if (s.letters.mode === "single" || s.letters.mode === "multi") {
      picker = '<div class="letter-picker">' + present.map(function (L) {
        var on = s.letters.list.indexOf(L) !== -1;
        return '<button class="chip letter' + (on ? " active" : "") + '" data-act="pick-letter" data-letter="' + esc(L) + '">' + esc(L.toUpperCase()) + "</button>";
      }).join("") + "</div>" +
      '<div class="note">' + (s.letters.mode === "single" ? "Можно выбрать только одну букву — новая заменит предыдущую." : "Можно отметить несколько букв.") + "</div>";
    } else if (s.letters.mode === "range") {
      picker = '<div class="row wrap" style="margin-top:12px">' +
        '<label class="small muted">с</label>' +
        '<select class="select" data-act="range-from">' + rangeLetters.map(function (L) {
          return '<option value="' + esc(L) + '"' + (s.letters.from === L ? " selected" : "") + ">" + esc(L.toUpperCase()) + "</option>";
        }).join("") + "</select>" +
        '<label class="small muted">по</label>' +
        '<select class="select" data-act="range-to">' + rangeLetters.map(function (L) {
          return '<option value="' + esc(L) + '"' + (s.letters.to === L ? " selected" : "") + ">" + esc(L.toUpperCase()) + "</option>";
        }).join("") + "</select>" +
      "</div>";
    } else {
      picker = '<div class="note">Выбраны все буквы: подходят ' + poolSize + " " + UI.plural(poolSize, ["слово", "слова", "слов"]) + ".</div>";
    }

    var counts = [5, 10, 15, 20].filter(function (n) { return n <= maxCount; });

    main.innerHTML =
      '<div class="screen settings">' +
        '<div class="home-head" style="margin-bottom:6px"><div class="date">Настройки</div><h1>Всё под себя</h1>' +
        '<p class="lead">Всё сохраняется сразу и остаётся, даже если закрыть приложение.</p></div>' +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>Сколько слов за раз</h3><p>Сколько слов будет в одной тренировке. Начни с 10 — это удобно.</p></div>' +
            '<span class="badge accent">' + poolSize + " " + UI.plural(poolSize, ["слово", "слова", "слов"]) + "</span></div>" +
          '<div class="setting-body">' +
            '<div class="num-row">' +
              counts.map(function (n) {
                return '<button class="chip' + (s.count === n ? " active" : "") + '" data-act="set-count" data-count="' + n + '">' + n + "</button>";
              }).join("") +
              '<input class="num-input" id="count-input" type="number" min="4" max="' + maxCount + '" step="1" value="' + s.count + '" aria-label="Своё количество слов">' +
              '<span class="small muted">или своё число</span>' +
            "</div>" +
          "</div>" +
        "</section>" +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>Тема слов</h3><p>Можно учить все слова подряд или выбрать одну тему.</p></div></div>' +
          '<div class="setting-body">' +
            '<div class="chips">' +
              '<button class="chip topic' + ((s.topic || "all") === "all" ? " active" : "") + '" data-act="set-topic" data-topic="all">Все темы</button>' +
              topics.map(function (t) {
                return '<button class="chip topic' + (s.topic === t.id ? " active" : "") + '" data-act="set-topic" data-topic="' + esc(t.id) + '">' + esc(t.title) + "</button>";
              }).join("") +
            "</div>" +
            '<div class="note">Сейчас выбрано слов: ' + poolSize + " из " + db().meta.form_count + ".</div>" +
          "</div>" +
        "</section>" +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>С каких букв начать</h3><p>Слова можно отбирать по первой букве. Обычно лучше оставить все буквы.</p></div></div>' +
          '<div class="setting-body">' +
            '<div class="segmented">' + ["all", "range", "single", "multi"].map(function (m) {
              return '<button data-act="letter-mode" data-mode="' + m + '" class="' + (s.letters.mode === m ? "active" : "") + '">' + modeNames[m] + "</button>";
            }).join("") + "</div>" +
            picker +
            '<div class="note">Подходящих слов: ' + poolSize + " из " + db().meta.form_count + ".</div>" +
          "</div>" +
        "</section>" +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>Тренировка</h3><p>Как отвечать и в каком порядке идут слова.</p></div></div>' +
          '<div class="setting-body">' +
            '<div class="switch-row"><div class="lbl"><b>Как отвечать</b><span>Выбрать букву из вариантов или вписать самому</span></div>' +
              '<div class="segmented">' +
                '<button data-act="answer-mode" data-mode="choice" class="' + (s.answerMode === "choice" ? "active" : "") + '">Выбрать букву</button>' +
                '<button data-act="answer-mode" data-mode="input" class="' + (s.answerMode === "input" ? "active" : "") + '">Вписать самому</button>' +
              "</div>" +
            "</div>" +
            '<div class="switch-row"><div class="lbl"><b>Перемешивать слова</b><span>Если выключить — слова пойдут по алфавиту</span></div>' +
              '<button class="switch' + (s.shuffle ? " on" : "") + '" data-act="toggle" data-key="shuffle" aria-label="Перемешивать слова"></button></div>' +
            '<div class="switch-row"><div class="lbl"><b>Экранная клавиатура</b><span>Помогает, когда вписываешь букву на телефоне</span></div>' +
              '<button class="switch' + (s.showKeyboard ? " on" : "") + '" data-act="toggle" data-key="showKeyboard" aria-label="Экранная клавиатура"></button></div>' +
            '<div class="switch-row"><div class="lbl"><b>Раскладка клавиатуры</b><span>Меняет только расположение кнопок</span></div>' +
              '<div class="segmented">' +
                '<button data-act="keyboard-layout" data-layout="alphabet" class="' + (s.keyboardLayout !== "ytsuken" ? "active" : "") + '">По алфавиту</button>' +
                '<button data-act="keyboard-layout" data-layout="ytsuken" class="' + (s.keyboardLayout === "ytsuken" ? "active" : "") + '">Как на клавиатуре</button>' +
              "</div>" +
            "</div>" +
          "</div>" +
        "</section>" +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>Оформление</h3><p>Тема меняет только внешний вид — на слова и успехи она не влияет.</p></div></div>' +
          '<div class="setting-body">' +
            '<div class="switch-row"><div class="lbl"><b>Тема</b><span>Меняется сразу, перезапуск не нужен</span></div>' +
              '<div class="segmented">' +
                '<button data-act="theme" data-choice="normal" class="' + (themeNow === "normal" ? "active" : "") + '">Обычная</button>' +
                '<button data-act="theme" data-choice="newyear" class="' + (themeNow === "newyear" ? "active" : "") + '">Новогодняя</button>' +
              "</div>" +
            "</div>" +
            '<div class="note">В новогодней теме идёт лёгкий снежок и спрятаны маленькие зимние украшения. После 20 января 2027 включится обычная зелёная тема; праздничную можно вернуть вручную.</div>' +
          "</div>" +
        "</section>" +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>Повторение ошибок</h3><p>Если слово не получилось, оно вернётся через несколько вопросов и потом ещё раз — с перерывами.</p></div></div>' +
          '<div class="setting-body">' +
            '<div class="switch-row"><div class="lbl"><b>Помогать запоминать</b><span>Если выключить, накопленные успехи не пропадут</span></div>' +
              '<button class="switch' + (s.srs ? " on" : "") + '" data-act="toggle" data-key="srs" aria-label="Повторение ошибок"></button></div>' +
            '<div class="switch-row"><div class="lbl"><b>Только трудные слова</b><span>В тренировку попадут слова, где уже были ошибки</span></div>' +
              '<button class="switch' + (s.onlyMistakes ? " on" : "") + '" data-act="toggle" data-key="onlyMistakes" aria-label="Только трудные слова"></button></div>' +
            '<div class="switch-row"><div class="lbl"><b>Только то, что ещё не выучено</b><span>Слова со статусом «Знаю!» не попадут в тренировку</span></div>' +
              '<button class="switch' + (s.onlyUnmastered ? " on" : "") + '" data-act="toggle" data-key="onlyUnmastered" aria-label="Только невыученные слова"></button></div>' +
          "</div>" +
        "</section>" +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>Приложение</h3><p>Его можно установить на главный экран — и заниматься без интернета.</p></div>' +
            (standalone ? '<span class="badge ok">установлено</span>' : '<span class="badge">в браузере</span>') + "</div>" +
          '<div class="setting-body">' +
            installBlock +
            '<div class="data-actions" style="margin-top:12px">' +
              '<button class="btn btn-quiet" data-act="check-update" type="button">' + UI.icon("refresh") + "Проверить обновления</button>" +
            "</div>" +
            '<div class="note">Работа без интернета: ' + (swReady ? "включена — приложение открывается без сети" : "включится после первого открытия по сети") + ".</div>" +
          "</div>" +
        "</section>" +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>Мои данные</h3><p>Успехи хранятся только на этом устройстве. Резервная копия поможет перенести их на другое устройство.</p></div>' +
            '<span class="badge">' + esc(Store.storageLabel()) + "</span></div>" +
          '<div class="setting-body">' +
            '<div class="data-actions">' +
              '<button class="btn btn-soft" data-act="export">' + UI.icon("download") + "Скачать копию" + "</button>" +
              '<button class="btn btn-ghost" data-act="import">' + UI.icon("upload") + "Загрузить копию" + "</button>" +
              '<button class="btn btn-quiet" data-act="reset" style="color:var(--err)">' + UI.icon("trash") + "Начать с чистого листа" + "</button>" +
            "</div>" +
            '<input type="file" id="import-file" accept=".json,application/json" hidden>' +
            '<div class="note">Хранилище: ' + esc(Store.storageLabel()) + " · защита от очистки браузером: " +
              (persisted === true ? "да" : persisted === false ? "нет" : "проверяется") +
              ". Слов в словарике: " + db().meta.form_count + ", групп: " + db().meta.entry_count + ". Последнее сохранение: " + esc(UI.fmtDateTime(S.updatedAt)) + ".</div>" +
            '<div class="note">Копия из «Словарника» не подойдёт: у «Сырочкиных слов» свой словарик, свои ударения и свой прогресс. На iPhone, если файл не сохранился, открой его через «Поделиться» → «Сохранить в Файлы».</div>' +
          "</div>" +
        "</section>" +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>О приложении</h3><p>«Сырочкины слова» — добрый тренажёр словарных слов и ударений для 4 класса. Без рекламы, покупок и регистрации.</p></div>' +
            UI.frog("wave", "about-frog") + "</div>" +
          '<div class="setting-body small muted">' +
            "Версия 1.0. В словарике " + db().meta.entry_count + " " + UI.plural(db().meta.entry_count, ["словарная группа", "словарные группы", "словарных групп"]) + " и " + db().meta.form_count + " " + UI.plural(db().meta.form_count, ["словоформа", "словоформы", "словоформ"]) + " по трём основным программам 4 класса. В тренажёре ударений " + window.ACCENTS_DB.meta.entry_count + " " + UI.plural(window.ACCENTS_DB.meta.entry_count, ["группа", "группы", "групп"]) + " и " + window.ACCENTS_DB.meta.form_count + " " + UI.plural(window.ACCENTS_DB.meta.form_count, ["словоформа", "словоформы", "словоформ"]) + "." +
            '<div class="note">Списки словарных слов в разных учебниках различаются, поэтому это не единый обязательный перечень. Проверяемая буква выбирается по словарю; в карточке слова её можно поменять.</div>' +
          "</div>" +
        "</section>" +
      "</div>";
  }

  /* ---------- Карточка слова ---------- */
  function openWord(fid) {
    var f = formById(fid);
    if (!f) return;
    var r = S.progress[fid];
    var st = SRS.statusOf(r);
    var forced = S.overrides[fid] || f.entry.gap || null;
    var gap = Ortho.makeGap(f.form, r ? r.attempts : 0, forced);
    var acc = r && r.attempts ? Math.round(100 * r.correct / r.attempts) : 0;

    var letters = f.form.split("").filter(function (ch) { return /[а-яё]/.test(ch); });
    var uniq = [];
    letters.forEach(function (ch) { if (uniq.indexOf(ch) === -1) uniq.push(ch); });

    var src = (f.entry.sources || []).map(shortSource).join(", ");

    var body =
      '<div class="detail-word">' + wordMarkup(f.form, gap.index, "filled") + "</div>" +
      '<div class="row wrap">' +
        '<span class="badge">' + esc(SRS.statusTitle[st]) + "</span>" +
        '<span class="badge accent">' + esc(topicTitle(f.entry.topic)) + "</span>" +
        '<span class="badge">' + esc(gap.pattern) + "</span>" +
      "</div>" +

      (f.entry.meaning ? '<div class="word-meaning"><b>Что это значит</b><p>' + esc(f.entry.meaning) + "</p></div>" : "") +
      (f.entry.example ? '<div class="word-example"><b>Например</b><p>' + esc(f.entry.example) + "</p></div>" : "") +
      (f.entry.note ? '<div class="word-hint-box">' + UI.icon("spark") + "<span>" + esc(f.entry.note) + "</span></div>" : "") +

      '<dl class="kv">' +
        "<dt>Формы слова</dt><dd>" + esc(f.entry.forms.join(", ")) + "</dd>" +
        "<dt>Откуда слово</dt><dd>" + esc(src) + "</dd>" +
        "<dt>Попыток</dt><dd>" + (r ? r.attempts : 0) + " · верно " + (r ? r.correct : 0) + " · с ошибкой " + (r ? r.wrong : 0) + "</dd>" +
        "<dt>Серия</dt><dd>" + (r ? r.streak : 0) + " " + UI.plural(r ? r.streak : 0, ["правильный ответ подряд", "правильных ответа подряд", "правильных ответов подряд"]) + "</dd>" +
        "<dt>Точность</dt><dd>" + (r && r.attempts ? acc + "%" : "—") + "</dd>" +
        "<dt>Когда отвечали</dt><dd>" + esc(UI.fmtRelative(r ? r.last : 0)) + "</dd>" +
        "<dt>Когда повторить</dt><dd>" + (r && r.attempts && r.box < 4 ? esc(UI.fmtDue(r.due)) : "пока не нужно") + "</dd>" +
      "</dl>" +

      '<div style="margin-top:18px"><div class="small muted" style="margin-bottom:6px">Какую букву проверяем в тренировке?</div>' +
        '<div class="chips">' + uniq.map(function (ch) {
          return '<button class="chip letter' + (ch === gap.letter ? " active" : "") + '" data-act="set-gap" data-fid="' + esc(fid) + '" data-letter="' + esc(ch) + '">' + esc(ch) + "</button>";
        }).join("") + "</div>" +
        '<div class="note">Можно выбрать другую букву — тогда в тренировке пропуск будет на ней.</div>' +
      "</div>";

    var m = UI.modal({
      title: f.form,
      body: body,
      footer: '<button class="btn btn-ghost" data-close type="button">Закрыть</button>' +
              '<button class="btn btn-primary" data-train type="button">Потренировать слово</button>'
    });

    m.el.querySelector("[data-train]").addEventListener("click", function () {
      m.close();
      startSession({ fids: [fid] });
    });
  }

  /* ---------- Запуск тренировки ---------- */
  function startSession(opts) {
    opts = opts || {};
    var s = S.settings;

    /* 1. незаконченная тренировка */
    if (!opts.force && S.session && S.session.queue.length) {
      UI.confirm({
        title: "Начать новую тренировку?",
        text: "Незаконченная тренировка закроется. Ответы, которые уже были, останутся в успехах.",
        confirmLabel: "Начать новую",
        danger: false
      }).then(function (ok) {
        if (!ok) return;
        var copy = {};
        Object.keys(opts).forEach(function (k) { copy[k] = opts[k]; });
        copy.force = true;
        startSession(copy);
      });
      return;
    }

    /* 2. сколько слов доступно */
    var available = opts.fids ? opts.fids.length : Quiz.pool().length;
    if (available === 0) {
      UI.modal({
        title: "Пока нет подходящих слов",
        body: '<p class="lead" style="margin-top:0">С такими настройками не осталось ни одного слова.</p>' +
              '<p class="small muted">Проверь выбранную тему, буквы или переключатели «Только трудные слова» и «Только то, что ещё не выучено».</p>',
        footer: '<button class="btn btn-ghost" data-close type="button">Закрыть</button>' +
                '<button class="btn btn-primary" data-go type="button">В настройки</button>'
      }).el.querySelector("[data-go]").addEventListener("click", function () {
        UI.closeModal();
        go("#/settings");
      });
      return;
    }

    var requested = opts.count || (opts.fids ? opts.fids.length : s.count);

    /* 3. слов меньше, чем просили */
    if (!opts.fids && available < requested && !opts.countConfirmed) {
      var m = UI.modal({
        title: "Слов пока меньше",
        body: '<p class="lead" style="margin-top:0">Сейчас подходит ' + available + " " + UI.plural(available, ["слово", "слова", "слов"]) + ", а в настройках указано " + requested + ".</p>" +
              '<p class="small muted">Можно начать с ' + available + " " + UI.plural(available, ["словом", "словами", "словами"]) + " или изменить настройки.</p>",
        footer: '<button class="btn btn-ghost" data-close type="button">Отмена</button>' +
                '<button class="btn btn-primary" data-go type="button">Начать с ' + available + "</button>"
      });
      m.el.querySelector("[data-go]").addEventListener("click", function () {
        UI.closeModal();
        var copy = {};
        Object.keys(opts).forEach(function (k) { copy[k] = opts[k]; });
        copy.count = available;
        copy.countConfirmed = true;
        copy.force = true;
        startSession(copy);
      });
      return;
    }

    var count = Math.min(requested, available);
    S.session = Quiz.create(count, opts);
    Store.saveNow();
    go("#/quiz");
  }

  function startMistakes() {
    var fids = mistakeList().map(function (x) { return x.fid; });
    if (!fids.length) { UI.toast("Трудных слов пока нет — ты молодец!"); return; }
    startSession({ fids: fids, count: fids.length });
  }

  /* ---------- События ---------- */
  function onClick(e) {
    var t = e.target.closest("[data-act]");
    if (!t) return;
    var act = t.getAttribute("data-act");
    var s = S.settings;

    if (act === "start") { startSession(); }
    else if (act === "continue") { go("#/quiz"); }
    else if (act === "new-session") { lastResult = null; go("#/"); setTimeout(function () { startSession(); }, 60); }
    else if (act === "home") { lastResult = null; go("#/"); }
    else if (act === "exit-quiz") { askExit(); }
    else if (act === "next") { nextQuestion(); }
    else if (act === "choose") { doAnswer(t.getAttribute("data-letter")); }
    else if (act === "submit-answer") { submitAnswer(); }
    else if (act === "key") {
      var inp = document.getElementById("answer");
      if (inp) {
        inp.value = t.getAttribute("data-letter");
        inp.focus();
      }
    }
    else if (act === "toggle") {
      var key = t.getAttribute("data-key");
      if (key === "showKeyboard" || key === "shuffle" || key === "srs" || key === "onlyMistakes" || key === "onlyUnmastered") {
        s[key] = !s[key];
        t.classList.toggle("on", s[key]);
        Store.touch();
        if (key === "onlyMistakes" || key === "onlyUnmastered") renderSettings();
      }
    }
    else if (act === "answer-mode") {
      s.answerMode = t.getAttribute("data-mode");
      Store.touch();
      renderSettings();
    }
    else if (act === "keyboard-layout") {
      s.keyboardLayout = t.getAttribute("data-layout") === "ytsuken" ? "ytsuken" : "alphabet";
      Store.touch();
      renderSettings();
    }
    else if (act === "theme") {
      var choice = t.getAttribute("data-choice") === "newyear" ? "newyear" : "normal";
      if (window.Theme) Theme.set(choice);
      else renderSettings();
    }
    else if (act === "set-count") {
      s.count = parseInt(t.getAttribute("data-count"), 10) || 10;
      Store.touch();
      renderSettings();
    }
    else if (act === "letter-mode") {
      var mode = t.getAttribute("data-mode");
      s.letters.mode = mode;
      if (mode === "single") {
        s.letters.list = s.letters.list.length ? [s.letters.list[0]] : [s.letters.from || "а"];
      }
      if (mode === "multi" && !s.letters.list.length) {
        s.letters.list = [s.letters.from || "а"];
      }
      Store.touch();
      renderSettings();
    }
    else if (act === "pick-letter") {
      var L = t.getAttribute("data-letter");
      if (s.letters.mode === "single") s.letters.list = [L];
      else {
        var i = s.letters.list.indexOf(L);
        if (i === -1) s.letters.list.push(L);
        else s.letters.list.splice(i, 1);
      }
      Store.touch();
      renderSettings();
    }
    else if (act === "filter-status") { wordsStatus = t.getAttribute("data-status"); renderWords(); }
    else if (act === "filter-topic") { wordsTopic = t.getAttribute("data-topic") || ""; renderWords(); }
    else if (act === "set-topic") {
      var topic = t.getAttribute("data-topic") || "all";
      s.topic = topic === "all" ? "all" : topic;
      Store.touch();
      renderSettings();
    }
    else if (act === "stats-scope") {
      var scope = t.getAttribute("data-scope");
      statsScope = scope === "words" || scope === "accents" ? scope : "all";
      renderStats();
    }
    else if (act === "filter-letter") { wordsLetter = t.getAttribute("data-letter"); renderWords(); }
    else if (act === "toggle-reveal") { wordsReveal = !wordsReveal; renderWords(); }
    else if (act === "word-open") { openWord(t.getAttribute("data-fid")); }
    else if (act === "set-gap") {
      var fid = t.getAttribute("data-fid");
      S.overrides[fid] = t.getAttribute("data-letter");
      Store.touch();
      UI.closeModal();
      UI.toast("Проверяемая буква сохранена");
      if (currentRoute() === "words") renderWords();
    }
    else if (act === "train-mistakes") { startMistakes(); }
    else if (act === "retry-mistakes") {
      var fids = (lastResult ? lastResult.mistakes : Quiz.mistakesOfSession()).map(function (m) { return m.fid; });
      lastResult = null;
      startSession({ fids: fids, count: fids.length });
    }
    else if (act === "export") { exportData(); }
    else if (act === "import") {
      var inp = document.getElementById("import-file");
      if (inp) inp.click();
    }
    else if (act === "reset") { askReset(); }
    else if (act === "install") { promptInstall(); }
    else if (act === "check-update") { checkUpdatesManually(); }
    else if (act === "update-app") { applyUpdate(); }
    else if (act === "update-dismiss") {
      var bar = document.getElementById("update-bar");
      if (bar) bar.remove();
    }
  }

  function promptInstall() {
    if (!installPrompt) {
      UI.toast("Установка недоступна: откройте меню браузера");
      return;
    }
    var prompt = installPrompt;
    installPrompt = null;
    prompt.prompt();
    prompt.userChoice.then(function (choice) {
      if (choice && choice.outcome === "accepted") {
        UI.toast("Приложение установлено", "ok");
      }
      if (currentRoute() === "settings") renderSettings();
    }).catch(function () {});
  }

  function applyUpdate() {
    var reg = swReg;
    if (reg && reg.waiting) {
      reg.waiting.postMessage({ type: "SKIP_WAITING" });
    } else {
      window.location.reload();
    }
  }

  function checkUpdatesManually() {
    if (!swReg) {
      UI.toast("Обновления доступны только при запуске с сервера");
      return;
    }
    UI.toast("Проверяем обновления…");
    swReg.update().then(function () {
      setTimeout(function () {
        if (!document.getElementById("update-bar")) {
          UI.toast("У вас последняя версия", "ok");
        }
      }, 800);
    }).catch(function () {
      UI.toast("Не удалось проверить обновления", "err");
    });
  }

  function onInput(e) {
    if (e.target.id === "count-input") {
      var v = parseInt(e.target.value, 10);
      var maxC = db() && db().meta ? db().meta.form_count : 143;
      if (v >= 4 && v <= maxC) {
        S.settings.count = v;
        Store.touch();
      }
    }
    if (e.target.id === "word-search") {
      wordsQuery = e.target.value;
      var pos = e.target.selectionStart;
      renderWords();
      var again = document.getElementById("word-search");
      if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (err) {} }
    }
  }

  function onChange(e) {
    if (e.target.id === "count-input") {
      var v = parseInt(e.target.value, 10);
      S.settings.count = Math.max(4, Math.min(db().meta.form_count, isFinite(v) ? v : 10));
      Store.touch();
      renderSettings();
    }
    if (e.target.getAttribute && e.target.getAttribute("data-act") === "range-from") {
      S.settings.letters.from = e.target.value;
      Store.touch();
      renderSettings();
    }
    if (e.target.getAttribute && e.target.getAttribute("data-act") === "range-to") {
      S.settings.letters.to = e.target.value;
      Store.touch();
      renderSettings();
    }
    if (e.target.id === "import-file") {
      var file = e.target.files && e.target.files[0];
      if (file) readImport(file);
      e.target.value = "";
    }
  }

  function onKey(e) {
    if (document.body.classList.contains("modal-open")) return;
    var name = currentRoute();
    if (name !== "quiz") return;
    var session = S.session;
    if (!session) return;
    var answered = session.answered;

    if (e.key === "Escape") { e.preventDefault(); askExit(); return; }
    if (answered && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      nextQuestion();
      return;
    }
    if (answered) return;
    if (S.settings.answerMode === "choice") {
      var n = parseInt(e.key, 10);
      if (n >= 1 && n <= 4) {
        var it = Quiz.current();
        if (it && it.options[n - 1]) { e.preventDefault(); doAnswer(it.options[n - 1]); }
      }
    }
  }

  function askExit() {
    UI.confirm({
      title: "Выйти из тренировки?",
      text: "Ответы уже сохранены. Незаконченную тренировку можно будет продолжить с главной.",
      confirmLabel: "Выйти",
      danger: false
    }).then(function (ok) {
      if (ok) {
        Store.flush();
        go("#/");
      }
    });
  }

  function askReset() {
    UI.confirm({
      title: "Начать с чистого листа?",
      text: "Успехи, история занятий, повторение и настройки слов и ударений удалятся. Это нельзя отменить.",
      note: "Если хочешь сохранить успехи, сначала скачай резервную копию в разделе «Мои данные».",
      confirmLabel: "Начать заново",
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      Store.reset();
      S = Store.state;
      lastResult = null;
      UI.toast("Готово! Начинаем с чистого листа", "ok");
      go("#/");
    });
  }

  function exportData() {
    try {
      var text = Store.exportText();
      var blob = new Blob([text], { type: "application/json" });
      var d = new Date();
      var name = "syrochkini-slova-" + d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2) + ".json";
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        URL.revokeObjectURL(a.href);
        a.remove();
      }, 500);
      UI.toast("Копия сохранена: " + name, "ok");
    } catch (e) {
      UI.toast("Не удалось создать файл. Попробуйте другой браузер.", "err");
    }
  }

  function readImport(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var res = Store.parseImport(String(reader.result || ""));
      if (!res.ok) {
        UI.toast(res.error, "err");
        return;
      }
      UI.confirm({
        title: "Заменить данные?",
        text: "В файле " + res.words + " " + UI.plural(res.words, ["слово", "слова", "слов"]) + " с прогрессом" + (res.exportedAt ? " (копия от " + UI.fmtDateTime(new Date(res.exportedAt).getTime()) + ")" : "") + ".",
        note: "Текущие успехи на этом устройстве заменятся данными из копии.",
        confirmLabel: "Загрузить",
        danger: false
      }).then(function (ok) {
        if (!ok) return;
        Store.applyImport(res.state);
        S = Store.state;
        if (res.theme && window.Theme) Theme.importData(res.theme);
        lastResult = null;
        UI.toast("Ура! Данные восстановлены", "ok");
        go("#/");
      });
    };
    reader.onerror = function () { UI.toast("Не удалось прочитать файл", "err"); };
    reader.readAsText(file);
  }

  init();
})();