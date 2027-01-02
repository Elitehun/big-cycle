// BIG CYCLE 홈 화면: 두 화면의 지금 모습을 작은 그림과 한 줄로 보여 준다
(function () {
  "use strict";
  var C = window.BCBoard, TM = window.BCTreemap, B = window.BC_BOARD || null;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var pct = function (v) { var t = Math.abs(v * 100).toFixed(1); return (Number(t) === 0 ? "" : v > 0 ? "+" : "−") + t + "%"; };
  var none = function (id, t) { $(id).innerHTML = '<p class="none">' + t + "</p>"; };

  // 경기 × 유동성 사분면: 지난 24개월의 길과 지금 위치
  function econ() {
    var box = $("pic-econ"), e = B && B.econ;
    if (!e || !e.path || !e.path.length) { none("pic-econ", "경기 × 유동성 사분면"); return; }
    var W = box.clientWidth, H = box.clientHeight, p = 18, X = function (v) { return p + v / 100 * (W - 2 * p); }, Y = function (v) { return p + (100 - v) / 100 * (H - 2 * p); }, n = e.path.length, s = '<svg viewBox="0 0 ' + W + " " + H + '">';
    s += '<path d="M' + X(e.cut) + " 0V" + H + "M0 " + Y(e.cut) + "H" + W + '" stroke="var(--line-strong)"></path>';
    [[10, 20, "start", "금융장세"], [W - 10, 20, "end", "실적장세"], [10, H - 11, "start", "역실적장세"], [W - 10, H - 11, "end", "역금융장세"]].forEach(function (t) { s += '<text x="' + t[0] + '" y="' + t[1] + '" text-anchor="' + t[2] + '" font-size="12" font-weight="' + (t[3] === e.name ? 700 : 400) + '" fill="' + (t[3] === e.name ? "var(--text)" : "var(--muted)") + '">' + t[3] + "</text>"; });
    for (var i = 1; i < n; i++) s += '<path d="M' + X(e.path[i - 1][0]).toFixed(1) + " " + Y(e.path[i - 1][1]).toFixed(1) + "L" + X(e.path[i][0]).toFixed(1) + " " + Y(e.path[i][1]).toFixed(1) + '" stroke="var(--text-2)" stroke-width="2" stroke-linecap="round" opacity="' + (0.12 + 0.75 * i / n).toFixed(2) + '"></path>';
    var l = e.path[n - 1];
    box.innerHTML = s + '<circle cx="' + X(l[0]) + '" cy="' + Y(l[1]) + '" r="8" fill="var(--accent)" stroke="var(--ink)" stroke-width="2"></circle></svg>';
  }
  function dash() {
    var box = $("pic-dash"), b = B ? B.board : C.emptyBoard(), live = function (x) { return !x.end; }, hs = b.holdings.filter(live), ss = b.subjects.filter(live), M = B ? B.metrics : {};
    var W = box.clientWidth, H = box.clientHeight;
    if (!hs.length) { none("pic-dash", ss.length ? ss.map(function (s) { return esc(s.name) + " " + C.current(s).stage; }).join(", ") : "아직 등록한 위치가 없습니다"); return; }
    var g = ss.map(function (s) { return { items: hs.filter(function (h) { return h.subject === s.id; }).map(function (h) { return { v: h.weight, h: h }; }) }; }).filter(function (x) { return x.items.length; });
    box.innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '">' + TM.layout(g, W, H, 0, 2).map(function (r) {
      return r.tiles.map(function (t) {
        var m = M[t.item.h.id] || {}, f = Math.min(22, t.h / 3, t.w / (C.short(t.item.h.ticker).length * 0.8 + 1));
        return '<rect x="' + t.x.toFixed(1) + '" y="' + t.y.toFixed(1) + '" width="' + t.w.toFixed(1) + '" height="' + t.h.toFixed(1) + '" rx="8" fill="' + TM.color(m.status === "ok" ? m.ret : null, 0.2) + '"></rect>' + (f >= 11 ? '<text x="' + (t.x + t.w / 2).toFixed(1) + '" y="' + (t.y + t.h / 2 + f * 0.36).toFixed(1) + '" text-anchor="middle" font-size="' + f.toFixed(1) + '" font-weight="700" fill="var(--text)">' + esc(C.short(t.item.h.ticker)) + "</text>" : "");
      }).join("");
    }).join("") + "</svg>";
  }
  function words() {
    var e = B && B.econ, b = B ? B.board : C.emptyBoard(), hs = b.holdings.filter(function (h) { return !h.end; }), ss = b.subjects.filter(function (s) { return !s.end; });
    $("now-econ").innerHTML = e ? "<b>" + esc(e.name) + "</b>, 경기침체 경보 " + (e.alarm === null ? "자료 없음" : e.alarm ? '<b class="accent">켜짐</b>' : "꺼짐") + (B.sample ? ' <span class="accent">(예시)</span>' : "") : "";
    var s = 0, w = 0; hs.forEach(function (h) { var m = B.metrics[h.id]; if (m && m.status === "ok") { s += m.ret * h.weight; w += h.weight; } });
    $("now-dash").innerHTML = ss.length ? C.KINDS.map(function (k) { return [k, ss.filter(function (x) { return x.kind === k; }).length]; }).filter(function (x) { return x[1]; }).map(function (x) { return x.join(" "); }).join(", ") + ", ETF·종목 " + hs.length + "개" + (w ? ", 평균 <b class=\"" + (Number(Math.abs(s / w * 100).toFixed(1)) === 0 ? "" : s > 0 ? "up" : "down") + "\">" + pct(s / w) + "</b>" : "") + (B.sample ? ' <span class="accent">(예시)</span>' : "") : "첫 발표를 등록하면 여기에 나타납니다";
    if (B && B.generated) { var d = new Date(B.generated), p2 = function (n) { return String(n).padStart(2, "0"); }; $("gen").textContent = "자료 생성 " + d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()) + " " + p2(d.getHours()) + ":" + p2(d.getMinutes()); }
  }
  var all = function () { econ(); dash(); };
  words(); all();
  if (window.ResizeObserver) new ResizeObserver(all).observe(document.querySelector(".doors")); else window.addEventListener("resize", all);
})();
