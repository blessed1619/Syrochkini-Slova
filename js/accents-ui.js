/* Интерфейс раздела «Ударения»: отдельные экраны и статистика. */
(function (global) {
  "use strict";

  var main = document.getElementById("main");
  var lastResult = null;
  var wordsQuery = "";
  var wordsStatus = "";
  var wordsSection = "";

  function state() { return global.Store.state.accents; }
  function esc(s) { return global.UI.esc(s); }
  function go(hash) {
    if (location.hash === hash) render(currentName());
    else location.hash = hash;
  }

  function currentName() {
    var h = location.hash;
    if (h === "#/accents/quiz") return "accents-quiz";
    if (h === "#/accents/result") return "accents-result";
    if (h === "#/accents/stats") return "accents-stats";
    if (h === "#/accents/words") return "accents-words";
    if (h === "#/accents/settings") return "accents-settings";
    if (h === "#/accents/mistakes") return "accents-mistakes";
    return "accents";
  }

  function dbReady() {
    var db = global.ACCENTS_DB;
    if (!db || !db.meta || !Array.isArray(db.entries) || !db.entries.length) return false;
    if (typeof db.meta.form_count !== "number" || typeof db.meta.entry_count !== "number") return false;
    for (var i = 0; i < db.entries.length; i++) {
      if (!db.entries[i] || !Array.isArray(db.entries[i].forms)) return false;
    }
    return true;
  }

  function unavailable() {
    main.innerHTML = '<div class="screen"><div class="card empty">' +
      '<h3>Слова для ударений не загрузились</h3>' +
      '<p class="small">Не удалось загрузить базу раздела. Проверь соединение и обнови страницу.</p>' +
      '<div class="row" style="justify-content:center;gap:10px;margin-top:16px">' +
        '<button class="btn btn-primary" data-aact="reload" type="button">Обновить</button>' +
        '<a class="btn btn-ghost" href="#/">На главную</a>' +
      '</div>' +
    '</div></div>';
  }

  function ringSVG(pct, cls) {
    var C = 2 * Math.PI * 70;
    var off = C * (1 - Math.max(0, Math.min(1, pct / 100)));
    return '<svg class="ring ' + (cls || "") + '" viewBox="0 0 168 168" aria-hidden="true">' +
      '<circle class="track" cx="84" cy="84" r="70" fill="none" stroke-width="11"/>' +
      '<circle class="fill" cx="84" cy="84" r="70" fill="none" stroke-width="11" ' +
      'stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/></svg>';
  }

  function histRow(h) {
    var pct = h.total ? Math.round(100 * h.correct / h.total) : 0;
    return '<div class="hist-row">' +
      '<div class="d">' + esc(global.UI.fmtDateTime(h.at)) + "</div>" +
      '<div class="res">' + h.correct + " / " + h.total + "</div>" +
      '<div class="pct">' + pct + "% · ударения</div>" +
    "</div>";
  }

  function sectionLabel(it) {
    var label = global.Accents.SECTION_TITLE[it.section] || "";
    if (it.note) label += (label ? " · " : "") + it.note;
    return label;
  }

  function wordClass(form) {
    if (form.length > 12) return " xlong";
    if (form.length > 9) return " long";
    return "";
  }

  function ordinal(n) {
    var words = ["первую", "вторую", "третью", "четвёртую", "пятую", "шестую", "седьмую", "восьмую", "девятую", "десятую"];
    return words[n - 1] || (n + "-ю");
  }

  function ordinalNom(n) {
    var words = ["первая", "вторая", "третья", "четвёртая", "пятая", "шестая", "седьмая", "восьмая", "девятая", "десятая"];
    return words[n - 1] || (n + "-я");
  }

  function wordHTML(it, answered, last) {
    var out = "";
    for (var i = 0; i < it.form.length; i++) {
      var ch = it.form.charAt(i);
      if (global.Accents.isVowel(ch)) {
        var cls = "ac-v" + (ch === "ё" ? " yo" : "");
        if (answered) {
          if (i === it.stress) cls += " correct";
          else if (last && last.given === i && !last.ok) cls += " wrong";
          else cls += " dim";
        }
        out += '<button class="' + cls + '" type="button" data-aact="pick" data-pos="' + i + '"' +
          (answered ? " disabled" : "") + ' aria-label="Гласная ' + esc(ch) + '">' + esc(ch) + "</button>";
      } else {
        out += '<span class="ac-ch">' + esc(ch) + "</span>";
      }
    }
    return '<div class="accent-word' + wordClass(it.form) + '">' + out + "</div>";
  }

  /* ---------- Главная раздела ---------- */
  function home() {
    var st = global.Accents.overall();
    var sess = state().session;
    var hist = state().history.slice(-4).reverse();

    var resume = "";
    if (sess && sess.queue.length) {
      var pr = global.Accents.progress();
      resume = '<div class="resume">' +
        '<div class="qi">' + global.UI.icon("play") + "</div>" +
        '<div style="flex:1"><b>Тренировка ждёт!</b><div class="small muted">' + pr.done + " из " + pr.total + " слов</div></div>" +
        '<button class="btn btn-soft" data-aact="continue">Продолжить</button>' +
      "</div>";
    }

    var last = "";
    if (hist.length) {
      last = '<div class="section-head"><h2>Последние тренировки</h2><a class="small muted" href="#/accents/stats">Все успехи</a></div>' +
        '<div class="history">' + hist.map(histRow).join("") + "</div>";
    }

    main.innerHTML =
      '<div class="screen">' +
        '<div class="home-head home-greeting">' +
          '<div class="date">Ударения для 4 класса</div>' +
          '<div class="greeting-row">' +
            '<div class="greeting-text">' +
              "<h1>Ударения</h1>" +
              '<p class="lead">Нажми на гласную, на которую падает ударение. Если не получится — я помогу, и слово вернётся в повторение.</p>' +
            "</div>" +
            global.UI.frog("happy", "home-frog") +
          "</div>" +
        "</div>" +

        '<section class="card accent-hero">' +
          '<div class="eyebrow">Где живёт ударение?</div>' +
          '<h2 style="margin-top:8px">Учимся ставить ударение</h2>' +
          '<p class="lead">Отдельный тренажёр: свои слова, свои успехи и своя статистика. Словарик при этом не меняется.</p>' +
          '<div class="accent-stats">' +
            '<div><div class="num">' + st.total + '</div><div class="cap">слов и форм</div></div>' +
            '<div><div class="num">' + st.mastered + '</div><div class="cap">выучено</div></div>' +
            '<div><div class="num">' + st.errors + '</div><div class="cap">ошибок</div></div>' +
            '<div><div class="num">' + st.accuracy + '%</div><div class="cap">правильных ответов</div></div>' +
          "</div>" +
          '<div class="hero-actions">' +
            '<button class="btn btn-primary" data-aact="start">' + global.UI.icon("play") + "Начать тренировку</button>" +
            '<a class="btn btn-ghost" href="#/accents/words">Все слова</a>' +
            '<a class="btn btn-quiet" href="#/accents/settings">Настроить</a>' +
          "</div>" +
        "</section>" +

        resume +

        '<div class="quick">' +
          '<a href="#/accents/words"><div class="qi">' + global.UI.icon("book") + '</div><b>Список слов</b><span class="muted">' + st.total + " " + global.UI.plural(st.total, ["форма", "формы", "форм"]) + "</span></a>" +
          '<a href="#/accents/stats"><div class="qi">' + global.UI.icon("chart") + '</div><b>Мои успехи</b><span class="muted">по частям речи</span></a>' +
          '<a href="#/accents/mistakes"><div class="qi">' + global.UI.icon("alert") + '</div><b>Повторить</b><span class="muted">' + st.errors + " " + global.UI.plural(st.errors, ["ошибка", "ошибки", "ошибок"]) + "</span></a>" +
          '<a href="#/accents/settings"><div class="qi">' + global.UI.icon("settings") + '</div><b>Настройки</b><span class="muted">' + state().settings.count + " слов за раз</span></a>" +
        "</div>" +

        last +

        '<div class="note" style="margin-top:26px">Слова для 4 класса из орфоэпического минимума начальной школы. Ударения сверены с орфоэпическими словарями: «Русское словесное ударение» М. В. Зарвы и «Большой орфоэпический словарь русского языка».</div>' +
      "</div>";
  }

  /* ---------- Квиз ---------- */
  function quiz() {
    var sess = state().session;
    var it = global.Accents.current();
    if (!sess || !it) { go("#/accents"); return; }
    var pr = global.Accents.progress();
    if (!Array.isArray(sess.answers)) sess.answers = [];
    var answers = sess.answers;
    if (sess.answered && !answers.length) sess.answered = false;
    var answered = !!sess.answered;
    var last = answered ? answers[answers.length - 1] : null;
    var ok = last && last.ok;

    var feedback = "";
    if (answered) {
      var correct = it.form.charAt(it.stress);
      var given = last ? it.form.charAt(last.given) : "";
      var vp = global.Accents.vowelPositions(it.form);
      var correctN = vp.indexOf(it.stress) + 1;
      var givenN = last ? vp.indexOf(last.given) + 1 : 0;
      var explain;
      if (ok) {
        explain = "Ударение падает на " + ordinal(correctN) + " гласную.";
      } else if (correct === given) {
        explain = "Нажата " + ordinalNom(givenN) + " гласная, а ударная — " + ordinal(correctN) + ".";
      } else {
        explain = "Выбрана «" + esc(given) + "», а ударная — «" + esc(correct) + "».";
      }
      feedback = '<div class="feedback ' + (ok ? "ok" : "bad") + '">' +
        '<div class="fico frog-wrap">' + global.UI.frog(ok ? "happy" : "support", "feedback-frog") + "</div>" +
        '<div class="feedback-text">' +
          "<b>" + (ok ? "Верно! Здорово!" : "Почти получилось!") + "</b>" +
          "<p>" + explain + "</p>" +
          '<div class="accent-answer ' + (ok ? "" : "bad") + '">' + esc(global.Accents.stressed(it.form, it.stress)) + "</div>" +
          (it.hint ? '<div class="feedback-note">' + esc(it.hint) + "</div>" : "") +
        "</div>" +
      "</div>";
    }

    var context = sectionLabel(it);
    main.innerHTML =
      '<div class="screen quiz-shell">' +
        '<div class="quiz-top">' +
          '<button class="icon-btn" data-aact="exit" type="button" aria-label="Выйти из тренировки">' + global.UI.icon("x") + "</button>" +
          '<div class="quiz-count">' + Math.min(pr.done + (answered ? 0 : 1), pr.total) + " / " + pr.total + "</div>" +
          '<div class="quiz-progress"><div class="bar"><i style="width:' + pr.pct + '%"></i></div></div>' +
          (it.repeat ? '<span class="badge accent">повтор</span>' : "") +
        "</div>" +

        '<div class="card quiz-card">' +
          (context ? '<div class="quiz-context">' + esc(context) + "</div>" : '<div class="quiz-context plain">выбери ударную гласную</div>') +
          wordHTML(it, answered, last) +
          '<p class="quiz-hint">' + (answered ? "Проверь ударение и переходи дальше." : "Нажми на гласную, на которую падает ударение") + "</p>" +
          feedback +
          (answered ? '<div class="quiz-actions"><button class="btn btn-primary" data-aact="next" type="button">Дальше' + global.UI.icon("arrow") + "</button></div>" : "") +
        "</div>" +
      "</div>";
  }

  /* ---------- Результат ---------- */
  function result() {
    if (!lastResult || !lastResult.hist) { go("#/accents"); return; }
    var h = lastResult.hist;
    var pct = h.total ? Math.round(100 * h.correct / h.total) : 0;
    var seen = {}, wrong = [];
    lastResult.answers.forEach(function (a) {
      if (a.repeat || a.ok || seen[a.fid]) return;
      seen[a.fid] = true;
      wrong.push(a);
    });

    var wrongHtml = "";
    if (wrong.length) {
      wrongHtml = '<div class="section-head" style="margin-top:26px"><h2>Давай повторим эти слова</h2><span class="small muted">' + wrong.length + "</span></div>" +
        '<div class="result-list">' + wrong.map(function (w) {
          return '<div class="result-row">' +
            '<span class="w">' + esc(global.Accents.stressed(w.form, w.stress)) + "</span>" +
            '<span class="badge warn" style="margin-left:auto">повторить</span>' +
          "</div>";
        }).join("") + "</div>";
    }

    var praise, mood;
    if (pct >= 90) { praise = "Вот это да! Ударения тебе покоряются!"; mood = "cheer"; }
    else if (pct >= 70) { praise = "Здорово! Ещё немного практики — и будет отлично."; mood = "happy"; }
    else if (pct >= 50) { praise = "Хорошая работа! Трудные слова вернутся в повторение — так они запоминаются лучше."; mood = "happy"; }
    else { praise = "Ничего страшного! Сейчас потренируем слова, где были ошибки, и всё получится."; mood = "support"; }

    main.innerHTML =
      '<div class="screen quiz-shell">' +
        '<div class="card pad result-card" style="margin-top:10px">' +
          '<div class="result-head">' +
            '<div class="score-wrap">' + ringSVG(pct, "score-ring") + '<div class="score-label">' + pct + "%</div></div>" +
            '<div class="result-text">' +
              '<div class="result-frog-row">' + global.UI.frog(mood, "result-frog") +
                "<div>" +
                  '<div class="eyebrow">Мой результат</div>' +
                  '<h1 style="margin-top:6px">' + h.correct + " из " + h.total + " правильно</h1>" +
                "</div>" +
              "</div>" +
              '<p class="lead">' + praise + "</p>" +
              '<div class="row wrap small muted" style="margin-top:10px">' +
                "<span>" + pct + "% правильных ответов</span><span>·</span><span>" + esc(global.UI.fmtDuration(h.seconds)) + "</span>" +
              "</div>" +
              '<div class="result-actions">' +
                '<button class="btn btn-primary" data-aact="new-session">Ещё тренировка</button>' +
                (wrong.length ? '<button class="btn btn-soft" data-aact="retry-mistakes">Повторить эти слова</button>' : "") +
                '<button class="btn btn-ghost" data-aact="stats">Мои успехи</button>' +
                '<button class="btn btn-quiet" data-aact="home">На главную</button>' +
              "</div>" +
            "</div>" +
          "</div>" +
        "</div>" +
        wrongHtml +
      "</div>";
  }

  /* ---------- Статистика ---------- */
  function stats() {
    var st = global.Accents.overall();
    var sections = global.Accents.sectionStats().filter(function (x) { return x.total > 0; });

    var bars = sections.map(function (s) {
      var pct = s.total ? Math.round(100 * s.mastered / s.total) : 0;
      return '<div class="accent-bar-row">' +
        '<div class="name">' + esc(s.title) + "</div>" +
        '<div class="bar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="val">' + s.mastered + " / " + s.total + "</div>" +
      "</div>";
    }).join("");

    var hist = state().history.slice().reverse();
    var histHtml = hist.length
      ? '<div class="history">' + hist.map(histRow).join("") + "</div>"
      : '<div class="empty">Пока нет завершённых тренировок. Первая — совсем рядом!</div>';

    var problems = global.Accents.problemWords(12);
    var problemHtml = problems.length
      ? '<div class="card" style="padding:6px 18px"><div class="wordlist">' + problems.map(function (p) {
          return '<button class="word-item" data-aact="train-word" data-fid="' + esc(p.fid) + '" type="button">' +
            '<span class="dot learning"></span>' +
            '<span style="flex:1;min-width:0"><span class="wform">' + esc(global.Accents.stressed(p.form, p.stress)) + "</span>" +
              '<span class="wmeta"> · ошибок: ' + p.rec.wrong + " · " + esc(global.UI.fmtRelative(p.rec.last)) + "</span></span>" +
            '<span class="badge warn">повторить</span>' +
          "</button>";
        }).join("") + "</div></div>"
      : '<div class="empty">Ошибок пока нет — ты отлично справляешься!</div>';

    main.innerHTML =
      '<div class="screen">' +
        '<div class="home-head"><div class="date">Мои успехи</div><h1>Ударения: как идут дела</h1>' +
          '<p class="lead">Слово считается выученным, когда несколько раз подряд получилось правильно нажать на ударную гласную с перерывами. Успехи словарика и ударений хранятся отдельно.</p></div>' +

        '<div class="kpis">' +
          '<div class="card kpi"><div class="k">' + st.total + '</div><div class="t">слов и форм</div><div class="sub">' + global.ACCENTS_DB.meta.entry_count + " " + global.UI.plural(global.ACCENTS_DB.meta.entry_count, ["группа", "группы", "групп"]) + "</div></div>" +
          '<div class="card kpi"><div class="k">' + st.mastered + '</div><div class="t">выучено</div><div class="sub">' + (st.total ? Math.round(100 * st.mastered / st.total) : 0) + "% от всех слов</div></div>" +
          '<div class="card kpi"><div class="k">' + (st.total - st.mastered) + '</div><div class="t">ещё учить</div><div class="sub">' + st.learning + " уже начато, " + st.fresh + " новых</div></div>" +
          '<div class="card kpi"><div class="k">' + st.errors + '</div><div class="t">ошибок</div><div class="sub">' + st.accuracy + "% правильных ответов</div></div>" +
        "</div>" +

        '<div class="section-head"><h2>Выученные слова по частям речи</h2><span class="small muted">выучено / всего</span></div>' +
        '<div class="card pad"><div class="accent-bars">' + bars + "</div>" +
          '<div class="note">Ответов: ' + st.answers + ", верных: " + st.correct + ". Пора повторить: " + st.due + ".</div>" +
        "</div>" +

        '<div class="section-head"><h2>Трудные слова</h2><span class="small muted">чаще всего ошибки были здесь</span></div>' +
        problemHtml +

        '<div class="section-head"><h2>История занятий</h2><span class="small muted">' + state().history.length + " " + global.UI.plural(state().history.length, ["занятие", "занятия", "занятий"]) + "</span></div>" +
        histHtml +
      "</div>";
  }

  /* ---------- Список слов ---------- */
  function filteredWords() {
    var q = wordsQuery.trim().toLowerCase().replace(/ё/g, "е");
    return global.Accents.index().filter(function (x) {
      if (wordsSection && x.section !== wordsSection) return false;
      if (wordsStatus && global.SRS.statusOf(state().progress[x.fid]) !== wordsStatus) return false;
      if (q) {
        var hay = (x.form + " " + x.note).toLowerCase().replace(/ё/g, "е");
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function words() {
    var list = filteredWords();
    var statuses = [
      { k: "", t: "Все" },
      { k: "new", t: "Новые" },
      { k: "learning", t: "Учу" },
      { k: "review", t: "Повторяю" },
      { k: "mastered", t: "Знаю!" }
    ];
    var sections = [["", "Все части речи"]].concat(global.Accents.sectionStats().filter(function (x) { return x.total > 0; }).map(function (s) {
      return [s.id, s.title];
    }));

    var rows = list.map(function (x) {
      var r = state().progress[x.fid];
      var st = global.SRS.statusOf(r);
      var acc = r && r.attempts ? Math.round(100 * r.correct / r.attempts) : null;
      return '<button class="word-item" data-aact="train-word" data-fid="' + esc(x.fid) + '" type="button">' +
        '<span class="dot ' + st + '"></span>' +
        '<span style="flex:1;min-width:0">' +
          '<span class="wform">' + esc(global.Accents.stressed(x.form, x.stress)) + "</span>" +
          '<span class="wmeta"> · ' + esc(x.note || global.Accents.SECTION_TITLE[x.section] || "") + "</span>" +
        "</span>" +
        (acc !== null ? '<span class="small muted">' + acc + "%</span>" : '<span class="small muted">—</span>') +
      "</button>";
    }).join("");

    main.innerHTML =
      '<div class="screen">' +
        '<div class="home-head" style="margin-bottom:18px"><div class="date">Словарь ударений</div><h1>Слова с ударениями</h1>' +
          '<p class="lead">' + global.ACCENTS_DB.meta.form_count + " " + global.UI.plural(global.ACCENTS_DB.meta.form_count, ["форма", "формы", "форм"]) + " из " + global.ACCENTS_DB.meta.entry_count + " " + global.UI.plural(global.ACCENTS_DB.meta.entry_count, ["группы", "групп", "групп"]) + ". Ударная гласная показана заглавной буквой.</p></div>" +

        '<div class="filters">' +
          '<div class="search">' + global.UI.icon("search") +
            '<input id="accent-search" type="search" placeholder="Найти слово" value="' + esc(wordsQuery) + '" aria-label="Поиск по словарю ударений">' +
          "</div>" +
          '<div class="chips">' + statuses.map(function (s) {
            return '<button class="chip' + (wordsStatus === s.k ? " active" : "") + '" data-aact="filter-status" data-status="' + s.k + '">' + s.t + "</button>";
          }).join("") + "</div>" +
          '<div class="chips">' + sections.map(function (s) {
            return '<button class="chip' + (wordsSection === s[0] ? " active" : "") + '" data-aact="filter-section" data-section="' + esc(s[0]) + '">' + esc(s[1]) + "</button>";
          }).join("") + "</div>" +
        "</div>" +

        '<div class="row" style="margin-bottom:6px"><span class="small muted">Найдено: ' + list.length + "</span></div>" +

        '<div class="card" style="padding:6px 18px"><div class="wordlist">' + (rows || '<div class="empty"><h3>Ничего не найдено</h3><p class="small">Попробуй другой запрос или выбери другую часть речи.</p></div>') + "</div></div>" +
      "</div>";
  }

  /* ---------- Ошибки ---------- */
  function mistakes() {
    var list = global.Accents.problemWords();
    var rows = list.map(function (p) {
      return '<button class="word-item" data-aact="train-word" data-fid="' + esc(p.fid) + '" type="button">' +
        '<span class="dot learning"></span>' +
        '<span style="flex:1;min-width:0"><span class="wform">' + esc(global.Accents.stressed(p.form, p.stress)) + "</span>" +
          '<span class="wmeta"> · ошибок: ' + p.rec.wrong + " · " + esc(global.SRS.statusTitle[global.SRS.statusOf(p.rec)]) + "</span></span>" +
        (global.SRS.isDue(p.rec) ? '<span class="badge accent">пора повторить</span>' : '<span class="badge">' + esc(global.UI.fmtDue(p.rec.due)) + "</span>") +
      "</button>";
    }).join("");

    main.innerHTML =
      '<div class="screen">' +
        '<div class="home-head" style="margin-bottom:18px"><div class="date">Повторение</div><h1>Трудные слова</h1>' +
          '<p class="lead">' + (list.length ? "Эти слова будут возвращаться в тренировку, пока не получится уверенно выбирать ударную гласную." : "Здесь появятся слова, в которых были ошибки. Это не наказание, а подсказка, что стоит потренировать.") + "</p></div>" +
        (list.length ? '<div class="row wrap" style="margin-bottom:18px"><button class="btn btn-primary" data-aact="train-mistakes">' + global.UI.icon("play") + "Потренировать трудные слова</button>" +
          '<span class="small muted">' + list.length + " " + global.UI.plural(list.length, ["слово", "слова", "слов"]) + "</span></div>" : "") +
        (list.length ? '<div class="card" style="padding:6px 18px"><div class="wordlist">' + rows + "</div></div>" :
          '<div class="card empty">' + global.UI.frog("happy", "empty-frog") + '<h3>Здесь пока пусто</h3><p class="small">Если слово не получится, оно попадёт сюда — и мы его потренируем.</p>' +
          '<div style="margin-top:16px"><button class="btn btn-soft" data-aact="start">Начать тренировку</button></div></div>') +
      "</div>";
  }

  /* ---------- Настройки ---------- */
  function settings() {
    var s = state().settings;
    var maxCount = global.ACCENTS_DB.meta.form_count;
    var counts = [5, 10, 15, 20].filter(function (n) { return n <= maxCount; });
    var poolSize = global.Accents.pool().length;

    main.innerHTML =
      '<div class="screen settings">' +
        '<div class="home-head" style="margin-bottom:6px"><div class="date">Настройки</div><h1>Ударения под себя</h1>' +
          '<p class="lead">Настройки и успехи ударений хранятся отдельно от словарика.</p></div>' +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>Сколько слов за раз</h3><p>Сколько слов будет в одной тренировке. Начни с 10 — это удобно.</p></div>' +
            '<span class="badge accent">' + poolSize + " " + global.UI.plural(poolSize, ["слово", "слова", "слов"]) + " доступно</span></div>" +
          '<div class="setting-body"><div class="num-row">' +
            counts.map(function (n) {
              return '<button class="chip' + (s.count === n ? " active" : "") + '" data-aact="set-count" data-count="' + n + '">' + n + "</button>";
            }).join("") +
            '<input class="num-input" id="accent-count" type="number" min="4" max="' + maxCount + '" step="1" value="' + s.count + '" aria-label="Своё количество слов">' +
            '<span class="small muted">или своё число</span>' +
          "</div></div>" +
        "</section>" +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>Тренировка</h3><p>Порядок слов и повторение ошибок.</p></div></div>' +
          '<div class="setting-body">' +
            '<div class="switch-row"><div class="lbl"><b>Перемешивать слова</b><span>Если выключить — слова пойдут по алфавиту</span></div>' +
              '<button class="switch' + (s.shuffle ? " on" : "") + '" data-aact="toggle" data-key="shuffle" aria-label="Перемешивать слова"></button></div>' +
            '<div class="switch-row"><div class="lbl"><b>Помогать запоминать</b><span>Если слово не получилось, оно вернётся через несколько вопросов</span></div>' +
              '<button class="switch' + (s.srs ? " on" : "") + '" data-aact="toggle" data-key="srs" aria-label="Повторять ошибки"></button></div>' +
            '<div class="switch-row"><div class="lbl"><b>Только трудные слова</b><span>В тренировку попадут слова, где уже были ошибки</span></div>' +
              '<button class="switch' + (s.onlyMistakes ? " on" : "") + '" data-aact="toggle" data-key="onlyMistakes" aria-label="Только трудные слова"></button></div>' +
          "</div>" +
        "</section>" +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>Мои данные ударений</h3><p>Сброс касается только раздела «Ударения».</p></div></div>' +
          '<div class="setting-body">' +
            '<div class="data-actions"><button class="btn btn-quiet" data-aact="reset" style="color:var(--err)">' + global.UI.icon("trash") + "Сбросить прогресс ударений</button></div>" +
            '<div class="note">Словарик, его история и настройки останутся без изменений.</div>' +
          "</div>" +
        "</section>" +

        '<section class="card setting">' +
          '<div class="setting-head"><div><h3>Откуда слова</h3><p>Орфоэпический минимум начальной школы и программа 4 класса.</p></div></div>' +
          '<div class="setting-body small muted">' +
            "Слова для постановки ударения из орфоэпического минимума для 4 класса. Нормы сверены с «Русским словесным ударением» М. В. Зарвы и «Большим орфоэпическим словарём русского языка»." +
            '<div class="note">Буква ё всегда ударная. В тренажёре она нажимается как обычная гласная; слова с двумя одинаковыми гласными проверяются по месту буквы в слове.</div>' +
          "</div>" +
        "</section>" +
      "</div>";
  }

  /* ---------- Запуск ---------- */
  function start(opts) {
    opts = opts || {};
    if (!dbReady()) { unavailable(); return; }
    if (!opts.force && location.hash === "#/accents/quiz") return;
    if (!opts.force && state().session && state().session.queue.length) {
      global.UI.confirm({
        title: "Начать новую тренировку?",
        text: "Незаконченная тренировка закроется. Ответы, которые уже были, останутся в успехах.",
        confirmLabel: "Начать новую",
        danger: false
      }).then(function (ok) {
        if (!ok) return;
        var copy = {};
        Object.keys(opts).forEach(function (k) { copy[k] = opts[k]; });
        copy.force = true;
        start(copy);
      });
      return;
    }

    var available = opts.fids ? opts.fids.length : global.Accents.pool().length;
    if (!available) {
      global.UI.modal({
        title: "Пока нет подходящих слов",
        body: '<p class="lead" style="margin-top:0">С такими настройками не осталось ни одного слова.</p>' +
          '<p class="small muted">Выключи «Только трудные слова» в настройках ударений — и слова появятся.</p>',
        footer: '<button class="btn btn-ghost" data-close type="button">Закрыть</button>' +
          '<button class="btn btn-primary" data-go type="button">В настройки</button>'
      }).el.querySelector("[data-go]").addEventListener("click", function () {
        global.UI.closeModal();
        go("#/accents/settings");
      });
      return;
    }

    var count = Math.min(opts.count || (opts.fids ? opts.fids.length : state().settings.count), available);
    var session = global.Accents.create(count, opts);
    if (!session) { global.UI.toast("Не получилось собрать тренировку. Попробуй ещё раз."); return; }
    state().session = session;
    global.Store.saveNow();
    go("#/accents/quiz");
  }

  function startMistakes() {
    var fids = global.Accents.problemWords().map(function (p) { return p.fid; });
    if (!fids.length) { global.UI.toast("Трудных слов пока нет — ты молодец!"); return; }
    start({ fids: fids, count: fids.length });
  }

  function finishQuiz() {
    var sess = state().session;
    if (!sess) return;
    var mistakes = global.Accents.mistakesOfSession();
    var answers = Array.isArray(sess.answers) ? sess.answers.slice() : [];
    var planned = sess.planned;
    var hist = global.Accents.finish();
    if (!hist) return;
    lastResult = { hist: hist, mistakes: mistakes, answers: answers, planned: planned };
    go("#/accents/result");
  }

  function askExit() {
    global.UI.confirm({
      title: "Выйти из тренировки?",
      text: "Ответы уже сохранены. Незаконченную тренировку можно будет продолжить с главной.",
      confirmLabel: "Выйти",
      danger: false
    }).then(function (ok) {
      if (ok) {
        global.Store.flush();
        go("#/accents");
      }
    });
  }

  function resetAccents() {
    global.UI.confirm({
      title: "Сбросить прогресс ударений?",
      text: "Успехи, история, повторение и настройки раздела «Ударения» удалятся. Это нельзя отменить.",
      note: "Словарик и его успехи останутся на месте.",
      confirmLabel: "Сбросить ударения",
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      global.Store.resetAccents();
      lastResult = null;
      global.UI.toast("Прогресс ударений сброшен", "ok");
      settings();
    });
  }

  /* ---------- События ---------- */
  function onClick(e) {
    var t = e.target.closest("[data-aact]");
    if (!t) return;
    var act = t.getAttribute("data-aact");

    if (act === "start") { start(); }
    else if (act === "reload") { location.reload(); }
    else if (act === "continue") { go("#/accents/quiz"); }
    else if (act === "pick") {
      var pos = parseInt(t.getAttribute("data-pos"), 10);
      if (global.Accents.answer(pos)) quiz();
    }
    else if (act === "next") {
      var cur = state().session;
      if (!cur || !cur.answered) return;
      if (global.Accents.next()) quiz();
      else finishQuiz();
    }
    else if (act === "exit") { askExit(); }
    else if (act === "new-session") { lastResult = null; start(); }
    else if (act === "retry-mistakes") {
      var fids = (lastResult ? lastResult.mistakes : []).map(function (m) { return m.fid; });
      lastResult = null;
      if (fids.length) start({ fids: fids, count: fids.length });
      else start();
    }
    else if (act === "train-mistakes") { startMistakes(); }
    else if (act === "train-word") { start({ fids: [t.getAttribute("data-fid")], count: 1 }); }
    else if (act === "home") { lastResult = null; go("#/accents"); }
    else if (act === "stats") { go("#/accents/stats"); }
    else if (act === "words") { go("#/accents/words"); }
    else if (act === "settings") { go("#/accents/settings"); }
    else if (act === "mistakes") { go("#/accents/mistakes"); }
    else if (act === "reset") { resetAccents(); }
    else if (act === "toggle") {
      var key = t.getAttribute("data-key");
      if (key === "shuffle" || key === "srs" || key === "onlyMistakes") {
        state().settings[key] = !state().settings[key];
        t.classList.toggle("on", state().settings[key]);
        global.Store.touch();
        if (key === "onlyMistakes") settings();
      }
    }
    else if (act === "set-count") {
      state().settings.count = parseInt(t.getAttribute("data-count"), 10) || 10;
      global.Store.touch();
      settings();
    }
    else if (act === "filter-status") { wordsStatus = t.getAttribute("data-status"); words(); }
    else if (act === "filter-section") { wordsSection = t.getAttribute("data-section"); words(); }
  }

  function onInput(e) {
    if (e.target.id === "accent-search") {
      wordsQuery = e.target.value;
      var pos = e.target.selectionStart;
      words();
      var again = document.getElementById("accent-search");
      if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (err) {} }
    }
    if (e.target.id === "accent-count") {
      var v = parseInt(e.target.value, 10);
      if (v >= 4 && v <= global.ACCENTS_DB.meta.form_count) {
        state().settings.count = v;
        global.Store.touch();
      }
    }
  }

  function onChange(e) {
    if (e.target.id === "accent-count") {
      var v = parseInt(e.target.value, 10);
      state().settings.count = Math.max(4, Math.min(global.ACCENTS_DB.meta.form_count, isFinite(v) ? v : 10));
      global.Store.touch();
      settings();
    }
  }

  function onKey(e) {
    if (location.hash !== "#/accents/quiz") return;
    if (document.body.classList.contains("modal-open")) return;
    var sess = state().session;
    if (!sess) return;
    var answered = sess.answered;

    if (e.key === "Escape") { e.preventDefault(); askExit(); return; }
    if (answered && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      if (global.Accents.next()) quiz();
      else finishQuiz();
      return;
    }
    if (answered) return;
    var n = parseInt(e.key, 10);
    if (n >= 1 && n <= 9) {
      var it = global.Accents.current();
      if (!it) return;
      var vp = global.Accents.vowelPositions(it.form);
      if (vp[n - 1] !== undefined) {
        e.preventDefault();
        if (global.Accents.answer(vp[n - 1])) quiz();
      }
    }
  }

  function render(name) {
    if (!dbReady()) { unavailable(); return; }
    if (name === "accents" || name === "accents-home") home();
    else if (name === "accents-quiz") quiz();
    else if (name === "accents-result") result();
    else if (name === "accents-stats") stats();
    else if (name === "accents-words") words();
    else if (name === "accents-settings") settings();
    else if (name === "accents-mistakes") mistakes();
    else home();
  }

  document.addEventListener("click", onClick);
  document.addEventListener("keydown", onKey);
  main.addEventListener("input", onInput);
  main.addEventListener("change", onChange);

  global.AccentsUI = {
    render: render,
    hasResult: function () { return !!(lastResult && lastResult.hist); }
  };
})(window);
