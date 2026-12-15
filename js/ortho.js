/* Орфографический движок: выбор проверяемой буквы, варианты ответа, разбор орфограммы.
   Работает как обычный скрипт (без ES-модулей), чтобы приложение открывалось по file://. */
(function (global) {
  "use strict";

  var VOWELS = "аеёиоуыэюя";
  var HISSING = "жшчщц";
  var SILENT = {
    "стн": "т",
    "здн": "д",
    "вств": "в",
    "лнц": "л",
    "рдц": "д",
    "стл": "т",
    "нтск": "т",
    "стск": "т"
  };

  var CONFUSION = {
    "а": ["о", "я", "е"],
    "о": ["а", "е", "ё"],
    "е": ["и", "я", "ё"],
    "ё": ["о", "и", "у"],
    "и": ["е", "ы", "я"],
    "ы": ["и", "е", "а"],
    "у": ["ю", "о", "а"],
    "ю": ["у", "ё", "я"],
    "я": ["е", "и", "а"],
    "э": ["е", "и", "а"],
    "б": ["п", "в", "д"],
    "в": ["ф", "б", "т"],
    "г": ["к", "х", "д"],
    "д": ["т", "б", "г"],
    "ж": ["ш", "з", "ч"],
    "з": ["с", "ж", "ц"],
    "к": ["г", "х", "т"],
    "л": ["м", "н", "р"],
    "м": ["н", "л", "б"],
    "н": ["м", "л", "д"],
    "п": ["б", "т", "ф"],
    "р": ["л", "н", "д"],
    "с": ["з", "ш", "ц"],
    "т": ["д", "п", "к"],
    "ф": ["в", "п", "х"],
    "х": ["г", "к", "ц"],
    "ц": ["с", "ч", "т"],
    "ч": ["ш", "щ", "ц"],
    "ш": ["ж", "с", "щ"],
    "щ": ["ш", "ч", "с"]
  };

  /* Слова, где проверяемая буква задана осознанно (омонимы и классические ловушки). */
  var PREFERRED = {
    "компания": "о",
    "кампания": "а",
    "касатка": "а",
    "косатка": "о",
    "брошюра": "ю",
    "парашют": "ю",
    "жюри": "ю",
    "винегрет": "и",
    "дирижёр": "ё",
    "режиссёр": "ё",
    "берёза": "ё",
    "берёзовый": "ё",
    "цыплёнок": "ы",
    "цыган": "ы",
    "цыганский": "ы",
    "цыпочки": "ы",
    "цитата": "и",
    "цитировать": "и",
    "цилиндр": "и",
    "цилиндрический": "и",
    "цивилизация": "и",
    "циклон": "и",
    "цивилизованный": "и",
    "цивилизационный": "и",
    "панцирь": "и",
    "шеренга": "е",
    "чемпион": "е",
    "чемпионский": "е",
    "тростник": "т",
    "тростниковый": "т",
    "сверстник": "т",
    "ровесник": "с",
    "искусный": "с",
    "искусство": "с"
  };

  function isVowel(ch) {
    return VOWELS.indexOf(ch) !== -1;
  }

  function lower(s) {
    return String(s).toLowerCase().replace(/ё/g, "ё");
  }

  /* Позиции букв, которые вообще можно пропустить. */
  function letterPositions(form) {
    var res = [];
    for (var i = 0; i < form.length; i++) {
      var ch = form.charAt(i);
      if (!/[а-яё]/.test(ch)) continue;
      if ("ьъй".indexOf(ch) !== -1) continue;
      var prev = form.charAt(i - 1);
      var next = form.charAt(i + 1);
      if (prev === ch || next === ch) continue; /* удвоенные не пропускаем: ответ был бы виден */
      res.push(i);
    }
    return res;
  }

  function silentInfo(form, i) {
    for (var cluster in SILENT) {
      if (!Object.prototype.hasOwnProperty.call(SILENT, cluster)) continue;
      var from = i - cluster.length + 1;
      for (var start = from; start <= i; start++) {
        if (start < 0) continue;
        if (form.substr(start, cluster.length) !== cluster) continue;
        var offset = i - start;
        if (cluster.charAt(offset) === SILENT[cluster]) {
          return cluster;
        }
      }
    }
    return null;
  }

  function wordStart(form, i) {
    var k = i;
    while (k > 0 && /[а-яё]/.test(form.charAt(k - 1))) k--;
    return k;
  }

  /* Оценка «трудности» буквы в позиции i. */
  function scoreAt(form, i) {
    var ch = form.charAt(i);
    var prev = form.charAt(i - 1);
    var score = 0;
    var tags = [];
    var ws = wordStart(form, i);

    if (ch === "ё") {
      score += 110;
      tags.push("yo");
    }

    if (isVowel(ch)) {
      score += i === 0 ? 10 : 34;
      if (i > ws) score += 6;
      if (prev && "жшчщ".indexOf(prev) !== -1) {
        if (ch === "о" || ch === "ё") {
          score += 45;
          tags.push("hiss");
        } else if (ch === "ю") {
          score += 50;
          tags.push("hiss");
        }
      }
      if (prev === "ц" && (ch === "и" || ch === "ы")) {
        score += 44;
        tags.push("cy");
      }
      if (form.substr(ws, 2) === "пр" && i === ws + 2 && (ch === "е" || ch === "и")) {
        score += 34;
        tags.push("pre");
      }
    } else {
      score += 8;
      var cluster = silentInfo(form, i);
      if (cluster) {
        score += 62;
        tags.push("silent");
      }
      if (i === 0) score -= 6;
      if (!isVowel(prev) && prev !== "" && prev !== "ь" && prev !== "ъ") score += 10;
      if (!isVowel(form.charAt(i + 1)) && i + 1 < form.length) score += 8;
    }

    return { score: score, tags: tags, index: i, letter: ch };
  }

  /* Список кандидатов, отсортированный по убыванию трудности. */
  function candidates(form, overrideLetter) {
    form = lower(form);
    var positions = letterPositions(form);
    var scored = positions.map(function (i) {
      return scoreAt(form, i);
    });

    scored.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.index - b.index;
    });

    var want = overrideLetter || PREFERRED[form];
    if (want) {
      var best = -1;
      for (var k = 0; k < scored.length; k++) {
        if (scored[k].letter === want) { best = k; break; }
      }
      if (best > 0) {
        var item = scored.splice(best, 1)[0];
        scored.unshift(item);
      }
    }
    return scored;
  }

  /* Итоговый вопрос: позиция пропуска + варианты ответа. */
  function makeGap(form, attempt, overrideLetter) {
    form = lower(form);
    var list = candidates(form, overrideLetter);
    var pool = list.filter(function (c) { return c.score >= 30; });
    if (!pool.length) pool = list.slice(0, 1);

    /* разные буквы в приоритете: при повторе слова пропуск меняется */
    var uniq = [];
    var seen = {};
    for (var i = 0; i < pool.length && uniq.length < 3; i++) {
      if (!seen[pool[i].letter]) {
        seen[pool[i].letter] = true;
        uniq.push(pool[i]);
      }
    }
    if (!uniq.length) uniq = pool.slice(0, 1);

    var pick;
    if (overrideLetter && list.length && list[0].letter === overrideLetter) {
      /* ручной выбор буквы в карточке слова: не ротируем */
      pick = list[0];
    } else {
      pick = uniq[Math.abs(attempt || 0) % uniq.length];
    }

    var options = buildOptions(pick.letter);
    return {
      index: pick.index,
      letter: pick.letter,
      tags: pick.tags,
      pattern: describe(pick, form),
      options: options,
      masked: form.slice(0, pick.index) + " " + form.slice(pick.index + 1)
    };
  }

  function buildOptions(letter) {
    var conf = CONFUSION[letter] || [];
    var opts = [letter];
    for (var i = 0; i < conf.length && opts.length < 4; i++) {
      if (opts.indexOf(conf[i]) === -1) opts.push(conf[i]);
    }
    return opts;
  }

  function describe(pick, form) {
    if (pick.tags.indexOf("yo") !== -1) return "Буква ё";
    if (pick.tags.indexOf("silent") !== -1) return "Непроизносимая согласная";
    if (pick.tags.indexOf("cy") !== -1) return "Буква и/ы после ц";
    if (pick.tags.indexOf("hiss") !== -1) return "Гласная после шипящей";
    if (pick.tags.indexOf("pre") !== -1) return "Гласная в начале пре-/при-";
    if (isVowel(pick.letter)) return "Безударная гласная";
    return "Согласная, которую легко перепутать";
  }

  /* Удвоенные согласные в слове — для подсказки после ответа. */
  function doubles(form) {
    var found = [];
    var m = form.match(/([а-яё])\1/g);
    if (m) {
      m.forEach(function (x) {
        if (found.indexOf(x) === -1) found.push(x);
      });
    }
    return found;
  }

  /* Ожидаемые ответы с учётом ё/е. */
  function accepts(letter) {
    if (letter === "ё") return ["ё", "е"];
    return [letter];
  }

  function check(answer, letter) {
    var a = lower(String(answer || "").trim());
    if (!a) return { ok: false, empty: true };
    var acc = accepts(letter);
    var ok = acc.indexOf(a) !== -1;
    return {
      ok: ok,
      yo: ok && letter === "ё" && a === "е"
    };
  }

  global.Ortho = {
    makeGap: makeGap,
    candidates: candidates,
    check: check,
    accepts: accepts,
    doubles: doubles,
    isVowel: isVowel,
    describePattern: describe,
    PREFERRED: PREFERRED
  };
})(window);
