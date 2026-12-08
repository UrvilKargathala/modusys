// Modusys offline page (and the 404 page's game): wording, "Try again", a "back online" check and a
// small waiting game ("Module Stack": cabinets slide in, tap to place them,
// whatever overhangs is trimmed). Plain script, no imports: it is precached by
// public/sw.js and must work with the server completely unreachable.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var title = $("offline-title"), text = $("offline-text"), back = $("offline-back");

  // --- Wording + reload ---------------------------------------------------
  function setWording() {
    if (!title || !text) return;
    if (navigator.onLine) {
      title.textContent = "Modusys isn't responding";
      text.textContent = "The server is busy or restarting. Your work is safe; try again in a minute.";
    } else {
      title.textContent = "You're offline";
      text.textContent = "Please check your internet connection and try again.";
    }
  }
  setWording();
  window.addEventListener("online", setWording);
  window.addEventListener("offline", setWording);
  var retry = $("offline-retry");
  if (retry) retry.addEventListener("click", function () { window.location.reload(); });

  // Every 15 s ask the server if it's back (unique URL so no cached answer counts).
  setInterval(function () {
    if (!navigator.onLine || !back || !back.hidden) return;
    fetch("/health?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (r.ok) back.hidden = false; })
      .catch(function () {});
  }, 15000);

  // --- Game ---------------------------------------------------------------
  function mountGame() {
  var canvas = $("offline-game");
  if (!canvas || !canvas.getContext) return function () {};
  var running = true;
  var ctx = canvas.getContext("2d");
  var scoreEl = $("game-score"), bestEl = $("game-best"), hint = $("game-hint");
  var startHint = hint ? hint.textContent : "";
  var css = getComputedStyle(document.documentElement);
  var color = function (name, fallback) { return (css.getPropertyValue(name) || "").trim() || fallback; };
  var C = {
    primary: color("--color-primary-900", "#288AB8"),
    primary2: color("--color-primary-700", "#32ADE6"),
    navy: color("--color-grey-800", "#182634"),
    counter: color("--color-grey-200", "#C6CACE"),
    wall: color("--color-light", "#F7F8F9"),
    handle: "rgba(255,255,255,0.85)",
    cut: color("--color-grey-300", "#AAB0B6"),
  };

  var BEST_KEY = "modusys-offline-best";
  var best = 0;
  try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch (e) {}
  if (bestEl) bestEl.textContent = String(best);

  var W = 0, H = 0, dpr = 1, ROW = 26;
  function resize() {
    dpr = window.devicePixelRatio || 1;
    var r = canvas.getBoundingClientRect();
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  var stack, moving, falling, score, state, camera, speed, perfectRun, flash;
  function reset() {
    var w0 = Math.min(180, W * 0.55);
    stack = [{ x: (W - w0) / 2, w: w0, kind: 0 }];
    score = 0; perfectRun = 0; camera = 0; speed = 2.2; falling = []; flash = 0;
    if (scoreEl) scoreEl.textContent = "0";
    spawn();
    moving.x = (W - moving.w) / 2 - 30; // visible from the start
    state = "ready";
    if (hint) hint.textContent = startHint;
  }
  function spawn() {
    var top = stack[stack.length - 1];
    var fromLeft = stack.length % 2 === 0;
    moving = { x: fromLeft ? -top.w : W, w: top.w, dir: fromLeft ? 1 : -1, kind: stack.length % 3 };
  }
  function yOf(i) { return H - 18 - (i + 1) * ROW + camera; }

  function place() {
    if (state === "over") { reset(); return; }
    if (state === "ready") { state = "play"; if (hint) hint.textContent = "Tap or Space to place. Perfect fits keep the width."; return; }
    var top = stack[stack.length - 1];
    var left = Math.max(moving.x, top.x), right = Math.min(moving.x + moving.w, top.x + top.w);
    var overlap = right - left;
    if (overlap <= 0) {
      falling.push({ x: moving.x, y: yOf(stack.length), w: moving.w, vy: 0, kind: moving.kind });
      gameOver();
      return;
    }
    var placed;
    if (Math.abs(moving.x - top.x) < 4) {
      placed = { x: top.x, w: top.w, kind: moving.kind };
      perfectRun++; flash = 1;
      if (perfectRun >= 3 && placed.w < 200) { placed.w = Math.min(placed.w + 8, 200); placed.x -= 4; }
    } else {
      perfectRun = 0;
      placed = { x: left, w: overlap, kind: moving.kind };
      var cutX = moving.x < top.x ? moving.x : right;
      falling.push({ x: cutX, y: yOf(stack.length), w: moving.w - overlap, vy: 0, kind: moving.kind });
    }
    stack.push(placed);
    score++;
    if (scoreEl) scoreEl.textContent = String(score);
    speed = Math.min(2.2 + score * 0.12, 7);
    spawn();
  }
  function gameOver() {
    state = "over";
    if (score > best) {
      best = score;
      try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) {}
      if (bestEl) bestEl.textContent = String(best);
    }
    if (hint) hint.textContent = "Missed! Tap to build again.";
  }

  function drawModule(x, y, w, kind, alpha) {
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillStyle = kind === 1 ? C.primary2 : kind === 2 ? C.navy : C.primary;
    var h = ROW - 3;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, 4); else ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.strokeStyle = C.handle; ctx.lineWidth = 2; ctx.lineCap = "round";
    ctx.beginPath();
    if (kind === 2 && w > 40) { // two doors: a split and two knobs
      ctx.moveTo(x + w / 2, y + 3); ctx.lineTo(x + w / 2, y + h - 3);
      ctx.moveTo(x + w / 2 - 6, y + h / 2); ctx.lineTo(x + w / 2 - 6, y + h / 2 + 0.1);
      ctx.moveTo(x + w / 2 + 6, y + h / 2); ctx.lineTo(x + w / 2 + 6, y + h / 2 + 0.1);
    } else if (w > 24) { // drawer: one bar handle
      var hw = Math.min(w * 0.3, 40);
      ctx.moveTo(x + w / 2 - hw / 2, y + h / 2); ctx.lineTo(x + w / 2 + hw / 2, y + h / 2);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function frame() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = C.wall; ctx.fillRect(0, 0, W, H);

    // keep the top of the stack in view
    var want = Math.max(0, (stack.length - 7) * ROW);
    camera += (want - camera) * 0.12;

    // counter
    ctx.fillStyle = C.counter; ctx.fillRect(0, H - 18 + camera, W, 18);

    for (var i = 0; i < stack.length; i++) drawModule(stack[i].x, yOf(i), stack[i].w, stack[i].kind);

    if (state !== "over") {
      if (state !== "over") {
        moving.x += moving.dir * speed;
        if (moving.x > W - moving.w * 0.25) moving.dir = -1;
        if (moving.x < -moving.w * 0.75) moving.dir = 1;
      }
      drawModule(moving.x, yOf(stack.length), moving.w, moving.kind, state === "ready" ? 0.55 : 1);
    }

    for (var j = falling.length - 1; j >= 0; j--) {
      var f = falling[j];
      f.vy += 0.5; f.y += f.vy;
      drawModule(f.x, f.y, f.w, f.kind, 0.6);
      if (f.y > H + 40) falling.splice(j, 1);
    }

    if (flash > 0) {
      ctx.fillStyle = "rgba(255,255,255," + (flash * 0.5) + ")";
      ctx.fillRect(0, 0, W, H);
      flash = Math.max(0, flash - 0.08);
    }

    if (state !== "play") {
      ctx.fillStyle = C.navy;
      ctx.font = "600 15px Manrope, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(state === "ready" ? "Tap to start" : "Score " + score + " · tap to play again", W / 2, 30);
    }
    if (running) requestAnimationFrame(frame);
  }

  canvas.addEventListener("pointerdown", function (e) { e.preventDefault(); place(); });
  function onKey(e) {
    if (e.code === "Space" || e.code === "Enter") {
      if (document.activeElement && document.activeElement.id === "offline-retry") return;
      e.preventDefault(); place();
    }
  }
  window.addEventListener("keydown", onKey);
  window.addEventListener("resize", resize);

  resize();
  reset();
  requestAnimationFrame(frame);
  return function stop() {
    running = false;
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", resize);
  };
  }

  // The 404 page (React) mounts and stops it itself; the offline page starts it here.
  window.ModusysStackGame = { mount: mountGame };
  if (title) mountGame();
})();
