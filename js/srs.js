/* Система интервального повторения (SRS) и статусы слов. */
(function (global) {
  "use strict";

  /* Интервалы в днях для коробок 0..5 */
  var INTERVALS = [0.007, 1, 3, 7, 16, 35];
  var MASTER_BOX = 4;

  function nowMs() {
    return Date.now();
  }

  function newRecord() {
    return {
      attempts: 0,
      correct: 0,
      wrong: 0,
      streak: 0,
      box: 0,
      due: 0,
      last: 0
    };
  }

  function statusOf(r) {
    if (!r || !r.attempts) return "new";
    if (r.box >= MASTER_BOX) return "mastered";
    if (r.wrong === 0 && r.streak >= 2) return "review";
    if (r.box >= 2) return "review";
    return "learning";
  }

  function isMastered(r) {
    return !!(r && r.box >= MASTER_BOX);
  }

  function isDue(r) {
    return !!(r && r.attempts && r.box < MASTER_BOX && r.due > 0 && r.due <= Date.now());
  }

  function boxInterval(box) {
    if (box < 0) box = 0;
    if (box >= INTERVALS.length) box = INTERVALS.length - 1;
    return INTERVALS[box];
  }

  /* Оценка ответа: обновляет запись word, возвращает её копию изменившегося. */
  function grade(r, ok) {
    var t = Date.now();
    if (!r) r = newRecord();
    r.attempts++;
    r.last = t;
    if (ok) {
      r.correct++;
      r.streak++;
      r.box = Math.min(r.box + 1, INTERVALS.length - 1);
      r.due = t + boxInterval(r.box) * 86400000;
    } else {
      r.wrong++;
      r.streak = 0;
      r.box = 0;
      r.due = t + boxInterval(0) * 86400000;
    }
    return r;
  }

  /* Общий % точности по записям (без учёта «новых»). */
  function accuracy(recs) {
    var a = 0, c = 0;
    Object.keys(recs || {}).forEach(function (k) {
      a += recs[k].attempts || 0;
      c += recs[k].correct || 0;
    });
    return a ? Math.round(100 * c / a) : 0;
  }

  var listStatuses = ["new", "learning", "review", "mastered"];
  var statusTitle = {
    new: "Новое",
    learning: "Учу",
    review: "Повторяю",
    mastered: "Знаю!"
  };

  global.SRS = {
    nowMs: nowMs,
    newRecord: newRecord,
    statusOf: statusOf,
    isMastered: isMastered,
    isDue: isDue,
    boxInterval: boxInterval,
    grade: grade,
    accuracy: accuracy,
    listStatuses: listStatuses,
    statusTitle: statusTitle
  };
})(window);