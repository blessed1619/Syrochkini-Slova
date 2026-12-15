/* Мелкие UI-помощники: экранирование, иконки, тосты, модальные окна, форматирование. */
(function (global) {
  "use strict";

  var ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1v-9.5Z"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5v-13Z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5A1.5 1.5 0 0 0 20 18.5v-13Z"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 15v-3M12 15V8M16 15v-5M20 15v-8"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9v.09a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1Z"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4 2.8 20h18.4L12 4Z"/><path d="M12 10v4M12 17.2v.1"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.2 4.2L19 7"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 6.1"/><path d="M20 5v6h-6"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M5 19h14"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V5M7.5 9.5 12 5l4.5 4.5"/><path d="M5 19h14"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4.8h6V7M6.5 7l.8 12.2h9.4L17.5 7"/><path d="M10 11v5M14 11v5"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.4"/><path d="m16 16 4.2 4.2"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5-11-6.5Z"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="8.2"/><path d="M12 7.5V12l3 2"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/><path d="M18.5 16.5 19 18l1.5.5L19 19l-.5 1.5L18 19l-1.5-.5L18 18l.5-1.5Z"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="m12 3 8.5 4.6L12 12.2 3.5 7.6 12 3Z"/><path d="m3.5 12 8.5 4.6 8.5-4.6"/><path d="m3.5 16.4 8.5 4.6 8.5-4.6"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.3l6.1-.7L12 3Z"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.4S4.6 16 4.6 10.2A4.2 4.2 0 0 1 12 7.5a4.2 4.2 0 0 1 7.4 2.7C19.4 16 12 20.4 12 20.4Z"/></svg>'
  };

  /* Маскот «Сырочкиных слов» — лягушка Сырочка. Один персонаж в пяти настроениях:
     wave (здоровается), happy (радуется), cheer (ликует), think (задумалась),
     support (поддерживает после ошибки). Рисунок встроенный, без внешних файлов. */
  function frog(mood, cls) {
    mood = mood || "wave";
    var eyes;
    if (mood === "happy" || mood === "cheer") {
      eyes = '<path d="M45 48 Q55 36 65 48" stroke="#1B3D2F" stroke-width="4.2" stroke-linecap="round" fill="none"/>' +
             '<path d="M95 48 Q105 36 115 48" stroke="#1B3D2F" stroke-width="4.2" stroke-linecap="round" fill="none"/>';
    } else if (mood === "think") {
      eyes = '<circle cx="60" cy="43" r="8" fill="#1B3D2F"/><circle cx="64" cy="40" r="2.6" fill="#fff"/>' +
             '<circle cx="107" cy="48" r="7.5" fill="#1B3D2F"/><circle cx="110" cy="45" r="2.4" fill="#fff"/>' +
             '<path d="M96 32 Q106 26 116 31" stroke="#1B3D2F" stroke-width="3" stroke-linecap="round" fill="none"/>';
    } else if (mood === "support") {
      eyes = '<circle cx="57" cy="50" r="8" fill="#1B3D2F"/><circle cx="61" cy="47" r="2.6" fill="#fff"/>' +
             '<circle cx="103" cy="50" r="8" fill="#1B3D2F"/><circle cx="107" cy="47" r="2.6" fill="#fff"/>' +
             '<path d="M43 34 Q55 29 66 34" stroke="#1B3D2F" stroke-width="3" stroke-linecap="round" fill="none"/>' +
             '<path d="M94 34 Q105 29 117 34" stroke="#1B3D2F" stroke-width="3" stroke-linecap="round" fill="none"/>';
    } else {
      eyes = '<circle cx="57" cy="48" r="8" fill="#1B3D2F"/><circle cx="61" cy="45" r="2.8" fill="#fff"/>' +
             '<circle cx="103" cy="48" r="8" fill="#1B3D2F"/><circle cx="107" cy="45" r="2.8" fill="#fff"/>';
    }

    var mouth;
    if (mood === "cheer") {
      mouth = '<path d="M57 79 Q80 115 103 79 Z" fill="#245C3A"/><ellipse cx="80" cy="96" rx="10" ry="5.5" fill="#FF8FA3"/>';
    } else if (mood === "happy") {
      mouth = '<path d="M61 80 Q80 107 99 80 Z" fill="#245C3A"/><ellipse cx="80" cy="93" rx="8.5" ry="4.6" fill="#FF8FA3"/>';
    } else if (mood === "think") {
      mouth = '<ellipse cx="80" cy="87" rx="6" ry="7" fill="#245C3A"/>';
    } else if (mood === "support") {
      mouth = '<path d="M67 84 Q80 94 93 84" stroke="#245C3A" stroke-width="4" stroke-linecap="round" fill="none"/>';
    } else {
      mouth = '<path d="M62 80 Q80 96 98 80" stroke="#245C3A" stroke-width="4" stroke-linecap="round" fill="none"/>';
    }

    var arms;
    if (mood === "cheer") {
      arms = '<path d="M45 108 Q30 94 24 73" stroke="#6FCB55" stroke-width="12" stroke-linecap="round" fill="none"/>' +
             '<circle cx="22" cy="69" r="10" fill="#8EDD6A"/>' +
             '<path d="M115 108 Q130 94 136 73" stroke="#6FCB55" stroke-width="12" stroke-linecap="round" fill="none"/>' +
             '<circle cx="138" cy="69" r="10" fill="#8EDD6A"/>';
    } else if (mood === "happy") {
      arms = '<path d="M46 106 Q32 108 24 100" stroke="#6FCB55" stroke-width="12" stroke-linecap="round" fill="none"/>' +
             '<circle cx="21" cy="98" r="9" fill="#8EDD6A"/>' +
             '<path d="M114 106 Q128 108 136 100" stroke="#6FCB55" stroke-width="12" stroke-linecap="round" fill="none"/>' +
             '<circle cx="139" cy="98" r="9" fill="#8EDD6A"/>';
    } else if (mood === "wave") {
      arms = '<ellipse cx="38" cy="116" rx="10" ry="15" transform="rotate(20 38 116)" fill="#6FCB55"/>' +
             '<path d="M116 106 Q134 96 144 78" stroke="#6FCB55" stroke-width="12" stroke-linecap="round" fill="none"/>' +
             '<circle cx="147" cy="73" r="10" fill="#8EDD6A"/>' +
             '<path d="M142 66 L138 61 M149 63 L149 58 M156 66 L161 62" stroke="#6FCB55" stroke-width="4" stroke-linecap="round"/>';
    } else {
      arms = '<ellipse cx="40" cy="116" rx="10" ry="15" transform="rotate(22 40 116)" fill="#6FCB55"/>' +
             '<ellipse cx="120" cy="116" rx="10" ry="15" transform="rotate(-22 120 116)" fill="#6FCB55"/>';
    }

    var extras = "";
    if (mood === "happy" || mood === "cheer") {
      extras =
        '<g fill="#FFC93C"><path d="M132 24 l3.2 7.2 7.8.8 -5.8 5.2 1.7 7.6 -6.9 -4 -6.9 4 1.7 -7.6 -5.8 -5.2 7.8 -.8z"/>' +
        '<path d="M24 36 l2.2 5 5.4.6 -4 3.6 1.2 5.3 -4.8 -2.8 -4.8 2.8 1.2 -5.3 -4 -3.6 5.4 -.6z" opacity=".85"/>' +
        '<circle cx="142" cy="52" r="3.4"/><circle cx="18" cy="64" r="2.8" opacity=".8"/></g>';
    } else if (mood === "think") {
      extras = '<circle cx="132" cy="28" r="17" fill="#FFF3C4" stroke="#E0A100" stroke-width="2.4"/>' +
        '<text x="132" y="36" text-anchor="middle" font-size="22" font-weight="800" fill="#B87A00" font-family="Trebuchet MS, Arial, sans-serif">?</text>';
    } else if (mood === "support") {
      extras = '<path d="M80 143 C73 135 62 137 62 146 C62 154 75 160 80 163 C85 160 98 154 98 146 C98 137 87 135 80 143 Z" fill="#FF9AAE" transform="translate(0 -25)"/>';
    } else if (mood === "wave") {
      extras = '<g fill="#FFC93C"><circle cx="138" cy="40" r="4"/><path d="M126 30 l1.8 4 4.2.4 -3.2 2.8 1 4.2 -3.8 -2.2 -3.8 2.2 1 -4.2 -3.2 -2.8 4.2 -.4z" opacity=".9"/></g>';
    }

    return '<span class="frog mascot frog-' + esc(mood) + (cls ? " " + cls : "") + '" aria-hidden="true">' +
      '<svg viewBox="0 0 160 164" xmlns="http://www.w3.org/2000/svg" fill="none">' +
        '<ellipse cx="30" cy="144" rx="22" ry="10" fill="#4EAE4A"/>' +
        '<ellipse cx="130" cy="144" rx="22" ry="10" fill="#4EAE4A"/>' +
        arms +
        '<ellipse cx="80" cy="112" rx="43" ry="36" fill="#6FCB55"/>' +
        '<ellipse cx="80" cy="120" rx="27" ry="21" fill="#FBF5CF"/>' +
        '<ellipse cx="80" cy="74" rx="56" ry="43" fill="#7ED65F"/>' +
        '<ellipse cx="56" cy="56" rx="17" ry="8" fill="#9AE67C" opacity=".55"/>' +
        '<circle cx="55" cy="45" r="20" fill="#fff" stroke="#4EAE4A" stroke-width="3"/>' +
        '<circle cx="105" cy="45" r="20" fill="#fff" stroke="#4EAE4A" stroke-width="3"/>' +
        eyes +
        '<circle cx="74" cy="69" r="2" fill="#3F8E3B"/><circle cx="86" cy="69" r="2" fill="#3F8E3B"/>' +
        '<ellipse cx="35" cy="80" rx="9" ry="6" fill="#FFB3A7" opacity=".8"/>' +
        '<ellipse cx="125" cy="80" rx="9" ry="6" fill="#FFB3A7" opacity=".8"/>' +
        mouth +
        extras +
      '</svg></span>';
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function icon(name, cls) {
    return '<span class="' + (cls || "ico") + '" aria-hidden="true">' + (ICONS[name] || "") + "</span>";
  }

  function plural(n, forms) {
    var a = Math.abs(n) % 100;
    var b = a % 10;
    if (a > 10 && a < 20) return forms[2];
    if (b > 1 && b < 5) return forms[1];
    if (b === 1) return forms[0];
    return forms[2];
  }

  function pad(n) { return n < 10 ? "0" + n : "" + n; }

  function fmtDate(ts) {
    if (!ts) return "—";
    var d = new Date(ts);
    return pad(d.getDate()) + "." + pad(d.getMonth() + 1) + "." + d.getFullYear();
  }

  function fmtDateTime(ts) {
    if (!ts) return "—";
    var d = new Date(ts);
    return fmtDate(ts) + ", " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function fmtRelative(ts) {
    if (!ts) return "не проверялось";
    var diff = Date.now() - ts;
    var min = Math.round(diff / 60000);
    if (min < 1) return "только что";
    if (min < 60) return min + " " + plural(min, ["минуту", "минуты", "минут"]) + " назад";
    var h = Math.round(min / 60);
    if (h < 24) return h + " " + plural(h, ["час", "часа", "часов"]) + " назад";
    var d = Math.round(h / 24);
    if (d < 30) return d + " " + plural(d, ["день", "дня", "дней"]) + " назад";
    return fmtDate(ts);
  }

  function fmtDue(ts) {
    if (!ts) return "—";
    var diff = ts - Date.now();
    if (diff <= 0) return "сейчас";
    var min = Math.round(diff / 60000);
    if (min < 60) return "через " + min + " " + plural(min, ["минуту", "минуты", "минут"]);
    var h = Math.round(min / 60);
    if (h < 24) return "через " + h + " " + plural(h, ["час", "часа", "часов"]);
    var d = Math.round(h / 24);
    return "через " + d + " " + plural(d, ["день", "дня", "дней"]);
  }

  function fmtDuration(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    if (m === 0) return s + " с";
    return m + " мин " + pad(s) + " с";
  }

  function toast(msg, type) {
    var wrap = document.getElementById("toast-wrap");
    if (!wrap) return;
    var el = document.createElement("div");
    el.className = "toast" + (type ? " " + type : "");
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(function () {
      el.style.transition = "opacity .25s ease, transform .25s ease";
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      setTimeout(function () { el.remove(); }, 260);
    }, 3200);
  }

  var modalCleanup = null;

  function closeModal() {
    var root = document.getElementById("modal-root");
    if (root) root.innerHTML = "";
    document.body.style.overflow = "";
    document.body.classList.remove("modal-open");
    if (modalCleanup) { modalCleanup(); modalCleanup = null; }
  }

  function openModal(opts) {
    closeModal();
    var root = document.getElementById("modal-root");
    var back = document.createElement("div");
    back.className = "modal-backdrop";
    back.setAttribute("role", "dialog");
    back.setAttribute("aria-modal", "true");
    back.innerHTML =
      '<div class="modal" tabindex="-1">' +
        '<div class="modal-head"><h3>' + esc(opts.title || "") + "</h3>" +
          '<button class="icon-btn" data-close type="button" aria-label="Закрыть">' + ICONS.x + "</button>" +
        "</div>" +
        '<div class="modal-body">' + (opts.body || "") + "</div>" +
        (opts.footer ? '<div class="modal-foot">' + opts.footer + "</div>" : "") +
      "</div>";
    root.appendChild(back);

    var prevFocus = document.activeElement;
    var box = back.querySelector(".modal");
    setTimeout(function () { box.focus(); }, 10);

    function onKey(e) {
      if (e.key === "Escape") { e.preventDefault(); close(); }
    }
    function onBackdrop(e) {
      if (e.target === back) close();
    }
    function close() {
      document.removeEventListener("keydown", onKey);
      closeModal();
      if (prevFocus && prevFocus.focus) prevFocus.focus();
      if (opts.onClose) opts.onClose();
    }
    modalCleanup = function () {
      document.removeEventListener("keydown", onKey);
    };
    document.addEventListener("keydown", onKey);
    back.addEventListener("click", onBackdrop);
    back.querySelectorAll("[data-close]").forEach(function (b) {
      b.addEventListener("click", close);
    });
    document.body.style.overflow = "hidden";
    document.body.classList.add("modal-open");
    return { close: close, el: back };
  }

  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      var m = openModal({
        title: opts.title || "Подтвердите",
        body: '<p class="lead" style="margin-top:0">' + esc(opts.text || "") + "</p>" +
              (opts.note ? '<p class="small muted">' + esc(opts.note) + "</p>" : ""),
        footer: '<button class="btn btn-ghost" data-no type="button">Отмена</button>' +
                '<button class="btn ' + (opts.danger ? "btn-danger" : "btn-primary") + '" data-yes type="button">' +
                esc(opts.confirmLabel || "Подтвердить") + "</button>",
        onClose: function () { resolve(false); }
      });
      m.el.querySelector("[data-yes]").addEventListener("click", function () {
        resolve(true);
        m.close();
      });
      m.el.querySelector("[data-no]").addEventListener("click", function () {
        resolve(false);
        m.close();
      });
    });
  }

  function scrollTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  global.UI = {
    esc: esc,
    icon: icon,
    frog: frog,
    plural: plural,
    fmtDate: fmtDate,
    fmtDateTime: fmtDateTime,
    fmtRelative: fmtRelative,
    fmtDue: fmtDue,
    fmtDuration: fmtDuration,
    toast: toast,
    modal: openModal,
    closeModal: closeModal,
    confirm: confirmDialog,
    scrollTop: scrollTop
  };
})(window);