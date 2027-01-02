// 세 화면이 함께 쓰는 것: 밤과 안개 스위치, 왼쪽 메뉴의 현재 자리 표시, 처음 열 때 숫자가 차오르는 움직임
(function () {
  "use strict";
  var H = document.documentElement, $ = function (s, r) { return (r || document).querySelector(s); }, all = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- 밤과 안개: 고른 쪽을 이 브라우저에 기억한다. 첫 그림 전에 적용하는 한 줄은 각 화면의 head 에 있다 ----------
  var sky = $(".sky");
  sky.setAttribute("aria-checked", String(H.classList.contains("mist")));
  sky.addEventListener("click", function () {
    var on = H.classList.toggle("mist"); sky.setAttribute("aria-checked", String(on));
    try { localStorage.setItem("bigcycle-sky", on ? "mist" : "night"); } catch (e) { /* 저장소를 못 쓰면 이번만 바뀐다 */ }
  });

  // ---------- 이 화면 안의 메뉴: 누르면 그 칸으로 가고, 화면을 내리면 표시가 따라온다 ----------
  var nav = $(".menu.sec");
  if (nav) {
    var pill = $(".pill", nav), links = all("a", nav), box = function (a) { return document.getElementById(a.hash.slice(1)); }, hold = 0;
    var mark = function (a) { links.forEach(function (x) { x.classList.toggle("on", x === a); }); pill.hidden = !a; if (a) pill.style.transform = "translateY(" + (a.offsetTop - links[0].parentNode.firstElementChild.offsetTop) + "px)"; };
    var sync = function () {
      links.forEach(function (a) { var t = box(a); a.hidden = !t || t.hidden; });
      if (Date.now() < hold) return;
      var live = links.filter(function (a) { return !a.hidden; }), on = live[0], end = window.scrollY > 0 && window.innerHeight + window.scrollY >= H.scrollHeight - 4;
      live.forEach(function (a) { if (box(a).getBoundingClientRect().top < window.innerHeight * 0.45) on = a; });
      mark(end ? live[live.length - 1] : on);
    };
    nav.addEventListener("click", function (ev) {
      var a = ev.target.closest("a"); if (!a || !box(a)) return;
      ev.preventDefault(); hold = Date.now() + 900; mark(a); box(a).scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
    });
    window.addEventListener("scroll", sync, { passive: true }); window.addEventListener("resize", sync);
    if (window.MutationObserver) { var mo = new MutationObserver(sync); links.forEach(function (a) { if (box(a)) mo.observe(box(a), { attributes: true, attributeFilter: ["hidden"] }); }); }
    sync();
  }

  // ---------- 처음 열 때 한 번: 칸이 올라오고(site.css) 숫자가 차오른다 ----------
  if (!H.classList.contains("in")) return;
  function count(el) {
    var m = /^([+−]?)(\d+(?:\.\d+)?)(%|개)$/.exec(el.textContent.trim()); if (!m) return;
    var to = Number(m[2]), dg = (m[2].split(".")[1] || "").length, end = el.textContent, t0 = null, done = false;
    setTimeout(function () { done = true; el.textContent = end; }, 2400);   // 화면이 가려져 멈췄더라도 끝에는 반드시 제값
    requestAnimationFrame(function step(t) {
      if (done) return; if (t0 === null) t0 = t;
      var k = Math.max(0, Math.min(1, (t - t0 - 250) / 900)); k = 1 - Math.pow(1 - k, 3);
      el.textContent = k >= 1 ? end : m[1] + (to * k).toFixed(dg) + m[3]; if (k < 1) requestAnimationFrame(step);
    });
  }
  if (!still && !document.hidden) all(".tile .big").forEach(count);
  setTimeout(function () { H.classList.remove("in"); }, still ? 0 : 2600);
})();
