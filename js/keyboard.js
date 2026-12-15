(function (global) {
  "use strict";

  var ALPHABET = "абвгдеёжзийклмнопрстуфхцчшщъыьэюя";

  function chunk(str, size) {
    var out = [];
    for (var i = 0; i < str.length; i += size) out.push(str.slice(i, i + size).split(""));
    return out;
  }

  var ALPHABET_ROWS = chunk(ALPHABET, 11);

  var YTSUKEN_ROWS = [
    "йцукенгшщзхъ".split(""),
    "фывапролджэ".split(""),
    "ячсмитьбюё".split("")
  ];

  function rows(layout) {
    return layout === "ytsuken" ? YTSUKEN_ROWS : ALPHABET_ROWS;
  }

  function letters(layout) {
    var out = [];
    rows(layout).forEach(function (row) {
      row.forEach(function (ch) { out.push(ch); });
    });
    return out;
  }

  function isValid(layout) {
    var all = letters(layout);
    if (all.length !== ALPHABET.length) return false;
    var seen = {};
    for (var i = 0; i < all.length; i++) {
      if (ALPHABET.indexOf(all[i]) === -1 || seen[all[i]]) return false;
      seen[all[i]] = true;
    }
    return true;
  }

  global.Keyboard = {
    ALPHABET: ALPHABET,
    rows: rows,
    letters: letters,
    isValid: isValid,
    ALPHABET_ROWS: ALPHABET_ROWS,
    YTSUKEN_ROWS: YTSUKEN_ROWS
  };
})(window);
