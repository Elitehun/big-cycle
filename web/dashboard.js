// BIG CYCLE 대시보드 화면: 사이클 현황판, 주식맵, 종목 차트, 추가 창
(function () {
  "use strict";
  var C = window.BCBoard, TM = window.BCTreemap, TK = window.BCTickers, PREVIEW = !!window.BC_PREVIEW;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var p2 = function (n) { return String(n).padStart(2, "0"); };
  var isoOf = function (d) { return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); };
  var today = function () { return isoOf(new Date()); };
  var md = function (s) { return s ? Number(s.slice(5, 7)) + "/" + Number(s.slice(8, 10)) : ""; };
  var none = function (v) { return v === null || v === undefined; };
  // 반올림해서 0이면 부호를 붙이지 않는다. 색(tone)도 같은 기준이라 글자와 색이 어긋나지 않는다: 오르면 빨강, 내리면 파랑, 0이면 색 없음
  var pct = function (v, d) { if (none(v)) return "—"; var t = Math.abs(v * 100).toFixed(d === undefined ? 1 : d); return (Number(t) === 0 ? "" : v > 0 ? "+" : "−") + t + "%"; };
  // 1달러가 안 되는 코인은 소수 자리를 늘려 적는다
  var money = function (v) { if (none(v)) return "—"; var d = v >= 1 || v <= 0 ? 2 : v >= 0.01 ? 4 : 8; return "$" + v.toLocaleString("en-US", { minimumFractionDigits: Math.min(d, 4), maximumFractionDigits: d }); };
  var eok = function (v) { var a = Math.abs(v) / 1e8; return (v < 0 ? "−" : "+") + (a >= 10 ? Math.round(a).toLocaleString("ko-KR") : a.toFixed(1)) + "억 달러"; };
  var tone = function (v, d) { return none(v) || Number(Math.abs(v * 100).toFixed(d === undefined ? 1 : d)) === 0 ? "" : v > 0 ? " up" : " down"; };
  var FULL = { ret: 0.2, day: 0.03 };   // 색이 가장 진해지는 수익률

  // ---------- 이 브라우저에만 기억하는 것: 색 기준, 봉·선, 아직 반영되지 않은 입력 ----------
  var KEY = PREVIEW ? "bigcycle-dashboard-preview" : "bigcycle-dashboard";
  var ST = { color: "ret", mode: "candle", pending: [], results: [] };
  try { var sv = PREVIEW ? null : JSON.parse(localStorage.getItem(KEY) || "null"); if (sv) { if (sv.color === "day") ST.color = "day"; if (sv.mode === "line") ST.mode = "line"; if (Array.isArray(sv.pending)) ST.pending = sv.pending.filter(function (p) { return p && p.req && p.req.id; }); if (Array.isArray(sv.results)) ST.results = sv.results; } } catch (e) { /* 저장소를 못 쓰는 환경이면 기억하지 않는다 */ }
  var save = function () { if (PREVIEW) return; try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) { /* 무시 */ } };

  // ---------- 자료 ----------
  var B, M, board, mark, missingFile = false;
  function useData() {
    missingFile = !window.BC_BOARD;
    B = window.BC_BOARD || { generated: null, board: C.emptyBoard(), metrics: {}, names: {}, prices: { state: "ok", asof: null, missing: [] } };
    M = B.metrics || {};
    // 이미 장부에 들어간 입력은 대기 목록에서 빼고 결과를 알린다
    var log = {}; (B.board.log || []).forEach(function (x) { log[x.id] = x; });
    ST.pending = ST.pending.filter(function (p) {
      var l = log[p.req.id]; if (!l) return true;
      ST.results.push({ head: p.head, ok: l.ok, notes: l.notes || [] }); return false;
    });
    ST.results = ST.results.slice(-4); save(); merge();
  }
  // 대기 중인 입력을 이 화면에서만 미리 반영해 보여 준다
  function merge() {
    var base = B.board; board = base; mark = {};
    ST.pending.forEach(function (p) { var r = C.apply(board, p.req, p.at, today()); if (r.ok) board = r.board; });
    if (board === base) return;
    board.subjects.forEach(function (s) { var o = C.byId(base.subjects, s.id); if (!o || JSON.stringify(o.history) !== JSON.stringify(s.history) || o.end !== s.end) mark[s.id] = o ? "바뀜" : "새로"; });
    board.holdings.forEach(function (h) { var o = C.byId(base.holdings, h.id); if (!o || o.weight !== h.weight || o.end !== h.end) mark[h.id] = o ? "바뀜" : "새로"; });
  }
  var live = function (list) { return list.filter(function (x) { return !x.end; }); };
  var subjectOf = function (h) { return C.byId(board.subjects, h.subject); };
  var nameOf = function (t) { var a = TK.get(t), b = B.names && B.names[t]; return a ? a.n : b ? b : ""; };
  var where = function (s) { var c = C.current(s); return c ? c.stage + ", " + C.dirLabel(s.kind, c.stage, c.dir) : ""; };
  var met = function (h) { var m = M[h.id]; return m || { status: "wait" }; };
  var isOk = function (h) { return met(h).status === "ok"; };

  // ---------- 안내 줄 ----------
  function renderNotes() {
    var out = "", act = live(board.holdings), P = B.prices || {};
    if (missingFile) out += '<div class="note hot"><p><strong>대시보드 자료가 아직 없습니다.</strong> node scripts/build-board.mjs 를 한 번 실행하면 만들어집니다.</p></div>';
    ST.pending.forEach(function (p, i) {
      var late = Date.now() - Date.parse(p.at) > 30 * 60000;
      out += '<div class="note hot"><p><strong>' + (PREVIEW ? "미리보기" : late ? "아직 반영되지 않았습니다" : "반영 대기") + "</strong> " + esc(p.head) + ". " +
        (PREVIEW ? "실제 화면에서는 여기서 깃허브 창이 열리고, 초록색 버튼을 누르면 2~5분 뒤 모두에게 보입니다." : late ? "깃허브 창에서 초록색 버튼(Create)을 눌렀는지, 저장소에 초대된 계정인지 확인해 주세요." : "깃허브 창에서 초록색 버튼(Create)을 눌렀다면 2~5분 뒤 모두에게 보입니다.") + "</p>" +
        (PREVIEW ? "" : '<a class="btn sm" href="' + esc(p.url) + '" target="_blank" rel="noopener">깃허브 창 열기</a>') + '<button type="button" class="btn sm" data-undo="' + i + '"' + (PREVIEW ? ">되돌리기" : ' title="이 화면의 표시만 지웁니다. 깃허브에 이미 보낸 입력은 그대로 반영됩니다.">표시 지우기') + "</button></div>";
    });
    ST.results.forEach(function (r, i) {
      out += '<div class="note' + (r.ok && !r.notes.length ? "" : " hot") + '"><p><strong>' + (r.ok ? "반영됐습니다." : "반영하지 못했습니다.") + "</strong> " + esc(r.head) + (r.notes.length ? ". " + esc(r.notes.join(" ")) : "") + '</p><button type="button" class="btn sm" data-seen="' + i + '">확인</button></div>';
    });
    if (act.length && P.state === "nokey") out += '<div class="note hot"><p><strong>가격 키가 아직 없습니다.</strong> 깃허브 저장소 비밀값에 ALPHAVANTAGE_API_KEY 를 넣으면 다음 갱신부터 종가가 들어옵니다.</p></div>';
    else if (act.length && P.state === "badkey") out += '<div class="note hot"><p><strong>가격 키가 맞지 않습니다.</strong> 깃허브 저장소 비밀값 ALPHAVANTAGE_API_KEY 를 확인해 주세요.</p></div>';
    else if (act.length && P.state === "limit") out += '<div class="note"><p><strong>일부 종목은 다음 갱신 때 들어옵니다.</strong> 하루에 받을 수 있는 가격 요청을 다 썼습니다.</p></div>';
    else if (act.length && P.state === "error") out += '<div class="note"><p><strong>일부 가격을 받지 못했습니다.</strong> 다음 갱신 때 다시 받습니다. 그때까지는 앞서 받은 종가가 보입니다.</p></div>';
    if (P.missing && P.missing.length) out += '<div class="note hot"><p><strong>가격을 찾지 못한 티커가 있습니다.</strong> ' + esc(P.missing.join(", ")) + ". 철자가 맞는지 확인하고, 틀렸으면 네모를 눌러 지워 주세요.</p></div>";
    $("notes").innerHTML = out;
  }

  // ---------- 요약 네 칸 ----------
  function average(list, f) { var s = 0, w = 0; list.forEach(function (h) { var m = met(h); if (none(m.ret) || none(m.bench)) return; s += h.weight * f(m); w += h.weight; }); return w ? s / w : null; }
  function renderTiles() {
    var ss = live(board.subjects), hs = live(board.holdings), ok = hs.filter(isOk), latest = null;
    ss.forEach(function (s) { var c = C.current(s); if (c && (!latest || c.date > latest.date)) latest = { date: c.date, name: s.name }; });
    var up = ok.filter(function (h) { return met(h).ret > 0.0005; }).length, dn = ok.filter(function (h) { return met(h).ret < -0.0005; }).length, wt = hs.length - ok.length;
    var ret = function (m) { return m.ret; }, a = average(ok, ret), b = average(ok, function (m) { return m.bench; });
    // 손실 난 종목을 빼면 평균이 좋아 보이므로, 뺀 종목까지 넣은 평균을 함께 적는다
    var past = board.holdings.filter(function (h) { return h.end && !none(met(h).ret); }), whole = past.length ? average(ok.concat(past), ret) : null;
    var tile = function (t, v, sub, cls) { return '<div class="tile"><h2>' + t + '</h2><p class="big' + (cls || "") + '">' + v + '</p><p class="sub">' + sub + "</p></div>"; };
    $("tiles").innerHTML =
      tile("사이클 위치", ss.length ? C.KINDS.map(function (k) { return [k, ss.filter(function (s) { return s.kind === k; }).length]; }).filter(function (x) { return x[1]; }).map(function (x, i, a) { return '<span style="white-space:nowrap">' + x.join(" ") + (i < a.length - 1 ? " ·" : "") + "</span>"; }).join(" ") : "—", latest ? "최근 검증 " + md(latest.date) + ", " + esc(latest.name) : "등록한 위치가 없습니다") +
      tile("ETF·종목", hs.length ? hs.length + "개" : "—", hs.length ? "오름 " + up + " · 내림 " + dn + (wt ? " · 종가 대기 " + wt : "") : "등록한 종목이 없습니다") +
      tile("평균 수익률", pct(a), none(whole) ? "설정일부터, 비중을 반영한 평균" : "비중을 반영한 평균. 뺀 종목까지 넣으면 " + pct(whole), tone(a)) +
      tile("같은 기간 S&amp;P500", pct(b), "각 종목과 같은 날 " + C.BENCH + "를 샀다면", tone(b));
  }

  // ---------- 사이클 현황판 ----------
  function curve(kind, c) {
    var W = 200, H = 58, d = "", i, u, Y = function (v) { return 6 + (1 - v) * (H - 14); };
    for (i = 0; i <= 60; i++) { u = i / 60; d += (i ? "L" : "M") + (u * W).toFixed(1) + " " + Y(C.posY(kind, u)).toFixed(1); }
    var x = C.posX(kind, c.stage, c.dir), y = Y(C.posY(kind, x)), hollow = c.dir === "split";
    return '<svg viewBox="0 0 ' + W + " " + H + '" aria-hidden="true"><path d="' + d + '" pathLength="1" fill="none" stroke="#93A2AD" stroke-width="1.6" stroke-linejoin="round"></path><circle cx="' + (x * W).toFixed(1) + '" cy="' + y.toFixed(1) + '" r="6.5" fill="' + (hollow ? "#0A0B0D" : "#F5B841") + '" stroke="' + (hollow ? "#F5B841" : "#0A0B0D") + '" stroke-width="' + (hollow ? 2.4 : 2) + '"></circle></svg>' +
      '<div style="display:grid;grid-template-columns:repeat(' + C.CYCLES[kind].stages.length + ',1fr);font-size:11px;text-align:center" aria-hidden="true">' + C.CYCLES[kind].stages.map(function (s) { return '<span style="color:' + (s === c.stage ? "var(--text);font-weight:700" : "var(--muted)") + '">' + s + "</span>"; }).join("") + "</div>";
  }
  function renderStatus() {
    var ss = live(board.subjects), box = $("status");
    if (!ss.length) { box.innerHTML = '<div class="empty"><p>아직 등록한 위치가 없습니다. 기술, 산업, 코인을 발표하고 위치를 검증한 뒤 넣으면 여기에 네모칸으로 나타납니다.</p><button type="button" class="btn main" data-panel="open">첫 위치 등록하기</button></div>'; return; }
    var many = C.KINDS.filter(function (k) { return ss.some(function (s) { return s.kind === k; }); }).length;
    box.innerHTML = '<div class="kinds n' + many + '">' + C.KINDS.map(function (k) {
      var list = ss.filter(function (s) { return s.kind === k; });
      if (!list.length) return "";
      list.sort(function (a, b) { return C.current(b).date < C.current(a).date ? -1 : 1; });
      return '<div class="kind"><h3>' + k + '</h3><div class="boxes">' + list.map(function (s) {
        var c = C.current(s), p = C.previous(s), w = mark[s.id];
        return '<button type="button" class="box' + (w ? " wait" : "") + '" data-subject="' + esc(s.id) + '"><span class="nm"><span>' + esc(s.name) + "</span><span>" + (s.type || "") + '</span></span><span class="st">' + c.stage + '</span><span class="dr">' + C.dirLabel(s.kind, c.stage, c.dir) + "</span>" + (k === "코인" ? todayLine(c) : "") + curve(s.kind, c) +
          '<span class="ft"><span' + (w ? ' class="tagw">반영 대기' : ">" + md(c.date) + " 검증") + "</span><span>" + (p ? "이전 " + p.stage : "첫 기록") + "</span></span></button>";
      }).join("") + "</div></div>";
    }).join("") + "</div>";
  }

  // ---------- 코인: 오늘 자료로 본 단계 ----------
  // 자료는 비트코인 기준이다. 위치는 모임에서 투표로 정하고, 자료가 가리키는 단계는 나란히 보여 주기만 한다.
  function todayLine(c) {
    var r = C.coinRead(B.coin); if (!r) return "";
    return '<span class="td' + (r.stage && r.stage !== c.stage ? " accent" : "") + '">오늘 자료로는 ' + (r.stage ? "<b>" + r.stage + "</b>" : "<b>갈림</b>") + "</span>";
  }
  function todayBlock() {
    var n = B.coin, r = C.coinRead(n), e = r && n.etf, won = function (v) { return "$" + Math.round(v).toLocaleString("en-US"); };
    if (!r) return '<h3>오늘 자료</h3><p class="h">비트코인 자료를 아직 받지 못했습니다. 다음 갱신 때 들어옵니다.</p>';
    var row = function (k, v, sub, st, cls) { return "<li><span>" + k + "</span><div><b>" + v + "</b><small>" + sub + "</small></div><em" + (cls ? ' class="' + cls + '"' : "") + ">" + st + "</em></li>"; };
    return "<h3>오늘 자료 <small>비트코인, " + md(n.asof) + " 종가 " + won(n.price) + "</small></h3><ul>" +
      row("MVRV", n.mvrv.toFixed(2) + "배", "시장 전체 평균 매입가 " + won(n.cost), r.stages[0]) +
      row("반감기", n.days.toLocaleString("ko-KR") + "일째", n.next ? "다음은 " + n.next.slice(0, 4) + "년 " + Number(n.next.slice(5, 7)) + "월쯤" : "", r.stages[1]) +
      row("실현 시총", "석 달 " + pct(n.rc90), "한 달 " + pct(n.rc30), r.stages[2]) +
      (e ? row("ETF 자금", "한 달 " + eok(e.d30), "석 달 " + eok(e.d90) + ", " + md(e.asof) + "까지", r.etf === "same" ? "같은 쪽" : "엇갈림", r.etf === "same" ? "" : "accent")
        : '<li><span>ETF 자금</span><div><small>' + (n.etfState === "nokey" ? "아직 연결 전입니다." : n.etfState === "badkey" ? "열쇠가 맞지 않습니다." : "지금은 받지 못했습니다.") + ' <a href="https://farside.co.uk/btc/" target="_blank" rel="noopener">직접 보기</a></small></div><em>—</em></li>') +
      "</ul><p>" + (r.stage ? "세 질문 중 " + (r.votes === 3 ? "셋 모두" : "둘이") + " <b>" + C.withJosa(r.stage) + "</b> 가리킵니다." : "세 질문이 모두 갈립니다. 직전 단계를 유지하고 토의할 때입니다.") + (r.etf === "cross" ? " ETF 자금은 실현 시총과 반대쪽이라 한 번 더 따져 볼 만합니다." : "") + " 위치는 투표로 정합니다.</p>" +
      '<p class="src">자료: <a href="https://coinmetrics.io/" target="_blank" rel="noopener">Coin Metrics</a> (<a href="https://creativecommons.org/licenses/by-nc/4.0/deed.ko" target="_blank" rel="noopener">CC BY-NC 4.0</a>)로 계산' + (e ? ', ETF 자금 <a href="https://coinmico.com" target="_blank" rel="noopener">Data by Coinmico</a>' : "") + "</p>";
  }

  // ---------- 주식맵 ----------
  function mapGroups(hs) {
    return live(board.subjects).map(function (s) { return { subject: s, items: hs.filter(function (h) { return h.subject === s.id; }).map(function (h) { return { v: h.weight, h: h }; }) }; }).filter(function (g) { return g.items.length; });
  }
  function renderMap() {
    var host = $("map"), hs = live(board.holdings), W = Math.floor(host.clientWidth), by = ST.color;
    Array.prototype.forEach.call(document.querySelectorAll("[data-color]"), function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-color") === by)); });
    $("colorby").hidden = !hs.length; $("legend").hidden = !hs.length;
    host.classList.toggle("none", !hs.length);
    if (!hs.length) { host.style.height = "auto"; host.innerHTML = '<div class="empty"><p>아직 등록한 ETF·종목이 없습니다. 발표를 추가할 때 함께 넣으면 비중만큼 큰 네모로 나타나고, 매일 종가로 수익률이 바뀝니다.</p><button type="button" class="btn" data-panel="open">ETF·종목 추가하기</button></div>'; return; }
    if (W < 100) return;
    var n = hs.length, small = W < 560, H = small ? Math.min(1100, Math.max(300, n * 92)) : n <= 3 ? 270 : n <= 6 ? 360 : n <= 12 ? 460 : n <= 20 ? 560 : 660;
    host.style.height = H + "px";
    host.innerHTML = TM.layout(mapGroups(hs), W, H, 26, 2).map(function (g) {
      var s = g.group.subject, c = C.current(s);
      return '<button type="button" class="grp" data-subject="' + esc(s.id) + '" title="' + esc(s.kind + " " + s.name + ", " + where(s)) + '" style="left:' + g.x + "px;top:" + g.y + "px;width:" + g.w + "px;height:" + g.head + 'px"><span><b>' + esc(s.name) + "</b> " + c.stage + "</span></button>" +
        g.tiles.map(function (t) {
          var h = t.item.h, m = met(h), okk = m.status === "ok", v = okk ? (by === "day" ? m.day : m.ret) : null, o = by === "day" ? m.ret : m.day, w = mark[h.id];
          var tkr = C.short(h.ticker), f = Math.max(12, Math.min(34, t.w / (tkr.length * 0.78 + 0.9), t.h / 3.1)), f2 = Math.max(12, f * 0.68), three = t.h > f * 1.2 + f2 * 1.2 + 26 && t.w > 104, two = t.h > f * 1.2 + f2 * 1.2 + 4 && t.w > 50;
          var val = okk ? pct(v) : m.status === "missing" ? "가격 없음" : "종가 대기", won = okk ? money(m.base.c) + " → " + money(m.last.c) : "", four = three && t.h > f * 1.2 + f2 * 1.2 + 44 && t.w > won.length * 7.3 + 12;
          return '<button type="button" class="sq' + (w ? " pend" : "") + '" data-hold="' + esc(h.id) + '" aria-label="' + esc(tkr + " " + nameOf(h.ticker) + ", " + s.name + " " + c.stage + ", " + (okk ? "설정일부터 " + pct(m.ret) + ", 전일 대비 " + pct(m.day) : val)) + '" style="left:' + t.x.toFixed(1) + "px;top:" + t.y.toFixed(1) + "px;width:" + t.w.toFixed(1) + "px;height:" + t.h.toFixed(1) + "px;background:" + TM.color(v, FULL[by]) + '">' +
            '<b style="font-size:' + f.toFixed(1) + 'px">' + esc(tkr) + "</b>" + (two ? '<i style="font-size:' + (okk ? f2 : Math.min(f2, 14)).toFixed(1) + 'px">' + val + "</i>" : "") + (three && okk ? "<small>" + (by === "day" ? "설정일부터 " : "전일 ") + pct(o) + "</small>" : "") + (four && okk ? '<small class="mono">' + won + "</small>" : "") + "</button>";
        }).join("");
    }).join("");
    var F = FULL[by], st = [-1, -0.5, -0.2, 0, 0.2, 0.5, 1];
    $("legend").innerHTML = '<span class="scale"><em>' + pct(-F, 0) + "</em>" + st.map(function (k) { return '<span style="background:' + TM.color(k * F, F) + '"></span>'; }).join("") + "<em>" + pct(F, 0) + '</em></span><span>빨강은 오름, 파랑은 내림</span><span>네모 크기는 비중</span>' + (B.prices && B.prices.asof ? "<span>" + md(B.prices.asof) + " 미국 종가" + (B.prices.coin ? ", " + md(B.prices.coin) + " 코인 종가" : "") + "</span>" : "") + (B.sample ? '<span class="accent">예시 가격 (실제 아님)</span>' : "");
  }

  // 네모에 마우스를 올리거나 초점을 두면 나오는 설명
  function showTip(el, x, y) {
    var h = C.byId(board.holdings, el.getAttribute("data-hold")), t = $("tip"); if (!h) return;
    var m = met(h), s = subjectOf(h), row = function (k, v, c) { return "<dt>" + k + '</dt><dd class="' + (c || "") + '">' + v + "</dd>"; };
    t.innerHTML = "<h4>" + esc(C.short(h.ticker)) + (nameOf(h.ticker) ? " " + esc(nameOf(h.ticker)) : "") + "</h4><p>" + esc(s.kind + " " + s.name + ", " + where(s)) + "</p><dl>" +
      (m.status === "ok" ? row("설정일부터", pct(m.ret), tone(m.ret)) + row("전일 대비", pct(m.day), tone(m.day)) + row("설정일 종가 " + md(m.base.d), money(m.base.c)) + row("최근 종가 " + md(m.last.d), money(m.last.c)) + row("같은 기간 S&amp;P500", pct(m.bench), tone(m.bench)) : row("설정일", md(h.date)) + row("종가", m.status === "missing" ? "찾지 못함" : "대기 중")) + row("비중", C.WEIGHTS[h.weight - 1]) + "</dl>";
    t.hidden = false;
    var r = t.getBoundingClientRect();
    t.style.left = Math.max(8, Math.min(window.innerWidth - r.width - 8, x + 16)) + "px"; t.style.top = (y + 18 + r.height > window.innerHeight ? Math.max(8, y - r.height - 14) : y + 18) + "px";
  }
  var hideTip = function () { $("tip").hidden = true; };
  $("map").addEventListener("pointermove", function (ev) { var el = ev.target.closest("[data-hold]"); if (el && ev.pointerType !== "touch") showTip(el, ev.clientX, ev.clientY); else hideTip(); });
  $("map").addEventListener("pointerleave", hideTip);
  $("map").addEventListener("focusin", function (ev) { var el = ev.target.closest("[data-hold]"); if (el && el.matches(":focus-visible")) { var r = el.getBoundingClientRect(); showTip(el, r.left, r.top + Math.min(r.height, 60)); } });
  $("map").addEventListener("focusout", hideTip);
  window.addEventListener("scroll", hideTip, { passive: true });

  // ---------- 목록 ----------
  var tight = function () { return window.innerWidth < 640; }, wasTight = null;
  function renderTable() {
    var all = live(board.holdings).concat(board.holdings.filter(function (h) { return h.end; }));
    wasTight = tight(); $("list").hidden = !all.length; if (!all.length) return;
    var at = function (x) { return x ? money(x.c) + '<span class="s">' + md(x.d) + "</span>" : "—"; };
    var num = function (v, c) { return '<td class="num' + (c || "") + '">' + v + "</td>"; };
    // [제목, 숫자 칸인가, 한 칸 그리기(종목, 가격, 사이클)]
    var cols = [
      ["ETF·종목", 0, function (h) { return '<td><button type="button" class="lk" data-hold="' + esc(h.id) + '">' + esc(C.short(h.ticker)) + '</button><span class="s">' + esc(nameOf(h.ticker)) + "</span></td>"; }],
      ["사이클 위치", 0, function (h, m, s) { return "<td>" + (s ? esc(s.name) + '<span class="s">' + (h.end ? md(h.end) + "에 뺌" : esc(where(s))) + "</span>" : "—") + "</td>"; }],
      ["비중", 0, function (h) { return "<td>" + C.WEIGHTS[h.weight - 1] + (mark[h.id] ? '<span class="s tagw">반영 대기</span>' : "") + "</td>"; }],
      ["설정일 종가", 1, function (h, m) { return num(m.base ? at(m.base) : '<span class="s">' + (m.status === "missing" ? "가격 없음" : "종가 대기") + "</span>"); }],
      ["최근 종가", 1, function (h, m) { return num(at(m.end || m.last)); }],
      ["전일 대비", 1, function (h, m) { return num(h.end ? "—" : pct(m.day, 2), tone(h.end ? null : m.day, 2)); }],
      ["수익률", 1, function (h, m) { return num(pct(m.ret, 2), tone(m.ret, 2)); }],
      ["같은 기간 S&amp;P500", 1, function (h, m) { return num(pct(m.bench, 2), tone(m.bench, 2)); }]
    ];
    if (wasTight) cols = [0, 6, 5, 1, 2, 3, 4, 7].map(function (i) { return cols[i]; });
    $("table").innerHTML = "<thead><tr>" + cols.map(function (c) { return '<th scope="col"' + (c[1] ? ' class="num"' : "") + ">" + c[0] + "</th>"; }).join("") + "</tr></thead><tbody>" + all.map(function (h) {
      var m = met(h), s = subjectOf(h);
      return "<tr" + (h.end ? ' class="done"' : "") + ">" + cols.map(function (c) { return c[2](h, m, s); }).join("") + "</tr>";
    }).join("") + "</tbody>";
  }

  // ---------- 보내기 ----------
  function send(req) {
    req.v = 1; req.id = "r" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
    var bad = C.check(board, req, today());
    if (bad.length) return bad;
    var url = C.issueUrl(board, req), s = C.summary(board, req);
    ST.pending.push({ req: req, at: new Date().toISOString(), url: url, head: s.head }); save();
    if (!PREVIEW) window.open(url, "_blank", "noopener");
    merge(); renderAll(); watch();
    $("notes").scrollIntoView({ block: "center", behavior: "smooth" });
    return [];
  }
  // 대기 중인 입력이 있으면 30초마다 새 자료가 올라왔는지 보고, 올라왔으면 화면을 바꾼다
  var timer = null, tries = 0;
  function watch() {
    if (PREVIEW || timer || !ST.pending.length) return;
    tries = 0;
    timer = setInterval(function () {
      if (!ST.pending.length || ++tries > 40) { clearInterval(timer); timer = null; return; }
      if (document.hidden) return;
      var was = B.generated, el = document.createElement("script");
      el.src = "board-data.js?t=" + Date.now();
      el.onload = function () { el.remove(); if (window.BC_BOARD && window.BC_BOARD.generated !== was) { useData(); renderStamp(); renderAll(); if (!panelOpen) { F = fresh(); drawForm(); } } };
      el.onerror = function () { el.remove(); };
      document.head.appendChild(el);
    }, 30000);
  }

  // ---------- 종목 차트 창 ----------
  var chart = null, dc = $("dlg-chart"), ds = $("dlg-subject"), back = null;
  var X = '<button type="button" class="x" data-close aria-label="닫기"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 4l10 10M14 4L4 14"></path></svg></button>';
  function loadPrices(t, done) {
    window.BC_PRICES = window.BC_PRICES || {};
    if (window.BC_PRICES[t]) return done(window.BC_PRICES[t]);
    var el = document.createElement("script");
    el.src = "prices/" + encodeURIComponent(t) + ".js?v=" + encodeURIComponent(B.generated || "");
    el.onload = function () { el.remove(); done(window.BC_PRICES[t] || null); };
    el.onerror = function () { el.remove(); done(null); };
    document.head.appendChild(el);
  }
  function openChart(id) {
    var h = C.byId(board.holdings, id); if (!h) return;
    var m = met(h), s = subjectOf(h), nm = nameOf(h.ticker), wait = !!mark[h.id];
    var fact = function (k, v, c, sm) { return "<div><dt>" + k + '</dt><dd class="' + (c || "") + '">' + v + (sm ? " <small>" + sm + "</small>" : "") + "</dd></div>"; };
    var seg = function (attr, list, on) { return list.map(function (x) { return '<button type="button" class="btn sm" ' + attr + '="' + x[0] + '" aria-pressed="' + (x[0] === on) + '">' + x[1] + "</button>"; }).join(""); };
    dc.innerHTML = '<div class="dh"><div><h2 id="c-title">' + esc(C.short(h.ticker)) + (nm ? " <small>" + esc(nm) + "</small>" : "") + "</h2><p>" + (s ? esc(s.kind + " " + s.name) + ": " + esc(where(s)) : "") + (h.end ? " (" + md(h.end) + "에 뺌)" : "") + "</p></div>" + X + "</div>" +
      '<dl class="facts" style="margin:0">' + fact("설정일부터", pct(m.ret, 2), tone(m.ret, 2)) + fact("설정일 종가", m.base ? money(m.base.c) : "대기 중", "", m.base ? md(m.base.d) + (m.base.d !== h.date ? " (" + md(h.date) + " 휴장)" : "") : md(h.date) + " 설정") + (m.end ? fact("뺀 날 종가", money(m.end.c), "", md(m.end.d)) : fact("최근 종가", m.last ? money(m.last.c) : "—", "", m.last ? md(m.last.d) : "") + fact("전일 대비", pct(m.day, 2), tone(m.day, 2))) + fact("같은 기간 S&amp;P500", pct(m.bench, 2), tone(m.bench, 2)) + "</dl>" +
      '<div class="bar"><div class="seg" role="group" aria-label="보는 기간">' + seg("data-range", [["set", "설정일부터"], ["3m", "3개월"], ["6m", "6개월"], ["1y", "1년"], ["all", "전체"]], "") + '</div><div class="seg" role="group" aria-label="차트 모양">' + seg("data-mode", [["candle", "봉"], ["line", "선"]], ST.mode) + "</div></div>" +
      '<p id="cread"></p><div id="cchart"><p class="muted" style="padding:60px 16px;text-align:center">차트를 불러오는 중입니다.</p></div><p class="hint" id="chint"></p>' +
      '<div class="acts">' + (wait ? '<p class="tagw">반영 대기 중이라 아직 바꿀 수 없습니다.</p>' : h.end ? '<button type="button" class="btn sm" data-ask="past">기록 지우기</button>' : '<div class="seg" role="group" aria-label="비중 바꾸기"><span>비중</span>' + seg("data-weight", C.WEIGHTS.map(function (w, i) { return [String(i + 1), w]; }), String(h.weight)) + '</div><button type="button" class="btn sm" data-ask="hold">맵에서 빼기</button>') +
      '<a class="btn sm end" href="https://www.tradingview.com/chart/?symbol=' + encodeURIComponent(C.isCoin(h.ticker) ? "CRYPTO:" + C.short(h.ticker) + "USD" : h.ticker.replace("-", ".")) + '" target="_blank" rel="noopener">트레이딩뷰에서 보기</a></div>';
    dc.dataset.id = id; show(dc, '[data-hold="' + id + '"]');
    loadPrices(h.ticker, function (p) {
      if (!dc.open || dc.dataset.id !== id) return;
      if (!p || !(p.d || []).length) { $("cchart").innerHTML = '<p class="muted" style="padding:48px 16px;text-align:center">' + (m.status === "missing" ? "이 티커의 가격을 찾지 못했습니다. 철자가 맞는지 확인해 주세요." : "차트 자료가 아직 없습니다. 다음 갱신 때 들어옵니다.") + "</p>"; return; }
      chart = window.BCStockChart($("cchart"), { ticker: C.short(h.ticker), daily: p.d, weekly: p.w || [], entry: m.base || null, end: m.end || null, money: money, sample: !!B.sample, mode: ST.mode, readout: $("cread"),
        onRange: function (key, res) {
          Array.prototype.forEach.call(dc.querySelectorAll("[data-range]"), function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-range") === key)); });
          $("chint").textContent = (res === "d" ? "일봉" : "주봉") + "입니다. 끌면 이동, 휠로 확대·축소, 두 번 누르면 전체 보기." + (m.base ? " 빨간 화살표가 설정일 종가 자리입니다." : " 설정일 종가가 정해지면 빨간 화살표가 나타납니다.");
        } });
      // 처음에는 화살표가 그날 봉을 가리키도록 일봉으로 보이는 기간을 고른다
      var day = function (a) { var s = String(a); return Date.parse(s.slice(0, 4) + "-" + s.slice(4, 6) + "-" + s.slice(6, 8)); }, end = day(p.d[p.d.length - 1][0]);
      var old = m.base ? (end - Date.parse(m.base.d)) / 86400000 : 0, has = (end - day(p.d[0][0])) / 86400000;
      chart.setRange(old > 165 || (old > 80 && has < 174) ? "set" : has < 174 ? "3m" : "6m");
    });
  }

  // ---------- 사이클 항목 창: 판독지와 지난 기록 ----------
  function openSubject(id) {
    var s = C.byId(board.subjects, id); if (!s) return;
    var c = C.current(s), g = C.sheet(s.kind, s.type), hs = live(board.holdings).filter(function (h) { return h.subject === id; }), wait = !!mark[id];
    ds.innerHTML = '<div class="dh"><div><h2 id="s-title">' + esc(s.name) + " <small>" + s.kind + (s.type ? ", " + s.type : "") + "</small></h2><p>" + esc(where(s)) + " (" + md(c.date) + " 검증)</p></div>" + X + "</div>" +
      (s.kind === "코인" ? '<div class="today">' + todayBlock() + "</div>" : "") +
      '<div class="sheet"><h3>판독지</h3><div class="scroll-x" style="padding:0"><table><thead><tr><th scope="col">위치</th>' + g.questions.map(function (q) { return '<th scope="col">' + q + "</th>"; }).join("") + "</tr></thead><tbody>" + C.CYCLES[s.kind].stages.map(function (x) { return "<tr" + (x === c.stage ? ' class="now"' : "") + "><td>" + x + (x === c.stage ? " (지금)" : "") + "</td>" + g.guide[x].map(function (t) { return "<td>" + t + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>" + (g.note ? '<p class="h">' + g.note + "</p>" : "") + "</div>" +
      (hs.length ? '<div class="hist"><h3>연결된 ETF·종목</h3><div class="seg" style="padding:4px 0 8px">' + hs.map(function (h) { var m = met(h); return '<button type="button" class="btn sm" data-hold="' + esc(h.id) + '">' + esc(C.short(h.ticker)) + ' <span class="mono' + tone(m.ret) + '">' + (none(m.ret) ? "" : pct(m.ret)) + "</span></button>"; }).join("") + "</div></div>" : "") +
      '<div class="hist"><h3>지난 기록</h3><ol>' + s.history.slice().reverse().map(function (r, i, a) { var b = a[i + 1]; return '<li><span class="mono">' + r.date + "</span><div><strong>" + r.stage + "</strong>, " + C.dirLabel(s.kind, r.stage, r.dir) + (b ? '<span class="muted"> ' + (b.stage !== r.stage ? "(" + b.stage + "에서 바뀜)" : b.dir !== r.dir ? "(위치는 그대로, 방향이 바뀜)" : "(그대로)") + "</span>" : "") + (r.memo ? "<p>" + esc(r.memo) + "</p>" : "") + "</div></li>"; }).join("") + "</ol></div>" +
      '<div class="acts">' + (wait ? '<p class="tagw">반영 대기 중이라 아직 바꿀 수 없습니다.</p>' : '<button type="button" class="btn sm main" data-again>위치 다시 정하기</button><button type="button" class="btn sm" data-ask="subject">현황판에서 빼기</button>') + "</div>";
    ds.dataset.id = id; show(ds, '[data-subject="' + id + '"]');
  }
  function show(d, sel) {
    hideTip(); if (d === dc && ds.open) ds.close(); if (d === ds && dc.open) dc.close();
    back = sel; d.scrollTop = 0; d.showModal(); d.querySelector("[data-close]").focus({ preventScroll: true }); document.body.style.overflow = "hidden";
  }
  [dc, ds].forEach(function (d) {
    d.addEventListener("close", function () {
      if (d === dc && chart) { chart.destroy(); chart = null; }
      if (!dc.open && !ds.open) { document.body.style.overflow = ""; var el = back && document.querySelector(back.replace(/([.:])/g, "\\$1")); if (el) el.focus({ preventScroll: true }); }
    });
    d.addEventListener("click", function (ev) {
      var t = ev.target, b = t.closest("button"), id = d.dataset.id, kind = d === dc ? "hold" : "subject";
      if (t === d || (b && b.hasAttribute("data-close"))) return d.close();
      if (!b) return;
      if (b.hasAttribute("data-hold")) return openChart(b.getAttribute("data-hold"));
      if (b.hasAttribute("data-range") && chart) return chart.setRange(b.getAttribute("data-range"));
      if (b.hasAttribute("data-mode") && chart) {
        ST.mode = b.getAttribute("data-mode"); save(); chart.setMode(ST.mode);
        return Array.prototype.forEach.call(d.querySelectorAll("[data-mode]"), function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      }
      if (b.hasAttribute("data-weight")) { var w = Number(b.getAttribute("data-weight")); if (w === C.byId(board.holdings, id).weight) return; d.close(); return send({ op: "weight", holding: id, weight: w, date: today() }); }
      if (b.hasAttribute("data-again")) { d.close(); return openForm(id); }
      if (b.hasAttribute("data-ask")) {
        var old = d.querySelector(".ask"); if (old) return old.remove();
        if (b.getAttribute("data-ask") === "past") b.insertAdjacentHTML("afterend", '<div class="ask"><p>목록에서 이 기록과 수익률이 사라집니다.</p><button type="button" class="btn sm main" data-do="remove">완전히 지우기</button></div>');
        else b.insertAdjacentHTML("afterend", '<div class="ask"><p>' + (kind === "hold" ? "빼면 주식맵에서 사라지고, 목록에 뺀 날 종가와 수익률이 남습니다." : "빼면 연결된 ETF·종목도 함께 빠지고, 수익률 기록은 목록에 남습니다.") + ' 잘못 넣은 것이면 지울 수 있습니다.</p><button type="button" class="btn sm main" data-do="end">기록 남기고 빼기</button><button type="button" class="btn sm" data-do="remove">완전히 지우기</button></div>');
        return d.querySelector("[data-do]").focus();
      }
      if (b.hasAttribute("data-do")) {
        var rm = b.getAttribute("data-do") === "remove"; d.close();
        return send(kind === "hold" ? { op: rm ? "remove" : "end", holding: id, date: today() } : { op: rm ? "remove-subject" : "end-subject", subject: { id: id }, date: today() });
      }
    });
  });

  // ---------- 추가 창 ----------
  var F;
  var fresh = function () { return { kind: C.KINDS[0], subject: "", name: "", type: null, stage: null, dir: "stay", rows: [{ t: "", w: 3 }], date: today(), memo: "" }; };
  var segOf = function (id, list, on) { $(id).innerHTML = list.map(function (x) { return '<button type="button" class="btn" data-v="' + esc(x[0]) + '" aria-pressed="' + (x[0] === on) + '">' + esc(x[1]) + "</button>"; }).join(""); };
  var clearErr = function () { Array.prototype.forEach.call(document.querySelectorAll("#form .err"), function (e) { e.textContent = ""; }); };
  function openForm(id) {
    F = fresh();
    var s = id ? C.byId(board.subjects, id) : null;
    if (s) { F.kind = s.kind; F.subject = s.id; F.stage = null; }
    drawForm(); setPanel(true, true);
  }
  function drawForm() {
    clearErr();
    $("f-name").value = F.name; $("f-date").value = F.date; $("f-date").max = today(); $("f-memo").value = F.memo;
    drawTop(); drawRows();
  }
  function drawTop() {
    var cy = C.CYCLES[F.kind], ss = live(board.subjects).filter(function (s) { return s.kind === F.kind && !mark[s.id]; }), s = F.subject ? C.byId(board.subjects, F.subject) : null;
    if (F.subject && !s) F.subject = "";
    segOf("f-kind", C.KINDS.map(function (k) { return [k, k]; }), F.kind);
    $("f-subject-lab").textContent = "어떤 " + F.kind + "인가요";
    // 코인 사이클은 비트코인으로 판정하기로 했으므로, 처음 넣을 때 이름을 미리 적어 둔다
    var coin = F.kind === "코인";
    if (coin && !F.name && !ss.length) { F.name = cy.eg; F.auto = true; } else if (!coin && F.auto) { F.name = ""; F.auto = false; }
    if ($("f-name").value !== F.name) $("f-name").value = F.name;
    $("f-today").hidden = !coin; $("f-today").innerHTML = coin ? todayBlock() : "";
    $("f-rows-h").textContent = (coin ? "코인과 미국 상장 ETF·주식" : "미국 상장 ETF와 주식, 코인") + "을 넣을 수 있습니다. 이름이나 티커를 치면 찾아 줍니다. 종가는 자동으로 들어옵니다.";
    $("f-date-h").textContent = "이날의 종가가 수익률의 기준이 됩니다. 미국 종목은 한국 시각으로 다음 날 오전부터 들어오고, 코인은 다음 날 오전 9시 가격이 그날 종가입니다.";
    $("f-subject").innerHTML = '<option value="">새로 추가</option>' + ss.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === F.subject ? " selected" : "") + ">" + esc(x.name) + " (지금 " + C.current(x).stage + ")</option>"; }).join("");
    $("f-subject").hidden = !ss.length;
    $("f-new").hidden = !!s; $("f-name").placeholder = "예: " + cy.eg;
    if (cy.types && !F.type) F.type = Object.keys(cy.types)[0];
    var type = s ? s.type : cy.types ? F.type : null;
    $("f-type-wrap").hidden = !cy.types || !!s;
    if (cy.types && !s) { segOf("f-type", Object.keys(cy.types).map(function (k) { return [k, k]; }), F.type); $("f-type-h").textContent = cy.types[F.type].eg; }
    // 판독지: 고른 기술·산업·코인에 맞는 단계와 기준
    var g = C.sheet(F.kind, type), cur = s ? C.current(s) : null;
    if (s && F.stage === null) F.stage = "keep";
    if (!s && F.stage === "keep") F.stage = null;
    $("f-stage").innerHTML = (s ? '<label class="keep"><input type="radio" name="stage" value="keep"' + (F.stage === "keep" ? " checked" : "") + "><span><b>지금 위치 그대로</b><br><span class=\"muted\" style=\"font-size:13px\">" + esc(where(s)) + "</span></span></label>" : "") +
      cy.stages.map(function (x) { return '<label><input type="radio" name="stage" value="' + x + '"' + (F.stage === x ? " checked" : "") + "><b>" + x + "</b><ul>" + g.guide[x].map(function (t, i) { return "<li><span>" + (g.short || g.questions)[i] + "</span> " + t + "</li>"; }).join("") + "</ul></label>"; }).join("");
    drawDir();
  }
  function drawDir() {
    var on = F.stage && F.stage !== "keep"; $("f-dir-wrap").hidden = !on; if (!on) return;
    var n = C.nextStage(F.kind, F.stage); if (!n && F.dir === "next") F.dir = "stay";
    segOf("f-dir", [["stay", "유지"]].concat(n ? [["next", C.toward(n) + " 넘어가는 중"]] : [], [["split", "판단이 갈림"]]), F.dir);
  }
  function drawRows() {
    $("f-rows").innerHTML = F.rows.map(function (r, i) {
      return '<div class="row" data-i="' + i + '"><input type="text" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="sug-' + i + '" aria-label="ETF·종목 ' + (i + 1) + '" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="14" placeholder="' + (F.kind === "코인" ? "예: 비트코인, ETH" : "예: SOXX, 엔비디아") + '" value="' + esc(r.t) + '"><button type="button" class="x" data-del aria-label="이 줄 지우기"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 4l10 10M14 4L4 14"></path></svg></button>' +
        '<p class="nmk"></p><div class="w" role="group" aria-label="비중"><span>비중</span>' + C.WEIGHTS.map(function (w, k) { return '<button type="button" class="btn" data-w="' + (k + 1) + '" aria-pressed="' + (r.w === k + 1) + '">' + w + "</button>"; }).join("") + '</div><ul class="sug" role="listbox" id="sug-' + i + '" hidden></ul></div>';
    }).join("");
    Array.prototype.forEach.call($("f-rows").children, function (el) { hintRow(el); });
    $("f-more").hidden = F.rows.length >= 12;
  }
  // 미국 상장 종목 전체 목록은 추가 창을 처음 열 때 불러온다
  var dir = "";   // "" 아직, wait 불러오는 중, ok, fail
  function loadTickers() {
    if (dir === "wait" || dir === "ok") return;
    dir = "wait";
    var el = document.createElement("script"), end = function (r) {
      el.remove(); dir = r; if (r === "ok") TK.load(window.BC_US_TICKERS);
      Array.prototype.forEach.call($("f-rows").children, function (row) { hintRow(row); var i = row.querySelector("input"); if (i === document.activeElement && i.value) suggest(row, true); });
    };
    el.src = "us-tickers.js"; el.onload = function () { end(window.BC_US_TICKERS ? "ok" : "fail"); }; el.onerror = function () { end("fail"); };
    document.head.appendChild(el);
  }
  // 코인을 발표할 때는 BTC 처럼 기호만 쳐도 코인으로 본다. 미국 종목에도 같은 티커가 있기 때문이다.
  function tickerOf(raw) { var t = C.ticker(raw); return F.kind === "코인" && TK.get(t + "-USD") ? t + "-USD" : t; }
  function hintRow(el) {
    var raw = F.rows[Number(el.dataset.i)].t.trim(), t = tickerOf(raw), k = TK.get(t), no = F.kind === "코인" || C.isCoin(t) ? TK.noCoin(raw) : null, out = "";
    if (!t) out = "";
    else if (no) out = no + ": 종가 자료가 없어 아직 넣을 수 없는 코인입니다.";
    else if (k) out = k.n + " (" + k.k + ")";
    else if (C.isCoin(t)) out = "목록에 없는 코인입니다. 종가 자료가 없을 수 있습니다.";
    else if (C.isKorean(t)) out = "한국 종목은 아직 종가를 자동으로 받지 못합니다.";
    else if (dir === "wait") out = "";
    else if (byName(raw)) out = C.short(byName(raw).t) + " (" + byName(raw).k + ")";
    else if (TK.find(raw, 1).length) out = "아래에서 골라 주세요.";
    else if (C.isTicker(t)) out = dir === "ok" ? "미국 상장 목록에 없는 티커입니다. 철자를 확인해 주세요. 막 상장한 종목이면 그대로 넣어도 됩니다." : "철자가 맞으면 그대로 넣어도 됩니다.";
    else out = "맞는 종목을 찾지 못했습니다. 영문 이름이나 티커로 쳐 보세요.";
    el.querySelector(".nmk").textContent = out;
  }
  // 목록에서 고르지 않고 이름만 정확히 친 경우
  function byName(text) { var s = String(text).trim().toLowerCase(), a = s ? TK.find(s, 1, F.kind)[0] : null; return a && (a.n.toLowerCase() === s || String(a.e || "").toLowerCase() === s) ? a : null; }
  function suggest(el, open) {
    var ul = el.querySelector(".sug"), inp = el.querySelector("input"), list = open ? TK.find(inp.value, 7, F.kind) : [];
    if (list.length === 1 && list[0].t === tickerOf(inp.value)) list = [];
    ul.hidden = !list.length; inp.setAttribute("aria-expanded", String(!!list.length)); inp.removeAttribute("aria-activedescendant");
    ul.innerHTML = list.map(function (x, i) { return '<li role="option" id="' + ul.id + "-" + i + '" aria-selected="false" data-t="' + x.t + '"><b>' + C.short(x.t) + "</b><span>" + esc(x.n) + "</span><em>" + x.k + "</em></li>"; }).join("");
  }
  function pick(el, t) { F.rows[Number(el.dataset.i)].t = t; el.querySelector("input").value = t; suggest(el, false); hintRow(el); $("e-holdings").textContent = ""; }

  $("f-kind").addEventListener("click", function (ev) { var b = ev.target.closest("[data-v]"); if (!b || b.dataset.v === F.kind) return; F.kind = b.dataset.v; F.subject = ""; F.stage = null; F.dir = "stay"; clearErr(); drawTop(); drawRows(); document.querySelector('#f-kind [data-v="' + F.kind + '"]').focus(); });
  $("f-subject").addEventListener("change", function () { F.subject = this.value; F.stage = null; F.dir = "stay"; clearErr(); drawTop(); });
  $("f-type").addEventListener("click", function (ev) { var b = ev.target.closest("[data-v]"); if (!b) return; F.type = b.dataset.v; drawTop(); document.querySelector('#f-type [data-v="' + F.type + '"]').focus(); });
  $("f-stage").addEventListener("change", function (ev) { F.stage = ev.target.value; F.dir = "stay"; $("e-stage").textContent = ""; drawDir(); });
  $("f-dir").addEventListener("click", function (ev) { var b = ev.target.closest("[data-v]"); if (!b) return; F.dir = b.dataset.v; drawDir(); document.querySelector('#f-dir [data-v="' + F.dir + '"]').focus(); });
  $("f-name").addEventListener("input", function () { F.name = this.value; F.auto = false; $("e-name").textContent = ""; });
  $("f-date").addEventListener("input", function () { F.date = this.value; $("e-date").textContent = ""; });
  $("f-memo").addEventListener("input", function () { F.memo = this.value; });
  $("f-more").addEventListener("click", function () { F.rows.push({ t: "", w: 3 }); drawRows(); $("f-rows").lastElementChild.querySelector("input").focus(); });
  $("f-rows").addEventListener("input", function (ev) { var el = ev.target.closest(".row"); if (!el) return; F.rows[Number(el.dataset.i)].t = ev.target.value; $("e-holdings").textContent = ""; suggest(el, true); hintRow(el); });
  $("f-rows").addEventListener("focusout", function (ev) { var el = ev.target.closest(".row"); if (el && ev.target.matches("input")) setTimeout(function () { if (el.isConnected) suggest(el, false); }, 160); });
  $("f-rows").addEventListener("pointerdown", function (ev) { var li = ev.target.closest(".sug li"); if (li) { ev.preventDefault(); pick(li.closest(".row"), li.dataset.t); } });
  $("f-rows").addEventListener("click", function (ev) {
    var el = ev.target.closest(".row"), b = ev.target.closest("button"); if (!el || !b) return; var i = Number(el.dataset.i);
    if (b.hasAttribute("data-w")) { F.rows[i].w = Number(b.dataset.w); Array.prototype.forEach.call(el.querySelectorAll("[data-w]"), function (x) { x.setAttribute("aria-pressed", String(x === b)); }); }
    else if (b.hasAttribute("data-del")) { F.rows.splice(i, 1); if (!F.rows.length) F.rows.push({ t: "", w: 3 }); drawRows(); $("f-more").focus(); }
  });
  $("f-rows").addEventListener("keydown", function (ev) {
    var el = ev.target.closest(".row"); if (!el || !ev.target.matches("input")) return;
    var li = el.querySelectorAll(".sug li"), on = el.querySelector('.sug li[aria-selected="true"]'), k = Array.prototype.indexOf.call(li, on);
    if ((ev.key === "ArrowDown" || ev.key === "ArrowUp") && li.length) { ev.preventDefault(); k = (k + (ev.key === "ArrowDown" ? 1 : -1) + li.length) % li.length; if (on) on.setAttribute("aria-selected", "false"); li[k].setAttribute("aria-selected", "true"); ev.target.setAttribute("aria-activedescendant", li[k].id); }
    else if (ev.key === "Enter") { ev.preventDefault(); if (on) pick(el, on.dataset.t); else if (li.length && !TK.get(tickerOf(ev.target.value))) pick(el, li[0].dataset.t); else suggest(el, false); }
    else if (ev.key === "Escape" && li.length) { ev.stopPropagation(); suggest(el, false); }
  });
  $("form").addEventListener("submit", function (ev) {
    ev.preventDefault(); clearErr();
    F.rows.forEach(function (r) { var t = tickerOf(r.t), k = TK.get(t) ? null : byName(r.t); if (k) r.t = k.t; else if (C.isCoin(t)) r.t = t; });
    var no = F.rows.map(function (r) { return F.kind === "코인" || C.isCoin(C.ticker(r.t)) ? TK.noCoin(r.t) : null; }).filter(Boolean);
    if (no.length) { $("e-holdings").textContent = no.join(", ") + ": 종가 자료가 없어 아직 넣을 수 없는 코인입니다."; $("f-rows").scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    var rows = F.rows.filter(function (r) { return r.t.trim(); }), req = { op: "add", date: F.date, subject: F.subject ? { id: F.subject } : { kind: F.kind, type: C.CYCLES[F.kind].types ? F.type : null, name: C.clean(F.name, 24) } };
    if (F.stage && F.stage !== "keep") req.position = { stage: F.stage, dir: F.dir };
    if (rows.length) req.holdings = rows.map(function (r) { return { ticker: C.ticker(r.t), weight: r.w }; });
    if (C.clean(F.memo, 200)) req.memo = C.clean(F.memo, 200);
    var bad = send(req);
    if (!bad.length) { F = fresh(); drawForm(); setPanel(false, false); return; }
    bad.forEach(function (x) { var e = $("e-" + (x[0] === "kind" ? "op" : x[0])) || $("e-op"); e.textContent = (e.textContent ? e.textContent + " " : "") + x[1]; });
    var first = { name: "f-name", date: "f-date", stage: "f-stage", dir: "f-dir", holdings: "f-rows", type: "f-type" }[bad[0][0]], box = first && $(first);
    if (box) { var tgt = box.matches("input") ? box : box.querySelector("input, button"); if (tgt) tgt.focus(); box.scrollIntoView({ block: "center", behavior: "smooth" }); }
  });

  // 오른쪽에서 밀려 나온다. 좁은 화면에서는 뒤를 어둡게 덮는다
  var narrow = window.matchMedia("(max-width: 980px)"), panelOpen = false;
  function setPanel(open, focus) {
    panelOpen = open; document.body.classList.toggle("panel-closed", !open); if (open) loadTickers();
    Array.prototype.forEach.call(document.querySelectorAll('[data-panel="open"][aria-expanded]'), function (b) { b.setAttribute("aria-expanded", String(open)); });
    if (open) $("panel").scrollTop = 0;
    if (focus) setTimeout(function () { var el = open ? document.querySelector("#f-kind button[aria-pressed=true]") : narrow.matches ? $("btn-panel-fab") : $("btn-panel"); if (el) el.focus({ preventScroll: true }); }, 60);
  }

  // ---------- 누르기 ----------
  document.addEventListener("click", function (ev) {
    if (ev.target.closest("dialog")) return;
    var b = ev.target.closest("button"); if (!b) return;
    if (b.dataset.panel) return b.dataset.panel === "open" ? (F.subject || F.name ? setPanel(true, true) : openForm(null)) : setPanel(false, true);
    if (b.dataset.hold) return openChart(b.dataset.hold);
    if (b.dataset.subject) return openSubject(b.dataset.subject);
    if (b.dataset.color) { ST.color = b.dataset.color; save(); return renderMap(); }
    if (b.hasAttribute("data-undo")) { ST.pending.splice(Number(b.dataset.undo), 1); save(); merge(); return renderAll(); }
    if (b.hasAttribute("data-seen")) { ST.results.splice(Number(b.dataset.seen), 1); save(); return renderNotes(); }
  });
  $("backdrop").addEventListener("click", function () { setPanel(false, true); });
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && panelOpen && !dc.open && !ds.open) setPanel(false, true); });

  // 왼쪽 메뉴 아래 작은 칸: 비트코인이 시장 전체 평균 매입가의 몇 배인가. 막대는 0.5배에서 4배까지, 한 눈금이 두 배다
  function renderMini() {
    var n = B.coin, box = $("mini"); box.hidden = !(n && n.mvrv); if (box.hidden) return;
    var at = Math.max(2, Math.min(98, Math.log2(n.mvrv / 0.5) / 3 * 100));
    box.innerHTML = "<h3>비트코인 MVRV</h3><b>" + n.mvrv.toFixed(2) + "배</b><span>평균 매입가 " + (n.mvrv < 1 ? "아래" : "위") + '</span><div class="gauge" style="--cut:33.3%" aria-hidden="true"><i style="left:' + at.toFixed(1) + '%"></i><em style="left:33.3%">본전</em><em class="end" style="left:100%">4배</em></div>';
  }

  function renderAll() { renderNotes(); renderTiles(); renderMini(); renderStatus(); renderMap(); renderTable(); }
  var stamp = function (s) { var d = new Date(s); return isNaN(d) ? "" : isoOf(d) + " " + p2(d.getHours()) + ":" + p2(d.getMinutes()); };
  function renderStamp() {
    var a = B.prices && B.prices.asof;
    $("asof").textContent = (a ? "가격 " + a + " 종가 · " : "") + (B.generated ? "자료 생성 " + stamp(B.generated) : "");
    $("gen").textContent = "가격은 깃허브가 하루 세 번 새로 받습니다. 미국 장이 끝난 뒤의 종가만 쓰고, 장중 가격은 쓰지 않습니다. 코인은 쉬는 날이 없어 한국 시각 오전 9시에 하루를 끊습니다. 출처: Alpha Vantage.";
  }
  useData(); F = fresh(); drawForm(); renderStamp(); renderAll(); watch();
  if (window.ResizeObserver) { var lastW = 0; new ResizeObserver(function () { var w = $("map").clientWidth; if (Math.abs(w - lastW) > 1) { lastW = w; renderMap(); if (tight() !== wasTight) renderTable(); } }).observe($("map")); } else window.addEventListener("resize", renderMap);
})();
