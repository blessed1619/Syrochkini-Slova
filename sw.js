/* Сырочкины слова — service worker.
   Шаблон: tools/sw.template.js. Рабочий файл app/sw.js генерируется
   скриптом tools/build_sw.py (версия = хеш содержимого файлов).

   Принцип приватности: кэшируются только файлы приложения. Пользовательские
   данные (IndexedDB/localStorage) воркер не читает, не кэширует и никуда
   не отправляет; сетевые запросы ограничены своим origin. */
"use strict";

var VERSION = "v4-8d770e44f2";
var ICON_VERSION = "c8e19316d209";
var CACHE = "syrochkini-" + VERSION;
var SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/styles.css",
  "./js/words.js",
  "./js/accents-words.js",
  "./js/ortho.js",
  "./js/srs.js",
  "./js/store.js",
  "./js/ui.js",
  "./js/theme.js",
  "./js/keyboard.js",
  "./js/quiz.js",
  "./js/stats.js",
  "./js/accents.js",
  "./js/accents-ui.js",
  "./js/app.js",
  "./js/snow.js",
  "./icons/ny2027-favicon.svg?v=c8e19316d209",
  "./icons/ny2027-icon-192.png?v=c8e19316d209",
  "./icons/ny2027-icon-512.png?v=c8e19316d209",
  "./icons/ny2027-icon-maskable-512.png?v=c8e19316d209",
  "./icons/ny2027-apple-touch-icon-180.png?v=c8e19316d209",
  "./data/words.json",
  "./data/accents.json"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(SHELL);
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (key) {
          return key.indexOf("syrochkini-") === 0 && key !== CACHE;
        }).map(function (key) {
          return caches.delete(key);
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;

  var url;
  try {
    url = new URL(request.url);
  } catch (e) {
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  /* Сам service worker не кэшируем: его обновления обслуживает браузер. */
  if (url.pathname.slice(-6) === "/sw.js") {
    event.respondWith(fetch(request));
    return;
  }

  /* manifest.json: сначала сеть, чтобы браузер быстрее получал новые
     версионированные URL иконок; без сети — копия из кэша. */
  if (url.pathname.slice(-14) === "/manifest.json") {
    event.respondWith(
      fetch(request).then(function (response) {
        if (response && response.status === 200) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put("./manifest.json", copy);
          });
        }
        return response;
      }).catch(function () {
        return caches.match(request).then(function (hit) {
          return hit || caches.match("./manifest.json");
        });
      })
    );
    return;
  }

  /* Навигация: сначала сеть, при отсутствии — сохранённая оболочка. */
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then(function (response) {
        if (response && response.status === 200) {
          var copy = response.clone();
          /* Храним только оболочку, без URL с параметрами. */
          caches.open(CACHE).then(function (cache) {
            cache.put("./index.html", copy);
          });
        }
        return response;
      }).catch(function () {
        return caches.match(request).then(function (hit) {
          return hit || caches.match("./index.html");
        });
      })
    );
    return;
  }

  /* Ресурсы: из кэша сразу, обновление — в фоне.
     Для старых ссылок на иконки без ?v=... при отсутствии сети отдаём
     актуальную версионированную иконку из precache (без дублирования в кэше). */
  event.respondWith(
    caches.match(request).then(function (hit) {
      if (hit) return hit;
      if (!url.search && url.pathname.indexOf("/icons/") !== -1) {
        return caches.match(url.origin + url.pathname + "?v=" + ICON_VERSION);
      }
      return undefined;
    }).then(function (hit) {
      var network = fetch(request).then(function (response) {
        if (response && response.status === 200 && response.type === "basic") {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put(request, copy);
          });
        }
        return response;
      }).catch(function () {
        return hit;
      });
      return hit || network;
    })
  );
});
