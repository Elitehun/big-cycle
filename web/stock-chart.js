// 종목 차트: 봉·선, 끌어서 이동, 휠·두 손가락으로 확대·축소. 설정일 종가 자리에 빨간 화살표를 찍는다.
(function (root) {
  "use strict";
  var UP = "#D65A5A", DOWN = "#5A8DE8", ARROW = "#FF3B30", INK = "#F3F6F8", INK2 = "#D5DCE1", MUTED = "#AAB5BE", GRID = "rgba(255, 255, 255, .07)", LINE = "rgba(255, 255, 255, .14)", GROUND = "rgba(5, 9, 13, .42)", DARK = "#0B1117", PANEL = "#121A21";   // 유리판이 비치도록 바탕은 반투명
  var MONO = '"IBM Plex Mono", "Noto Sans KR", "Malgun Gothic", ui-monospace, Consolas, monospace', SANS = '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  var iso = function (n) { n = String(n); return n.slice(0, 4) + "-" + n.slice(4, 6) + "-" + n.slice(6, 8); };
  var num = function (s) { return Number(String(s).replace(/-/g, "")); };
  var ms = function (n) { return Date.parse(iso(n) + "T00:00:00Z"); };
  var pct = function (v) { return (v > 0 ? "+" : "") + (v * 100).toFixed(2) + "%"; };
  // 가격 자릿수: 1달러가 안 되는 코인은 소수 자리를 늘린다
  var digits = function (v) { return v >= 1 || v <= 0 ? 2 : v >= 0.01 ? 4 : 8; };
  var price = function (v, big) { var d = big && v >= 1000 ? 0 : digits(v); return v.toLocaleString("ko-KR", { minimumFractionDigits: d, maximumFractionDigits: d }); };

  // opt: ticker, daily, weekly([[20261222, 시, 고, 저, 종], ...]), entry{d,c}, end{d,c}, money(값), sample, readout(글을 쓸 자리), onRange(기간, 봉 종류)
  root.BCStockChart = function (host, opt) {
    var reduce = !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
    var canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
    canvas.tabIndex = 0; canvas.setAttribute("role", "img"); canvas.style.cssText = "display:block;width:100%;touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:grab";
    host.textContent = ""; host.appendChild(canvas);
    var daily = opt.daily || [], weekly = opt.weekly || [], res = "d", rows = daily, mode = opt.mode === "line" ? "line" : "candle", range = "6m";
    var view = { a: 0, b: 1 }, target = { a: 0, b: 1 }, yv = null, raf = null, lastT = 0, hover = null, G = null, dead = false;

    // 설정일(또는 끝낸 날)이 들어 있는 봉의 자리
    function indexOf(d) {
      if (!d) return -1;
      var k = num(d);
      for (var i = 0; i < rows.length; i++) if (rows[i][0] >= k) return i;   // 주봉은 그 주의 마지막 거래일로 적혀 있다
      return -1;
    }
    var padOf = function (span) { return Math.max(1.2, span * 0.035); };
    function bounds() { var n = rows.length; return { lo: -0.5, hi: n - 0.5 + padOf(Math.min(n, view.b - view.a)) }; }
    function clamp(a, b) {
      var B = bounds(), full = B.hi - B.lo, span = Math.max(Math.min(14, full), Math.min(full, b - a)), mid = (a + b) / 2, na = mid - span / 2;
      na = Math.max(B.lo, Math.min(B.hi - span, na));
      return { a: na, b: na + span };
    }
    function yFit() {
      var lo = Infinity, hi = -Infinity, i0 = Math.max(0, Math.ceil(view.a)), i1 = Math.min(rows.length - 1, Math.floor(view.b));
      for (var i = i0; i <= i1; i++) { var r = rows[i], l = mode === "line" ? r[4] : r[3], h = mode === "line" ? r[4] : r[2]; if (l < lo) lo = l; if (h > hi) hi = h; }
      if (opt.entry && opt.entry.c) { var e = indexOf(opt.entry.d); if (e >= 0 && e <= i1) { lo = Math.min(lo, opt.entry.c); hi = Math.max(hi, opt.entry.c); } }
      if (!isFinite(lo)) { lo = 0; hi = 1; }
      if (hi - lo < hi * 0.01) { var m = (hi + lo) / 2; lo = m * 0.99; hi = m * 1.01; }
      var p = (hi - lo) * 0.09;
      return { lo: lo - p, hi: hi + p };
    }
    function ticks(lo, hi, want) {
      var raw = (hi - lo) / want, e = Math.pow(10, Math.floor(Math.log10(raw))), s = [1, 2, 2.5, 5, 10].map(function (k) { return k * e; }).filter(function (k) { return k >= raw; })[0], out = [];
      for (var v = Math.ceil(lo / s) * s; v <= hi; v += s) out.push(v || 0);      // -0 이 눈금에 찍히지 않게
      return { list: out, digits: Math.max(0, Math.min(digits(hi), -Math.floor(Math.log10(s) + 1e-9) + (s / e === 2.5 ? 1 : 0))) };
    }
    function size() {
      var W = Math.max(280, Math.floor(host.clientWidth)), H = Math.round(Math.max(270, Math.min(440, W * 0.46, root.innerHeight - 330))), k = root.devicePixelRatio || 1;   // 낮은 화면에서도 차트가 잘리지 않게
      if (canvas.width !== Math.round(W * k) || canvas.height !== Math.round(H * k)) { canvas.width = Math.round(W * k); canvas.height = Math.round(H * k); canvas.style.height = H + "px"; }
      ctx.setTransform(k, 0, 0, k, 0, 0);
      return { W: W, H: H };
    }
    function box(x, y, w, h, fill, stroke) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); } }
    var crisp = function (v) { return Math.round(v) + 0.5; };

    function draw() {
      if (dead) return;
      var S = size(), W = S.W, H = S.H, small = W < 560, L = 6, R = rows.length && rows[rows.length - 1][4] < 0.01 ? 92 : small ? 58 : 70, T = 12, B = 26, PW = W - L - R, PH = H - T - B;
      if (!yv) yv = yFit();
      var X = function (i) { return L + (i - view.a) / (view.b - view.a) * PW; }, Y = function (v) { return T + (yv.hi - v) / (yv.hi - yv.lo) * PH; };
      var step = PW / (view.b - view.a), i0 = Math.max(0, Math.floor(view.a)), i1 = Math.min(rows.length - 1, Math.ceil(view.b));
      G = { L: L, PW: PW, T: T, PH: PH, W: W };
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = GROUND; ctx.fillRect(L, T, PW, PH);
      ctx.textBaseline = "middle";

      // 가격 눈금(오른쪽)
      var tk = ticks(yv.lo, yv.hi, small ? 4 : 6), marks = [];
      tk.list.forEach(function (v) {
        var y = Y(v);
        if (y < T + 6 || y > T + PH - 4) return;
        ctx.strokeStyle = GRID; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(L, crisp(y)); ctx.lineTo(L + PW, crisp(y)); ctx.stroke();
        marks.push({ y: y, t: v.toLocaleString("ko-KR", { minimumFractionDigits: tk.digits, maximumFractionDigits: tk.digits }) });
      });
      // 날짜 눈금: 달이 바뀌는 봉에 적는다
      ctx.font = "12px " + MONO; ctx.textAlign = "center";
      var lastX = -99, want = small ? 52 : 66, months = Math.max(1, (view.b - view.a) / (res === "d" ? 21 : 4.35)), gap = [1, 2, 3, 6, 12, 24].filter(function (g) { return PW / (months / g) >= want; })[0] || 24;
      for (var i = Math.max(1, i0); i <= i1; i++) {
        var d = rows[i][0], m = Math.floor(d / 100) % 100, y0 = Math.floor(d / 10000), pm = Math.floor(rows[i - 1][0] / 100) % 100;
        if (m === pm || (gap < 12 ? (m - 1) % gap : m !== 1 || (gap === 24 && y0 % 2))) continue;
        var x = X(i);
        if (x < L + 16 || x > L + PW - 16 || x - lastX < want - 12) continue;
        lastX = x;
        ctx.strokeStyle = GRID; ctx.beginPath(); ctx.moveTo(crisp(x), T); ctx.lineTo(crisp(x), T + PH); ctx.stroke();
        ctx.fillStyle = m === 1 ? INK2 : MUTED; ctx.fillText(m === 1 ? String(y0) : m + "월", x, T + PH + 15);
      }

      ctx.save(); ctx.beginPath(); ctx.rect(L, T, PW, PH); ctx.clip();
      if (mode === "line") {
        ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.beginPath();
        for (i = i0; i <= i1; i++) { if (i === i0) ctx.moveTo(X(i), Y(rows[i][4])); else ctx.lineTo(X(i), Y(rows[i][4])); }
        ctx.stroke();
      } else {
        var bw = Math.max(1, Math.min(18, Math.floor(step * 0.68)));
        for (i = i0; i <= i1; i++) {
          var r = rows[i], up = r[4] >= r[1], cx = Math.round(X(i)), yo = Y(r[1]), yc = Y(r[4]);
          ctx.fillStyle = up ? UP : DOWN;
          ctx.fillRect(cx, Math.round(Y(r[2])), 1, Math.max(1, Math.round(Y(r[3]) - Y(r[2]))));
          ctx.fillRect(cx - Math.floor(bw / 2), Math.round(Math.min(yo, yc)), bw, Math.max(1, Math.round(Math.abs(yo - yc))));
        }
      }
      ctx.restore();

      // 설정일 종가 기준선: 화살표 자리에서 오른쪽 끝까지
      var ent = opt.entry && opt.entry.c ? indexOf(opt.entry.d) : -1, tags = [];
      if (ent >= 0) {
        var ye = Y(opt.entry.c), xs = Math.max(L, X(ent));
        if (xs < L + PW && ye > T && ye < T + PH) {
          ctx.save(); ctx.setLineDash([6, 4]); ctx.strokeStyle = INK2; ctx.globalAlpha = 0.75; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(xs, ye); ctx.lineTo(L + PW, ye); ctx.stroke(); ctx.restore();
          tags.push({ v: opt.entry.c, y: ye, fill: PANEL, ink: INK2, stroke: INK2 });
        }
      }
      // 끝낸 종목은 끝낸 날 종가에 점을 찍는다
      var en = opt.end && opt.end.c ? indexOf(opt.end.d) : -1;
      if (en >= 0 && X(en) >= L && X(en) <= L + PW) {
        ctx.fillStyle = INK; ctx.strokeStyle = DARK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(en), Y(opt.end.c), 5, 0, 7); ctx.fill(); ctx.stroke();
        ctx.font = "12px " + SANS; ctx.textAlign = "right"; ctx.fillStyle = INK2; ctx.fillText("뺀 날", X(en) - 9, Y(opt.end.c) - 10);
      }
      // 최근 종가 표
      var last = rows[rows.length - 1];
      if (last && Y(last[4]) > T && Y(last[4]) < T + PH) tags.push({ v: last[4], y: Y(last[4]), fill: INK, ink: DARK });
      if (tags.length === 2 && Math.abs(tags[0].y - tags[1].y) < 20) { var up2 = tags[0].y <= tags[1].y, mid = (tags[0].y + tags[1].y) / 2; tags[up2 ? 0 : 1].y = mid - 10.5; tags[up2 ? 1 : 0].y = mid + 10.5; }
      // 눈금 숫자는 가격 표와 겹치지 않는 것만 적는다
      ctx.font = "12px " + MONO; ctx.textAlign = "left"; ctx.fillStyle = MUTED;
      marks.forEach(function (k) { if (!tags.some(function (t) { return Math.abs(t.y - k.y) < 18; })) ctx.fillText(k.t, L + PW + 8, k.y); });
      ctx.font = "500 12px " + MONO;
      tags.forEach(function (t) { box(L + PW + 2, Math.round(t.y - 10), R - 4, 20, t.fill, t.stroke); ctx.fillStyle = t.ink; ctx.fillText(price(t.v, true), L + PW + 8, t.y + 0.5); });

      if (ent >= 0 && X(ent) >= L - 2 && X(ent) <= L + PW + 2) arrow(X(ent), Y(opt.entry.c), L, T, PW, PH, small);

      // 마우스 자리
      if (hover !== null && rows[hover]) {
        var hx = crisp(X(hover)), hy = Y(rows[hover][4]);
        ctx.strokeStyle = INK; ctx.globalAlpha = 0.5; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx, T); ctx.lineTo(hx, T + PH); ctx.stroke(); ctx.globalAlpha = 1;
        ctx.fillStyle = INK; ctx.strokeStyle = DARK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hx, hy, 4, 0, 7); ctx.fill(); ctx.stroke();
      }
      ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.strokeRect(L + 0.5, T + 0.5, PW - 1, PH - 1);
      if (opt.sample) { ctx.font = "700 13px " + SANS; ctx.textAlign = "left"; ctx.fillStyle = "#F5B841"; ctx.fillText("예시 가격 (실제 아님)", L + 10, T + 16); }
      readout();
    }
    // 빨간 화살표. 끝이 설정일 종가를 가리킨다. 아래 자리가 모자라면 위에서 내려온다.
    function arrow(x, y, L, T, PW, PH, small) {
      var fromBelow = T + PH - y >= 92 || T + PH - y >= y - T, s = fromBelow ? 1 : -1, len = 38, tip = y + s * 5;
      ctx.save(); ctx.beginPath();
      ctx.moveTo(x, tip); ctx.lineTo(x - 10, tip + s * 13); ctx.lineTo(x - 4, tip + s * 13); ctx.lineTo(x - 4, tip + s * len); ctx.lineTo(x + 4, tip + s * len); ctx.lineTo(x + 4, tip + s * 13); ctx.lineTo(x + 10, tip + s * 13); ctx.closePath();
      ctx.lineJoin = "round"; ctx.strokeStyle = DARK; ctx.lineWidth = 5; ctx.stroke(); ctx.fillStyle = ARROW; ctx.fill();
      var d = opt.entry.d, t1 = "설정일 " + Number(d.slice(5, 7)) + "/" + Number(d.slice(8, 10)), t2 = "종가 " + opt.money(opt.entry.c);
      ctx.font = "700 12px " + SANS; var w = ctx.measureText(t1).width; ctx.font = "500 12px " + SANS; w = Math.max(w, ctx.measureText(t2).width) + 20;
      var bx = Math.max(L + 4, Math.min(L + PW - w - 4, x - w / 2)), by = fromBelow ? tip + len + 4 : tip - len - 4 - 42;
      by = Math.max(T + 2, Math.min(T + PH - 44, by));
      box(Math.round(bx), Math.round(by), Math.round(w), 42, PANEL, ARROW);
      ctx.textAlign = "center"; ctx.fillStyle = INK; ctx.font = "700 12px " + SANS; ctx.fillText(t1, bx + w / 2, by + 13); ctx.font = "500 12px " + SANS; ctx.fillStyle = INK2; ctx.fillText(t2, bx + w / 2, by + 30);
      ctx.restore();
    }
    function readout() {
      if (!opt.readout || !rows.length) return;
      var i = hover === null ? rows.length - 1 : hover, r = rows[i], p = rows[i - 1], f = function (v) { return price(v); }, tint = function (v) { return '<span class="' + (Math.abs(v) < 0.00005 ? "" : v > 0 ? "up" : "down") + '">' + pct(v) + "</span>"; };   // 오르면 빨강, 내리면 파랑
      var t = (hover === null ? "최근: " : "") + iso(r[0]) + (res === "w" ? " 주" : "") + " · 시 " + f(r[1]) + " · 고 " + f(r[2]) + " · 저 " + f(r[3]) + " · 종 " + f(r[4]) + (p ? " · " + (res === "w" ? "전주" : "전일") + " 대비 " + tint(r[4] / p[4] - 1) : "");
      if (opt.entry && opt.entry.c && r[0] > num(opt.entry.d)) t += " · 설정 이후 " + tint(r[4] / opt.entry.c - 1);
      opt.readout.innerHTML = t;
    }

    // ---------- 움직임: 목표 구간을 부드럽게 따라간다 ----------
    function tick(t) {
      var dt = lastT ? Math.min(64, t - lastT) : 16, k = reduce ? 1 : 1 - Math.exp(-dt / 85); lastT = t;
      view.a += (target.a - view.a) * k; view.b += (target.b - view.b) * k;
      var y = yFit(), e = (y.hi - y.lo) * 0.002; if (!yv) yv = y;
      yv.lo += (y.lo - yv.lo) * k; yv.hi += (y.hi - yv.hi) * k;
      var done = Math.abs(target.a - view.a) < 0.02 && Math.abs(target.b - view.b) < 0.02 && Math.abs(y.lo - yv.lo) < e && Math.abs(y.hi - yv.hi) < e;
      if (done) { view.a = target.a; view.b = target.b; yv = y; }
      draw(); raf = done || dead ? null : root.requestAnimationFrame(tick);
    }
    function kick() { if (!raf && !dead) { lastT = 0; raf = root.requestAnimationFrame(tick); } }
    function go(a, b, now) { target = clamp(a, b); if (now) { view.a = target.a; view.b = target.b; } kick(); }
    var free = function () { if (range !== "") { range = ""; if (opt.onRange) opt.onRange("", res); } };

    function setRange(key) {
      if (!daily.length && !weekly.length) return;
      var lastRow = (daily.length ? daily : weekly)[(daily.length ? daily : weekly).length - 1], end = ms(lastRow[0]), DAYMS = 86400000;
      var days = { "3m": 92, "6m": 183, "1y": 366, all: Infinity }[key];
      if (key === "set") days = opt.entry ? Math.max(35, (end - ms(num(opt.entry.d))) / DAYMS * 1.12 + 14) : 183;
      var from = end - days * DAYMS, dOk = daily.length > 1 && (ms(daily[0][0]) <= from + 9 * DAYMS || !weekly.length || ms(weekly[0][0]) >= ms(daily[0][0]));
      var next = dOk ? "d" : "w", changed = next !== res; res = next; rows = res === "d" ? daily : weekly; range = key; hover = null;
      var i = 0; while (i < rows.length - 1 && ms(rows[i][0]) < from) i++;
      var span = rows.length - i, a = i - 0.5, b = rows.length - 0.5 + padOf(span);
      if (changed || !yv) { yv = null; view = { a: a, b: b }; }
      go(a, b, changed);
      canvas.setAttribute("aria-label", opt.ticker + " " + (res === "d" ? "일봉" : "주봉") + " 차트. " + (opt.entry && opt.entry.c ? "설정일 " + opt.entry.d + " 종가 " + opt.money(opt.entry.c) + " 자리에 빨간 화살표가 있습니다. " : "") + "최근 종가 " + opt.money(lastRow[4]) + ".");
      if (opt.onRange) opt.onRange(key, res);
    }

    // ---------- 조작 ----------
    var drag = null, pinch = null, pts = {};
    var at = function (ev) { var b = canvas.getBoundingClientRect(); return { x: ev.clientX - b.left, y: ev.clientY - b.top }; };
    var idx = function (x) { return view.a + (x - G.L) / G.PW * (view.b - view.a); };
    var inside = function (p) { return G && p.x >= G.L && p.x <= G.L + G.PW && p.y >= 0; };
    var on = function (n, f, o) { canvas.addEventListener(n, f, o); };
    on("pointerdown", function (ev) {
      var p = at(ev); if (!inside(p)) return;
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* 무시 */ }
      pts[ev.pointerId] = p; var k = Object.keys(pts);
      if (k.length === 2) { var p1 = pts[k[0]], p2 = pts[k[1]]; pinch = { d: Math.max(10, Math.abs(p1.x - p2.x)), c: idx((p1.x + p2.x) / 2), a: view.a, b: view.b }; drag = null; }
      else { drag = { x: p.x, a: view.a, b: view.b, moved: false }; canvas.style.cursor = "grabbing"; }
    });
    on("pointermove", function (ev) {
      var p = at(ev); if (!G) return;
      if (pts[ev.pointerId]) pts[ev.pointerId] = p;
      var k = Object.keys(pts);
      if (pinch && k.length >= 2) { var f = pinch.d / Math.max(10, Math.abs(pts[k[0]].x - pts[k[1]].x)); free(); go(pinch.c - (pinch.c - pinch.a) * f, pinch.c + (pinch.b - pinch.c) * f, true); return; }
      if (drag && Math.abs(p.x - drag.x) > 3) { var sh = -(p.x - drag.x) / G.PW * (drag.b - drag.a); drag.moved = true; hover = null; free(); go(drag.a + sh, drag.b + sh, true); return; }
      var h = inside(p) ? Math.max(0, Math.min(rows.length - 1, Math.round(idx(p.x)))) : null;
      if (h !== hover) { hover = h; if (!raf) draw(); }
    });
    var release = function (ev) { delete pts[ev.pointerId]; if (Object.keys(pts).length < 2) pinch = null; if (drag) { drag = null; canvas.style.cursor = "grab"; } };
    on("pointerup", release); on("pointercancel", release);
    on("pointerleave", function () { if (!drag && !pinch && hover !== null) { hover = null; if (!raf) draw(); } });
    on("wheel", function (ev) {
      var p = at(ev); if (!inside(p)) return; ev.preventDefault();
      var f = Math.exp(Math.max(-120, Math.min(120, ev.deltaY)) * 0.0022), c = idx(p.x); free(); go(c - (c - target.a) * f, c + (target.b - c) * f);
    }, { passive: false });
    on("dblclick", function () { setRange("all"); });
    on("keydown", function (ev) {
      if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return; ev.preventDefault();
      hover = Math.max(0, Math.min(rows.length - 1, (hover === null ? rows.length - 1 : hover) + (ev.key === "ArrowLeft" ? -1 : 1)));
      if (hover < view.a) go(hover - 1, hover - 1 + (view.b - view.a)); else if (hover > view.b) go(hover + 1 - (view.b - view.a), hover + 1); else if (!raf) draw();
    });
    on("blur", function () { if (hover !== null) { hover = null; if (!raf) draw(); } });
    var ro = root.ResizeObserver ? new root.ResizeObserver(function () { if (!raf && rows.length) draw(); }) : null;
    if (ro) ro.observe(host);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!raf && rows.length) draw(); });

    return {
      setRange: setRange,
      setMode: function (m) { mode = m; kick(); },
      resolution: function () { return res; },
      destroy: function () { dead = true; if (raf) root.cancelAnimationFrame(raf); if (ro) ro.disconnect(); host.textContent = ""; }
    };
  };
})(window);
