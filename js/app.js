/* =========================================================
   視覺化設計 · 互動式教學網站 — 主程式
   內容：設定（7 大切換）、雙語、音效、各單元互動、PWA
   ========================================================= */
(function () {
  "use strict";

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------------------------------------------------
     設定狀態
     --------------------------------------------------------- */
  var DEFAULTS = { sound: "on", device: "auto", orient: "auto", lang: "zh", font: "standard", theme: "system" };
  var settings = {};
  try { settings = JSON.parse(localStorage.getItem("vd-settings") || "{}"); } catch (e) { settings = {}; }
  Object.keys(DEFAULTS).forEach(function (k) { if (!settings[k]) settings[k] = DEFAULTS[k]; });
  function save() { try { localStorage.setItem("vd-settings", JSON.stringify(settings)); } catch (e) {} }

  function isEn() { return settings.lang === "en"; }
  function L(zh, en) { return isEn() ? en : zh; }
  var langHooks = [];
  function onLang(fn) { langHooks.push(fn); fn(); }

  /* ---------------------------------------------------------
     音效（Web Audio 即時合成，不需外部音檔）
     --------------------------------------------------------- */
  var sfx = (function () {
    var ctx = null, last = 0;
    function ac() {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    }
    function tone(freq, dur, opt) {
      opt = opt || {};
      var c = ac(); if (!c) return;
      var t = c.currentTime + (opt.delay || 0);
      var o = c.createOscillator(), g = c.createGain();
      o.type = opt.type || "sine";
      o.frequency.setValueAtTime(freq, t);
      if (opt.to) o.frequency.exponentialRampToValueAtTime(opt.to, t + dur);
      var v = opt.vol || 0.18;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t); o.stop(t + dur + 0.02);
    }
    var NOTES = { C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, B5: 987.77, C6: 1046.5, E6: 1318.5 };
    var lib = {
      click: function () { tone(720, 0.06, { type: "triangle", vol: 0.12 }); },
      toggle: function () { tone(520, 0.08, { type: "sine", to: 860, vol: 0.14 }); },
      off: function () { tone(700, 0.09, { type: "sine", to: 380, vol: 0.12 }); },
      flip: function () { tone(300, 0.18, { type: "triangle", to: 1200, vol: 0.1 }); },
      pop: function () { tone(880, 0.07, { type: "sine", to: 1400, vol: 0.14 }); },
      copy: function () { tone(988, 0.07, { vol: 0.14 }); tone(1319, 0.12, { vol: 0.14, delay: 0.07 }); },
      success: function () { [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f, 0.16, { type: "triangle", vol: 0.16, delay: i * 0.08 }); }); },
      error: function () { tone(220, 0.14, { type: "square", vol: 0.06 }); tone(170, 0.2, { type: "square", vol: 0.06, delay: 0.12 }); },
      whoosh: function () { tone(1200, 0.22, { type: "sine", to: 240, vol: 0.08 }); },
      fanfare: function () { [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone(f, i === 6 ? 0.5 : 0.14, { type: "triangle", vol: 0.16, delay: i * 0.11 }); }); },
      tick: function () { tone(1500, 0.03, { type: "square", vol: 0.04 }); }
    };
    return {
      play: function (name) {
        last = performance.now();
        if (settings.sound !== "on") return;
        try { (lib[name] || lib.click)(); } catch (e) {}
      },
      note: function (n) { last = performance.now(); if (settings.sound === "on") tone(NOTES[n] || 660, 0.35, { type: "triangle", vol: 0.16 }); },
      recent: function () { return performance.now() - last < 40; }
    };
  })();
  /* 預設：任何按鈕或連結被點擊時，若元件本身沒播放特殊音效，就播放一般點擊聲 */
  document.addEventListener("click", function (e) {
    var t = e.target.closest("button, a, .chk");
    if (!t || t.hasAttribute("data-nosfx")) return;
    setTimeout(function () { if (!sfx.recent()) sfx.play("click"); }, 0);
  });

  /* ---------------------------------------------------------
     Toast 與彩帶
     --------------------------------------------------------- */
  var toastEl = $("#toast"), toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2600);
  }
  var confetti = (function () {
    var cv = $("#confetti"), cx = cv.getContext("2d"), parts = [], raf = null;
    var COLORS = ["#ff5a5f", "#ffc53d", "#00a896", "#3a86ff", "#7b5cff", "#ff4fa3", "#ff8c42"];
    function size() { cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; }
    function loop() {
      cx.clearRect(0, 0, cv.width, cv.height);
      parts = parts.filter(function (p) { return p.y < cv.height + 40 && p.life > 0; });
      parts.forEach(function (p) {
        p.vy += 0.25 * devicePixelRatio; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life--;
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.fillStyle = p.c;
        cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); cx.restore();
      });
      if (parts.length) raf = requestAnimationFrame(loop); else { raf = null; cx.clearRect(0, 0, cv.width, cv.height); }
    }
    return function burst(n) {
      if (reduceMotion) return;
      size();
      var d = devicePixelRatio;
      for (var i = 0; i < (n || 140); i++) {
        parts.push({
          x: cv.width / 2 + (Math.random() - 0.5) * cv.width * 0.4, y: cv.height * 0.35,
          vx: (Math.random() - 0.5) * 18 * d, vy: (-Math.random() * 14 - 4) * d,
          w: (6 + Math.random() * 8) * d, h: (4 + Math.random() * 6) * d,
          r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
          c: COLORS[i % COLORS.length], life: 220
        });
      }
      if (!raf) loop();
    };
  })();

  /* ---------------------------------------------------------
     雙語切換：靜態元素使用 data-en，原中文於初始化時保存
     --------------------------------------------------------- */
  var zhStore = new WeakMap();
  $$("[data-en],[data-en-aria],[data-en-title],[data-en-alt]").forEach(function (el) {
    zhStore.set(el, {
      html: el.hasAttribute("data-en") ? el.innerHTML : null,
      aria: el.getAttribute("aria-label"),
      title: el.getAttribute("title"),
      alt: el.getAttribute("alt")
    });
  });
  function applyLang() {
    var en = isEn();
    root.lang = en ? "en" : "zh-Hant";
    $$("[data-en],[data-en-aria],[data-en-title],[data-en-alt]").forEach(function (el) {
      var z = zhStore.get(el); if (!z) return;
      if (el.hasAttribute("data-en")) el.innerHTML = en ? el.getAttribute("data-en") : z.html;
      if (el.hasAttribute("data-en-aria")) el.setAttribute("aria-label", en ? el.getAttribute("data-en-aria") : z.aria);
      if (el.hasAttribute("data-en-title")) el.setAttribute("title", en ? el.getAttribute("data-en-title") : z.title);
      if (el.hasAttribute("data-en-alt")) el.setAttribute("alt", en ? el.getAttribute("data-en-alt") : z.alt);
    });
    document.title = L("視覺化設計｜讓知識，一眼就懂", "Visual Design | Make Knowledge Clear at a Glance");
    langHooks.forEach(function (fn) { fn(); });
  }

  /* ---------------------------------------------------------
     ⚙️ 顯示與操作設定（七大切換）
     --------------------------------------------------------- */
  var settingsEl = $("#settings"), menuEl = $("#menuPanel"), lastFocus = null;
  function openDialog(el) {
    lastFocus = document.activeElement;
    el.classList.add("open");
    document.body.style.overflow = "hidden";
    sfx.play("whoosh");
    var f = $("button", el); if (f) setTimeout(function () { f.focus(); }, 50);
  }
  function closeDialog(el) {
    if (!el.classList.contains("open")) return;
    el.classList.remove("open");
    document.body.style.overflow = "";
    if (lastFocus) lastFocus.focus();
  }
  $("#settingsBtn").addEventListener("click", function () { openDialog(settingsEl); });
  $("#menuBtn").addEventListener("click", function () { openDialog(menuEl); });
  [settingsEl, menuEl].forEach(function (el) {
    el.addEventListener("click", function (e) {
      if (e.target === el || e.target.closest("[data-close]")) closeDialog(el);
    });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { closeDialog(settingsEl); closeDialog(menuEl); }
  });

  function fsActive() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function setFullscreen(on) {
    var req = root.requestFullscreen || root.webkitRequestFullscreen;
    var ex = document.exitFullscreen || document.webkitExitFullscreen;
    if (on && !fsActive()) {
      if (!req) { toast(L("此裝置或瀏覽器不支援全螢幕，可改用「加入主畫面」以 App 模式開啟。", "Full screen isn't supported here. Try \"Add to Home Screen\" instead.")); syncSegs(); return; }
      var p = req.call(root);
      if (p && p.catch) p.catch(function () { toast(L("瀏覽器拒絕了全螢幕要求。", "The browser blocked full screen.")); syncSegs(); });
    } else if (!on && fsActive() && ex) {
      ex.call(document);
    }
  }
  document.addEventListener("fullscreenchange", syncSegs);
  document.addEventListener("webkitfullscreenchange", syncSegs);

  function currentVal(key) {
    if (key === "fullscreen") return fsActive() ? "on" : "off";
    return settings[key];
  }
  function syncSegs() {
    $$(".seg", settingsEl).forEach(function (seg) {
      var key = seg.getAttribute("data-set"), v = currentVal(key);
      $$("button", seg).forEach(function (b) {
        var on = b.getAttribute("data-val") === v;
        b.setAttribute("aria-checked", on ? "true" : "false");
        b.tabIndex = on ? 0 : -1;
      });
    });
  }
  $$(".seg", settingsEl).forEach(function (seg) {
    var key = seg.getAttribute("data-set");
    seg.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      choose(key, b.getAttribute("data-val"));
    });
    seg.addEventListener("keydown", function (e) {
      if (["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].indexOf(e.key) < 0) return;
      e.preventDefault();
      var bs = $$("button", seg), i = bs.indexOf(document.activeElement);
      var n = bs[(i + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : bs.length - 1)) % bs.length];
      n.focus(); choose(key, n.getAttribute("data-val"));
    });
  });
  function choose(key, val) {
    if (key === "fullscreen") { setFullscreen(val === "on"); sfx.play(val === "on" ? "toggle" : "off"); return; }
    settings[key] = val; save();
    applySetting(key);
    syncSegs();
    sfx.play(val === "off" ? "off" : "toggle");
    if (key === "sound" && val === "on") sfx.play("success");
  }
  function applySetting(key) {
    if (key === "theme") root.dataset.theme = settings.theme;
    if (key === "font") root.dataset.font = settings.font;
    if (key === "lang") applyLang();
    if (key === "device" || key === "orient") applyLayout(true);
  }
  $("#resetSettings").addEventListener("click", function () {
    Object.keys(DEFAULTS).forEach(function (k) { settings[k] = DEFAULTS[k]; });
    save(); root.dataset.theme = settings.theme; root.dataset.font = settings.font;
    applyLang(); applyLayout(); syncSegs();
    if (fsActive()) setFullscreen(false);
    toast(L("已恢復預設值", "Defaults restored"));
  });

  /* 裝置與版面：以容器寬度模擬手機／平板，並可強制直式或橫式 */
  function detectDevice() {
    var w = Math.min(screen.width || innerWidth, innerWidth) , coarse = matchMedia("(pointer:coarse)").matches;
    var short = Math.min(innerWidth, innerHeight);
    if (short < 600 && coarse) return "mobile";
    if (innerWidth < 600) return "mobile";
    if (coarse && short < 1100) return "tablet";
    if (w < 1024) return "tablet";
    return "desktop";
  }
  function detectOrient() { return innerHeight >= innerWidth ? "portrait" : "landscape"; }
  var DEV_NAME = { mobile: ["手機", "phone"], tablet: ["平板", "tablet"], desktop: ["電腦", "desktop"] };
  var OR_NAME = { portrait: ["直式", "portrait"], landscape: ["橫式", "landscape"] };
  function applyLayout(announce) {
    var dev = settings.device, ori = settings.orient;
    var realDev = detectDevice(), realOri = detectOrient();
    var effOri = ori !== "auto" ? ori : (dev === "mobile" || dev === "tablet") ? "portrait" : realOri;
    var frame = null;
    if (dev === "mobile") frame = effOri === "landscape" ? 860 : 420;
    if (dev === "tablet") frame = effOri === "landscape" ? 1180 : 820;
    if (frame && frame > innerWidth - 32) {
      frame = null;
      if (announce && dev !== realDev) toast(L("螢幕寬度不足，無法模擬此裝置，已直接套用目前畫面。", "Screen too narrow to simulate this device; using the current view."));
    }
    if (dev === "desktop" && realDev !== "desktop" && announce) toast(L("已套用電腦版版面（實際寬度依螢幕而定）。", "Desktop layout applied (actual width depends on your screen)."));
    if (frame) { root.dataset.frame = dev; root.style.setProperty("--frame-w", frame + "px"); }
    else { delete root.dataset.frame; root.style.removeProperty("--frame-w"); }
    if (ori === "auto") delete root.dataset.orient; else root.dataset.orient = ori;
    root.dataset.device = dev === "auto" ? realDev : dev;
    var d = dev === "auto" ? realDev : dev;
    $("#frameBadge").textContent = (d === "mobile" ? "📱 " : "📟 ") + L(DEV_NAME[d][0] + "模式預覽（" + OR_NAME[effOri][0] + "）", "Previewing " + DEV_NAME[d][1] + " (" + OR_NAME[effOri][1] + ")");
    $("#detDevice").textContent = L("偵測：" + DEV_NAME[realDev][0], "Detected: " + DEV_NAME[realDev][1]);
    $("#detOrient").textContent = L("偵測：" + OR_NAME[realOri][0], "Detected: " + OR_NAME[realOri][1]);
    window.dispatchEvent(new Event("vd-layout"));
  }
  var rT; addEventListener("resize", function () { clearTimeout(rT); rT = setTimeout(function () { applyLayout(false); }, 150); });
  langHooks.push(function () { applyLayout(false); });

  /* ---------------------------------------------------------
     單元目錄與學習進度
     --------------------------------------------------------- */
  var UNITS = [
    ["intro", "👀", "認識視覺化", "What & why"],
    ["eyetest", "🕶️", "眼力挑戰", "Eye challenge"],
    ["before-after", "🪄", "改造前後", "Before / after"],
    ["elements", "🧱", "視覺元素", "Building blocks"],
    ["principles", "🧩", "四大原則", "Four principles"],
    ["whitespace", "🫧", "留白", "White space"],
    ["hierarchy", "🏔️", "視覺層級", "Hierarchy"],
    ["gestalt", "🧠", "格式塔", "Gestalt"],
    ["color", "🎨", "色彩實驗室", "Color lab"],
    ["a11y", "🌈", "色彩無障礙", "Accessible color"],
    ["type", "🔤", "字體層級", "Typography"],
    ["imagery", "🖼️", "圖示與圖像", "Icons & images"],
    ["chart", "📊", "圖表選擇", "Charts"],
    ["data", "📐", "誠實圖表與表格", "Honest data"],
    ["slides", "📽️", "投影片設計", "Slide design"],
    ["process", "🛤️", "設計流程", "Design process"],
    ["quiz", "🏆", "小測驗", "Quiz"],
    ["checklist", "✅", "檢查清單", "Checklist"],
    ["agenda", "🛠️", "實作流程", "Hands-on flow"]
  ];
  var seen = {};
  try { seen = JSON.parse(localStorage.getItem("vd-seen") || "{}"); } catch (e) {}
  $("#navTotal").textContent = UNITS.length;
  /* 依單元順序自動編號，並讓背景深淺交錯 */
  $$("section[data-unit]").forEach(function (sec, i) {
    var tag = $(".sec-tag", sec);
    if (tag) tag.textContent = tag.textContent.replace(/^\d+/, String(i + 1).padStart(2, "0"));
    if (!sec.classList.contains("warm")) sec.classList.toggle("alt", i % 2 === 1);
  });
  function renderMenu() {
    $("#menuGrid").innerHTML = UNITS.map(function (u, i) {
      return '<a href="#' + u[0] + '" class="' + (seen[u[0]] ? "seen" : "") + '"><span class="m-emo" aria-hidden="true">' + u[1] +
        '</span><span class="m-num">' + String(i + 1).padStart(2, "0") + '</span><b>' + L(u[2], u[3]) + "</b></a>";
    }).join("");
    var n = Object.keys(seen).length;
    $("#navSeen").textContent = n;
    $("#navRing").style.strokeDashoffset = 94.25 * (1 - n / UNITS.length);
  }
  onLang(renderMenu);
  $("#menuGrid").addEventListener("click", function (e) { if (e.target.closest("a")) closeDialog(menuEl); });
  if ("IntersectionObserver" in window) {
    var unitIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var id = en.target.id;
        if (seen[id]) return;
        seen[id] = 1;
        try { localStorage.setItem("vd-seen", JSON.stringify(seen)); } catch (e) {}
        renderMenu();
        if (Object.keys(seen).length === UNITS.length) {
          setTimeout(function () { sfx.play("fanfare"); confetti(180); toast(L("🎉 恭喜！你已探索全部 " + UNITS.length + " 個單元！", "🎉 You've explored all " + UNITS.length + " units!")); }, 300);
        }
      });
    }, { threshold: 0.25 });
    $$("section[data-unit]").forEach(function (s) { unitIO.observe(s); });
  }

  /* ---------------------------------------------------------
     捲動：進度條、回到頂端、進場動畫、數字跳動
     --------------------------------------------------------- */
  var bar = $("#scrollBar"), toTop = $("#toTop");
  function onScroll() {
    var h = document.documentElement.scrollHeight - innerHeight;
    var p = h > 0 ? scrollY / h : 0;
    bar.style.transform = "scaleX(" + p + ")";
    toTop.classList.toggle("show", scrollY > 600);
  }
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  toTop.addEventListener("click", function () { sfx.play("whoosh"); scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" }); });

  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.1, rootMargin: "0px 0px -40px 0px" });
    $$(".reveal").forEach(function (el) { io.observe(el); });
  } else { $$(".reveal").forEach(function (el) { el.classList.add("in"); }); }

  $$(".count").forEach(function (el) {
    var to = +el.getAttribute("data-to"), start = null;
    if (reduceMotion) { el.textContent = to; return; }
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min(1, (ts - start) / 1200);
      el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    }
    setTimeout(function () { requestAnimationFrame(step); }, 400);
  });

  /* Hero 幾何形狀：點一下會彈跳並發出音階 */
  $$(".collage .shape").forEach(function (s) {
    s.addEventListener("click", function () {
      sfx.note(s.getAttribute("data-note"));
      s.classList.remove("boing"); void s.offsetWidth; s.classList.add("boing");
      setTimeout(function () { s.classList.remove("boing"); }, 650);
    });
  });

  /* ---------------------------------------------------------
     01 尋找遊戲（前注意處理）
     --------------------------------------------------------- */
  (function hunt() {
    var board = $("#huntBoard"), mode = "pop", t0 = 0, playing = false, times = { pop: null, conj: null };
    var RED = "#ff5a5f", BLUE = "#3a86ff";
    function shape(kind, color) {
      return kind === "c"
        ? '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="40" fill="' + color + '"/></svg>'
        : '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="12" y="12" width="76" height="76" rx="8" fill="' + color + '"/></svg>';
    }
    function overlay() {
      var msg = mode === "pop" ? L("A 回合：目標只有顏色不同", "Round A: only the color differs") : L("B 回合：紅方塊與藍圓形混在一起", "Round B: red squares and blue circles mixed in");
      board.innerHTML = '<div class="hunt-start"><p>' + msg + '</p><button class="btn btn-primary btn-sm" type="button" data-nosfx>▶ ' + L("開始計時", "Start") + "</button></div>";
      $("button", board).addEventListener("click", start);
    }
    function start() {
      sfx.play("pop");
      var n = 36, target = Math.floor(Math.random() * n), html = "";
      for (var i = 0; i < n; i++) {
        var lbl, inner;
        if (i === target) { inner = shape("c", RED); lbl = L("紅色圓形", "red circle"); }
        else if (mode === "pop") { inner = shape("c", BLUE); lbl = L("藍色圓形", "blue circle"); }
        else if (Math.random() < 0.5) { inner = shape("s", RED); lbl = L("紅色方形", "red square"); }
        else { inner = shape("c", BLUE); lbl = L("藍色圓形", "blue circle"); }
        html += '<button type="button" data-nosfx data-t="' + (i === target ? 1 : 0) + '" aria-label="' + lbl + '">' + inner + "</button>";
      }
      board.innerHTML = html;
      playing = true; t0 = performance.now();
    }
    board.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-t]"); if (!b || !playing) return;
      if (b.getAttribute("data-t") === "1") {
        playing = false;
        var ms = Math.round(performance.now() - t0);
        times[mode] = ms;
        b.classList.add("right");
        sfx.play("success");
        $(mode === "pop" ? "#huntA" : "#huntB").textContent = (ms / 1000).toFixed(2) + L(" 秒", " s");
        setTimeout(function () {
          if (times.pop && times.conj) {
            var diff = ((times.conj - times.pop) / 1000).toFixed(2);
            toast(diff > 0 ? L("B 回合多花了 " + diff + " 秒——這就是「單一特徵」的威力！", "Round B took " + diff + " s longer — that's the power of a single feature!")
                           : L("你超快！但多數人在 B 回合會比較慢喔。", "Speedy! Most people are slower in round B."));
          }
          mode = mode === "pop" ? "conj" : "pop";
          syncModes(); overlay();
        }, 900);
      } else {
        sfx.play("error");
        b.classList.remove("wrong"); void b.offsetWidth; b.classList.add("wrong");
      }
    });
    function syncModes() { $$("[data-mode]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-mode") === mode ? "true" : "false"); }); }
    $$("[data-mode]").forEach(function (b) {
      b.addEventListener("click", function () { mode = b.getAttribute("data-mode"); playing = false; sfx.play("toggle"); syncModes(); overlay(); });
    });
    onLang(function () { if (!playing) overlay(); });
  })();

  /* ---------------------------------------------------------
     02 改造前後滑桿
     --------------------------------------------------------- */
  (function beforeAfter() {
    var stage = $("#baStage"), range = $("#baRange"), dragging = false, lastTick = 0;
    function set(v) {
      stage.style.setProperty("--split", v + "%");
      var step = Math.round(v / 10);
      if (step !== lastTick) { lastTick = step; sfx.play("tick"); }
    }
    range.addEventListener("input", function () { set(range.value); });
    function pos(e) {
      var r = stage.getBoundingClientRect();
      var pct = Math.min(100, Math.max(0, (e.clientX - r.left) / r.width * 100));
      range.value = pct; set(pct);
    }
    stage.addEventListener("pointerdown", function (e) { dragging = true; stage.setPointerCapture(e.pointerId); pos(e); });
    stage.addEventListener("pointermove", function (e) { if (dragging) pos(e); });
    stage.addEventListener("pointerup", function () { dragging = false; });
    stage.addEventListener("pointercancel", function () { dragging = false; });
  })();

  /* ---------------------------------------------------------
     03 視覺元素翻牌
     --------------------------------------------------------- */
  var ELEMENTS = [
    { c: "var(--coral)", n: ["點・線・面", "Point · Line · Plane"], s: ["最基本的造形", "The basic forms"],
      svg: '<circle cx="22" cy="24" r="10" fill="#ff5a5f"/><path d="M14 60 Q48 36 86 58" stroke="#3a86ff" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="40" y="66" width="48" height="26" rx="6" fill="#ffc53d"/>',
      b: ["點吸引視線、線引導方向、面劃分區塊。", "Points attract the eye, lines lead it, planes divide space."],
      u: ["用箭頭線條引導閱讀順序，用色塊把不同主題分區。", "Use arrows to guide reading order and color blocks to separate topics."] },
    { c: "var(--orange)", n: ["形狀", "Shape"], s: ["傳遞個性與方向", "Personality & direction"],
      svg: '<circle cx="28" cy="30" r="18" fill="#ff8c42"/><rect x="56" y="14" width="32" height="32" rx="4" fill="#00a896"/><path d="M30 90 L50 56 L70 90 Z" fill="#7b5cff"/>',
      b: ["圓形親切柔和、方形穩定可靠、三角形帶有方向與動感。", "Circles feel friendly, squares stable, triangles dynamic and directional."],
      u: ["用圓角卡片包住重點，用三角箭頭表示「下一步」。", "Wrap key points in rounded cards; use triangles to mean \"next\"."] },
    { c: "var(--teal)", n: ["色彩", "Color"], s: ["分類、強調、情緒", "Group, highlight, mood"],
      svg: '<circle cx="38" cy="40" r="24" fill="#ff5a5f" opacity=".85"/><circle cx="62" cy="40" r="24" fill="#3a86ff" opacity=".85"/><circle cx="50" cy="62" r="24" fill="#ffc53d" opacity=".85"/>',
      b: ["色彩能分類資訊、強調重點，也能營造情緒氛圍。", "Color can group information, highlight key points and set the mood."],
      u: ["同一單元固定一個主色；紅色只留給「注意事項」。", "Keep one main color per unit; save red for warnings."] },
    { c: "var(--blue)", n: ["文字", "Typography"], s: ["建立閱讀層級", "Builds hierarchy"],
      svg: '<text x="8" y="52" font-size="46" font-weight="900" fill="#3a86ff" font-family="sans-serif">Aa</text><rect x="10" y="66" width="80" height="7" rx="3" fill="#16163a" opacity=".55"/><rect x="10" y="80" width="56" height="7" rx="3" fill="#16163a" opacity=".3"/>',
      b: ["字體、字級與字重，決定讀者先看什麼、後看什麼。", "Typeface, size and weight decide what readers see first and next."],
      u: ["標題粗大、內文清楚；一份教材不超過兩種字體。", "Bold big headings, clean body text; no more than two typefaces."] },
    { c: "var(--purple)", n: ["圖像・圖示", "Images · Icons"], s: ["一圖勝千言", "Worth a thousand words"],
      svg: '<rect x="10" y="14" width="80" height="62" rx="10" fill="#7b5cff" opacity=".2"/><circle cx="34" cy="36" r="9" fill="#ffc53d"/><path d="M14 72 L40 48 L58 64 L70 54 L88 72 Z" fill="#7b5cff"/>',
      b: ["好圖片能補足文字難以描述的部分；圖示是跨語言的共通符號。", "Good images show what words can't; icons are a shared language."],
      u: ["用同一風格的圖示代表各科或各步驟，避免混搭。", "Use one consistent icon style for subjects or steps."] },
    { c: "var(--pink)", n: ["留白", "White space"], s: ["讓重點呼吸", "Let it breathe"],
      svg: '<rect x="8" y="8" width="84" height="84" rx="12" fill="none" stroke="#ff4fa3" stroke-width="4" stroke-dasharray="7 6"/><rect x="34" y="38" width="32" height="24" rx="5" fill="#ff4fa3"/>',
      b: ["留白不是浪費，而是讓版面有秩序、讓重點被看見。", "White space isn't waste; it creates order and makes key points visible."],
      u: ["投影片四周保留邊界，一頁只放一個重點。", "Keep margins on every slide and one idea per page."] }
  ];
  onLang(function () {
    $("#flipGrid").innerHTML = ELEMENTS.map(function (e, i) {
      return '<button class="flip reveal in" type="button" data-nosfx aria-pressed="false">' +
        '<span class="flip-in">' +
        '<span class="flip-face flip-front"><svg viewBox="0 0 100 100" aria-hidden="true">' + e.svg + "</svg><b>" + L(e.n[0], e.n[1]) + "</b><span>" + L(e.s[0], e.s[1]) +
        '</span><span class="hint">' + L("👆 點我翻面", "👆 Tap to flip") + "</span></span>" +
        '<span class="flip-face flip-back" style="background:' + e.c + '"><b>' + L(e.n[0], e.n[1]) + "</b><p>" + L(e.b[0], e.b[1]) +
        '</p><span class="use">🏫 ' + L(e.u[0], e.u[1]) + "</span></span></span></button>";
    }).join("");
  });
  $("#flipGrid").addEventListener("click", function (e) {
    var f = e.target.closest(".flip"); if (!f) return;
    var on = f.classList.toggle("on");
    f.setAttribute("aria-pressed", on ? "true" : "false");
    sfx.play("flip");
  });

  /* ---------------------------------------------------------
     04 四大原則切換
     --------------------------------------------------------- */
  $$(".prin").forEach(function (card) {
    var demo = $(".demo", card), bad = $(".t-bad", card), good = $(".t-good", card);
    function set(state) {
      demo.setAttribute("data-state", state);
      bad.setAttribute("aria-pressed", state === "bad" ? "true" : "false");
      good.setAttribute("aria-pressed", state === "good" ? "true" : "false");
      sfx.play(state === "good" ? "success" : "off");
    }
    bad.addEventListener("click", function () { set("bad"); });
    good.addEventListener("click", function () { set("good"); });
  });

  /* ---------------------------------------------------------
     05 格式塔
     --------------------------------------------------------- */
  var GESTALT = [
    { k: "sim", n: ["相似", "Similarity"],
      svg: function () {
        var s = "";
        for (var r = 0; r < 5; r++) for (var c = 0; c < 7; c++)
          s += '<circle cx="' + (50 + c * 50) + '" cy="' + (50 + r * 50) + '" r="16" fill="' + (c % 2 ? "#3a86ff" : "#ff5a5f") + '"/>';
        return s;
      },
      q: ["你看到的是「橫排」還是「直行」？", "Do you see rows or columns?"],
      p: ["點的距離都一樣，但顏色相同的會被看成一組——所以你看到的是一直行一直行。", "All dots are evenly spaced, yet same-colored ones group together, so you see columns."],
      c: ["同一類的題型、標籤或步驟，用同一種顏色或形狀標示。", "Mark the same question type, tag or step with the same color or shape."] },
    { k: "clo", n: ["封閉", "Closure"],
      svg: function (bg) {
        return '<circle cx="200" cy="62" r="42" fill="#ff5a5f"/><circle cx="110" cy="218" r="42" fill="#3a86ff"/><circle cx="290" cy="218" r="42" fill="#00a896"/>' +
          '<path d="M200 62 L110 218 L290 218 Z" fill="' + bg + '"/>' +
          '<circle cx="200" cy="150" r="118" fill="none" stroke="currentColor" stroke-opacity=".25" stroke-width="4" stroke-dasharray="30 22"/>';
      },
      q: ["中間有一個白色三角形嗎？", "Is there a white triangle in the middle?"],
      p: ["其實沒有畫出三角形！大腦會自動把缺口補起來，看成完整的形狀。", "No triangle is drawn! Your brain closes the gaps and sees a whole shape."],
      c: ["圖示不必畫滿，簡化的線條學生也看得懂；虛線框也能清楚圈出一組內容。", "Icons don't need every line; a dashed frame can still group content clearly."] },
    { k: "con", n: ["連續", "Continuity"],
      svg: function () {
        var s = "", i, x, y;
        for (i = 0; i <= 16; i++) { x = 40 + i * 20; y = 150 + Math.sin(i / 16 * Math.PI * 2) * 80; s += '<circle cx="' + x + '" cy="' + y.toFixed(1) + '" r="9" fill="#7b5cff"/>'; }
        for (i = 0; i <= 16; i++) { x = 40 + i * 20; y = 150 - 70 + i * (140 / 16); s += '<circle cx="' + x + '" cy="' + y.toFixed(1) + '" r="9" fill="#ff8c42"/>'; }
        return s;
      },
      q: ["你看到一條波浪線和一條斜線，還是很多小點？", "Do you see a wave and a slanted line, or just dots?"],
      p: ["眼睛會沿著最平順的路徑前進，把一連串的點看成連續的線條。", "The eye follows the smoothest path, reading a series of dots as continuous lines."],
      c: ["用排成一列的圖示或箭頭，引導學生依序閱讀步驟與時間軸。", "Line up icons or arrows to lead students through steps and timelines."] },
    { k: "fig", n: ["圖地", "Figure–ground"],
      svg: function () {
        return '<rect x="40" y="10" width="320" height="280" rx="18" fill="#16163a"/>' +
          '<path d="M140 20 H260 C260 50 228 60 228 90 C228 115 254 125 254 150 C254 176 224 186 224 210 C224 240 262 254 262 280 H138 C138 254 176 240 176 210 C176 186 146 176 146 150 C146 125 172 115 172 90 C172 60 140 50 140 20 Z" fill="#ffc53d"/>';
      },
      q: ["你看到的是黃色花瓶，還是兩張相對的側臉？", "Do you see a yellow vase, or two faces in profile?"],
      p: ["大腦會決定哪個是「主角（圖）」、哪個是「背景（地）」，兩者不能同時成立。", "The brain decides what is the figure and what is the ground — never both at once."],
      c: ["重點與背景要對比清楚；文字壓在照片上時，加一塊半透明底色。", "Make figure and ground contrast; put a translucent panel behind text on photos."] },
    { k: "fate", n: ["共同命運", "Common fate"],
      svg: function () {
        var s = "";
        for (var i = 0; i < 10; i++) {
          var mv = i % 3 === 1;
          s += '<circle class="' + (mv ? "fate-dot" : "") + '" cx="' + (38 + i * 36) + '" cy="170" r="13" fill="' + (mv ? "#00a896" : "#00a896") + '"/>';
        }
        return s + '<text x="200" y="250" text-anchor="middle" font-size="18" fill="currentColor" opacity=".6">' + L("一起動的，就是一組", "Things that move together belong together") + "</text>";
      },
      q: ["哪幾個點是「同一組」的？", "Which dots belong together?"],
      p: ["顏色、大小都一樣，但「一起移動」的點，立刻被看成同一組。", "Same color and size, but the dots that move together instantly become a group."],
      c: ["簡報動畫讓同一組內容一起出現，學生就知道它們是同一件事。", "Animate related items together so students know they belong to one idea."] }
  ];
  (function gestalt() {
    var cur = 0, tabs = $("#gTabs"), stage = $("#gStage"), text = $("#gText");
    function bgColor() { return getComputedStyle(document.body).getPropertyValue("--bg2").trim() || "#f3f6ff"; }
    function render() {
      tabs.innerHTML = GESTALT.map(function (g, i) {
        return '<button class="pill" type="button" role="tab" data-nosfx aria-selected="' + (i === cur) + '" aria-pressed="' + (i === cur) + '" data-i="' + i + '">' + L(g.n[0], g.n[1]) + "</button>";
      }).join("");
      var g = GESTALT[cur];
      stage.innerHTML = '<svg class="g-fade" viewBox="0 0 400 300" role="img" aria-label="' + L(g.n[0] + "示意圖", g.n[1] + " demo") + '">' + g.svg(bgColor()) + "</svg>";
      text.innerHTML = '<h3 class="g-fade">' + L(g.n[0], g.n[1]) + '</h3><p class="q">❓ ' + L(g.q[0], g.q[1]) + "</p><p>" + L(g.p[0], g.p[1]) +
        '</p><div class="class">🏫 <b>' + L("教學應用：", "In class: ") + "</b>" + L(g.c[0], g.c[1]) + "</div>";
    }
    tabs.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      cur = +b.getAttribute("data-i"); sfx.play("pop"); render();
    });
    onLang(render);
    var mo = new MutationObserver(render);
    mo.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    if (matchMedia) matchMedia("(prefers-color-scheme: dark)").addEventListener("change", render);
  })();

  /* ---------------------------------------------------------
     06 色彩：配色實驗室、色相環、對比度、色彩心理
     --------------------------------------------------------- */
  function copyText(text, done) {
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta); done();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }
  var PALETTES = [
    { n: ["活力校園", "Lively campus"], d: ["適合國小、活動海報，熱鬧但不吵", "Primary school & event posters — fun, not noisy"],
      bg: "#14213d", ink: "#ffffff", a: "#ffc53d", a2: "#ff5a5f", t: "#14213d", colors: ["#14213d", "#ff5a5f", "#ffc53d", "#00a896"] },
    { n: ["沉穩學術", "Calm academic"], d: ["適合國高中、講義與正式簡報", "Secondary school handouts & formal slides"],
      bg: "#1d3557", ink: "#f1faee", a: "#a8dadc", a2: "#e63946", t: "#1d3557", colors: ["#1d3557", "#457b9d", "#a8dadc", "#e63946"] },
    { n: ["自然療癒", "Natural calm"], d: ["適合自然科、SEL 與正念活動", "Science, SEL and mindfulness"],
      bg: "#1b4332", ink: "#fefae0", a: "#95d5b2", a2: "#ffb703", t: "#1b4332", colors: ["#1b4332", "#2d6a4f", "#95d5b2", "#ffb703"] },
    { n: ["夜間霓虹", "Night neon"], d: ["適合資訊課、電競社團，年輕有衝勁", "Computing class & e-sports clubs"],
      bg: "#0f0f1a", ink: "#ffffff", a: "#00e5ff", a2: "#ff2e93", t: "#0f0f1a", colors: ["#0f0f1a", "#ff2e93", "#00e5ff", "#ffe600"] },
    { n: ["粉彩童趣", "Pastel play"], d: ["適合低年級、繪本與親師活動", "Early grades, picture books, parent events"],
      bg: "#fff1e6", ink: "#3d2c4e", a: "#ffafcc", a2: "#7b5cff", t: "#3d2c4e", colors: ["#fff1e6", "#ffafcc", "#a2d2ff", "#7b5cff"] }
  ];
  (function paletteLab() {
    var list = $("#paletteList"), hexRow = $("#hexRow"), preview = $("#preview"), cur = 0;
    function apply() {
      var p = PALETTES[cur];
      preview.style.setProperty("--p-bg", p.bg); preview.style.setProperty("--p-ink", p.ink);
      preview.style.setProperty("--p-accent", p.a); preview.style.setProperty("--p-accent2", p.a2);
      preview.style.setProperty("--p-tag-ink", p.t);
      hexRow.innerHTML = p.colors.map(function (h) {
        return '<button type="button" class="hex-chip" data-nosfx data-hex="' + h.toUpperCase() + '" aria-label="' + L("複製色碼 ", "Copy ") + h + '"><i style="background:' + h + '"></i>' + h.toUpperCase() + "</button>";
      }).join("");
    }
    function render() {
      list.innerHTML = PALETTES.map(function (p, i) {
        return '<button type="button" class="palette" data-nosfx data-i="' + i + '" aria-pressed="' + (i === cur) + '"><span class="swatches" aria-hidden="true">' +
          p.colors.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join("") +
          "</span><span><b>" + L(p.n[0], p.n[1]) + "</b><span>" + L(p.d[0], p.d[1]) + "</span></span></button>";
      }).join("");
      apply();
    }
    list.addEventListener("click", function (e) {
      var b = e.target.closest(".palette"); if (!b) return;
      cur = +b.getAttribute("data-i"); sfx.play("pop"); render();
    });
    hexRow.addEventListener("click", function (e) {
      var b = e.target.closest(".hex-chip"); if (!b) return;
      var h = b.getAttribute("data-hex");
      copyText(h, function () { sfx.play("copy"); $("#hexNote").textContent = L("✓ 已複製 " + h + "，貼回你的簡報軟體就能用。", "✓ Copied " + h + " — paste it into your slides."); });
    });
    onLang(render);
  })();

  function hsl2hex(h, s, l) {
    s /= 100; l /= 100;
    var k = function (n) { return (n + h / 30) % 12; }, a = s * Math.min(l, 1 - l);
    var f = function (n) { return l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); };
    return "#" + [f(0), f(8), f(4)].map(function (x) { return Math.round(x * 255).toString(16).padStart(2, "0"); }).join("");
  }
  (function wheel() {
    var svg = $("#wheel"), hue = 200, rule = "comp";
    var RULES = {
      comp: { n: ["互補色", "Complementary"], o: [0, 180], d: ["色相環上正對面的兩色，對比最強烈，適合「重點 vs. 背景」。", "Opposite hues give the strongest contrast — great for key point vs. background."] },
      ana: { n: ["類似色", "Analogous"], o: [-30, 0, 30], d: ["相鄰的顏色，和諧溫和，適合同一單元的整體風格。", "Neighboring hues feel calm and harmonious — good for a unit's overall look."] },
      tri: { n: ["三等分", "Triadic"], o: [0, 120, 240], d: ["平均分布的三色，活潑熱鬧，適合活動海報與低年級教材。", "Three evenly spaced hues — lively, good for posters and young learners."] },
      split: { n: ["分裂互補", "Split complementary"], o: [0, 150, 210], d: ["比互補色溫和，又保有對比，是新手最不容易失敗的配色。", "Softer than complementary but still contrasting — the safest pick for beginners."] }
    };
    var wedges = "";
    for (var i = 0; i < 36; i++) {
      var a0 = (i * 10 - 95) * Math.PI / 180, a1 = ((i + 1) * 10 - 95) * Math.PI / 180;
      wedges += '<path d="M150 150 L' + (150 + 140 * Math.cos(a0)).toFixed(1) + " " + (150 + 140 * Math.sin(a0)).toFixed(1) +
        " A140 140 0 0 1 " + (150 + 140 * Math.cos(a1)).toFixed(1) + " " + (150 + 140 * Math.sin(a1)).toFixed(1) + ' Z" fill="hsl(' + (i * 10) + ',85%,58%)"/>';
    }
    function draw() {
      var r = RULES[rule], marks = "";
      r.o.forEach(function (off, idx) {
        var h = (hue + off + 360) % 360, a = (h - 90) * Math.PI / 180;
        var x = 150 + 105 * Math.cos(a), y = 150 + 105 * Math.sin(a);
        marks += '<line x1="150" y1="150" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="#fff" stroke-width="3" stroke-opacity=".8"/>' +
          '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (idx === r.o.indexOf(0) ? 17 : 13) + '" fill="' + hsl2hex(h, 85, 58) + '" stroke="#fff" stroke-width="4"/>';
      });
      svg.innerHTML = wedges + '<circle cx="150" cy="150" r="58" fill="var(--card)"/>' + marks +
        '<circle cx="150" cy="150" r="30" fill="' + hsl2hex(hue, 85, 58) + '"/><text x="150" y="232" text-anchor="middle" font-size="0">.</text>';
      svg.setAttribute("aria-valuenow", hue);
      var cols = r.o.map(function (off) { return hsl2hex((hue + off + 360) % 360, 85, 58); });
      if (cols.length < 4) cols.push(hsl2hex(hue, 40, 94));
      $("#harmonySw").innerHTML = cols.map(function (c) {
        return '<button type="button" data-nosfx data-hex="' + c.toUpperCase() + '" style="background:' + c + '" aria-label="' + L("複製 ", "Copy ") + c + '"><span>' + c.toUpperCase() + "</span></button>";
      }).join("");
    }
    function renderTabs() {
      $("#harmonyTabs").innerHTML = Object.keys(RULES).map(function (k) {
        return '<button class="pill" type="button" data-nosfx data-r="' + k + '" aria-pressed="' + (k === rule) + '">' + L(RULES[k].n[0], RULES[k].n[1]) + "</button>";
      }).join("");
      $("#harmonyDesc").textContent = L(RULES[rule].d[0], RULES[rule].d[1]) + L("（點色塊可複製色碼）", " (Tap a swatch to copy.)");
    }
    $("#harmonyTabs").addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      rule = b.getAttribute("data-r"); sfx.play("pop"); renderTabs(); draw();
    });
    $("#harmonySw").addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      var h = b.getAttribute("data-hex");
      copyText(h, function () { sfx.play("copy"); toast(L("已複製 ", "Copied ") + h); });
    });
    var drag = false, lastStep = -1;
    function fromEvent(e) {
      var r = svg.getBoundingClientRect();
      var x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
      hue = Math.round((Math.atan2(y, x) * 180 / Math.PI + 90 + 360) % 360);
      var st = Math.round(hue / 15); if (st !== lastStep) { lastStep = st; sfx.play("tick"); }
      draw();
    }
    svg.addEventListener("pointerdown", function (e) { drag = true; svg.setPointerCapture(e.pointerId); fromEvent(e); });
    svg.addEventListener("pointermove", function (e) { if (drag) fromEvent(e); });
    svg.addEventListener("pointerup", function () { drag = false; });
    svg.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight" || e.key === "ArrowUp") hue = (hue + 5) % 360;
      else if (e.key === "ArrowLeft" || e.key === "ArrowDown") hue = (hue + 355) % 360;
      else return;
      e.preventDefault(); sfx.play("tick"); draw();
    });
    onLang(function () { renderTabs(); draw(); });
  })();

  (function contrast() {
    var fg = $("#cFg"), bg = $("#cBg");
    function lum(hex) {
      var v = [1, 3, 5].map(function (i) {
        var c = parseInt(hex.substr(i, 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    }
    var lastPass = null;
    function update(sound) {
      var a = lum(fg.value), b = lum(bg.value);
      var ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      $("#cRatio").textContent = ratio.toFixed(1) + " : 1";
      var s = $("#cSample"); s.style.color = fg.value; s.style.background = bg.value;
      var tests = [[L("內文 AA", "Body AA"), ratio >= 4.5], [L("內文 AAA", "Body AAA"), ratio >= 7], [L("大標題 AA", "Large text AA"), ratio >= 3]];
      $("#cBadges").innerHTML = tests.map(function (t) { return '<span class="' + (t[1] ? "pass" : "fail") + '">' + (t[1] ? "✓ " : "✗ ") + t[0] + "</span>"; }).join("");
      var pass = ratio >= 4.5;
      if (sound && pass !== lastPass) sfx.play(pass ? "success" : "error");
      lastPass = pass;
    }
    fg.addEventListener("input", function () { update(true); });
    bg.addEventListener("input", function () { update(true); });
    $$("[data-pair]").forEach(function (b) {
      b.addEventListener("click", function () {
        var p = b.getAttribute("data-pair").split(",");
        fg.value = p[0]; bg.value = p[1]; update(true);
      });
    });
    onLang(function () { update(false); });
  })();

  var PSY = [
    ["#ff5a5f", "❤️", ["紅", "Red"], ["熱情・警示", "Passion · Alert"], ["用在注意事項、截止日期", "For warnings and deadlines"]],
    ["#ff8c42", "🧡", ["橙", "Orange"], ["活力・溫暖", "Energy · Warmth"], ["用在活動、鼓勵與互動", "For activities and encouragement"]],
    ["#e0a800", "💛", ["黃", "Yellow"], ["快樂・醒目", "Joy · Attention"], ["用在標籤；避免黃字白底", "For tags; avoid yellow on white"]],
    ["#2fa35a", "💚", ["綠", "Green"], ["自然・安全", "Nature · Safe"], ["用在正確答案、通過", "For correct answers"]],
    ["#3a86ff", "💙", ["藍", "Blue"], ["信任・冷靜", "Trust · Calm"], ["用在說明、理科內容", "For explanations and science"]],
    ["#7b5cff", "💜", ["紫", "Purple"], ["創意・想像", "Creativity"], ["用在藝術、延伸思考", "For arts and extension tasks"]]
  ];
  onLang(function () {
    $("#psyGrid").innerHTML = PSY.map(function (p, i) {
      return '<button type="button" class="psy" data-nosfx data-i="' + i + '" style="background:' + p[0] + '"><span class="pe" aria-hidden="true">' + p[1] +
        "</span>" + L(p[2][0], p[2][1]) + "<small>" + L(p[3][0], p[3][1]) + "</small></button>";
    }).join("");
  });
  $("#psyGrid").addEventListener("click", function (e) {
    var b = e.target.closest(".psy"); if (!b) return;
    var p = PSY[+b.getAttribute("data-i")];
    sfx.note(["C5", "D5", "E5", "G5", "A5", "C6"][+b.getAttribute("data-i")]);
    toast(p[1] + " " + L(p[2][0] + "：" + p[4][0], p[2][1] + ": " + p[4][1]));
  });

  /* ---------------------------------------------------------
     07 字體層級遊樂場、閱讀動線
     --------------------------------------------------------- */
  (function typePlay() {
    var size = $("#ctlSize"), lead = $("#ctlLeading"), pad = $("#ctlPad"), lastBand = null;
    function score(v, lo, hi) { if (v >= lo && v <= hi) return 1; var d = v < lo ? lo - v : v - hi; return Math.max(0, 1 - d / (hi - lo + 8)); }
    function update(sound) {
      var s = +size.value, l = +lead.value / 10, p = +pad.value;
      $("#outSize").textContent = s + "px"; $("#outLeading").textContent = l.toFixed(1); $("#outPad").textContent = p + "px";
      $("#typeTitle").style.fontSize = s + "px"; $("#typeBody").style.lineHeight = l; $("#typeInner").style.padding = p + "px";
      var sc = (score(s, 28, 44) + score(l * 10, 15, 18) + score(p, 28, 52)) / 3;
      var pct = Math.round(18 + sc * 82);
      $("#readBar").style.width = pct + "%";
      var band = pct >= 85 ? 0 : pct >= 65 ? 1 : pct >= 45 ? 2 : 3;
      $("#readLabel").textContent = [L("舒服好讀 😌", "Comfortable 😌"), L("還不錯，再調一點 🙂", "Not bad, tweak a bit 🙂"), L("有點吃力 😬", "A bit hard 😬"), L("學生想滑手機了 📱", "Students reach for phones 📱")][band];
      if (sound && lastBand !== null && band !== lastBand) sfx.play(band === 0 ? "success" : band === 3 ? "error" : "pop");
      lastBand = band;
    }
    [size, lead, pad].forEach(function (c) { c.addEventListener("input", function () { update(true); }); });
    onLang(function () { update(false); });
  })();

  (function readingPath() {
    var stage = $("#pathStage"), cur = "z";
    var layout = '<rect x="24" y="22" width="352" height="34" rx="8" fill="#3a86ff" opacity=".85"/>' +
      '<rect x="24" y="74" width="160" height="110" rx="10" fill="#ffc53d" opacity=".8"/>' +
      '<rect x="204" y="78" width="170" height="12" rx="6" fill="currentColor" opacity=".25"/><rect x="204" y="100" width="150" height="12" rx="6" fill="currentColor" opacity=".25"/>' +
      '<rect x="204" y="122" width="160" height="12" rx="6" fill="currentColor" opacity=".25"/><rect x="204" y="144" width="110" height="12" rx="6" fill="currentColor" opacity=".25"/>' +
      '<rect x="24" y="204" width="200" height="12" rx="6" fill="currentColor" opacity=".25"/><rect x="24" y="226" width="170" height="12" rx="6" fill="currentColor" opacity=".25"/>' +
      '<rect x="270" y="214" width="106" height="44" rx="22" fill="#ff5a5f"/>';
    var PATHS = {
      z: { d: "M40 40 L360 40 L50 220 L330 236", pts: [[40, 40], [360, 40], [50, 220], [330, 236]],
        t: ["Z 型：視線從左上→右上→斜向左下→右下。把標題放左上、重點圖放中間、行動呼籲（例如「交作業日期」）放右下。",
            "Z pattern: top-left → top-right → diagonally to bottom-left → bottom-right. Put the title top-left and the call to action bottom-right."] },
      f: { d: "M40 40 L360 40 M40 40 L40 106 L330 106 M40 106 L40 232 L200 232", pts: [[40, 40], [360, 40], [40, 106], [330, 106], [40, 232]],
        t: ["F 型：文字多的講義，讀者先橫掃前兩行，再沿左側往下掃描。重要關鍵字要放在每段的「開頭」。",
            "F pattern: on text-heavy pages, readers scan the first lines, then skim down the left edge. Put keywords at the start of each paragraph."] }
    };
    function render(play) {
      var p = PATHS[cur];
      var dots = p.pts.map(function (q, i) {
        return '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="14" fill="#ff4fa3"/><text x="' + q[0] + '" y="' + (q[1] + 5) + '" text-anchor="middle" font-size="14" font-weight="900" fill="#fff">' + (i + 1) + "</text>";
      }).join("");
      stage.innerHTML = '<svg viewBox="0 0 400 280" role="img" aria-label="' + L(cur.toUpperCase() + " 型閱讀動線", cur.toUpperCase() + " reading pattern") + '">' + layout +
        '<path class="' + (play ? "eye-path" : "") + '" d="' + p.d + '" fill="none" stroke="#ff4fa3" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="' + (play ? "1400" : "0") + '"/>' + dots + "</svg>";
      $("#pathDesc").textContent = L(p.t[0], p.t[1]);
      $$("#pathTabs [data-path]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-path") === cur ? "true" : "false"); });
    }
    $$("#pathTabs [data-path]").forEach(function (b) {
      b.setAttribute("data-nosfx", "");
      b.addEventListener("click", function () { cur = b.getAttribute("data-path"); sfx.play("whoosh"); render(!reduceMotion); });
    });
    onLang(function () { render(false); });
  })();

  /* ---------------------------------------------------------
     08 圖表選擇與圖表精靈
     --------------------------------------------------------- */
  (function charts() {
    var DATA = [
      { d: ["週一", "Mon"], v: 20, c: "#3a86ff" }, { d: ["週二", "Tue"], v: 35, c: "#00a896" }, { d: ["週三", "Wed"], v: 28, c: "#ffc53d" },
      { d: ["週四", "Thu"], v: 45, c: "#7b5cff" }, { d: ["週五", "Fri"], v: 60, c: "#ff5a5f" }
    ];
    var W = 520, H = 300, base = 252, top = 30, maxV = 70, kind = "bar", FS = 17;
    function fs(k) { return Math.round(FS * (k || 1)); }
    function y(v) { return base - (v / maxV) * (base - top); }
    function grid() {
      return [0, 20, 40, 60].map(function (g) {
        return '<line x1="46" x2="' + (W - 16) + '" y1="' + y(g) + '" y2="' + y(g) + '" stroke="currentColor" stroke-opacity="0.14" stroke-dasharray="4 5"/>' +
          '<text x="38" y="' + (y(g) + 5) + '" text-anchor="end" font-size="' + fs(.9) + '" fill="currentColor" opacity="0.6">' + g + "</text>";
      }).join("");
    }
    function labels(xs) {
      return DATA.map(function (d, i) { return '<text x="' + xs[i] + '" y="' + (base + 30) + '" text-anchor="middle" font-size="' + fs() + '" font-weight="700" fill="currentColor">' + L(d.d[0], d.d[1]) + "</text>"; }).join("");
    }
    function svgWrap(inner) { return '<svg viewBox="0 0 ' + W + " " + H + '" width="' + W + '" role="presentation">' + inner + "</svg>"; }
    var drawers = {
      bar: function () {
        var slot = (W - 70) / DATA.length, xs = [];
        var bars = DATA.map(function (d, i) {
          var cx = 56 + slot * i + slot / 2; xs.push(cx);
          return '<rect class="grow" style="animation-delay:' + i * 0.08 + 's" x="' + (cx - 28) + '" y="' + y(d.v) + '" width="56" height="' + (base - y(d.v)) + '" rx="9" fill="' + d.c + '"/>' +
            '<text x="' + cx + '" y="' + (y(d.v) - 10) + '" text-anchor="middle" font-size="' + fs(1.06) + '" font-weight="900" fill="currentColor">' + d.v + "</text>";
        }).join("");
        return svgWrap(grid() + bars + labels(xs));
      },
      line: function () {
        var slot = (W - 90) / (DATA.length - 1), xs = [], pts = [];
        DATA.forEach(function (d, i) { var cx = 62 + slot * i; xs.push(cx); pts.push(cx + "," + y(d.v)); });
        var dots = DATA.map(function (d, i) {
          return '<circle cx="' + xs[i] + '" cy="' + y(d.v) + '" r="8" fill="' + d.c + '" stroke="#fff" stroke-width="3"/>' +
            '<text x="' + xs[i] + '" y="' + (y(d.v) - 16) + '" text-anchor="middle" font-size="' + fs(1.06) + '" font-weight="900" fill="currentColor">' + d.v + "</text>";
        }).join("");
        return svgWrap(grid() + '<polyline class="line-draw" points="' + pts.join(" ") + '" fill="none" stroke="#3a86ff" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>' + dots + labels(xs));
      },
      pie: function () {
        var total = DATA.reduce(function (a, d) { return a + d.v; }, 0), cx = W / 2, cy = H / 2 - 6, r = 118, ang = -Math.PI / 2, s = "";
        DATA.forEach(function (d) {
          var sw = d.v / total * Math.PI * 2, a2 = ang + sw;
          s += '<path d="M' + cx + " " + cy + " L" + (cx + r * Math.cos(ang)).toFixed(1) + " " + (cy + r * Math.sin(ang)).toFixed(1) +
            " A" + r + " " + r + " 0 " + (sw > Math.PI ? 1 : 0) + " 1 " + (cx + r * Math.cos(a2)).toFixed(1) + " " + (cy + r * Math.sin(a2)).toFixed(1) +
            ' Z" fill="' + d.c + '" stroke="#fff" stroke-width="3"/>';
          var mid = ang + sw / 2;
          s += '<text x="' + (cx + r * 0.66 * Math.cos(mid)).toFixed(1) + '" y="' + (cy + r * 0.66 * Math.sin(mid) + 6).toFixed(1) + '" text-anchor="middle" font-size="' + fs() + '" font-weight="900" fill="#fff">' + Math.round(d.v / total * 100) + "%</text>";
          ang = a2;
        });
        return svgWrap('<g class="pie-in">' + s + "</g>");
      }
    };
    var VERDICT = {
      bar: { b: ["最佳選擇 ✓", "Best choice ✓"], c: "#00a896", t: ["比大小，就用長條圖", "To compare, use a bar chart"],
        x: ["每根柱子的高度直接對應分鐘數，誰多誰少不用想。比較不同類別的數量時，長條圖永遠是安全牌。", "Bar height maps directly to minutes — no thinking needed. For comparing categories, bars are always safe."], s: "success" },
      line: { b: ["也很適合 ✓", "Also great ✓"], c: "#3a86ff", t: ["看趨勢，折線圖最有感", "For trends, a line chart shines"],
        x: ["線一路往上爬，「越讀越多」的故事感立刻出來。只要資料有時間順序，折線圖就能把變化講清楚。", "The rising line tells the \"reading more and more\" story. With time-ordered data, lines show change best."], s: "success" },
      pie: { b: ["這題不適合 ✗", "Not a fit here ✗"], c: "#ff5a5f", t: ["圓餅圖在這裡幫倒忙", "A pie chart hurts here"],
        x: ["週二 19% 和週三 15% 差多少？眼睛根本比不出來。圓餅圖只適合看「佔整體的比例」，拿來比大小只會讓學生猜。", "Tue 19% vs Wed 15%? Eyes can't compare angles well. Pies only show share of a whole."], s: "error" }
    };
    function render(sound) {
      var bw = $("#chartBox").clientWidth || W;
      FS = Math.min(30, Math.max(17, Math.round(12 * W / bw)));
      $("#chartBox").innerHTML = drawers[kind]();
      $("#chartLegend").innerHTML = DATA.map(function (d) { return '<span><i style="background:' + d.c + '"></i>' + L(d.d[0] + " " + d.v + " 分鐘", d.d[1] + " " + d.v + " min") + "</span>"; }).join("");
      var v = VERDICT[kind];
      var badge = $("#verdictBadge"); badge.textContent = L(v.b[0], v.b[1]); badge.style.background = v.c;
      $("#verdictTitle").textContent = L(v.t[0], v.t[1]); $("#verdictText").textContent = L(v.x[0], v.x[1]);
      $$(".chart-tabs button").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-chart") === kind ? "true" : "false"); });
      if (sound) sfx.play(v.s);
    }
    $$(".chart-tabs button").forEach(function (b) {
      b.setAttribute("data-nosfx", "");
      b.addEventListener("click", function () { kind = b.getAttribute("data-chart"); render(true); });
    });
    onLang(function () { render(false); });
    var cw = 0; function reflow() { var w = $("#chartBox").clientWidth; if (Math.abs(w - cw) > 40) { cw = w; render(false); } }
    addEventListener("resize", reflow); addEventListener("vd-layout", function () { setTimeout(reflow, 50); });

    var WIZ = [
      { e: "📏", q: ["比較大小", "Compare"], a: ["長條圖", "Bar chart"], d: ["比較各班、各科、各組的數量。類別名稱長時改用橫條圖。", "Compare classes, subjects or groups. Use horizontal bars for long labels."],
        svg: '<rect x="14" y="50" width="22" height="50" rx="4" fill="#3a86ff"/><rect x="46" y="26" width="22" height="74" rx="4" fill="#00a896"/><rect x="78" y="60" width="22" height="40" rx="4" fill="#ffc53d"/><rect x="110" y="12" width="22" height="88" rx="4" fill="#ff5a5f"/>' },
      { e: "📈", q: ["看趨勢", "Trend"], a: ["折線圖", "Line chart"], d: ["呈現隨時間的變化，例如每週閱讀量、氣溫、成績進步。", "Show change over time — weekly reading, temperature, progress."],
        svg: '<polyline points="10,90 40,70 70,76 100,40 130,18" fill="none" stroke="#3a86ff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="130" cy="18" r="7" fill="#ff5a5f"/>' },
      { e: "🥧", q: ["看佔比", "Share"], a: ["圓餅圖／百分比堆疊", "Pie / stacked bar"], d: ["呈現部分佔整體的比例，例如問卷選項。超過 5 類就改用堆疊長條。", "Show parts of a whole, like survey answers. Over 5 parts? Use a stacked bar."],
        svg: '<circle cx="70" cy="55" r="44" fill="#ffc53d"/><path d="M70 55 L70 11 A44 44 0 0 1 112 68 Z" fill="#ff5a5f"/><path d="M70 55 L112 68 A44 44 0 0 1 50 94 Z" fill="#00a896"/>' },
      { e: "🔗", q: ["看關係", "Relationship"], a: ["散布圖", "Scatter plot"], d: ["觀察兩個變項的關係，例如閱讀時間與國語成績。", "Explore how two variables relate, e.g. reading time vs. scores."],
        svg: '<g fill="#7b5cff"><circle cx="18" cy="88" r="6"/><circle cx="34" cy="78" r="6"/><circle cx="50" cy="70" r="6"/><circle cx="62" cy="58" r="6"/><circle cx="80" cy="54" r="6"/><circle cx="96" cy="38" r="6"/><circle cx="112" cy="30" r="6"/><circle cx="128" cy="16" r="6"/></g><line x1="12" y1="94" x2="134" y2="12" stroke="#ff4fa3" stroke-width="3" stroke-dasharray="6 5"/>' },
      { e: "🔁", q: ["看流程", "Process"], a: ["流程圖／時間軸", "Flowchart / timeline"], d: ["呈現步驟或先後順序，例如實驗步驟、歷史事件。", "Show steps or sequence, like lab procedures or historical events."],
        svg: '<rect x="4" y="36" width="34" height="34" rx="8" fill="#00a896"/><rect x="54" y="36" width="34" height="34" rx="17" fill="#3a86ff"/><rect x="104" y="36" width="34" height="34" rx="8" fill="#ff5a5f"/><path d="M40 53 H50 M90 53 H100" stroke="currentColor" stroke-width="4"/><path d="M46 47 L52 53 L46 59 M96 47 L102 53 L96 59" fill="none" stroke="currentColor" stroke-width="3"/>' }
    ];
    var wi = 0;
    function renderWiz() {
      $("#wizardQ").innerHTML = WIZ.map(function (w, i) {
        return '<button type="button" data-nosfx data-i="' + i + '" aria-pressed="' + (i === wi) + '"><span class="we" aria-hidden="true">' + w.e + "</span>" + L(w.q[0], w.q[1]) + "</button>";
      }).join("");
      var w = WIZ[wi];
      $("#wizardA").innerHTML = '<svg viewBox="0 0 140 106" aria-hidden="true">' + w.svg + "</svg><div><h4>👉 " + L(w.a[0], w.a[1]) + "</h4><p>" + L(w.d[0], w.d[1]) + "</p></div>";
    }
    $("#wizardQ").addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      wi = +b.getAttribute("data-i"); sfx.play("pop"); renderWiz();
    });
    onLang(renderWiz);
  })();

  /* ---------------------------------------------------------
     09 設計流程五步驟
     --------------------------------------------------------- */
  (function process() {
    var STEPS = [
      { e: "🎯", n: ["確定目的", "Purpose"], q: ["看完之後，學生要能「做」什麼？", "After viewing, what should students be able to do?"],
        li: [["寫下一句學習目標", "Write one learning goal"], ["確認對象（年級、先備知識）", "Know your audience (grade, prior knowledge)"], ["決定使用情境：投影還是列印？", "Decide: projected or printed?"]],
        ex: ["目標：五年級學生能依序說出水循環的四個階段。", "Goal: Grade 5 students can name the four stages of the water cycle in order."] },
      { e: "✂️", n: ["篩選內容", "Edit content"], q: ["哪些是「非知道不可」的？", "What is truly need-to-know?"],
        li: [["先列出所有資訊", "List everything first"], ["圈出 3–5 個關鍵概念", "Circle 3–5 key ideas"], ["補充細節移到講義或口頭說明", "Move extra details to handouts or speech"]],
        ex: ["保留「蒸發、凝結、降水、匯流」，把「昇華、蒸散作用」留到延伸學習。", "Keep evaporation, condensation, precipitation, collection; save sublimation for later."] },
      { e: "🧭", n: ["建立結構", "Structure"], q: ["資訊之間是什麼關係？", "How are the pieces related?"],
        li: [["順序 → 流程圖、編號", "Sequence → flowchart, numbers"], ["比較 → 表格、長條圖", "Comparison → table, bar chart"], ["層級 → 樹狀圖、心智圖", "Hierarchy → tree, mind map"]],
        ex: ["水循環是「循環」→ 用環狀箭頭加上 1–4 編號。", "The water cycle is a loop → circular arrows numbered 1–4."] },
      { e: "🎨", n: ["視覺編碼", "Visual encoding"], q: ["怎麼讓重點一眼就被看到？", "How will key points be seen at a glance?"],
        li: [["選一個主色＋一個強調色", "Pick one main color + one accent"], ["用圖示代替部分文字", "Replace some words with icons"], ["建立字級階梯：大標＞小標＞內文", "Build a size ladder: title > heading > body"]],
        ex: ["水用藍色、太陽用黃色；每個階段一個圖示加兩三個字的標籤。", "Blue for water, yellow for sun; one icon plus a 1–2 word label per stage."] },
      { e: "🔍", n: ["檢查迭代", "Test & iterate"], q: ["學生真的看得懂嗎？", "Do students actually get it?"],
        li: [["用本站的檢查清單逐項確認", "Run through this site's checklist"], ["找一位學生做「5 秒測試」", "Do a 5-second test with a student"], ["依回饋修改，再測一次", "Revise from feedback and test again"]],
        ex: ["請學生看 5 秒後說出四個階段；說不出來就再刪減、再放大。", "Show it for 5 seconds; if students can't name the stages, simplify and enlarge."] }
    ];
    var cur = 0, stepper = $("#stepper"), card = $("#stepCard");
    function render() {
      var btns = STEPS.map(function (s, i) {
        return '<button type="button" data-nosfx data-i="' + i + '" class="' + (i < cur ? "done" : "") + '"' + (i === cur ? ' aria-current="step"' : "") +
          '><span class="sn" aria-hidden="true">' + (i < cur ? "✓" : s.e) + '</span><span class="lbl">' + L(s.n[0], s.n[1]) + "</span></button>";
      }).join("");
      stepper.innerHTML = '<div class="track"><i style="width:' + (cur / (STEPS.length - 1) * 100) + '%"></i></div>' + btns;
      var s = STEPS[cur];
      card.innerHTML = '<div class="g-fade"><span class="sec-tag" style="background:var(--teal)">STEP ' + (cur + 1) + " / " + STEPS.length + "</span><h3>" + s.e + " " + L(s.n[0], s.n[1]) +
        '</h3><p class="q">' + L(s.q[0], s.q[1]) + "</p><ul>" + s.li.map(function (x) { return "<li>" + L(x[0], x[1]) + "</li>"; }).join("") +
        '</ul><div class="ex">💧 <b>' + L("水循環範例：", "Water-cycle example: ") + "</b>" + L(s.ex[0], s.ex[1]) + "</div>" +
        '<div class="step-nav"><button class="btn btn-sm btn-ghost" type="button" data-nosfx data-go="-1"' + (cur === 0 ? " disabled" : "") + ">← " + L("上一步", "Back") +
        '</button><button class="btn btn-sm btn-blue" type="button" data-nosfx data-go="1">' + (cur === STEPS.length - 1 ? L("🎉 完成！", "🎉 Done!") : L("下一步 →", "Next →")) + "</button></div></div>";
    }
    function go(i) {
      if (i >= STEPS.length) { sfx.play("fanfare"); confetti(120); toast(L("太棒了！五個步驟都走完了 🎉", "Great! You've walked through all five steps 🎉")); return; }
      cur = Math.max(0, i); sfx.play("pop"); render();
    }
    stepper.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) go(+b.getAttribute("data-i")); });
    card.addEventListener("click", function (e) { var b = e.target.closest("[data-go]"); if (b) go(cur + +b.getAttribute("data-go")); });
    onLang(render);
  })();

  /* ---------------------------------------------------------
     10 小測驗
     --------------------------------------------------------- */
  (function quiz() {
    var Q = [
      { q: ["想讓公告中的「集合時間」最醒目，主要運用哪個原則？", "To make the meeting time stand out on a notice, which principle do you mainly use?"],
        o: [["對比", "Contrast"], ["重複", "Repetition"], ["對齊", "Alignment"], ["親密性", "Proximity"]], a: 0,
        x: ["對比拉開大小、粗細、顏色的差距，讓最重要的資訊跳出來。", "Contrast creates big differences in size, weight and color so the key info pops."] },
      { q: ["比較五個班級的閱讀總分鐘數，最適合哪種圖表？", "Which chart best compares total reading minutes across five classes?"],
        o: [["圓餅圖", "Pie chart"], ["長條圖", "Bar chart"], ["散布圖", "Scatter plot"], ["文字表格", "Text table"]], a: 1,
        x: ["比較不同類別的數量大小，用長條圖最直覺。", "Comparing quantities across categories is most intuitive with bars."] },
      { q: ["一頁投影片建議最多使用幾個主要顏色？", "How many main colors should a single slide use at most?"],
        o: [["1 個", "1"], ["3 個", "3"], ["6 個", "6"], ["越多越好", "The more the better"]], a: 1,
        x: ["主色、輔助色、強調色共 3 色就夠，太多顏色反而沒有重點。", "Main, support and accent — three is enough; more colors dilute the focus."] },
      { q: ["把國語的作業與考試放在同一區塊、和數學分開，是運用哪個原則？", "Putting Chinese homework and tests together, apart from math, uses which principle?"],
        o: [["重複", "Repetition"], ["對比", "Contrast"], ["親密性", "Proximity"], ["對齊", "Alignment"]], a: 2,
        x: ["相關的靠近、不相關的分開，就是親密性。", "Related items close, unrelated items apart — that's proximity."] },
      { q: ["依 WCAG 建議，一般內文與背景的對比度至少應為？", "Per WCAG, body text should have a contrast ratio of at least…"],
        o: [["2 : 1", "2 : 1"], ["3 : 1", "3 : 1"], ["4.5 : 1", "4.5 : 1"], ["10 : 1", "10 : 1"]], a: 2,
        x: ["內文至少 4.5 : 1，大標題至少 3 : 1。投影時最好更高。", "Body text 4.5 : 1, large headings 3 : 1 — aim higher for projectors."] },
      { q: ["閱讀海報時，視線通常依循哪種路徑移動？", "When viewing a poster, the eye usually follows which path?"],
        o: [["O 型", "O pattern"], ["由下往上", "Bottom to top"], ["Z 型", "Z pattern"], ["完全隨機", "Completely random"]], a: 2,
        x: ["海報與投影片多為 Z 型：左上→右上→左下→右下。", "Posters and slides usually follow a Z: top-left → top-right → bottom-left → bottom-right."] },
      { q: ["三個缺角圓形之間，學生「看見」一個不存在的三角形，這是格式塔的哪一項？", "Students \"see\" a triangle between three notched circles. Which Gestalt law is this?"],
        o: [["相似", "Similarity"], ["封閉", "Closure"], ["連續", "Continuity"], ["共同命運", "Common fate"]], a: 1,
        x: ["大腦會自動補完缺口，看成完整的形狀，這就是封閉。", "The brain fills in gaps to see a whole shape — closure."] },
      { q: ["學習單上「組與組之間」的距離，最好是「組內」距離的多少？", "On a worksheet, how big should the gap between groups be compared with the gap inside a group?"],
        o: [["一樣就好", "The same"], ["約 2 倍", "About 2×"], ["一半", "Half"], ["不用留", "No gap needed"]], a: 1,
        x: ["組間距約為組內距的 2 倍，分組最清楚，這是留白與親密性的結合。", "About twice as large makes groups obvious — white space working with proximity."] },
      { q: ["要讓色弱的同學也看得懂「及格／不及格」，最好的做法是？", "How do you make pass / fail clear for students with color vision deficiency?"],
        o: [["紅色和綠色", "Red and green"], ["顏色加上 ✓／✗ 與文字", "Color plus ✓ / ✗ and text"], ["只用深淺不同的綠", "Two shades of green"], ["用更鮮豔的紅", "A brighter red"]], a: 1,
        x: ["顏色不能是唯一線索，再加上圖示與文字，每個人都看得懂。", "Never rely on color alone — add icons and text so everyone can read it."] },
      { q: ["比較兩班平均 82 與 78 分的長條圖，Y 軸應該從哪裡開始？", "A bar chart compares averages of 82 and 78. Where should the Y axis start?"],
        o: [["從 0 開始", "At 0"], ["從 75 開始", "At 75"], ["從 78 開始", "At 78"], ["隨意", "Anywhere"]], a: 0,
        x: ["長條圖的長度代表數值，從 0 開始才不會誇大差距。", "Bar length encodes value — start at 0 so the gap isn't exaggerated."] },
      { q: ["哪一個投影片標題最能讓學生一眼抓到重點？", "Which slide title lets students grasp the point at a glance?"],
        o: [["第三章：降雨", "Chapter 3: Rainfall"], ["降雨資料", "Rainfall data"], ["臺灣的雨大多下在夏天", "Most of Taiwan's rain falls in summer"], ["請看下圖", "See the chart below"]], a: 2,
        x: ["結論式標題直接說出重點，學生看標題就知道這頁要學什麼。", "A takeaway headline states the point, so the title alone teaches."] },
      { q: ["製作視覺化教材的第一步應該是？", "What should be the first step when making a visual lesson?"],
        o: [["挑選漂亮配色", "Pick a pretty palette"], ["找吸睛的圖片", "Find eye-catching images"], ["確定目的與對象", "Define purpose and audience"], ["選擇特殊字體", "Choose a fancy font"]], a: 2,
        x: ["先確定「學生看完要能做什麼」，後面的設計決定才有依據。", "Start with what students should be able to do; every design choice follows from that."] }
    ];
    var box = $("#quizBox"), i = 0, score = 0, answered = false, done = false, picked = -1;
    function render() {
      if (done) return renderDone();
      var q = Q[i];
      box.innerHTML = '<div class="quiz-top"><span class="qn">' + L("第 " + (i + 1) + " / " + Q.length + " 題", "Question " + (i + 1) + " / " + Q.length) +
        '</span><span class="score">⭐ ' + score + "</span></div>" +
        '<div class="quiz-bar"><i style="width:' + (i / Q.length * 100) + '%"></i></div>' +
        "<h3>" + L(q.q[0], q.q[1]) + '</h3><div class="quiz-opts">' +
        q.o.map(function (o, k) {
          var cls = answered ? (k === q.a ? "correct" : k === picked ? "incorrect" : "") : "";
          return '<button type="button" data-nosfx data-k="' + k + '" class="' + cls + '"' + (answered ? " disabled" : "") + '><span class="k">' + "ABCD"[k] + "</span>" + L(o[0], o[1]) + "</button>";
        }).join("") + "</div>" +
        '<div class="quiz-explain' + (answered ? " show" : "") + '">' + (answered ? (picked === q.a ? "✅ " + L("答對了！", "Correct! ") : "💡 " + L("再想想：", "Not quite: ")) + L(q.x[0], q.x[1]) : "") + "</div>" +
        '<div class="quiz-actions">' + (answered ? '<button class="btn btn-sm btn-primary" type="button" data-nosfx data-next>' + (i === Q.length - 1 ? L("看結果 🏁", "See results 🏁") : L("下一題 →", "Next →")) + "</button>" : "") + "</div>";
    }
    function renderDone() {
      var pct = score / Q.length, stars = pct === 1 ? 3 : pct >= 0.6 ? 2 : pct > 0 ? 1 : 0;
      var msg = pct === 1 ? L("滿分！你已經是視覺化設計高手 🎉", "Perfect! You're a visual design pro 🎉") :
        pct >= 0.6 ? L("很不錯！回頭看看答錯的單元就更完美了。", "Nice! Revisit the units you missed to master them.") :
          L("沒關係，再逛一次各單元，你會更有感覺！", "No worries — explore the units again and try once more!");
      box.innerHTML = '<div class="quiz-done"><div class="trophy">' + (stars === 3 ? "🏆" : stars === 2 ? "🥈" : "📚") + '</div><div class="big">' + score + " / " + Q.length +
        '</div><div class="stars" aria-label="' + stars + ' stars">' + "★★★".slice(0, stars) + '<span style="opacity:.25">' + "★★★".slice(0, 3 - stars) + "</span></div><p>" + msg +
        '</p><button class="btn btn-primary" type="button" data-nosfx data-retry>↺ ' + L("再玩一次", "Play again") + "</button></div>";
    }
    box.addEventListener("click", function (e) {
      var opt = e.target.closest("[data-k]");
      if (opt && !answered) {
        picked = +opt.getAttribute("data-k"); answered = true;
        if (picked === Q[i].a) { score++; sfx.play("success"); } else sfx.play("error");
        render(); return;
      }
      if (e.target.closest("[data-next]")) {
        if (i === Q.length - 1) {
          done = true; render();
          sfx.play("fanfare"); if (score >= Q.length * 0.6) confetti(score === Q.length ? 220 : 120);
        } else { i++; answered = false; picked = -1; sfx.play("whoosh"); render(); }
        return;
      }
      if (e.target.closest("[data-retry]")) { i = 0; score = 0; answered = false; done = false; picked = -1; sfx.play("pop"); render(); }
    });
    onLang(render);
  })();

  /* ---------------------------------------------------------
     11 檢查清單（localStorage 保存）
     --------------------------------------------------------- */
  (function checklist() {
    var GROUPS = [
      { e: "📝", n: ["內容", "Content"], items: [["一頁只講一個重點", "One key idea per page"], ["刪掉不必要的文字與客套話", "Cut unnecessary words and filler"]] },
      { e: "🔆", n: ["對比", "Contrast"], items: [["最重要的資訊最大、最醒目", "The most important info is biggest and boldest"], ["文字與背景對比足夠（≥ 4.5 : 1）", "Text/background contrast is enough (≥ 4.5 : 1)"]] },
      { e: "🔁", n: ["重複", "Repetition"], items: [["同類標題使用相同樣式", "Same-level headings share one style"], ["整份教材不超過 3 個主要顏色", "No more than 3 main colors overall"]] },
      { e: "📐", n: ["對齊與親密", "Alignment & proximity"], items: [["所有元素沿著明確的對齊線排列", "Everything sits on clear alignment lines"], ["相關資訊靠近、不同組之間有留白", "Related items are close; groups have space between"]] },
      { e: "👓", n: ["可讀性", "Readability"], items: [["投影內文 ≥ 24 pt、字體不超過 2 種", "Projected body ≥ 24 pt; at most 2 typefaces"], ["圖表類型符合資料目的", "Chart type matches the data's purpose"]] },
      { e: "🌈", n: ["進階檢查", "Advanced"], items: [["資訊不只靠顏色傳達（加上文字或圖示）", "Information isn't conveyed by color alone"], ["圖示風格一致、文字壓圖有加底色", "Icons share one style; text on photos has a panel"], ["長條圖 Y 軸從 0 開始", "Bar-chart Y axis starts at 0"], ["每頁投影片只有一個重點，標題寫結論", "One idea per slide with a takeaway headline"]] }
    ];
    var state = {};
    try { state = JSON.parse(localStorage.getItem("vd-check") || "{}"); } catch (e) {}
    var total = GROUPS.reduce(function (a, g) { return a + g.items.length; }, 0), celebrated = false;
    function render() {
      $("#checkList").innerHTML = GROUPS.map(function (g, gi) {
        return '<div class="check-group"><h4><span aria-hidden="true">' + g.e + "</span>" + L(g.n[0], g.n[1]) + "</h4>" +
          g.items.map(function (it, ii) {
            var id = gi + "-" + ii;
            return '<label class="chk" data-nosfx><input type="checkbox" data-id="' + id + '"' + (state[id] ? " checked" : "") + '><span class="box" aria-hidden="true"></span><span>' + L(it[0], it[1]) + "</span></label>";
          }).join("") + "</div>";
      }).join("");
      update(false);
    }
    function update(sound) {
      var n = Object.keys(state).filter(function (k) { return state[k]; }).length, p = n / total;
      $("#checkRing").style.strokeDashoffset = 314.16 * (1 - p);
      $("#checkPct").textContent = Math.round(p * 100) + "%";
      $("#checkMsg").textContent = p === 1 ? L("全部通過！可以放心發布了 🚀", "All clear! Ready to publish 🚀") :
        L("已完成 " + n + " / " + total + " 項", n + " / " + total + " done");
      if (sound && p === 1 && !celebrated) { celebrated = true; sfx.play("fanfare"); confetti(160); }
      if (p < 1) celebrated = false;
    }
    $("#checkList").addEventListener("change", function (e) {
      var c = e.target; if (!c.matches("input[type=checkbox]")) return;
      state[c.getAttribute("data-id")] = c.checked;
      try { localStorage.setItem("vd-check", JSON.stringify(state)); } catch (er) {}
      sfx.play(c.checked ? "pop" : "off");
      update(true);
    });
    $("#checkReset").addEventListener("click", function () {
      state = {}; try { localStorage.removeItem("vd-check"); } catch (e) {}
      sfx.play("whoosh"); render();
    });
    onLang(render);
  })();

  /* ---------------------------------------------------------
     12 實作流程時間軸
     --------------------------------------------------------- */
  (function timeline() {
    var T = [[20, "var(--coral)", ["暖身", "Warm-up"]], [35, "var(--blue)", ["核心觀念", "Core ideas"]], [35, "var(--purple)", ["工具實作", "Tools"]],
      [30, "var(--yellow)", ["數據表達", "Data"]], [45, "var(--teal)", ["實作改造", "Redesign"]], [15, "var(--coral)", ["分享收尾", "Share"]]];
    onLang(function () {
      $("#timeline").innerHTML = T.map(function (t) {
        return '<i style="width:' + (t[0] / 180 * 100) + "%;background:" + t[1] + '" title="' + L(t[2][0] + " " + t[0] + " 分", t[2][1] + " " + t[0] + " min") + '"></i>';
      }).join("");
    });
  })();

  /* 提供共用工具給 js/challenges.js */
  window.VD = { sfx: sfx, L: L, isEn: isEn, onLang: onLang, toast: toast, confetti: confetti, copyText: copyText, reduceMotion: reduceMotion };

  /* ---------------------------------------------------------
     初始化設定、PWA
     --------------------------------------------------------- */
  root.dataset.theme = settings.theme;
  root.dataset.font = settings.font;
  applyLayout(false);
  if (isEn()) applyLang(); else document.title = "視覺化設計｜讓知識，一眼就懂";
  syncSegs();

  var deferredPrompt = null, installBtn = $("#installBtn");
  addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); deferredPrompt = e; installBtn.classList.add("show");
  });
  installBtn.addEventListener("click", function () {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    deferredPrompt.userChoice.finally(function () { deferredPrompt = null; installBtn.classList.remove("show"); });
  });
  addEventListener("appinstalled", function () { toast(L("已安裝到裝置 🎉", "Installed 🎉")); });

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }
})();
