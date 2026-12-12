/* =========================================================
   視覺化設計 · 眼力挑戰（A/B 選圖）與進階單元互動
   做法參考「視覺化設計眼力挑戰」：每題兩張畫面 → 憑直覺選 → 公布答案與原則 → 計分與稱號
   依賴 js/app.js 提供的 window.VD（音效、雙語、彩帶、提示）
   ========================================================= */
(function () {
  "use strict";
  var VD = window.VD;
  if (!VD) return;
  var L = VD.L, sfx = VD.sfx;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  function T(pair) { return L(pair[0], pair[1]); }

  /* =======================================================
     A/B 挑戰引擎
     ======================================================= */
  function defaultRank(correct, total) {
    if (correct === total) return { e: "🏆", t: ["設計眼力大師", "Design-eye master"], m: ["全對！你的眼睛自帶設計雷達。", "All correct! Your eyes have built-in design radar."] };
    if (correct / total >= 0.6) return { e: "🦅", t: ["眼力敏銳", "Sharp eye"], m: ["很準！回頭看看答錯的那題，原則就完整了。", "Nice! Review the one you missed and you've got it all."] };
    if (correct > 0) return { e: "🌱", t: ["眼力潛力股", "Rising talent"], m: ["已經抓到感覺了，看完上面的觀念卡再挑戰一次！", "You're getting it — read the concept cards above and try again!"] };
    return { e: "🙈", t: ["需要再練眼力", "Keep training"], m: ["沒關係，每一題對你都是新收穫。再玩一次吧！", "No worries — every question was something new. Try again!"] };
  }

  function ABX(el, cfg) {
    var n = cfg.questions.length;
    var st = { screen: cfg.intro ? "start" : "q", idx: 0, answered: false, picked: null, results: [], orders: [] };
    function shuffle() { st.orders = cfg.questions.map(function () { return Math.random() < 0.5; }); }
    shuffle();
    function correctCount() { return st.results.filter(Boolean).length; }
    function score() { return Math.round(correctCount() * 100 / n); }

    function hud() {
      return '<div class="ab-hud"><span class="ab-name">' + cfg.icon + " " + T(cfg.name) + "</span>" +
        '<span class="ab-score">' + L("得分 ", "Score ") + "<b>" + score() + "</b> / 100</span></div>";
    }
    function renderStart() {
      el.innerHTML = hud() + cfg.intro();
      var b = $("[data-ab-start]", el);
      if (b) b.addEventListener("click", start);
    }
    function renderQ() {
      var q = cfg.questions[st.idx], goodFirst = st.orders[st.idx];
      var opts = goodFirst ? [["good", q.good], ["bad", q.bad]] : [["bad", q.bad], ["good", q.good]];
      var prog = "";
      for (var i = 0; i < n; i++) prog += '<span class="' + (i < st.idx || (i === st.idx && st.answered) ? "done" : i === st.idx ? "now" : "") + '"></span>';
      var html = hud() + '<div class="ab-progress" aria-hidden="true">' + prog + "</div>" +
        '<div class="ab-meta"><span class="ab-num">' + L("第 " + (st.idx + 1) + " / " + n + " 題", "Q " + (st.idx + 1) + " / " + n) + '</span><span class="ab-tag">' + T(q.tag) + "</span></div>" +
        '<h3 class="ab-title">' + T(q.title) + '</h3><p class="ab-hint">' + T(q.hint) + '</p><div class="ab-opts">';
      opts.forEach(function (o, i) {
        var cls = "";
        if (st.answered) cls = o[0] === "good" ? "ok" : (st.picked === o[0] ? "no" : "dim");
        var verdict = st.answered ? (o[0] === "good" ? L("✔ 較好", "✔ Better") : st.picked === o[0] ? L("✘ 你選的", "✘ Your pick") : "") : "";
        html += '<button type="button" class="ab-opt ' + cls + '" data-nosfx data-pick="' + o[0] + '"' + (st.answered ? " disabled" : "") +
          ' aria-label="' + L("選項 ", "Option ") + "AB"[i] + '"><span class="ab-opt-head"><span class="ab-letter">' + "AB"[i] +
          '</span><span class="ab-pick">' + L("選這張", "Pick this") + '</span><span class="ab-verdict">' + verdict + "</span></span>" + o[1]() + "</button>";
      });
      html += "</div>";
      if (st.answered) {
        var ok = st.picked === "good";
        html += '<div class="ab-fb show ' + (ok ? "good" : "bad") + '"><span class="ic" aria-hidden="true">' + (ok ? "🎉" : "💡") + '</span><div class="bd"><p class="lead">' +
          T(ok ? q.ok : q.no) + "</p><p>" + T(q.explain) + '</p></div><button class="btn btn-sm ' + (ok ? "btn-blue" : "btn-primary") + '" type="button" data-nosfx data-ab-next>' +
          (st.idx === n - 1 ? L("看結果 🏅", "See results 🏅") : L("下一題 →", "Next →")) + "</button></div>";
      }
      el.innerHTML = html;
    }
    function renderFinal() {
      var c = correctCount(), r = (cfg.rank || defaultRank)(c, n);
      var review = cfg.questions.map(function (q, i) {
        return "<div><span aria-hidden=\"true\">" + (st.results[i] ? "✅" : "💡") + "</span><b>" + T(q.principle) + "</b><p>" + T(q.take) + "</p></div>";
      }).join("");
      el.innerHTML = hud() + '<div class="ab-final"><span class="trophy" aria-hidden="true">' + r.e + '</span><p class="sc"><span data-count>' + score() +
        "</span><small>" + L(" / 100 分", " / 100") + '</small></p><span class="rank">' + T(r.t) + '</span><p class="msg">' + T(r.m) + '</p><div class="ab-review">' + review +
        '</div><div class="ab-actions"><button class="btn btn-primary" type="button" data-nosfx data-ab-retry>🔁 ' + L("再挑戰一次", "Try again") + "</button></div></div>";
    }
    function render() {
      if (st.screen === "start") renderStart();
      else if (st.screen === "q") renderQ();
      else renderFinal();
    }
    function start() {
      st.screen = "q"; st.idx = 0; st.answered = false; st.picked = null; st.results = []; shuffle();
      sfx.play("pop"); render();
      if (cfg.intro) el.scrollIntoView({ behavior: VD.reduceMotion ? "auto" : "smooth", block: "start" });
    }
    el.addEventListener("click", function (e) {
      var opt = e.target.closest("[data-pick]");
      if (opt && !st.answered && st.screen === "q") {
        st.answered = true; st.picked = opt.getAttribute("data-pick");
        var ok = st.picked === "good";
        st.results[st.idx] = ok;
        sfx.play(ok ? "success" : "error");
        render();
        var nx = $("[data-ab-next]", el); if (nx) nx.focus({ preventScroll: true });
        return;
      }
      if (e.target.closest("[data-ab-next]")) {
        if (st.idx < n - 1) { st.idx++; st.answered = false; st.picked = null; sfx.play("whoosh"); render(); }
        else {
          st.screen = "final"; render(); sfx.play("fanfare");
          if (correctCount() / n >= 0.6) VD.confetti(correctCount() === n ? 200 : 110);
        }
        el.scrollIntoView({ behavior: VD.reduceMotion ? "auto" : "smooth", block: "start" });
        return;
      }
      if (e.target.closest("[data-ab-retry]")) { start(); el.scrollIntoView({ behavior: VD.reduceMotion ? "auto" : "smooth", block: "start" }); }
    });
    VD.onLang(render);
  }

  /* =======================================================
     共用小工具
     ======================================================= */
  function mock(inner, cls, style) { return '<span class="mock ' + (cls || "") + '"' + (style ? ' style="' + style + '"' : "") + ">" + inner + "</span>"; }
  function rows(list, styles) {
    return list.map(function (r, i) { return '<span class="row"' + (styles && styles[i] ? ' style="' + styles[i] + '"' : "") + ">" + T(r) + "</span>"; }).join("");
  }
  function bars(data, opt) {
    opt = opt || {};
    var max = opt.max || Math.max.apply(null, data.map(function (d) { return d.v; }));
    var h = '<span class="m-bars"' + (opt.h ? ' style="height:' + opt.h + 'px"' : "") + ">";
    data.forEach(function (d) {
      h += '<span class="m-bw">' + (opt.noVal ? "" : '<span class="m-bv">' + d.v + "</span>") + '<span class="m-bar" style="height:' + (opt.pct ? d.pct : d.v / max * 100) + "%;background:" + d.c + '"></span></span>';
    });
    h += "</span>";
    if (!opt.noLabels) h += '<span class="m-blabels">' + data.map(function (d) { return "<span>" + (d.l ? T(d.l) : "") + "</span>"; }).join("") + "</span>";
    return h;
  }
  function chip(el, text, color) { el.textContent = text; el.style.background = color; }

  /* =======================================================
     1) 視覺化設計眼力挑戰（暖身 5 題）
     ======================================================= */
  var EYE = [
    { tag: ["第 1 招 · 對比", "Move 1 · Contrast"], principle: ["對比", "Contrast"],
      title: ["明天要提早集合！哪張公告一眼就看懂？", "Tomorrow's meeting time moved earlier! Which notice do you get at a glance?"],
      hint: ["想像你只剩 3 秒鐘掃過這張公告……", "Imagine you only have 3 seconds to scan it…"],
      take: ["大小、粗細、顏色拉開差距，重點自己跳出來。", "Big gaps in size, weight and color make the key point pop."],
      ok: ["答對！眼睛直接被「7:30」抓走 👀", "Correct! Your eyes went straight to “7:30” 👀"],
      no: ["哎呀，這張公告在跟你玩捉迷藏 🙈", "Oops, that notice is playing hide-and-seek 🙈"],
      explain: ["這就是<span class='pr'>對比</span>：把最重要的字放大、加粗、換色，眼睛不用搜尋，重點自己跳出來。對比不是裝飾，是幫讀者排優先順序。",
        "That's <span class='pr'>contrast</span>: make the most important words bigger, bolder and a different color so eyes don't have to search. Contrast isn't decoration — it ranks priorities for the reader."],
      bad: function () { return mock('<span class="m-flat">' + rows([["<b>公告</b>", "<b>Notice</b>"], ["明天校外教學集合時間提早", "Tomorrow's field trip meets earlier"], ["請同學於早上七點三十分到圖書館前集合", "Please gather in front of the library at 7:30 a.m."], ["記得攜帶水壺、帽子與健保卡", "Bring a water bottle, hat and health card"], ["逾時不候，請準時到達", "We leave on time — please be punctual"]]) + "</span>"); },
      good: function () { return mock('<span class="m-tag">' + L("緊急公告", "URGENT") + '</span><span class="m-big">' + L("明天 <em>7:30</em> 集合", "Meet at <em>7:30</em> tomorrow") + '</span><span class="m-sub">' + L("校外教學提早出發，別睡過頭！", "The trip leaves early — don't oversleep!") + '</span><span class="m-detail">' + L("地點：圖書館前<br>攜帶：水壺、帽子、健保卡", "Where: in front of the library<br>Bring: water, hat, health card") + "</span>"); } },
    { tag: ["第 2 招 · 親密性", "Move 2 · Proximity"], principle: ["親密性", "Proximity"],
      title: ["急著找健康中心分機，哪份聯絡表比較好找？", "You urgently need the Health Center's extension. Which contact list is easier?"],
      hint: ["電話快響了，你只有 5 秒鐘……", "The phone is ringing — you have 5 seconds…"],
      take: ["相關資訊靠在一起，不用猜誰跟誰一組。", "Keep related info together so nobody has to guess what goes with what."],
      ok: ["答對！一眼就分好組，找人超快 📞", "Correct! Grouped at a glance — super fast 📞"],
      no: ["嗯……這份表讓眼睛上下來回跑 🏃", "Hmm… that list makes your eyes run up and down 🏃"],
      explain: ["這就是<span class='pr'>親密性</span>：相關的資訊靠在一起、不相關的拉開距離，大腦自動把它們看成一組，不用逐行猜「這支電話是誰的」。",
        "That's <span class='pr'>proximity</span>: related info sits together and unrelated info is spaced apart, so the brain groups it automatically."],
      bad: function () { return mock('<span class="m-contact">' + rows([["王老師（班級導師）", "Mr. Wang (homeroom)"], ["電話 09XX-XXX-XXX", "Phone 09XX-XXX-XXX"], ["信箱 wang@school.edu.tw", "Email wang@school.edu.tw"], ["教務處", "Academic Affairs"], ["分機 210", "Ext. 210"], ["信箱 teach@school.edu.tw", "Email teach@school.edu.tw"], ["健康中心", "Health Center"], ["分機 315", "Ext. 315"], ["信箱 health@school.edu.tw", "Email health@school.edu.tw"]]) + "</span>"); },
      good: function () {
        return mock('<span class="m-group" style="background:#eef4ff"><b>' + L("王老師（班級導師）", "Mr. Wang (homeroom)") + "</b><span>" + L("電話", "Phone") + " 09XX-XXX-XXX</span><span>wang@school.edu.tw</span></span>" +
          '<span class="m-group" style="background:#fff4e0"><b>' + L("教務處", "Academic Affairs") + "</b><span>" + L("分機 210", "Ext. 210") + " · teach@school.edu.tw</span></span>" +
          '<span class="m-group" style="background:#e6f7f4"><b>' + L("健康中心", "Health Center") + "</b><span>" + L("分機 315", "Ext. 315") + " · health@school.edu.tw</span></span>");
      } },
    { tag: ["第 3 招 · 對齊", "Move 3 · Alignment"], principle: ["對齊", "Alignment"],
      title: ["哪一張活動資訊，讀起來比較不費力？", "Which event info is easier to read?"],
      hint: ["注意你的視線移動方式：是直直往下，還是左右亂跳？", "Watch your eyes: do they move straight down or jump left and right?"],
      take: ["每個元素都跟別人對齊，視線有路可走。", "Align every element so the eye has a path to follow."],
      ok: ["答對！視線像搭電梯，直直往下 🛗", "Correct! Your eyes ride an elevator straight down 🛗"],
      no: ["這張讀完，眼睛像在跳格子 🐸", "Reading that one is like playing hopscotch 🐸"],
      explain: ["這就是<span class='pr'>對齊</span>：每個元素都跟其他元素對齊出一條看不見的線，版面立刻變整齊，視線也有路可走，不會迷路。",
        "That's <span class='pr'>alignment</span>: elements line up on an invisible line, the layout looks tidy and the eye never gets lost."],
      bad: function () { return mock('<span class="m-abad">' + rows([["🎉 科學闖關日", "🎉 Science Quest Day"], ["時間：週五 13:30", "Time: Fri 13:30"], ["地點：活動中心", "Place: Activity Center"], ["報名：掃描 QR Code", "Sign up: scan the QR code"]], ["text-align:center", "margin-left:38%", "text-align:right;padding-right:12%", "margin-left:12%"]) + "</span>"); },
      good: function () {
        var r = [[["活動", "Event"], ["🎉 科學闖關日", "🎉 Science Quest Day"]], [["時間", "Time"], ["週五 13:30", "Fri 13:30"]], [["地點", "Place"], ["活動中心", "Activity Center"]], [["報名", "Sign up"], ["掃描 QR Code", "Scan the QR code"]]];
        return mock('<span class="m-agood">' + r.map(function (x) { return '<span class="row"><span class="lab">' + T(x[0]) + '</span><span class="val">' + T(x[1]) + "</span></span>"; }).join("") + "</span>");
      } },
    { tag: ["第 4 招 · 重複", "Move 4 · Repetition"], principle: ["重複", "Repetition"],
      title: ["哪一組簡報，看起來像同一個人做的？", "Which set of slides looks like one person made them?"],
      hint: ["三張投影片連著放，哪一組讓觀眾最安心？", "Three slides in a row — which set feels calm and consistent?"],
      take: ["標題、顏色、位置重複出現，整份簡報有節奏。", "Repeat title style, color and position for a steady rhythm."],
      ok: ["答對！整組簡報像穿了制服，整齊有精神 👔", "Correct! Like a team in uniform — neat and sharp 👔"],
      no: ["這組每張都換造型，觀眾要重新適應三次 😵", "Each slide changes outfits — the audience re-adjusts three times 😵"],
      explain: ["這就是<span class='pr'>重複</span>：標題樣式、顏色、位置在每一頁重複出現，觀眾不用重新找重點，整份簡報也顯得專業有節奏。",
        "That's <span class='pr'>repetition</span>: the same heading style, colors and positions on every slide, so viewers never hunt for the point."],
      bad: function () {
        var t = [["暖身活動", "Warm-up"], ["小組討論", "Group talk"], ["成果分享", "Sharing"]];
        return mock('<span class="m-slides"><span class="m-sl b1"><span class="t">' + T(t[0]) + '</span><span class="ln"><i></i><i></i><i class="s"></i></span></span><span class="m-sl b2"><span class="t">' + T(t[1]) +
          '</span><span class="ln"><i></i><i class="s"></i></span></span><span class="m-sl b3"><span class="t">' + T(t[2]) + '</span><span class="ln"><i></i><i></i></span></span></span>');
      },
      good: function () {
        var t = [["暖身活動", "Warm-up"], ["小組討論", "Group talk"], ["成果分享", "Sharing"]];
        return mock('<span class="m-slides">' + t.map(function (x, i) { return '<span class="m-sl g"><span class="t">' + T(x) + '</span><span class="ln"><i></i><i></i><i class="s"></i></span><span class="pg">' + (i + 1) + "</span></span>"; }).join("") + "</span>");
      } },
    { tag: ["第 5 招 · 圖表選擇", "Move 5 · Chart choice"], principle: ["圖表選擇", "Chart choice"],
      title: ["要比較四個班誰人多、誰人少，哪張圖比較好讀？", "To compare which of four classes is biggest, which chart reads better?"],
      hint: ["先別看數字，憑第一眼感覺：哪一班最多？", "Ignore the numbers — at first glance, which class is biggest?"],
      take: ["比大小用長條圖，圓餅圖適合看占比。", "Bars for comparing sizes; pies only for parts of a whole."],
      ok: ["答對！長條一比高下，勝負立判 📊", "Correct! Bars settle it instantly 📊"],
      no: ["圓餅的角度太接近，眼睛表示投降 🥧", "Those pie angles are too close — the eyes give up 🥧"],
      explain: ["<span class='pr'>圖表選擇</span>的關鍵是任務：比大小用長條圖，長度差一眼可見；圓餅圖適合看「占整體的比例」，拿來比接近的數字只會讓人瞇眼睛。",
        "<span class='pr'>Chart choice</span> depends on the task: bars make length differences obvious; pies show share of a whole and make close numbers hard to compare."],
      bad: function () {
        var lg = [["#2470e0", 1, 32], ["#ffc93c", 2, 28], ["#ff5a5f", 3, 35], ["#00a99d", 4, 30]];
        return mock('<span class="m-ctitle">' + L("各班人數 <small>（範例數字）</small>", "Class sizes <small>(sample numbers)</small>") + '</span><span class="m-pieflex"><span class="m-pie"></span><span class="m-legend">' +
          lg.map(function (x) { return '<span class="row"><i style="background:' + x[0] + '"></i>' + L(["一", "二", "三", "四"][x[1] - 1] + "班 " + x[2] + " 人", "Class " + x[1] + ": " + x[2]) + "</span>"; }).join("") + "</span></span>");
      },
      good: function () {
        var d = [{ v: 32, c: "#2470e0", l: ["一班", "C1"] }, { v: 28, c: "#ffc93c", l: ["二班", "C2"] }, { v: 35, c: "#ff5a5f", l: ["三班", "C3"] }, { v: 30, c: "#00a99d", l: ["四班", "C4"] }];
        return mock('<span class="m-ctitle">' + L("各班人數 <small>（範例數字）</small>", "Class sizes <small>(sample numbers)</small>") + "</span>" + bars(d, { max: 35 }));
      } }
  ];
  function eyeRank(c) {
    var R = [
      { e: "🙈", t: ["需要再練眼力", "Keep training"], m: ["全軍覆沒也是一種成就：代表每一招對你都是新的，學完進步空間最大。", "A clean sweep the other way means every move is new to you — the most room to grow!"] },
      { e: "👓", t: ["需要再練眼力", "Keep training"], m: ["沒關係，眼力是可以練的——而且你來對地方了。學完後回來再挑戰一次保證進步！", "No problem — eyes can be trained, and you're in the right place. Come back after the units!"] },
      { e: "👓", t: ["需要再練眼力", "Keep training"], m: ["沒關係，眼力是可以練的——而且你來對地方了。學完後回來再挑戰一次保證進步！", "No problem — eyes can be trained, and you're in the right place. Come back after the units!"] },
      { e: "🌱", t: ["設計眼力潛力股", "Design-eye rising star"], m: ["過半了，底子不錯！眼睛已經抓到感覺，把原則學起來，講義和簡報都會升級。", "Over half — solid start! Learn the principles and your handouts will level up."] },
      { e: "🦅", t: ["眼力敏銳的潛力股", "Sharp-eyed talent"], m: ["只差一題就封神！直覺已經很準，剩下那一招在後面的單元補齊。", "One away from perfect! Your instinct is sharp — the units below fill in the last move."] },
      { e: "🏆", t: ["設計眼力大師", "Design-eye master"], m: ["五題全對，眼睛自帶設計雷達！你是現成的小老師。", "Five for five — built-in design radar! You're ready to coach classmates."] }
    ];
    return R[c];
  }
  var eyeEl = $('[data-ab="eyetest"]');
  if (eyeEl) ABX(eyeEl, {
    icon: "🕶️", name: ["視覺化設計眼力挑戰", "Visual design eye challenge"], questions: EYE, rank: eyeRank,
    intro: function () {
      return '<div class="ab-start"><div><span class="kicker">' + L("三分鐘破冰 · 憑直覺選", "3-minute ice-breaker · trust your gut") + "</span><h3>" +
        L('你的眼睛，<br>抓得到<span class="hl2">好設計</span>嗎？', 'Can your eyes<br>spot <span class="hl2">good design</span>?') + '</h3><ul class="ab-rules"><li>' +
        L("👀 看畫面選", "👀 Pick by looking") + "</li><li>" + L("⏱️ 約 3 分鐘", "⏱️ About 3 min") + "</li><li>" + L("📽️ 可投影全班一起猜", "📽️ Project for the whole class") + "</li><li>" + L("📱 手機也能玩", "📱 Works on phones") +
        '</li></ul><button class="btn btn-primary" type="button" data-nosfx data-ab-start>' + L("開始挑戰 →", "Start the challenge →") + '</button></div>' +
        '<div class="eye-stage" aria-hidden="true"><div class="big-eyes"><span class="big-eye"></span><span class="big-eye"></span></div>' +
        '<div class="float-card fc1">' + L("明天 7:30 集合<small>一眼就懂的那種</small>", "Meet 7:30 tomorrow<small>the clear-at-a-glance kind</small>") + '</div><div class="float-card fc2">' + L("哪張比較好讀？", "Which reads better?") +
        '</div><div class="float-card fc3">' + L("對比 · 親密性 · 對齊 · 重複 · 圖表", "Contrast · Proximity · Alignment · Repetition · Charts") + "</div></div></div>";
    }
  });

  /* 主持詞 */
  var HOST = [
    "各位同學好！今天先不講理論，我們先來考考大家的「眼力」。等一下畫面上會出現 5 道題，每題有兩張設計，請你憑直覺，選出比較好讀、比較順眼的那一張。不用想太久，第一眼的感覺通常最誠實！\n\n規則很簡單：我唸完題目，請大家比 1 或比 2（或舉手）告訴我你的選擇。答錯完全沒關係，因為今天的目的不是考試，是讓我們發現——原來好設計，眼睛都看得出來。準備好了嗎？第一題來了！\n\n（依序進行每一題，每題約 15 秒）每一題我會先問：「哪一張比較好讀？」等大家比完手勢，我再公布答案。公布後，請大家記住畫面上那句解說——那就是今天要學的設計原則。從對比、親密性、對齊、重複，到最後的圖表選擇，一題一個原則，剛好五招。\n\n五題都答完了！看看你的分數和稱號——是「設計眼力大師」，還是「潛力股」？不管拿到哪一個，都先給自己一個掌聲。因為剛才你已經用眼睛，親自驗證了五個設計原則，這比講十分鐘理論還有效。\n\n接下來，我們就把這五招一一拆開來看：公告怎麼改、簡報怎麼排、圖表怎麼選。學完之後，你會發現自己做的講義和投影片，會開始變得「一眼就懂」。好，我們正式開始！",
    "Hello everyone! No theory yet — let's test your eyes first. You'll see 5 questions, each with two designs. Trust your gut and pick the one that's easier to read. Don't overthink it; first impressions are usually honest!\n\nThe rules are simple: after I read the question, hold up 1 or 2 fingers (or raise your hand). Wrong answers are totally fine — today isn't a test. We're discovering that our eyes can already tell good design. Ready? Here comes question one!\n\n(Go through each question, about 15 seconds each.) I'll ask, \"Which one reads better?\" After everyone shows their choice, I'll reveal the answer. Remember the explanation on screen — that's today's design principle: contrast, proximity, alignment, repetition and chart choice. One principle per question, five moves in all.\n\nAll five done! Check your score and title — design-eye master or rising star? Either way, give yourself a round of applause: you've just verified five design principles with your own eyes, which beats ten minutes of theory.\n\nNext, we'll unpack each move: how to fix notices, arrange slides and choose charts. Afterwards, your handouts and slides will start to be clear at a glance. Let's begin!"
  ];
  if ($("#hostBody")) {
    VD.onLang(function () { $("#hostBody").textContent = T(HOST); });
    $("#hostCopy").addEventListener("click", function () {
      VD.copyText(T(HOST), function () { sfx.play("copy"); $("#hostNote").textContent = L("✅ 已複製！貼到備課筆記就能用。", "✅ Copied! Paste it into your lesson notes."); });
    });
  }

  /* =======================================================
     2) 留白
     ======================================================= */
  var WS = [
    { tag: ["外留白", "Outer space"], principle: ["外留白", "Margins"],
      title: ["要投影給全班看，哪張投影片比較舒服？", "Projecting for the whole class — which slide is easier on the eyes?"],
      hint: ["注意文字離邊緣有多近，還有一頁塞了多少東西。", "Notice how close text is to the edges, and how much is crammed in."],
      take: ["四周留邊界、一頁一重點，畫面才有呼吸空間。", "Margins all around and one idea per slide give it room to breathe."],
      ok: ["答對！留白讓重點自己站上舞台 🌱", "Correct! White space puts the key point on stage 🌱"],
      no: ["塞滿的投影片，像擠爆的捷運車廂 🚇", "A crammed slide is like a packed rush-hour train 🚇"],
      explain: ["<span class='pr'>外留白</span>讓內容離開邊緣，投影時不會被切掉，也讓眼睛有休息的地方。內容太多，就拆成兩頁。",
        "<span class='pr'>Margins</span> keep content off the edges, safe from projector cropping, and give the eyes a rest. Too much content? Split it into two slides."],
      bad: function () {
        return mock('<span class="t">' + L("植物需要陽光、水、空氣與養分才能生長！！", "Plants need sunlight, water, air AND nutrients to grow!!") + "</span><ul>" +
          [["光合作用在葉綠體中進行", "Photosynthesis happens in chloroplasts"], ["需要二氧化碳和水", "It needs carbon dioxide and water"], ["產生葡萄糖與氧氣", "It makes glucose and oxygen"], ["陽光是能量來源", "Sunlight is the energy source"], ["葉子是主要器官", "Leaves are the main organ"], ["補充：根負責吸收水分與礦物質", "Extra: roots absorb water and minerals"]]
            .map(function (x) { return "<li>" + T(x) + "</li>"; }).join("") + '</ul><span class="boxes"><i style="background:#ff8c42"></i><i style="background:#3ccf6e"></i><i style="background:#3a86ff"></i><i style="background:#ff4fa3"></i></span>', "m-crowd");
      },
      good: function () { return mock('<span class="ic">🌱</span><span class="t">' + L("植物需要陽光", "Plants need sunlight") + "</span><p>" + L("今天只要記住這一句。", "Today, just remember this one line.") + "</p>", "m-air"); } },
    { tag: ["內留白 · 群組間距", "Inner space · group gaps"], principle: ["群組間距", "Group gaps"],
      title: ["哪一份學習單，比較容易看出每一題的選項？", "On which worksheet is it easier to see which options belong to which question?"],
      hint: ["試著找第 2 題的選項，眼睛要花多久？", "Try to find question 2's options — how long does it take?"],
      take: ["組間距約為組內距的 2 倍，分組最清楚。", "Make gaps between groups about twice the gaps inside them."],
      ok: ["答對！每一題自成一組，作答不會看錯行 ✏️", "Correct! Each question is its own group — no misreading lines ✏️"],
      no: ["行距都一樣，題目和選項黏成一片 🫠", "Equal spacing glues questions and options into one blob 🫠"],
      explain: ["<span class='pr'>內留白</span>結合親密性：題目和自己的選項靠近，題與題之間拉開距離，學生就不會把選項配錯題。",
        "<span class='pr'>Inner white space</span> works with proximity: keep a question close to its options and leave more space between questions."],
      bad: function () { return mock('<span class="m-ws">' + wsRows(10, 10) + "</span>"); },
      good: function () { return mock('<span class="m-ws">' + wsRows(2, 24) + "</span>"); } }
  ];
  function wsRows(inner, outer) {
    var Q = [[["1. 臺灣最高的山是？", "1. Taiwan's highest mountain?"], ["(A) 玉山 (B) 雪山 (C) 合歡山", "(A) Yushan (B) Xueshan (C) Hehuan"]],
      [["2. 臺灣最長的河是？", "2. Taiwan's longest river?"], ["(A) 濁水溪 (B) 淡水河 (C) 高屏溪", "(A) Zhuoshui (B) Tamsui (C) Gaoping"]],
      [["3. 臺灣最大的淡水湖是？", "3. Taiwan's largest freshwater lake?"], ["(A) 日月潭 (B) 澄清湖 (C) 鯉魚潭", "(A) Sun Moon (B) Chengcing (C) Liyu"]]];
    return Q.map(function (q, i) {
      return '<span class="q" style="margin-top:' + (i ? outer : 0) + 'px">' + T(q[0]) + '</span><span class="o" style="margin-top:' + inner + 'px">' + T(q[1]) + "</span>";
    }).join("");
  }
  var wsEl = $('[data-ab="whitespace"]');
  if (wsEl) ABX(wsEl, { icon: "🫧", name: ["留白眼力挑戰", "White-space eye test"], questions: WS });

  /* 間距實驗室 */
  (function gapLab() {
    var gi = $("#gapIn"), go = $("#gapOut"), prev = $("#gapPrev"), status = $("#gapStatus"), band = null;
    if (!gi) return;
    var G = [[["國語", "Chinese"], ["週一交作文", "Essay due Mon"], ["週三聽寫", "Dictation Wed"]], [["數學", "Math"], ["週二小考", "Quiz Tue"], ["週五交習作", "Workbook Fri"]], [["自然", "Science"], ["週四實驗", "Lab Thu"], ["記得帶材料", "Bring materials"]]];
    function update(sound) {
      var a = +gi.value, b = +go.value;
      $("#gapInOut").textContent = a + "px"; $("#gapOutOut").textContent = b + "px";
      prev.innerHTML = G.map(function (g, i) {
        return '<div class="grp" style="margin-top:' + (i ? b : 0) + 'px"><b>' + T(g[0]) + '</b><span style="margin-top:' + a + 'px">' + T(g[1]) + '</span><span style="margin-top:' + a + 'px">' + T(g[2]) + "</span></div>";
      }).join("");
      var r = b / Math.max(a, 1), nb = r >= 2 ? 0 : r >= 1.3 ? 1 : 2;
      chip(status, [L("✓ 分組清楚（" + r.toFixed(1) + " 倍）", "✓ Clear groups (" + r.toFixed(1) + "×)"), L("還算可以（" + r.toFixed(1) + " 倍）", "Okay (" + r.toFixed(1) + "×)"), L("✗ 分不出組（" + r.toFixed(1) + " 倍）", "✗ Groups blur (" + r.toFixed(1) + "×)")][nb], ["var(--teal)", "var(--orange)", "var(--coral)"][nb]);
      if (sound && band !== null && nb !== band) sfx.play(nb === 0 ? "success" : nb === 2 ? "error" : "pop");
      band = nb;
    }
    [gi, go].forEach(function (x) { x.addEventListener("input", function () { update(true); }); });
    VD.onLang(function () { update(false); });
  })();

  /* =======================================================
     3) 視覺層級
     ======================================================= */
  function posterFlat() {
    return mock('<span class="m-poster flat" style="min-height:220px">' + rows([["校慶運動會", "School Sports Day"], ["11 月 8 日（六）", "Sat, Nov 8"], ["地點：操場", "Place: sports field"], ["主辦：學務處", "Hosted by Student Affairs"], ["一起來加油！", "Come and cheer!"]]) + "</span>", "", "display:flex");
  }
  function posterHier() {
    return mock('<span class="p3">' + L("學務處 主辦", "Student Affairs presents") + '</span><span class="p1">' + L("校慶運動會", "Sports Day") + '</span><span class="p2">' + L("11/8（六）操場見！", "Sat 11/8 · on the field!") + '</span><span class="p3">' + L("一起來加油 🎉", "Come and cheer 🎉") + "</span>", "m-poster hier");
  }
  var HI = [
    { tag: ["三層就夠", "Three levels"], principle: ["三層層級", "Three levels"],
      title: ["哪張學習單，一眼看得出結構？", "Which worksheet shows its structure at a glance?"],
      hint: ["不讀內容，只看形狀：你看得出有幾個段落嗎？", "Don't read — just look at the shape. Can you count the sections?"],
      take: ["主標、次標、內文三層，結構自己浮現。", "Title, heading and body — three levels reveal the structure."],
      ok: ["答對！主標、次標、內文一層一層很清楚 🪜", "Correct! Title, headings, body — clear as a staircase 🪜"],
      no: ["每行都一樣大，像一面沒有門的牆 🧱", "Every line the same size — a wall with no doors 🧱"],
      explain: ["<span class='pr'>視覺層級</span>：用大小、粗細、顏色排出三層，讀者先看到單元名稱，再看到段落標題，最後才讀細節。",
        "<span class='pr'>Visual hierarchy</span>: three levels of size, weight and color lead readers from the unit title to section headings to details."],
      bad: function () { return mock('<span class="m-flatdoc">' + rows([["第三單元 水的旅行", "Unit 3 The Journey of Water"], ["學習目標", "Learning goal"], ["能說出水循環的四個階段", "Name the four stages of the water cycle"], ["活動一 觀察", "Activity 1 Observe"], ["觀察冰水杯外的小水珠", "Look at droplets outside a cold glass"], ["活動二 實驗", "Activity 2 Experiment"], ["加熱冰塊並記錄變化", "Heat ice and record the changes"]]) + "</span>"); },
      good: function () {
        return mock('<span class="m-lv1s">' + L("第三單元", "UNIT 3") + '</span><span class="m-lv1">' + L("水的旅行", "The Journey of Water") + '</span><span class="m-lv2">' + L("學習目標", "Learning goal") + '</span><span class="m-lv3">' +
          L("能說出水循環的四個階段", "Name the four stages of the water cycle") + '</span><span class="m-lv2">' + L("活動一：觀察", "Activity 1: Observe") + '</span><span class="m-lv3">' + L("觀察冰水杯外的小水珠", "Look at droplets outside a cold glass") +
          '</span><span class="m-lv2">' + L("活動二：實驗", "Activity 2: Experiment") + '</span><span class="m-lv3">' + L("加熱冰塊並記錄變化", "Heat ice and record the changes") + "</span>");
      } },
    { tag: ["一個主角", "One star"], principle: ["一個主角", "One star"],
      title: ["走廊上的活動海報，哪張 3 秒內看得出在辦什麼？", "A poster in the hallway: which tells you the event within 3 seconds?"],
      hint: ["想像你正快步走過走廊……", "Imagine you're hurrying down the hallway…"],
      take: ["一次只讓一個元素當主角，其他退成配角。", "Only one element is the star; the rest play support."],
      ok: ["答對！「運動會」三個字直接撞進眼睛 🏃", "Correct! “Sports Day” jumps right into your eyes 🏃"],
      no: ["五行一樣大，眼睛不知道該先看誰 🤷", "Five equal lines — the eye doesn't know where to start 🤷"],
      explain: ["<span class='pr'>一個主角</span>：活動名稱最大、日期次之、主辦單位最小。路過的人只要 3 秒就抓到重點。",
        "<span class='pr'>One star</span>: event name biggest, date second, organizer smallest. Passers-by get it in 3 seconds."],
      bad: posterFlat, good: posterHier }
  ];
  var hiEl = $('[data-ab="hierarchy"]');
  if (hiEl) ABX(hiEl, { icon: "🏔️", name: ["視覺層級眼力挑戰", "Hierarchy eye test"], questions: HI });
  (function squint() {
    var row = $("#squintRow"), btn = $("#squintBtn"), on = false;
    if (!row) return;
    VD.onLang(function () { row.innerHTML = '<div><p class="note" style="margin:0 0 6px">A</p>' + posterFlat() + '</div><div><p class="note" style="margin:0 0 6px">B</p>' + posterHier() + "</div>"; });
    btn.addEventListener("click", function () {
      on = !on; row.classList.toggle("squint", on); btn.setAttribute("aria-pressed", on);
      btn.textContent = on ? L("👀 張開眼睛", "👀 Open your eyes") : L("😑 瞇眼看看", "😑 Squint now");
      sfx.play(on ? "whoosh" : "pop");
      if (on) VD.toast(L("模糊後還認得出「運動會」的，就是層級清楚的那張！", "The poster where you can still read “Sports Day” has the clearer hierarchy!"));
    });
  })();

  /* =======================================================
     4) 色彩無障礙
     ======================================================= */
  function attTable(good) {
    var P = [[["小明", "Ming"], 1], [["小華", "Hua"], 0], [["小美", "Mei"], 1], [["小強", "Qiang"], 0], [["小芳", "Fang"], 1]];
    return '<table class="m-att"><tr><th>' + L("姓名", "Name") + "</th><th>" + L("出缺席", "Attendance") + "</th></tr>" + P.map(function (p) {
      var s = good ? (p[1] ? '<span class="m-badge" style="background:#1f6fd1">✓ ' + L("出席", "Present") + "</span>" : '<span class="m-badge" style="background:#e8710a">✗ ' + L("缺席", "Absent") + "</span>")
        : '<span class="m-dot" style="background:' + (p[1] ? "#6e9646" : "#be5046") + '"></span>';
      return "<tr><td>" + T(p[0]) + "</td><td>" + s + "</td></tr>";
    }).join("") + "</table>";
  }
  var A11 = [
    { tag: ["不只靠顏色", "Never color alone"], principle: ["不只靠顏色", "Never color alone"],
      title: ["對紅綠色弱的同學來說，哪張出缺席表比較好懂？", "For a student with red-green color vision deficiency, which attendance chart is clearer?"],
      hint: ["畫面已模擬紅綠色弱者看到的樣子，試著找出誰缺席。", "Both are shown as seen with deuteranopia. Try to spot who's absent."],
      take: ["顏色之外加上文字或圖示，每個人都看得懂。", "Add text or icons on top of color so everyone can read it."],
      ok: ["答對！✓ 與 ✗ 不靠顏色也看得懂 ✅", "Correct! ✓ and ✗ work even without color ✅"],
      no: ["紅綠點在色弱者眼中幾乎一樣 🤔", "Red and green dots look almost identical to them 🤔"],
      explain: ["<span class='pr'>不只靠顏色</span>：把「紅＝缺席、綠＝出席」改成藍橘配色，再加上 ✓／✗ 與文字，色弱同學也能一眼看懂。",
        "<span class='pr'>Never rely on color alone</span>: switch red/green to blue/orange and add ✓ / ✗ plus words, and everyone can read it."],
      bad: function () { return mock(attTable(false), "cvd-deutan"); },
      good: function () { return mock(attTable(true), "cvd-deutan"); } },
    { tag: ["亮度對比", "Lightness contrast"], principle: ["亮度對比", "Lightness contrast"],
      title: ["在明亮的教室投影，哪張最後一排也看得清楚？", "In a bright classroom, which can the back row still read?"],
      hint: ["投影機會讓顏色變淡，淡色字最容易消失。", "Projectors wash colors out — pale text disappears first."],
      take: ["深字淺底或淺字深底，亮度差越大越清楚。", "Dark on light or light on dark — the bigger the lightness gap, the better."],
      ok: ["答對！深色字在淺底上，後排也讀得到 👓", "Correct! Dark text on a light background reaches the back row 👓"],
      no: ["淺黃字配白底，投影後幾乎隱形 👻", "Pale yellow on white is nearly invisible when projected 👻"],
      explain: ["<span class='pr'>亮度對比</span>比「顏色好不好看」更重要。可用本站色彩實驗室的對比度檢查器，內文至少 4.5 : 1。",
        "<span class='pr'>Lightness contrast</span> matters more than pretty colors. Use the contrast checker in the Color Lab — aim for at least 4.5 : 1."],
      bad: function () { return mock(L("期末考範圍：第 1–5 課", "Final exam: Lessons 1–5") + "<small>" + L("記得帶計算機與直尺", "Bring a calculator and ruler") + "</small>", "m-light", "display:flex;flex-direction:column;justify-content:center"); },
      good: function () { return mock(L("期末考範圍：第 1–5 課", "Final exam: Lessons 1–5") + "<small>" + L("記得帶計算機與直尺", "Bring a calculator and ruler") + "</small>", "m-dark", "display:flex;flex-direction:column;justify-content:center"); } }
  ];
  var a11El = $('[data-ab="a11y"]');
  if (a11El) ABX(a11El, { icon: "🌈", name: ["色彩無障礙眼力挑戰", "Accessible-color eye test"], questions: A11 });
  (function cvdLab() {
    var stage = $("#cvdStage"), tabs = $("#cvdTabs"), cur = "";
    if (!stage) return;
    var C = [["一班", "C1", 80], ["二班", "C2", 65], ["三班", "C3", 90], ["四班", "C4", 55]];
    function chart(good) {
      return mock('<span class="m-ctitle">' + L("各班及格率", "Pass rate by class") + "</span>" + C.map(function (c) {
        var pass = good ? "#1f6fd1" : "#6e9646", fail = good ? "repeating-linear-gradient(45deg,#e8710a 0 6px,#f5a25d 6px 12px)" : "#be5046";
        return '<span style="display:grid;grid-template-columns:2.6em 1fr;gap:8px;align-items:center;margin-bottom:8px;font-weight:900;color:#334155"><span>' + L(c[0], c[1]) +
          '</span><span style="display:flex;height:26px;border-radius:6px;overflow:hidden"><span style="width:' + c[2] + "%;background:" + pass + ';color:#fff;font-size:.8rem;display:flex;align-items:center;padding-left:6px">' + (good ? "✓ " + c[2] + "%" : "") +
          '</span><span style="flex:1;background:' + fail + ';color:#fff;font-size:.8rem;display:flex;align-items:center;justify-content:flex-end;padding-right:6px">' + (good ? "✗" : "") + "</span></span></span>";
      }).join("") + (good ? "" : '<span style="display:flex;gap:14px;font-weight:900;color:#334155;margin-top:6px"><span><i class="m-dot" style="background:#6e9646;width:14px;height:14px"></i> ' + L("及格", "Pass") + '</span><span><i class="m-dot" style="background:#be5046;width:14px;height:14px"></i> ' + L("不及格", "Fail") + "</span></span>"));
    }
    function render() {
      stage.className = "cvd-stage " + cur;
      stage.innerHTML = "<figure><figcaption>❌ " + L("紅綠配色＋圖例", "Red/green + legend") + "</figcaption>" + chart(false) + "</figure><figure><figcaption>✅ " + L("藍橘配色＋圖樣＋直接標註", "Blue/orange + pattern + labels") + "</figcaption>" + chart(true) + "</figure>";
    }
    tabs.addEventListener("click", function (e) {
      var b = e.target.closest("[data-cvd]"); if (!b) return;
      cur = b.getAttribute("data-cvd");
      $$("[data-cvd]", tabs).forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
      sfx.play("pop"); render();
    });
    VD.onLang(render);
  })();

  /* =======================================================
     5) 圖示與圖像
     ======================================================= */
  function scene() {
    return '<svg class="bg" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d7ecff"/><stop offset="1" stop-color="#fff6d8"/></linearGradient></defs>' +
      '<rect width="400" height="260" fill="url(#skyG)"/><circle cx="330" cy="60" r="34" fill="#ffe27a"/><g fill="#ffffff"><ellipse cx="90" cy="54" rx="60" ry="20"/><ellipse cx="150" cy="40" rx="44" ry="18"/><ellipse cx="250" cy="90" rx="70" ry="18"/><ellipse cx="60" cy="110" rx="50" ry="14"/></g>' +
      '<path d="M0 200 L70 130 L130 180 L200 110 L270 175 L330 125 L400 170 V260 H0Z" fill="#7cc576"/><path d="M0 230 L90 180 L170 220 L250 170 L330 215 L400 190 V260 H0Z" fill="#3e9b5a"/>' +
      '<g fill="#ffffff" opacity=".85"><circle cx="40" cy="240" r="5"/><circle cx="120" cy="246" r="4"/><circle cx="210" cy="238" r="5"/><circle cx="300" cy="248" r="4"/><circle cx="370" cy="236" r="5"/></g></svg>';
  }
  function iconSet(good) {
    var L4 = [["閱讀", "Reading"], ["寫作", "Writing"], ["時間", "Time"], ["想法", "Ideas"]];
    var s = 'fill="none" stroke="#172554" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"';
    var G = ['<svg viewBox="0 0 24 24" ' + s + '><path d="M3 5h7a3 3 0 0 1 2 1 3 3 0 0 1 2-1h7v14h-7a3 3 0 0 0-2 1 3 3 0 0 0-2-1H3z"/><path d="M12 6v14"/></svg>',
      '<svg viewBox="0 0 24 24" ' + s + '><path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/></svg>',
      '<svg viewBox="0 0 24 24" ' + s + '><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
      '<svg viewBox="0 0 24 24" ' + s + '><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>'];
    var B = ['<span style="font-size:2.6rem;line-height:1">📚</span>',
      '<svg viewBox="0 0 24 24" style="width:34px;height:34px"><path d="M3 21l3-9 9-9 6 6-9 9z" fill="#e53935"/></svg>',
      '<svg viewBox="0 0 24 24" style="width:30px;height:30px" fill="none" stroke="#999" stroke-width="1"><circle cx="12" cy="12" r="10"/><path d="M12 6v6h5"/></svg>',
      '<svg viewBox="0 0 24 24" style="width:54px;height:54px"><defs><radialGradient id="bulbG"><stop offset="0" stop-color="#fff59d"/><stop offset="1" stop-color="#ff9800"/></radialGradient></defs><circle cx="12" cy="10" r="8" fill="url(#bulbG)"/><rect x="9" y="17" width="6" height="5" rx="1" fill="#607d8b"/></svg>'];
    return '<span class="m-icons">' + L4.map(function (l, i) { return "<span>" + (good ? G : B)[i] + T(l) + "</span>"; }).join("") + "</span>";
  }
  var IM = [
    { tag: ["圖示風格一致", "One icon style"], principle: ["風格一致", "Consistent style"],
      title: ["哪一組圖示看起來比較專業、一致？", "Which icon set looks more professional and consistent?"],
      hint: ["比較線條粗細、顏色和大小。", "Compare line weight, color and size."],
      take: ["同樣線寬、同樣填色、同樣大小。", "Same line weight, same fill style, same size."],
      ok: ["答對！一致的圖示像同一套字型 🎯", "Correct! Consistent icons work like one typeface 🎯"],
      no: ["表情符號、實心、細線混在一起，像拼貼簿 🧩", "Emoji, solid and hairline icons mixed — a scrapbook 🧩"],
      explain: ["<span class='pr'>風格一致</span>：從同一套圖示庫挑選，線條粗細、顏色、大小都一樣，版面立刻整齊專業。",
        "<span class='pr'>Consistent style</span>: pick from one icon set with matching line weight, color and size, and the page instantly looks professional."],
      bad: function () { return mock(iconSet(false)); }, good: function () { return mock(iconSet(true)); } },
    { tag: ["文字壓圖", "Text on photos"], principle: ["文字壓圖加底", "Panel behind text"],
      title: ["標題壓在照片上，哪張比較好讀？", "Title on a photo — which is easier to read?"],
      hint: ["白色文字遇到白雲，會發生什麼事？", "What happens when white text meets white clouds?"],
      take: ["照片上的文字，先加半透明深色底。", "Put a translucent dark panel behind text on photos."],
      ok: ["答對！加了底色，標題穩穩站住 🏔️", "Correct! With a panel, the title stands firm 🏔️"],
      no: ["白字遇上白雲，直接隱身 ☁️", "White text on white clouds simply vanishes ☁️"],
      explain: ["照片的亮暗不平均，<span class='pr'>文字壓圖要加底</span>：半透明深色遮罩或色塊，讓文字有穩定的背景。",
        "Photos have uneven brightness, so <span class='pr'>add a panel behind text</span>: a translucent dark overlay gives the words a steady background."],
      bad: function () { return mock(scene() + '<span class="cap">' + L("探索臺灣的山林<small>自然科戶外教學</small>", "Explore Taiwan's forests<small>Science field trip</small>") + "</span>", "m-photo", "align-items:flex-start"); },
      good: function () { return mock(scene() + '<span class="cap" style="background:rgba(10,15,40,.62)">' + L("探索臺灣的山林<small>自然科戶外教學</small>", "Explore Taiwan's forests<small>Science field trip</small>") + "</span>", "m-photo", "align-items:flex-start"); } }
  ];
  var imEl = $('[data-ab="imagery"]');
  if (imEl) ABX(imEl, { icon: "🖼️", name: ["圖示與圖像眼力挑戰", "Icons & images eye test"], questions: IM });
  (function overlayLab() {
    var stage = $("#ovStage"), r = $("#ovRange"), status = $("#ovStatus"), band = null;
    if (!stage) return;
    function update(sound) {
      var v = +r.value; $("#ovOut").textContent = v + "%";
      stage.innerHTML = scene().replace('class="bg"', "") + '<div class="cap" style="top:0;bottom:auto;background:rgba(10,15,40,' + (v / 100) + ')">' + L("探索臺灣的山林<small>自然科戶外教學</small>", "Explore Taiwan's forests<small>Science field trip</small>") + "</div>";
      var nb = v < 30 ? 0 : v < 45 ? 1 : v <= 70 ? 2 : 3;
      chip(status, [L("✗ 字看不清", "✗ Unreadable"), L("勉強可讀", "Barely readable"), L("✓ 清楚又保留氛圍", "✓ Clear, photo still visible"), L("清楚，但照片快看不見了", "Clear, but the photo is fading")][nb], ["var(--coral)", "var(--orange)", "var(--teal)", "var(--blue)"][nb]);
      if (sound && band !== null && nb !== band) sfx.play(nb === 2 ? "success" : nb === 0 ? "error" : "pop");
      band = nb;
    }
    r.addEventListener("input", function () { update(true); });
    VD.onLang(function () { update(false); });
  })();

  /* =======================================================
     6) 誠實圖表與表格
     ======================================================= */
  function axisChart(min) {
    var max = min ? 84 : 100, ticks = min ? [84, 80, 76] : [100, 50, 0];
    var d = [{ v: 82, c: "#3a86ff", l: ["甲班", "A"], pct: (82 - min) / (max - min) * 100 }, { v: 78, c: "#ff8c42", l: ["乙班", "B"], pct: (78 - min) / (max - min) * 100 }];
    var b = bars(d, { pct: true, h: 160 });
    b = b.replace('<span class="m-bars" style="height:160px">', '<span class="m-bars" style="height:160px"><span class="m-axis">' + ticks.map(function (t) { return "<span>" + t + "</span>"; }).join("") + "</span>");
    return mock('<span class="m-ctitle">' + L("兩班數學平均", "Math average by class") + '</span><span class="m-chartpad" style="display:block">' + b + "</span>");
  }
  function scoreTable(good) {
    var R = [["小明", "Ming", 88, 92.5], ["小華", "Hua", 76, 81], ["小美", "Mei", 95, 89], ["小強", "Qiang", 69, 74.5]];
    var avg = R.map(function (x) { return (x[2] + x[3]) / 2; }), top = Math.max.apply(null, avg);
    var head = "<tr><th>" + L("姓名", "Name") + '</th><th class="n">' + L("國語", "Chinese") + '</th><th class="n">' + L("數學", "Math") + '</th><th class="n">' + L("平均", "Avg") + "</th></tr>";
    return '<table class="m-tbl ' + (good ? "good" : "bad") + '">' + head + R.map(function (x, i) {
      var a = avg[i];
      var cells = good ? [x[2].toFixed(1), x[3].toFixed(1), a.toFixed(1)] : [x[2], x[3], a];
      return "<tr><td>" + L(x[0], x[1]) + "</td>" + cells.map(function (c, k) { return '<td class="n' + (good && k === 2 && a === top ? " hi" : "") + '">' + c + (good && k === 2 && a === top ? " ★" : "") + "</td>"; }).join("") + "</tr>";
    }).join("") + "</table>";
  }
  var REC = [[["東區", "East"], 42], [["西區", "West"], 28], [["南區", "South"], 55], [["北區", "North"], 35]];
  var DA = [
    { tag: ["Y 軸從 0 開始", "Start at zero"], principle: ["誠實座標軸", "Honest axis"],
      title: ["甲班平均 82、乙班 78 分，哪張圖比較誠實？", "Class A averages 82, class B 78. Which chart is more honest?"],
      hint: ["先看長條的高度差，再看左邊的刻度。", "Compare the bar heights, then check the axis on the left."],
      take: ["長條圖的 Y 軸要從 0 開始。", "A bar chart's Y axis must start at 0."],
      ok: ["答對！從 0 開始，4 分就是 4 分 📏", "Correct! Starting at 0, a 4-point gap looks like 4 points 📏"],
      no: ["Y 軸從 76 開始，4 分差距被放大成 3 倍 😱", "Starting at 76 makes a 4-point gap look 3× bigger 😱"],
      explain: ["<span class='pr'>誠實座標軸</span>：長條的長度代表數值，截斷 Y 軸會讓小差距看起來很大，學生會誤以為甲班遙遙領先。",
        "<span class='pr'>Honest axis</span>: bar length encodes value, so a truncated axis makes small differences look huge and misleads students."],
      bad: function () { return axisChart(76); }, good: function () { return axisChart(0); } },
    { tag: ["表格設計", "Table design"], principle: ["好讀的表格", "Readable tables"],
      title: ["要找出平均最高的同學，哪張表比較好讀？", "To find the student with the highest average, which table is easier?"],
      hint: ["注意數字的對齊方式和格線的粗細。", "Notice how numbers are aligned and how heavy the gridlines are."],
      take: ["數字靠右、小數一致、淡格線、標出重點。", "Right-align numbers, consistent decimals, light lines, highlight the answer."],
      ok: ["答對！數字對齊後，大小一眼就比出來 🔢", "Correct! Aligned numbers compare at a glance 🔢"],
      no: ["粗框線和置中的數字，讓眼睛一直被格子擋住 🚧", "Heavy borders and centered numbers keep blocking the eye 🚧"],
      explain: ["<span class='pr'>好讀的表格</span>：數字靠右對齊、小數位數一致，位數就會上下對齊；格線變淡、隔列加底色，再把答案標出來。",
        "<span class='pr'>Readable tables</span>: right-aligned numbers with consistent decimals line up by place value; lighten gridlines, add zebra rows and highlight the answer."],
      bad: function () { return mock(scoreTable(false)); }, good: function () { return mock(scoreTable(true)); } },
    { tag: ["刪掉圖表雜訊", "Remove chart junk"], principle: ["去除雜訊、直接標註", "No junk, direct labels"],
      title: ["哪張圖最快看出「哪一區回收最多」？", "Which chart shows fastest which district recycles the most?"],
      hint: ["數數看你的眼睛要來回跑幾趟。", "Count how many trips your eyes make back and forth."],
      take: ["由大到小排序、直接標註、只強調一個顏色。", "Sort largest first, label directly, highlight with one color."],
      ok: ["答對！排好序、標好名，答案就在第一行 🥇", "Correct! Sorted and labeled — the answer is in the first row 🥇"],
      no: ["彩虹色＋圖例，要在圖和圖例之間來回對照 🌈", "Rainbow colors plus a legend force you to look back and forth 🌈"],
      explain: ["<span class='pr'>去除雜訊、直接標註</span>：拿掉陰影、粗格線和彩虹色，把名稱直接寫在長條旁，排序後再用一個顏色強調答案。",
        "<span class='pr'>Remove junk and label directly</span>: drop shadows, heavy grids and rainbow colors, put names next to the bars, sort them and highlight the answer in one color."],
      bad: function () {
        var cols = ["#e53935", "#fdd835", "#43a047", "#8e24aa"];
        var d = REC.map(function (r, i) { return { v: r[1], c: cols[i] }; });
        return mock('<span class="m-ctitle">' + L("各區回收量（公斤）", "Recycling by district (kg)") + '</span><span class="m-junk">' + bars(d, { max: 60, noLabels: true, noVal: true }) + "</span>" +
          '<span class="m-legend" style="display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:8px">' + REC.map(function (r, i) { return '<span class="row"><i style="background:' + cols[i] + '"></i>' + T(r[0]) + "</span>"; }).join("") + "</span>");
      },
      good: function () {
        var s = REC.slice().sort(function (a, b) { return b[1] - a[1]; });
        return mock('<span class="m-ctitle">' + L("南區回收最多", "South recycles the most") + ' <small>' + L("（公斤）", "(kg)") + '</small></span><span class="m-hbars">' + s.map(function (r, i) {
          return '<span class="row"><span>' + T(r[0]) + '</span><span class="bar' + (i === 0 ? " hl" : "") + '" style="width:' + (r[1] / 55 * 100) + '%">' + r[1] + "</span></span>";
        }).join("") + "</span>");
      } }
  ];
  var daEl = $('[data-ab="data"]');
  if (daEl) ABX(daEl, { icon: "📐", name: ["誠實圖表眼力挑戰", "Honest-data eye test"], questions: DA });
  (function baselineLab() {
    var stage = $("#blStage"), r = $("#blRange"), status = $("#blStatus"), band = null;
    if (!stage) return;
    function update(sound) {
      var m = +r.value, top = 100, h1 = (82 - m) / (top - m) * 100, h2 = (78 - m) / (top - m) * 100, ratio = (82 - m) / (78 - m);
      $("#blOut").textContent = m;
      var yl = [top, Math.round((top + m) / 2), m].map(function (v, i) { return '<span class="yl" style="bottom:' + (100 - i * 50) + '%">' + v + "</span>"; }).join("");
      stage.innerHTML = '<div class="bl-chart">' + yl + '<div class="bl-col"><b>82</b><i style="height:' + h1 + '%;background:var(--blue)"></i></div><div class="bl-col"><b>78</b><i style="height:' + h2 + '%;background:var(--orange)"></i></div></div>' +
        '<div class="bl-names"><span>' + L("甲班", "Class A") + "</span><span>" + L("乙班", "Class B") + "</span></div>";
      var nb = m === 0 ? 0 : ratio < 1.3 ? 1 : 2;
      chip(status, [L("✓ 誠實呈現", "✓ Honest"), L("差距被放大了", "Gap exaggerated"), L("✗ 嚴重誤導", "✗ Misleading")][nb], ["var(--teal)", "var(--orange)", "var(--coral)"][nb]);
      $("#blNote").textContent = L("看起來甲班的長條是乙班的 " + ratio.toFixed(1) + " 倍高，但實際分數只差 " + ((82 / 78 - 1) * 100).toFixed(0) + "%。",
        "Class A's bar looks " + ratio.toFixed(1) + "× as tall as B's, but the real scores differ by only " + ((82 / 78 - 1) * 100).toFixed(0) + "%.");
      if (sound && band !== null && nb !== band) sfx.play(nb === 0 ? "success" : nb === 2 ? "error" : "pop");
      band = nb;
    }
    r.addEventListener("input", function () { update(true); });
    VD.onLang(function () { update(false); });
  })();

  /* =======================================================
     7) 投影片設計
     ======================================================= */
  var RAIN = [60, 90, 110, 140, 240, 330, 280, 350, 300, 120, 70, 55];
  function rainChart(good) {
    var d = RAIN.map(function (v, i) { return { v: v, c: good ? (i >= 4 && i <= 8 ? "#ff5a5f" : "#cbd5e1") : "#7fa8d6", l: [String(i + 1), String(i + 1)] }; });
    return mock('<span class="t">' + (good ? L("臺灣的雨，大多下在夏天（5–9 月）", "Most of Taiwan's rain falls in summer (May–Sep)") : L("第三章：臺灣的降雨", "Chapter 3: Rainfall in Taiwan")) +
      '</span>' + bars(d, { max: 350, noVal: true }) + '<span style="display:block;text-align:right;font-size:.8rem;color:#94a3b8;margin-top:4px">' + L("月份（示意數據）", "Month (illustrative data)") + "</span>", "m-rain");
  }
  var SL = [
    { tag: ["一頁一重點", "One idea per slide"], principle: ["一頁一重點", "One idea per slide"],
      title: ["下課前要學生記住一個重點，哪張投影片比較有效？", "Before the bell, you want students to remember one point. Which slide works?"],
      hint: ["想像你坐在教室最後一排，只看 5 秒鐘。", "Imagine sitting in the back row and looking for just 5 seconds."],
      take: ["一頁一個訊息，用圖像取代條列。", "One message per slide; pictures instead of bullets."],
      ok: ["答對！一句話＋一個圖，5 秒就記住 🌿", "Correct! One sentence + one picture = remembered in 5 seconds 🌿"],
      no: ["七行條列，學生只會開始抄筆記 📝", "Seven bullets — students just start copying 📝"],
      explain: ["<span class='pr'>一頁一重點</span>：細節由老師口頭說明或放在講義，投影片只留下那句「最想讓學生帶走的話」。",
        "<span class='pr'>One idea per slide</span>: details go in your talk or the handout; the slide keeps only the line you want students to take home."],
      bad: function () {
        return mock('<span class="t">' + L("光合作用", "Photosynthesis") + "</span><ul>" + [["植物利用光能將二氧化碳和水合成葡萄糖", "Plants use light energy to make glucose from CO₂ and water"], ["過程在葉綠體中進行", "It takes place in chloroplasts"], ["葉綠素主要吸收紅光與藍光", "Chlorophyll mainly absorbs red and blue light"], ["過程中會釋放氧氣", "Oxygen is released"], ["可分為光反應與暗反應", "It has light and dark reactions"], ["影響因素：光照、溫度、二氧化碳濃度", "Factors: light, temperature, CO₂ level"], ["是地球生物能量的主要來源", "It's the main energy source for life on Earth"]]
          .map(function (x) { return "<li>" + T(x) + "</li>"; }).join("") + "</ul>", "m-wall");
      },
      good: function () { return mock('<span class="ic">☀️🌿</span><span class="t">' + L("葉子把<em>陽光</em><br>變成<em>食物</em>", "Leaves turn<br><em>sunlight</em> into <em>food</em>") + "</span>", "m-one"); } },
    { tag: ["標題寫結論", "Takeaway headline"], principle: ["結論式標題", "Takeaway headline"],
      title: ["同一張圖表，哪個標題讓學生一看就知道重點？", "Same chart — which title tells students the point immediately?"],
      hint: ["只讀標題，你知道這張圖要說什麼嗎？", "Read only the title — do you know what the chart is saying?"],
      take: ["標題直接說結論，再用顏色標出證據。", "State the conclusion in the title and highlight the evidence in color."],
      ok: ["答對！標題說結論、紅色標證據，一看就懂 ☔", "Correct! Title states it, red shows the proof ☔"],
      no: ["「第三章：降雨」只告訴你主題，沒告訴你重點 🤔", "“Chapter 3: Rainfall” names a topic, not a point 🤔"],
      explain: ["<span class='pr'>結論式標題</span>：把主題改寫成一句完整的結論，再把支持結論的資料用強調色標出來，圖和標題互相呼應。",
        "<span class='pr'>Takeaway headlines</span>: rewrite the topic as a full-sentence conclusion and color the data that proves it."],
      bad: function () { return rainChart(false); }, good: function () { return rainChart(true); } }
  ];
  var slEl = $('[data-ab="slides"]');
  if (slEl) ABX(slEl, { icon: "📽️", name: ["投影片設計眼力挑戰", "Slide design eye test"], questions: SL });
  (function rewriter() {
    var grid = $("#rewriteGrid"), on = {};
    if (!grid) return;
    var R = [
      [["光合作用", "Photosynthesis"], ["葉子用陽光，把水和二氧化碳變成養分", "Leaves use sunlight to turn water and CO₂ into food"]],
      [["清朝時期的臺灣", "Taiwan under Qing rule"], ["清朝治臺 212 年，大量移民讓人口快速成長", "212 years of Qing rule: immigration made the population boom"]],
      [["分數的加法", "Adding fractions"], ["分母相同時，分子直接相加", "Same denominator? Just add the numerators"]]
    ];
    function render() {
      grid.innerHTML = R.map(function (r, i) {
        var f = !!on[i];
        return '<button type="button" class="rewrite' + (f ? " on" : "") + '" data-nosfx data-i="' + i + '" aria-pressed="' + f + '"><span class="lbl" style="background:' + (f ? "var(--teal)" : "#9a9ab0") + '">' +
          (f ? L("✓ 結論式", "✓ Takeaway") : L("主題式", "Topic")) + '</span><span class="txt">' + T(f ? r[1] : r[0]) + '</span><span class="hint">' + (f ? L("👆 再點一下看原標題", "👆 Tap to see the original") : L("👆 點我改寫成結論", "👆 Tap to rewrite as a takeaway")) + "</span></button>";
      }).join("");
    }
    grid.addEventListener("click", function (e) {
      var b = e.target.closest(".rewrite"); if (!b) return;
      var i = +b.getAttribute("data-i"); on[i] = !on[i];
      sfx.play(on[i] ? "success" : "flip"); render();
    });
    VD.onLang(render);
  })();
})();
