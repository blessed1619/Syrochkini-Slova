(function (global) {
  "use strict";

  function int(value) {
    return typeof value === "number" && isFinite(value) && value > 0 ? Math.round(value) : 0;
  }

  function totals(state, scope) {
    var words = state && state.totals ? state.totals : {};
    var accents = state && state.accents && state.accents.totals ? state.accents.totals : {};
    var w = { answers: int(words.answers), correct: int(words.correct) };
    var a = { answers: int(accents.answers), correct: int(accents.correct) };
    if (scope === "words") return w;
    if (scope === "accents") return a;
    return { answers: w.answers + a.answers, correct: w.correct + a.correct };
  }

  function view(state, scope) {
    var t = totals(state, scope);
    var answers = t.answers;
    var correct = Math.min(t.correct, answers);
    var wrong = Math.max(0, answers - correct);
    var correctPct = answers ? Math.round(100 * correct / answers) : 0;
    var wrongPct = answers ? 100 - correctPct : 0;
    return {
      answers: answers,
      correct: correct,
      wrong: wrong,
      correctPct: correctPct,
      wrongPct: wrongPct
    };
  }

  function label(scope) {
    if (scope === "words") return "Словарик";
    if (scope === "accents") return "Ударения";
    return "Всё вместе";
  }

  global.Stats = {
    totals: totals,
    view: view,
    label: label
  };
})(window);
