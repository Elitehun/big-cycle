// BIG CYCLE 대시보드 규칙: 화면(브라우저)과 깃허브 자동 실행(Node)이 같은 규칙을 쓰도록 한 파일에 둔다.
//  1) 판독지: 기술·산업·코인의 단계 이름과 단계별 판독 기준
//  2) 입력 규칙: 화면에서 보낸 입력을 검사하고 장부(data/manual/board.json)에 반영하는 방법
(function (root) {
  "use strict";
  var C = {};
  C.REPO = "Elitehun/big-cycle";
  C.TITLE = "[대시보드]";
  C.BENCH = "SPY";                 // 같은 기간 S&P500 비교에 쓰는 ETF
  C.MAX_BACK_DAYS = 130;           // 종가를 받을 수 있는 설정일 범위(최근 100거래일 안)

  // ---------- 판독지 ----------
  // 코인 판독지의 숫자 경계. 여기를 고치면 판독지 문장과 "오늘 자료" 판정이 함께 바뀐다.
  // 2013년 이후 네 번의 사이클을 보고 그은 초안이다. 모임 투표로 고친다.
  var K = C.COIN = {
    floor: 1, hold: 30,                 // MVRV 1배 아래면 침체. 1배 위에서 30일을 채워야 벗어난 것으로 본다
    calm: 1.5, hot: 2.2, near: 0.8, off: 0.7,   // 1.5배까지 회복, 2.2배 위이고 이번 최고치의 80% 이상이면 과열, 70% 아래로 내려오면 하강
    clock: [365, 550, 780, 960],        // 반감기 뒤 날수: 호황, 과열, 하강, 침체가 끝나는 날. 그 뒤로 다음 반감기까지 회복
    surge: 0.1, slow: 1 / 3             // 실현 시총이 석 달에 10% 넘게 늘었는데 최근 한 달이 그 3분의 1에 못 미치면 과열
  };
  // curve: 단계 한가운데의 높이(0~1). 네모칸의 작은 곡선을 그릴 때 쓴다.
  C.CYCLES = {
    "기술": {
      stages: ["태동", "열광", "붕괴", "보급", "성숙"], loop: false, curve: [0.12, 0.95, 0.25, 0.62, 0.78], eg: "AI 칩, AI 모델",
      sheet: {
        questions: ["누가 돈을 버는가", "누구 돈으로 투자하나", "어디까지 증명됐나"],
        guide: {
          "태동": ["아무도 못 범", "벤처, 연구비", "아이디어, 제품"],
          "열광": ["장비와 인프라를 파는 쪽", "자체 현금에서 빚과 증자로 넘어감", "매출 기대가 앞서감"],
          "붕괴": ["파는 쪽 이익이 꺾임", "조달이 막힘", "기대와 실제 매출의 차이가 드러남"],
          "보급": ["기술을 쓰는 쪽", "영업으로 번 현금", "매출"],
          "성숙": ["모두 평범한 수익", "배당, 자사주", "이익"]
        }
      }
    },
    "산업": {
      stages: ["회복", "호황", "과열", "하강", "침체"], loop: true, curve: [0.38, 0.72, 0.95, 0.5, 0.1], eg: "메모리, 전력기기",
      types: {
        "증설형": {
          eg: "메모리, 전력기기, 데이터센터처럼 공장과 설비를 늘리는 산업",
          questions: ["제품 가격", "마진 (과거 범위 대비)", "증설"],
          guide: {
            "회복": ["바닥에서 반등", "하단", "거의 없음"],
            "호황": ["상승 가속", "중간에서 상단으로", "시작"],
            "과열": ["오르지만 상승률 둔화", "사상 최고권", "발표가 쏟아짐, 빚으로 증설"],
            "하강": ["하락", "빠르게 축소", "취소와 연기"],
            "침체": ["원가 근처", "적자권", "감산, 퇴출"]
          }
        },
        "성장형": {
          eg: "모델 회사, 소프트웨어, AI 활용 기업처럼 매출이 빨리 크는 산업",
          questions: ["매출 성장률", "팔아서 남는가", "누구 돈으로 크는가"],
          guide: {
            "회복": ["다시 가속", "흑자 또는 흑자 전환", "영업으로 번 현금"],
            "호황": ["가속", "적자지만 개선 중", "투자 유치, 몸값 상승"],
            "과열": ["여전히 높지만 둔화 시작", "컴퓨팅 비용이 매출보다 빨리 늘어남", "약정과 빚이 매출을 크게 앞섬"],
            "하강": ["뚜렷한 둔화", "가격 인하 경쟁으로 악화", "조달이 막히거나 몸값 하락"],
            "침체": ["정체 또는 감소", "적자 지속", "퇴출, 합병, 감원"]
          }
        }
      }
    },
    "코인": {
      stages: ["회복", "호황", "과열", "하강", "침체"], loop: true, curve: [0.38, 0.72, 0.95, 0.5, 0.1], eg: "비트코인",
      sheet: {
        questions: ["평균 매입가의 몇 배 (MVRV)", "반감기 뒤 며칠째", "돈이 들어오나 (실현 시총, ETF)"], short: ["MVRV", "반감기 뒤", "실현 시총"],   // short: 추가 창처럼 좁은 곳에 쓰는 이름
        note: "돈의 단계는 실현 시총(모든 코인을 마지막으로 거래된 가격으로 더한 금액)으로 정하고, 미국 ETF 자금이 같은 쪽인지 함께 봅니다. 둘이 다르면 모임에서 토의합니다.",
        guide: {
          "회복": [K.floor + "배 위에서 " + K.hold + "일을 채움, 아직 " + K.calm + "배 아래", K.clock[3] + "일부터 다음 반감기까지", "석 달로는 줄었지만 최근 한 달은 늘어남"],
          "호황": [K.calm + "배를 넘어 오르는 중", K.clock[0] + "일까지", "석 달, 한 달 모두 늘어남"],
          "과열": [K.hot + "배 위, 이번 최고치 근처", K.clock[0] + "~" + K.clock[1] + "일", "석 달에 " + Math.round(K.surge * 100) + "% 넘게 늘었지만 최근 한 달은 느려짐"],
          "하강": ["이번 최고치에서 " + Math.round((1 - K.off) * 100) + "% 넘게 내려옴", K.clock[1] + "~" + K.clock[2] + "일", "석 달로는 늘었지만 최근 한 달은 줄어듦"],
          "침체": [K.floor + "배 아래", K.clock[2] + "~" + K.clock[3] + "일", "석 달, 한 달 모두 줄어듦"]
        }
      }
    }
  };
  C.KINDS = Object.keys(C.CYCLES);
  C.WEIGHTS = ["최하", "하", "중", "상", "최상"];   // 비중 1~5
  C.sheet = function (kind, type) {
    var c = C.CYCLES[kind];
    return !c ? null : c.types ? c.types[type] || null : c.sheet;
  };
  C.nextStage = function (kind, stage) {
    var c = C.CYCLES[kind], i = c ? c.stages.indexOf(stage) : -1;
    return i < 0 ? null : i + 1 < c.stages.length ? c.stages[i + 1] : c.loop ? c.stages[0] : null;
  };
  // "과열로", "호황으로": 받침이 없거나 ㄹ 받침이면 "로"
  C.toward = function (word) {
    var k = (word.charCodeAt(word.length - 1) - 0xac00) % 28;
    return word + (k === 0 || k === 8 ? "로" : "으로");
  };
  // "침체를", "하강을"
  C.withJosa = function (word) { return word + ((word.charCodeAt(word.length - 1) - 0xac00) % 28 ? "을" : "를"); };
  C.dirLabel = function (kind, stage, dir) {
    if (dir === "split") return "판단이 갈려 전환 중";
    var n = dir === "next" ? C.nextStage(kind, stage) : null;
    return n ? C.toward(n) + " 넘어가는 중" : "유지";
  };
  // 곡선 위 위치(0~1). 다음 단계로 넘어가는 중이면 칸의 오른쪽 끝 가까이에 찍는다.
  C.posX = function (kind, stage, dir) {
    var c = C.CYCLES[kind];
    return (c.stages.indexOf(stage) + (dir === "next" ? 0.84 : 0.5)) / c.stages.length;
  };
  C.posY = function (kind, u) {
    var h = C.CYCLES[kind].curve, n = h.length, p = u * n - 0.5, i = Math.max(0, Math.min(n - 2, Math.floor(p))), t = Math.max(0, Math.min(1, p - i));
    return h[i] + (h[i + 1] - h[i]) * (1 - Math.cos(Math.PI * t)) / 2;
  };

  // ---------- 코인: 오늘 자료로 본 단계 ----------
  // n: { mvrv, peak(마지막으로 1배 아래였던 뒤의 최고 MVRV), above(1배 위에서 이어진 날수), days(반감기 뒤 날수), rc90·rc30(실현 시총 증감률), etf: { d30, d90 } 또는 없음 }
  // 결과: stages(세 질문이 각각 가리키는 단계), stage(둘 이상이 가리키는 단계, 셋이 갈리면 null), votes, etf("same" 실현 시총과 같은 쪽, "cross" 엇갈림, null 자료 없음)
  C.coinRead = function (n) {
    if (!n || ![n.mvrv, n.peak, n.above, n.days, n.rc90, n.rc30].every(function (v) { return typeof v === "number" && isFinite(v); })) return null;
    var a = n.mvrv < K.floor || n.above < K.hold ? "침체" : n.peak < K.calm ? "회복" : n.mvrv >= K.hot && n.mvrv >= K.near * n.peak ? "과열" : n.mvrv < K.off * n.peak ? "하강" : "호황";
    var b = ["호황", "과열", "하강", "침체"][K.clock.findIndex(function (d) { return n.days < d; })] || "회복";
    var c = n.rc90 < 0 ? (n.rc30 < 0 ? "침체" : "회복") : n.rc30 < 0 ? "하강" : n.rc90 >= K.surge && n.rc30 < n.rc90 * K.slow ? "과열" : "호황";
    var st = [a, b, c], top = a === b || a === c ? a : b === c ? b : null, e = n.etf;
    return { stages: st, stage: top, votes: st.filter(function (x) { return x === top; }).length, etf: e && isFinite(e.d30) ? ((e.d30 >= 0) === (n.rc30 >= 0) ? "same" : "cross") : null };
  };

  // ---------- 장부 읽기 ----------
  C.emptyBoard = function () { return { version: 1, subjects: [], holdings: [], log: [] }; };
  C.current = function (s) { return s && s.history.length ? s.history[s.history.length - 1] : null; };
  // 지금과 단계나 방향이 다른 가장 최근 기록
  C.previous = function (s) {
    var now = C.current(s);
    for (var i = s ? s.history.length - 2 : -1; i >= 0; i--) if (s.history[i].stage !== now.stage || s.history[i].dir !== now.dir) return s.history[i];
    return null;
  };
  C.byId = function (list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; };

  // ---------- 입력 검사 ----------
  C.clean = function (s, max) { return String(s === null || s === undefined ? "" : s).replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim().slice(0, max); };
  C.isDate = function (s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s))) return false;
    var d = new Date(s + "T00:00:00Z");
    return !isNaN(d) && d.toISOString().slice(0, 10) === s;
  };
  C.addDays = function (s, n) { var d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  C.ticker = function (s) { return String(s === null || s === undefined ? "" : s).trim().toUpperCase().replace(/\./g, "-"); };
  C.isTicker = function (s) { return /^[A-Z][A-Z0-9]{0,5}(-[A-Z]{1,2})?$/.test(s); };
  C.isKorean = function (s) { return /^\d[0-9A-Z]{5}$/.test(s); };
  // 코인은 "BTC-USD" 로 적는다. 미국 종목에도 BTC, ETH, XRP 같은 티커가 있어 섞이지 않게 한다.
  C.isCoin = function (s) { return /^[A-Z0-9]{2,10}-USD$/.test(s); };
  C.short = function (s) { return C.isCoin(s) ? s.slice(0, -4) : s; };   // 화면에는 BTC 로 보인다

  var isId = function (s) { return /^r[a-z0-9-]{6,40}$/.test(String(s)); };
  var OPS = { add: 1, weight: 1, end: 1, remove: 1, "end-subject": 1, "remove-subject": 1 };
  // 잘못된 곳을 [칸 이름, 안내 문장] 으로 돌려준다. 비어 있으면 통과.
  C.check = function (board, req, today) {
    var bad = [], add = function (f, t) { bad.push([f, t]); };
    if (!req || typeof req !== "object" || !OPS[req.op]) return [["op", "알 수 없는 입력입니다."]];
    if (!isId(req.id)) add("op", "입력 번호가 올바르지 않습니다.");
    if (!C.isDate(req.date)) add("date", "날짜를 골라 주세요.");
    else if (req.date > C.addDays(today, 1)) add("date", "앞날은 넣을 수 없습니다.");
    var hold = req.op === "weight" || req.op === "end" || req.op === "remove" ? C.byId(board.holdings, req.holding) : null;
    if (req.op === "weight" || req.op === "end" || req.op === "remove") {
      if (!hold) add("op", "이미 없어진 종목입니다.");
      else if (hold.end && req.op !== "remove") add("op", "이미 뺀 종목입니다.");
      if (req.op === "weight" && !(req.weight >= 1 && req.weight <= 5 && req.weight === Math.floor(req.weight))) add("weight", "비중을 골라 주세요.");
      if (hold && req.op === "end" && C.isDate(req.date) && req.date < hold.date) add("date", "설정일보다 앞설 수 없습니다.");
      return bad;
    }
    if (req.op === "end-subject" || req.op === "remove-subject") {
      var gone = C.byId(board.subjects, req.subject && req.subject.id);
      if (!gone) add("op", "이미 없어진 항목입니다."); else if (gone.end && req.op === "end-subject") add("op", "이미 뺀 항목입니다.");
      return bad;
    }

    var sj = req.subject || {}, old = sj.id ? C.byId(board.subjects, sj.id) : null, kind = old ? old.kind : sj.kind;
    if (sj.id && (!old || old.end)) add("name", "현황판에서 빠진 항목입니다. 새로 추가해 주세요.");
    if (!C.CYCLES[kind]) { add("kind", "기술, 산업, 코인 중에서 골라 주세요."); return bad; }
    if (!old) {
      if (!C.clean(sj.name, 24)) add("name", kind + " 이름을 적어 주세요.");
      if (C.CYCLES[kind].types && !C.CYCLES[kind].types[sj.type]) add("type", "증설형과 성장형 중에서 골라 주세요.");
    }
    var p = req.position, list = req.holdings || [];
    if (p) {
      if (C.CYCLES[kind].stages.indexOf(p.stage) < 0) add("stage", "검증된 위치를 골라 주세요.");
      else if (["stay", "next", "split"].indexOf(p.dir) < 0 || (p.dir === "next" && !C.nextStage(kind, p.stage))) add("dir", "방향을 골라 주세요.");
    } else if (!old) add("stage", "검증된 위치를 골라 주세요.");
    else if (!list.length) add("stage", "위치를 고르거나 ETF·종목을 넣어 주세요.");
    if (!Array.isArray(list) || list.length > 12) { add("holdings", "한 번에 12개까지 넣을 수 있습니다."); list = []; }
    var seen = {};
    list.forEach(function (h) {
      var t = C.ticker(h && h.ticker);
      if (!t) return add("holdings", "티커를 적어 주세요.");
      if (C.isKorean(t)) return add("holdings", t + ": 한국 종목은 아직 종가를 자동으로 받지 못합니다. 미국 상장 종목과 코인만 넣을 수 있습니다.");
      if (!C.isTicker(t) && !C.isCoin(t)) return add("holdings", C.clean(t, 14) + ": 티커 모양이 아닙니다. 예: SOXX, NVDA, BTC-USD");
      var nm = C.short(t);
      if (seen[t]) return add("holdings", nm + ": 두 번 적혀 있습니다.");
      seen[t] = 1;
      if (!(h.weight >= 1 && h.weight <= 5 && h.weight === Math.floor(h.weight))) add("holdings", nm + ": 비중을 골라 주세요.");
      if (old && board.holdings.some(function (x) { return x.subject === old.id && x.ticker === t && !x.end; })) add("holdings", nm + ": 이 항목에 이미 있습니다.");
    });
    if (list.length && C.isDate(req.date) && req.date < C.addDays(today, -C.MAX_BACK_DAYS)) add("date", "ETF·종목의 설정일은 최근 4개월 안이어야 종가를 받을 수 있습니다.");
    return bad;
  };

  // ---------- 장부에 반영 ----------
  // 원래 장부는 건드리지 않고 새 장부를 돌려준다. 같은 입력을 두 번 넣어도 한 번만 반영된다.
  C.apply = function (board, req, at, today) {
    var b = JSON.parse(JSON.stringify(board)), notes = [];
    b.log = b.log || [];
    var seen = req && b.log.filter(function (x) { return x.id === req.id; })[0];
    if (seen) return { board: b, ok: seen.ok, repeat: true, notes: seen.notes || [] };
    var bad = C.check(b, req, today);
    if (bad.length) notes = bad.map(function (x) { return x[1]; });
    else if (req.op === "add") {
      var s = req.subject.id ? C.byId(b.subjects, req.subject.id) : null, key = req.id.slice(1);
      if (!s) {
        var kind = req.subject.kind, type = C.CYCLES[kind].types ? req.subject.type : null, name = C.clean(req.subject.name, 24);
        s = b.subjects.filter(function (x) { return !x.end && x.kind === kind && (x.type || null) === type && x.name.toLowerCase() === name.toLowerCase(); })[0];
        if (!s) { s = { id: "s" + key, kind: kind, type: type, name: name, history: [], end: null }; b.subjects.push(s); }
      }
      if (req.position) {
        var rec = { date: req.date, stage: req.position.stage, dir: req.position.dir, memo: C.clean(req.memo, 200) };
        s.history = s.history.filter(function (x) { return x.date !== req.date; }).concat([rec]);   // 같은 날짜로 다시 넣으면 고친 것으로 본다
        s.history.sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : 0; });
      }
      (req.holdings || []).forEach(function (h) {
        var t = C.ticker(h.ticker);
        if (b.holdings.some(function (x) { return x.subject === s.id && x.ticker === t && !x.end; })) { notes.push(C.short(t) + ": 이미 있어서 넣지 않았습니다."); return; }
        b.holdings.push({ id: "h" + key + "-" + t, subject: s.id, ticker: t, weight: h.weight, date: req.date, end: null });
      });
    } else if (req.op === "weight") {
      var w = C.byId(b.holdings, req.holding);
      w.weightLog = (w.weightLog || [{ date: w.date, weight: w.weight }]).concat([{ date: req.date, weight: req.weight }]); w.weight = req.weight;
    } else if (req.op === "end") C.byId(b.holdings, req.holding).end = req.date;
    else if (req.op === "remove") b.holdings = b.holdings.filter(function (x) { return x.id !== req.holding; });
    else if (req.op === "end-subject") {
      C.byId(b.subjects, req.subject.id).end = req.date;
      b.holdings.forEach(function (x) { if (x.subject === req.subject.id && !x.end) x.end = req.date < x.date ? x.date : req.date; });
    } else if (req.op === "remove-subject") {
      b.subjects = b.subjects.filter(function (x) { return x.id !== req.subject.id; });
      b.holdings = b.holdings.filter(function (x) { return x.subject !== req.subject.id; });
    }
    if (req && isId(req.id)) b.log = b.log.concat([{ id: req.id, op: C.clean(req.op, 20), at: at, ok: !bad.length, notes: notes }]).slice(-80);
    return { board: b, ok: !bad.length, repeat: false, notes: notes };
  };

  // ---------- 깃허브로 보내기 ----------
  C.summary = function (board, req) {
    var out = [], h = req.holding ? C.byId(board.holdings, req.holding) : null, sj = req.subject || {};
    var s = sj.id ? C.byId(board.subjects, sj.id) : h ? C.byId(board.subjects, h.subject) : sj, who = s ? s.kind + " " + C.clean(s.name, 24) : "";
    var head = who;
    if (req.op === "add") {
      if (req.position) { head += " " + req.position.stage; out.push("위치: " + req.position.stage + ", " + C.dirLabel(s.kind, req.position.stage, req.position.dir)); }
      if (req.holdings && req.holdings.length) out.push("ETF·종목: " + req.holdings.map(function (x) { return C.ticker(x.ticker) + "(비중 " + C.WEIGHTS[x.weight - 1] + ")"; }).join(", "));
      if (!req.position) head += " " + req.holdings.map(function (x) { return C.short(C.ticker(x.ticker)); }).join(", ") + " 추가";
    } else if (h) {
      head = C.short(h.ticker) + (req.op === "weight" ? " 비중 " + C.WEIGHTS[req.weight - 1] : req.op === "end" ? " 빼기" : " 지우기");
      out.push(who);
    } else head += req.op === "end-subject" ? " 현황판에서 빼기" : " 지우기";
    out.push("날짜: " + req.date);
    if (req.memo) out.push("메모: " + C.clean(req.memo, 200));
    return { head: head.trim(), lines: out };
  };
  C.issueUrl = function (board, req) {
    var s = C.summary(board, req);
    var body = "아래 내용은 고치지 말고 초록색 버튼(Create)만 누르면 됩니다. 2~5분 뒤 대시보드에 나타납니다.\n\n" + s.lines.map(function (x) { return "- " + x.replace(/@/g, "＠").replace(/`/g, "'"); }).join("\n") + "\n\n```json\n" + JSON.stringify(req).replace(/`/g, "\\u0060") + "\n```\n";
    return "https://github.com/" + C.REPO + "/issues/new?title=" + encodeURIComponent(C.TITLE + " " + s.head) + "&body=" + encodeURIComponent(body);
  };
  C.parseBody = function (text) {
    var m = /```json\s*([\s\S]*?)```/.exec(String(text || ""));
    if (!m || m[1].length > 6000) return null;
    try { var r = JSON.parse(m[1]); return r && typeof r === "object" && !Array.isArray(r) ? r : null; } catch (e) { return null; }
  };

  root.BCBoard = C;
})(typeof window !== "undefined" ? window : globalThis);
