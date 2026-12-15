(function (global) {
  "use strict";

  var canvas = null;
  var ctx = null;
  var particles = [];
  var raf = 0;
  var running = false;
  var width = 0;
  var height = 0;
  var dpr = 1;
  var last = 0;
  var resizeTimer = 0;
  var reduce = null;

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  function isNewYear() {
    return document.documentElement.getAttribute("data-theme") === "newyear";
  }

  function reduced() {
    return !!(reduce && reduce.matches);
  }

  function canRun() {
    return isNewYear() && !document.hidden && !reduced();
  }

  function ensureCanvas() {
    if (canvas) return;
    canvas = document.createElement("canvas");
    canvas.id = "snow-canvas";
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);
    ctx = canvas.getContext("2d");
  }

  function resize() {
    if (!canvas) return;
    width = global.innerWidth || document.documentElement.clientWidth;
    height = global.innerHeight || document.documentElement.clientHeight;
    dpr = Math.min(global.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function seed() {
    particles = [];
    var count = Math.max(16, Math.min(40, Math.round(width / 26)));
    for (var i = 0; i < count; i++) {
      var big = i % 7 === 0;
      particles.push({
        x: rand(0, width),
        baseX: 0,
        y: rand(0, height),
        r: rand(0.8, 1.8) + (big ? 0.6 : 0),
        vy: rand(8, 19) + (big ? 2 : 0),
        sway: rand(3, 9),
        phase: rand(0, Math.PI * 2),
        speed: rand(0.25, 0.6),
        alpha: rand(0.62, 0.88) + (big ? 0.04 : 0)
      });
      particles[i].baseX = particles[i].x;
    }
  }

  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    ctx.shadowColor = "rgba(47, 112, 70, .28)";
    ctx.shadowBlur = 2.2;
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 255, 255, " + p.alpha + ")";
      ctx.fill();
      ctx.lineWidth = 0.55;
      ctx.strokeStyle = "rgba(104, 150, 120, .22)";
      ctx.stroke();
    }
  }

  function loop(ts) {
    if (!running) return;
    var dt = (ts - last) / 1000;
    last = ts;
    if (!isFinite(dt) || dt < 0) dt = 0;
    if (dt > 0.05) dt = 0.05;
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      p.phase += p.speed * dt;
      p.y += p.vy * dt;
      p.x = p.baseX + Math.sin(p.phase) * p.sway;
      if (p.y > height + p.r) {
        p.y = -p.r - rand(0, 30);
        p.baseX = rand(0, width);
        p.x = p.baseX;
        p.phase = rand(0, Math.PI * 2);
      }
    }
    draw();
    raf = global.requestAnimationFrame(loop);
  }

  function start() {
    if (running) return;
    if (!canRun()) return;
    ensureCanvas();
    var oldW = width;
    var oldH = height;
    resize();
    if (!particles.length || oldW !== width || oldH !== height) seed();
    canvas.style.display = "block";
    running = true;
    last = global.performance && global.performance.now ? global.performance.now() : Date.now();
    raf = global.requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    if (raf) {
      global.cancelAnimationFrame(raf);
      raf = 0;
    }
    if (ctx) ctx.clearRect(0, 0, width, height);
    if (canvas) canvas.style.display = "none";
  }

  function sync() {
    if (canRun()) start();
    else stop();
  }

  function onResize() {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      resizeTimer = 0;
      if (!running) return;
      resize();
      seed();
    }, 150);
  }

  function init() {
    if (global.matchMedia) {
      reduce = global.matchMedia("(prefers-reduced-motion: reduce)");
      if (reduce.addEventListener) reduce.addEventListener("change", sync);
      else if (reduce.addListener) reduce.addListener(sync);
    }
    document.addEventListener("themechange", sync);
    document.addEventListener("visibilitychange", sync);
    global.addEventListener("resize", onResize);
    global.addEventListener("pageshow", sync);
    global.addEventListener("pagehide", stop);
    sync();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  global.Snow = {
    start: start,
    stop: stop,
    sync: sync,
    isRunning: function () { return running; },
    count: function () { return particles.length; }
  };
})(window);
