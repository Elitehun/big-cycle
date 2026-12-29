// BIG CYCLE 검증 보고서: 프로그램의 계산이 맞는지, 경보가 얼마나 믿을 만한지 따져 본다.
// 실행: node scripts/audit.mjs          (먼저 build-web-data.mjs 로 web/data.js 와 data/raw 가 만들어져 있어야 한다)
// 결과: web/audit.html  (깃허브에서 자료를 만들 때마다 함께 만들어져 화면 아래 "검증 보고서" 링크로 열린다)
// 화면·설정·자료는 건드리지 않는다. 환경변수 FRED_API_KEY 가 있으면 "처음 발표된 값"으로 한 번 더 따져 본다.

import { readFile, writeFile, access } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ym, ymStr, toMonthly, toArray, parseFormula, combine, transform, percentileScores } from "./build-scores.mjs";
import "../web/engine.js";

const E = globalThis.BCEngine;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const exists = (p) => access(p).then(() => true, () => false);
const r1 = (v) => (v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 10) / 10);
const fx = (v, d = 1) => (v === null || v === undefined || !Number.isFinite(v) ? "—" : v.toFixed(d));
const sg = (v, d = 1) => (v === null || v === undefined || !Number.isFinite(v) ? "—" : (v > 0 ? "+" : "") + v.toFixed(d));
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

// ---------- 보고서 조립 ----------
const out = [], summary = [];
const h2 = (t) => out.push(`<h2>${esc(t)}</h2>`);
const p = (t) => out.push(`<p>${t}</p>`);
const table = (head, rows, note) => out.push(`<div class="sx"><table><thead><tr>${head.map((x) => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c === null || c === undefined ? "—" : esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>${note ? `<p class="mut">${note}</p>` : ""}`);
const verdict = (name, grade, text) => summary.push([name, grade, text]);   // grade: 통과 / 주의 / 약함 / 정보

// 순열 검정: 신호를 시간축으로 빙 돌려(원형 이동) "우연히 이 정도가 나올 확률"을 구한다. 신호의 덩어리 모양은 그대로 둔다.
function circularP(len, stat, obs, minShift = 24) {
  let ge = 0, tot = 0;
  for (let k = minShift; k <= len - minShift; k++) { const v = stat(k); if (v === null) continue; tot++; if (v >= obs - 1e-12) ge++; }
  return tot ? { p: ge / tot, n: tot } : { p: null, n: 0 };
}

export async function runAudit() {
  const dataFile = join(ROOT, "web", "data.js");
  if (!(await exists(dataFile))) throw new Error("web/data.js 가 없습니다. 먼저 build-web-data.mjs 를 실행하세요.");
  globalThis.window = globalThis.window ?? {};
  const txt = await readFile(dataFile, "utf8");
  const D = JSON.parse(txt.slice(txt.indexOf("window.BC_DATA = ") + 17).replace(/;\s*$/, ""));
  const config = JSON.parse(await readFile(join(ROOT, "config", "indicators.json"), "utf8"));
  const rules = config.rules, fillZero = rules.fill_zero_series ?? [];
  const N = D.months, MS = ym(D.start), bt0 = D.backtestStartIndex, lastIdx = N - 1, ME = MS + lastIdx;
  const TH = D.rules.threshold, MIN = D.rules.minMonths, W = D.rules.window, recs = D.recessions;
  const mLabel = (i) => ymStr(MS + i);

  // 원자료
  const rawCache = {};
  const raw = async (id) => {
    if (id in rawCache) return rawCache[id];
    const f = join(ROOT, "data", "raw", `${id}.json`);
    rawCache[id] = (await exists(f)) ? JSON.parse(await readFile(f, "utf8")).observations : null;
    return rawCache[id];
  };
  // 지표 하나의 점수를 원자료에서 다시 만든다(화면용 계산과 같은 길). opts: cutoff(그 달까지만), lag(발표 지연 개월), override(원자료 바꿔치기)
  const scoreOf = async (ind, opts = {}) => {
    const calc = parseFormula(ind.formula), arrays = {};
    let m0 = Infinity;
    const maps = {};
    for (const id of calc.ids) {
      let obs = opts.override && opts.override[id] ? opts.override[id] : await raw(id);
      if (!obs) { if (fillZero.includes(id)) { maps[id] = new Map(); continue; } return null; }
      if (opts.cutoff !== undefined) obs = obs.filter(([d]) => ym(d) <= opts.cutoff);
      maps[id] = toMonthly(obs);
      for (const k of maps[id].keys()) if (k < m0) m0 = k;
    }
    if (!Number.isFinite(m0)) return null;
    const end = opts.cutoff !== undefined ? opts.cutoff : ME, n = end - m0 + 1;
    for (const id of calc.ids) arrays[id] = toArray(maps[id], m0, end, rules.ffill_cap_months);
    let vals = transform(combine(calc, arrays, n, fillZero), ind.tf);
    if (opts.lag) vals = vals.map((_, i) => (i - opts.lag >= 0 ? vals[i - opts.lag] : null));
    const dir = ind.group === "물가" ? -ind.direction : ind.direction;
    const sc = opts.naive ? naivePct(vals, dir, rules.min_history_months) : percentileScores(vals, dir, rules.min_history_months);
    const aligned = new Array(N).fill(null);   // 화면 자료와 같은 달 줄에 맞춘다
    for (let i = 0; i < N; i++) { const k = MS + i - m0; if (k >= 0 && k < n) aligned[i] = sc[k]; }
    return aligned;
  };
  // 백분위를 가장 단순한 방법으로 다시 계산(검산용)
  function naivePct(arr, direction, minHist) {
    const o = new Array(arr.length).fill(null), hist = [];
    for (let i = 0; i < arr.length; i++) {
      const x = arr[i]; if (x === null) continue;
      hist.push(x); if (hist.length < minHist) continue;
      let less = 0, eq = 0; for (const h of hist) { if (h < x) less++; else if (h === x) eq++; }
      const pc = ((less + 0.5 * eq) / hist.length) * 100;
      o[i] = direction > 0 ? pc : 100 - pc;
    }
    return o;
  }

  const std = config.indicators.filter((x) => x.standard && x.role !== "display");
  const lead = std.filter((x) => x.group === "선행");
  const composite = (list, scores) => E.composite(list.map((x, k) => ({ score: scores[k], stars: x.stars })), N).value;
  const evalSig = (score, th = TH, mn = MIN) => { const sig = E.toSignal(score, th, mn); return { sig, ...E.recessionEval(sig, recs, bt0, W, lastIdx) }; };
  const px = D.prices.nasdaq, fwd = E.forward(px, 12);

  // ================= 0. 자체 점검: 답을 아는 가짜 자료로 계산 함수를 시험 =================
  const self = [];
  const chk = (name, ok, detail = "") => self.push([name, ok ? "통과" : "실패", detail]);
  {
    const inc = Array.from({ length: 200 }, (_, i) => i);
    const s1 = percentileScores(inc, 1, 120);
    chk("계속 오르는 값의 백분위는 항상 최고 근처", s1[199] > 99.7 && s1[119] > 99.5 && s1[118] === null, `마지막 ${fx(s1[199], 2)}`);
    const flat = new Array(150).fill(5), s2 = percentileScores(flat, 1, 120);
    chk("늘 같은 값의 백분위는 50", Math.abs(s2[149] - 50) < 1e-9, fx(s2[149], 2));
    const s3 = percentileScores(inc, -1, 120);
    chk("방향을 뒤집으면 100에서 뺀 값", Math.abs(s1[150] + s3[150] - 100) < 1e-9);
    const rnd = Array.from({ length: 400 }, (_, i) => Math.sin(i * 12.9898) * 43758.5453 % 1);
    const a = percentileScores(rnd, 1, 120), b = naivePct(rnd, 1, 120);
    let md = 0; for (let i = 0; i < 400; i++) if (a[i] !== null) md = Math.max(md, Math.abs(a[i] - b[i]));
    chk("빠른 계산과 단순 계산의 백분위가 같음", md < 1e-9, `최대 차이 ${md.toExponential(1)}`);
    const sig = E.toSignal([50, 20, 20, 40, 10, 10, 10], 30, 2);
    chk("경보 규칙: 기준 미만 2개월째부터 켜짐", JSON.stringify(sig) === JSON.stringify([false, false, true, false, false, true, true]));
    chk("경보 구간 묶기", JSON.stringify(E.episodes(sig)) === JSON.stringify([[2, 2], [5, 6]]));
    const f = E.forward([100, 110, 121, 90, 100, 100, 100, 100, 100, 100, 100, 100, 150], 12);
    chk("이후 12개월 수익률과 최대 하락", Math.abs(f.ret[0] - 0.5) < 1e-12 && Math.abs(f.dd[0] - -0.1) < 1e-12);
    const tm = toMonthly([["2020-01-02", "1"], ["2020-01-03", "3"], ["2020-02-01", "."], ["2020-03-01", "7"]]);
    chk("월평균: 빈 값(.)은 빼고 평균", tm.get(ym("2020-01")) === 2 && !tm.has(ym("2020-02")) && tm.get(ym("2020-03")) === 7);
    const ta = toArray(new Map([[10, 1]]), 10, 15, 3);
    chk("빈 달 채우기는 3개월까지만", JSON.stringify(ta) === JSON.stringify([1, 1, 1, 1, null, null]));
    const yy = transform([100, ...new Array(11).fill(100), 110], "yoy_pct");
    chk("전년 대비 변화율", Math.abs(yy[12] - 10) < 1e-9 && yy[11] === null);
    const sig2 = new Array(60).fill(false); for (let i = 20; i <= 25; i++) sig2[i] = true; for (let i = 45; i <= 46; i++) sig2[i] = true;
    const ev = E.recessionEval(sig2, [[30, 35]], 0, 18, 59);
    chk("침체 채점: 10개월 전 경보는 적중, 침체 뒤 경보는 판정 기간이 모자라 제외", ev.hits === 1 && ev.eligible === 1 && Math.abs(ev.avgLead - 10) < 1e-9 && ev.counted === 1 && ev.falseSignals === 0, `적중 ${ev.hits}/${ev.eligible}, 선행 ${ev.avgLead}`);
  }
  h2("1. 자체 점검: 답을 아는 자료로 계산 함수 시험");
  p("답이 정해져 있는 작은 가짜 자료를 넣어 계산 함수가 그 답을 내는지 봅니다. 자료를 만들 때마다 다시 돌립니다.");
  table(["점검 항목", "결과", "비고"], self);
  const selfFail = self.filter((x) => x[1] !== "통과").length;
  verdict("계산 함수 자체 점검", selfFail ? "실패" : "통과", `${self.length}개 중 ${self.length - selfFail}개 통과`);

  // ================= 2. 검산: 다른 방법으로 다시 계산해 화면 숫자와 비교 =================
  h2("2. 검산: 원자료에서 다른 방법으로 다시 계산");
  const rows2 = []; let worst = 0, checked = 0, missingRaw = [];
  const leadFull = [];
  for (const ind of std) {
    const mine = await scoreOf(ind, { naive: true });
    const theirs = (D.indicators.find((x) => x.id === ind.id) || {}).score;
    if (!mine) { missingRaw.push(ind.name); continue; }
    if (!theirs) continue;
    let md = 0, cnt = 0, mism = 0;
    for (let i = 0; i < N; i++) {
      const a = mine[i], b = theirs[i];
      if ((a === null) !== (b === null || b === undefined)) { mism++; continue; }
      if (a === null) continue;
      cnt++; md = Math.max(md, Math.abs(Math.round(a * 10) / 10 - b));
    }
    worst = Math.max(worst, md); checked++;
    rows2.push([ind.name, ind.group, String(cnt), fx(md, 2), String(mism), md <= 0.11 && mism === 0 ? "일치" : "불일치"]);
  }
  p("표준 지표의 점수를 원자료에서 가장 단순한 방법(지난 값을 하나하나 세는 방식)으로 다시 계산해 화면에 쓰는 숫자와 달마다 비교했습니다. 화면 숫자는 소수 첫째 자리로 반올림돼 있어 0.1까지는 같은 값입니다.");
  table(["지표", "묶음", "비교한 달 수", "가장 큰 차이(점)", "있고 없음이 다른 달", "판정"], rows2, missingRaw.length ? "원자료가 없어 비교하지 못한 지표: " + esc(missingRaw.join(", ")) : "");
  const bad2 = rows2.filter((x) => x[5] !== "일치").length;
  verdict("점수 검산", !checked ? "정보" : bad2 ? "실패" : "통과", !checked ? "원자료(data/raw)가 없어 검산하지 못함" : `${checked}개 지표, 가장 큰 차이 ${fx(worst, 2)}점`);

  // 선행 종합 점수
  const leadScores = [];
  for (const ind of lead) leadScores.push((await scoreOf(ind)) || (D.indicators.find((x) => x.id === ind.id) || {}).score || new Array(N).fill(null));
  const haveRaw = (await Promise.all(lead.map((ind) => scoreOf(ind)))).every(Boolean);
  const comp = composite(lead, leadScores);
  const base = evalSig(comp);
  {
    const a = D.alert || {};
    const li = (() => { let i = lastIdx; while (i >= 0 && comp[i] === null) i--; return i; })();
    p(`선행 종합 점수(4개 지표의 별점 가중 평균)를 다시 계산하면 가장 최근 ${fx(comp[li], 1)}점이고, 화면에는 ${a.score ?? "—"}점으로 나옵니다. 다시 계산한 경보 성적은 침체 ${base.eligible}번 중 ${base.hits}번, 헛경보 ${base.counted}번 중 ${base.falseSignals}번이고, 화면의 기록은 ${a.record ? `${a.record.eligible}번 중 ${a.record.hits}번, ${a.record.counted}번 중 ${a.record.falseSignals}번` : "—"}입니다.`);
    const same = a.record && a.record.hits === base.hits && a.record.eligible === base.eligible && a.record.falseSignals === base.falseSignals && a.record.counted === base.counted && Math.abs((a.score ?? 0) - Math.round(comp[li] * 10) / 10) <= 0.11;
    verdict("경보 성적 검산", same ? "통과" : "실패", same ? "다시 계산한 값과 화면 기록이 같음" : "다시 계산한 값과 화면 기록이 다름");
  }

  // ================= 3. 미래 자료를 미리 썼는가 =================
  h2("3. 미래 자료를 미리 쓰지 않았는가");
  if (haveRaw) {
    const cuts = ["1990-06", "2000-12", "2007-06", "2015-12", "2019-12", "2022-06"].map(ym).filter((c) => c - MS >= bt0 && c <= ME);
    const rows3 = []; let w3 = 0;
    for (const c of cuts) {
      const sc = []; for (const ind of lead) sc.push(await scoreOf(ind, { cutoff: c }));
      const part = E.composite(lead.map((x, k) => ({ score: sc[k], stars: x.stars })), N).value[c - MS], full = comp[c - MS];
      const d = part === null || full === null ? null : Math.abs(part - full); if (d !== null) w3 = Math.max(w3, d);
      rows3.push([ymStr(c), fx(full, 2), fx(part, 2), fx(d, 4)]);
    }
    p("과거의 어느 달에서 자료를 잘라 그 뒤 자료를 모두 지운 다음 점수를 다시 계산했습니다. 그 달의 점수가 지금 계산한 값과 같으면, 프로그램이 과거 점수를 매길 때 그 뒤의 자료를 훔쳐보지 않았다는 뜻입니다.");
    table(["자른 달", "지금 계산한 그 달 점수", "자른 자료로 계산한 점수", "차이"], rows3, "이 시험은 계산 방식만 봅니다. 통계가 나중에 고쳐진 것(수정 발표)은 여기서 드러나지 않습니다. 그것은 5번에서 따집니다.");
    verdict("미래 자료 누출", w3 < 1e-6 ? "통과" : "실패", w3 < 1e-6 ? "과거 점수는 그 달까지의 자료만으로 만들어짐" : `차이 ${fx(w3, 3)}점 발생`);
  } else { p("원자료가 없어 이 시험은 하지 못했습니다."); verdict("미래 자료 누출", "정보", "원자료 없음"); }

  // ================= 4. 경보 성적: 침체별, 헛경보별 =================
  h2("4. 경보는 얼마나 맞았나");
  const eps = E.episodes(base.sig).filter(([s]) => s >= bt0);
  {
    const rr = [];
    recs.forEach((rec, r) => {
      const rs = rec[0]; if (rs < bt0) return;
      const prevEnd = r > 0 ? recs[r - 1][1] : -1;
      const ok = eps.filter((e) => e[0] > prevEnd && e[0] < rs && e[1] >= rs - W);
      const first = eps.filter((e) => e[0] > prevEnd && e[0] < rs);
      rr.push([mLabel(rs) + " ~ " + mLabel(rec[1]), ok.length ? "미리 알림" : "놓침", ok.length ? mLabel(ok[ok.length - 1][0]) : "—", ok.length ? String(Math.min(rs - ok[ok.length - 1][0], W)) : "—", first.length ? String(first.length) : "0"]);
    });
    table(["침체 기간", "결과", "마지막 경보가 켜진 달", "침체 몇 개월 전", "그 사이 경보 횟수"], rr);
    const fa = [];
    for (const [s, e] of eps) {
      if (recs.some((rec) => s >= rec[0] && s <= rec[1])) { fa.push([mLabel(s), mLabel(e), String(e - s + 1), "침체 중에 켜짐(집계 제외)", sg(fwd.ret[s] === null ? null : fwd.ret[s] * 100)]); continue; }
      if (s > lastIdx - W) { fa.push([mLabel(s), e === lastIdx ? "진행 중" : mLabel(e), String(e - s + 1), "아직 판정 전", sg(fwd.ret[s] === null ? null : fwd.ret[s] * 100)]); continue; }
      const hit = recs.some((rec) => rec[0] > s && (rec[0] <= e + 1 || rec[0] <= s + W));
      fa.push([mLabel(s), mLabel(e), String(e - s + 1), hit ? "침체가 뒤따름" : "헛경보", sg(fwd.ret[s] === null ? null : fwd.ret[s] * 100)]);
    }
    table(["경보 시작", "끝", "개월", "판정", "이후 1년 나스닥(%)"], fa);
    const trueAl = base.counted - base.falseSignals, prec = base.counted ? trueAl / base.counted : null, rec2 = base.eligible ? base.hits / base.eligible : null;
    p(`정리하면 <strong>놓치지 않는 힘(재현율)은 ${base.hits}/${base.eligible} = ${fx(rec2 * 100, 0)}%</strong>, <strong>울렸을 때 맞는 비율(정밀도)은 ${trueAl}/${base.counted} = ${fx(prec * 100, 0)}%</strong>입니다. 경보가 켜져 있던 기간은 전체의 ${fx(base.onShare * 100, 0)}%이고, 침체를 알린 경우 평균 ${fx(base.avgLead, 1)}개월 앞섰습니다.`);
    verdict("침체 경보 정밀도", prec >= 0.7 ? "통과" : prec >= 0.5 ? "주의" : "약함", `재현율 ${fx(rec2 * 100, 0)}%, 정밀도 ${fx(prec * 100, 0)}% (침체 ${base.eligible}번, 경보 ${base.counted}번)`);
  }

  // ================= 5. 실전 조건 =================
  h2("5. 실전에서는 얼마나 나빠지나");
  if (haveRaw) {
    const variant = async (name, lagOf) => {
      const sc = []; for (const ind of lead) sc.push(await scoreOf(ind, { lag: lagOf(ind) }));
      const ev = evalSig(composite(lead, sc));
      return [name, `${ev.hits}/${ev.eligible}`, `${ev.falseSignals}/${ev.counted}`, fx(ev.avgLead, 1), fx(ev.onShare * 100, 0) + "%"];
    };
    const rows5 = [];
    rows5.push(["지금 화면의 계산(지연 없음)", `${base.hits}/${base.eligible}`, `${base.falseSignals}/${base.counted}`, fx(base.avgLead, 1), fx(base.onShare * 100, 0) + "%"]);
    rows5.push(await variant("건축 허가만 한 달 늦게 반영(실제 발표 일정)", (ind) => (ind.id === "building_permits" ? 1 : 0)));
    rows5.push(await variant("네 지표 모두 한 달 늦게 반영(가장 보수적)", () => 1));
    rows5.push(await variant("네 지표 모두 두 달 늦게 반영", () => 2));
    p("화면의 성적은 \"그 달의 통계를 그 달에 다 알았다\"고 가정한 것입니다. 실제로는 건축 허가가 다음 달 중순에 나오고, 한 달 평균은 그 달이 끝나야 정해집니다. 지표를 늦게 반영해 다시 채점했습니다.");
    table(["조건", "침체를 미리 알림", "헛경보", "평균 선행(개월)", "경보가 켜진 기간"], rows5, "\"미리 알림\" 횟수가 같아도 선행 개월이 줄어드는 만큼 실제로 쓸 수 있는 시간이 짧아집니다. 여기에 더해, 경보는 그 달이 끝나야 확정되므로 실제 선행 개월은 표의 값보다 한 달쯤 더 짧습니다.");
    const worstRow = rows5[2];
    verdict("발표 지연 반영", worstRow[1] === rows5[0][1] ? "통과" : "주의", `모두 한 달 늦게 반영하면 ${worstRow[1]}번, 평균 ${worstRow[3]}개월 전(지연 없을 때 ${rows5[0][3]}개월)`);

    // 처음 발표된 값(수정 전)으로 다시
    const key = process.env.FRED_API_KEY;
    if (key) {
      try {
        const firstRelease = async (id) => {
          const url = `https://api.stlouisfed.org/fred/series/observations?series_id=${id}&api_key=${key}&file_type=json&limit=100000&realtime_start=1776-07-04&realtime_end=9999-12-31&output_type=4`;
          const res = await fetch(url); const body = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(body.error_message ?? `HTTP ${res.status}`);
          const obs = (body.observations ?? []).map((o) => [o.date, o.value]);
          if (obs.length < 50) throw new Error(`${id}: 처음 발표 값이 ${obs.length}개뿐`);
          return obs;
        };
        const ids = ["ICSA", "PERMIT", "GACDFSA066MSFRBPHI"], ov = {}, info = [];
        for (const id of ids) {
          ov[id] = await firstRelease(id);
          const cur = new Map((await raw(id)).map(([d, v]) => [d, Number(v)])); let n2 = 0, ad = 0, rel = 0;
          for (const [d, v] of ov[id]) { const c = cur.get(d), x = Number(v); if (Number.isFinite(c) && Number.isFinite(x)) { n2++; ad += Math.abs(c - x); if (c !== 0) rel += Math.abs((c - x) / c); } }
          info.push([id, String(ov[id].length), ov[id][0][0], fx(n2 ? ad / n2 : null, 2), fx(n2 ? rel / n2 * 100 : null, 2) + "%"]);
        }
        const sc = []; for (const ind of lead) sc.push(await scoreOf(ind, { override: ov }));
        const compF = composite(lead, sc), evF = evalSig(compF);
        let dmax = 0, dsum = 0, dn = 0, flip = 0;
        for (let i = bt0; i <= lastIdx; i++) if (compF[i] !== null && comp[i] !== null) { const d = Math.abs(compF[i] - comp[i]); dmax = Math.max(dmax, d); dsum += d; dn++; if (evF.sig[i] !== base.sig[i]) flip++; }
        p("통계는 처음 발표된 뒤 여러 번 고쳐집니다. 화면은 고쳐진 최종 값을 쓰지만, 당시 사람들이 본 것은 처음 발표된 값입니다. 고쳐지는 세 지표(실업수당 청구, 건축 허가, 필라델피아 지수)를 처음 발표된 값으로 바꿔 다시 채점했습니다.");
        table(["자료", "처음 발표 값 개수", "시작", "최종 값과의 평균 차이", "평균 차이 비율"], info);
        table(["조건", "침체를 미리 알림", "헛경보", "평균 선행(개월)", "경보가 켜진 기간"], [
          ["최종 값(화면)", `${base.hits}/${base.eligible}`, `${base.falseSignals}/${base.counted}`, fx(base.avgLead, 1), fx(base.onShare * 100, 0) + "%"],
          ["처음 발표된 값", `${evF.hits}/${evF.eligible}`, `${evF.falseSignals}/${evF.counted}`, fx(evF.avgLead, 1), fx(evF.onShare * 100, 0) + "%"]],
          `종합 점수의 차이는 평균 ${fx(dn ? dsum / dn : null, 2)}점, 최대 ${fx(dmax, 1)}점이고, 경보의 켜짐·꺼짐이 달라진 달은 ${flip}개월입니다. 오래된 기간은 처음 발표 기록이 남아 있지 않아 가장 이른 기록으로 대신했으므로, 이 비교는 최근 수십 년에서만 의미가 있습니다. 전년 대비를 계산할 때 1년 전 값도 처음 발표 값을 썼는데, 실제로는 그 시점에 이미 고쳐진 값을 봤을 것이라 완전히 같지는 않습니다.`);
        const sameF = evF.hits === base.hits && evF.falseSignals === base.falseSignals && evF.counted === base.counted;
        verdict("수정 전 자료로 재채점", sameF ? "통과" : "주의", sameF ? `성적이 같음(켜짐·꺼짐이 달라진 달 ${flip}개월)` : `성적이 달라짐: ${evF.hits}/${evF.eligible}, 헛경보 ${evF.falseSignals}/${evF.counted}`);
      } catch (e) { p("처음 발표된 값으로 다시 채점하려 했으나 자료를 받지 못했습니다: " + esc(e.message)); verdict("수정 전 자료로 재채점", "정보", "자료를 받지 못해 하지 못함"); }
    } else { p("FRED 키가 없어 \"처음 발표된 값\"으로 다시 채점하는 시험은 하지 못했습니다. 깃허브에서 자료를 만들 때는 키가 있어 이 시험도 함께 돕니다."); verdict("수정 전 자료로 재채점", "정보", "키가 없어 하지 못함"); }
  } else { p("원자료가 없어 이 시험은 하지 못했습니다."); verdict("발표 지연 반영", "정보", "원자료 없음"); }

  // ================= 6. 기준을 바꿔도 성적이 유지되나 =================
  h2("6. 기준을 조금 바꿔도 성적이 유지되나");
  {
    const rows6 = []; let keep = 0, tot = 0;
    for (const th of [20, 25, 30, 35, 40]) for (const mn of [1, 2, 3]) {
      const ev = evalSig(comp, th, mn); tot++;
      const prec = ev.counted ? (ev.counted - ev.falseSignals) / ev.counted : null;
      if (ev.hits >= base.hits - 1 && prec !== null && prec >= 0.5) keep++;
      rows6.push([`${th}점 미만 ${mn}개월` + (th === TH && mn === MIN ? " (지금 기준)" : ""), `${ev.hits}/${ev.eligible}`, `${ev.falseSignals}/${ev.counted}`, fx(prec === null ? null : prec * 100, 0) + "%", fx(ev.avgLead, 1), fx(ev.onShare * 100, 0) + "%"]);
    }
    p("경보 기준(30점 미만이 2개월)은 사람이 정한 숫자입니다. 이 숫자에만 맞춰진 성적이라면 기준을 조금 바꿨을 때 무너집니다.");
    table(["기준", "침체를 미리 알림", "헛경보", "정밀도", "평균 선행(개월)", "켜진 기간"], rows6);
    verdict("기준 민감도", keep >= tot * 0.6 ? "통과" : keep >= tot * 0.35 ? "주의" : "약함", `${tot}가지 기준 중 ${keep}가지에서 성적이 비슷하게 유지됨`);

    const rows6b = [];
    for (let k = 0; k < lead.length; k++) {
      const rest = lead.filter((_, j) => j !== k), ev = evalSig(composite(rest, leadScores.filter((_, j) => j !== k)));
      rows6b.push([lead[k].name + " 빼고 3개", `${ev.hits}/${ev.eligible}`, `${ev.falseSignals}/${ev.counted}`, fx(ev.avgLead, 1)]);
    }
    for (let k = 0; k < lead.length; k++) { const ev = evalSig(leadScores[k]); rows6b.push([lead[k].name + " 하나만", `${ev.hits}/${ev.eligible}`, `${ev.falseSignals}/${ev.counted}`, fx(ev.avgLead, 1)]); }
    p("네 지표 중 하나에만 기대고 있는지도 봤습니다.");
    table(["조합", "침체를 미리 알림", "헛경보", "평균 선행(개월)"], rows6b);
  }

  // ================= 7. 우연과 비교 =================
  h2("7. 우연히 이 정도가 나올 수 있나");
  {
    const len = lastIdx - bt0 + 1;
    const shifted = (arr, k) => { const o = arr.slice(); for (let i = 0; i < len; i++) o[bt0 + i] = arr[bt0 + ((i + k) % len)]; return o; };
    const trueAl = base.counted - base.falseSignals;
    const pHit = circularP(len, (k) => E.recessionEval(shifted(base.sig, k), recs, bt0, W, lastIdx).hits, base.hits);
    const pBoth = circularP(len, (k) => { const e = E.recessionEval(shifted(base.sig, k), recs, bt0, W, lastIdx); return e.hits >= base.hits && e.falseSignals <= base.falseSignals ? 1 : 0; }, 1);
    p(`경보가 켜졌던 구간들의 모양은 그대로 두고 시간축에서 통째로 밀어 놓은 "가짜 경보" ${pHit.n}가지를 만들어 같은 방식으로 채점했습니다. 가짜 경보가 침체 ${base.hits}번 이상을 미리 알린 경우는 <strong>${fx(pHit.p * 100, 1)}%</strong>, 그러면서 헛경보도 ${base.falseSignals}번 이하였던 경우는 <strong>${fx(pBoth.p * 100, 1)}%</strong>입니다.`);
    verdict("침체 경보가 우연이 아닌가", pBoth.p < 0.05 ? "통과" : pBoth.p < 0.15 ? "주의" : "약함", `우연히 같은 성적이 나올 확률 ${fx(pBoth.p * 100, 1)}%`);

    const diffStat = (sig) => { const on = [], off = []; for (let i = bt0; i <= lastIdx; i++) { if (fwd.ret[i] === null || sig[i] === null || sig[i] === undefined) continue; (sig[i] ? on : off).push(fwd.ret[i]); } return on.length && off.length ? { d: mean(on) - mean(off), on: mean(on), off: mean(off), nOn: on.length, nOff: off.length } : null; };
    const o = diffStat(base.sig);
    const pAbs = circularP(len, (k) => { const s = diffStat(shifted(base.sig, k)); return s ? Math.abs(s.d) : null; }, Math.abs(o.d));
    p(`주가로 보면, 경보가 켜진 달의 이후 1년 나스닥은 평균 ${sg(o.on * 100)}%(${o.nOn}개월), 꺼진 달은 ${sg(o.off * 100)}%(${o.nOff}개월)로 차이가 ${sg(o.d * 100)}%p입니다. 가짜 경보에서 이만한 차이가 나올 확률은 <strong>${fx(pAbs.p * 100, 0)}%</strong>입니다. 흔히 5% 아래여야 우연이 아니라고 봅니다.`);
    verdict("경보로 주가 방향을 알 수 있나", pAbs.p < 0.05 ? "통과" : "약함", `켜짐과 꺼짐의 차이 ${sg(o.d * 100)}%p, 우연 확률 ${fx(pAbs.p * 100, 0)}%`);

    if (D.quad) {
      const Q = D.quad, lab = new Array(N).fill(null);
      for (let i = 0; i < N; i++) if (Q.econ[i] !== null && Q.liq[i] !== null) lab[i] = Q.econ[i] >= Q.cut ? (Q.liq[i] >= Q.cut ? 0 : 2) : (Q.liq[i] >= Q.cut ? 1 : 3);
      const spread = (lb) => { const g = [[], [], [], []]; for (let i = bt0; i <= lastIdx; i++) if (lb[i] !== null && fwd.ret[i] !== null) g[lb[i]].push(fwd.ret[i]); if (g.some((x) => x.length < 12)) return null; const m = g.map(mean); return Math.max(...m) - Math.min(...m); };
      const os = spread(lab), pq = circularP(len, (k) => spread(shifted(lab, k)), os);
      const jan = [[], [], [], []]; for (let i = bt0; i <= lastIdx; i++) if ((MS + i) % 12 === 0 && lab[i] !== null && fwd.ret[i] !== null) jan[lab[i]].push(fwd.ret[i]);
      p(`사이클 위치의 네 칸은 이후 1년 수익률 평균이 가장 높은 칸과 낮은 칸 사이에 ${fx(os * 100, 1)}%p 차이가 납니다. 칸 이름표를 시간축에서 밀어 만든 가짜에서 이만한 차이가 나올 확률은 <strong>${fx(pq.p * 100, 0)}%</strong>입니다.`);
      table(["칸", "매달 센 평균(%)", "개월 수", "1월만 센 평균(%)", "해 수"], Q.names.map((nm, k) => { const st = Q.stats.find((x) => x.name === nm) || {}; return [nm, sg(st.mean), String(st.n ?? "—"), sg(jan[k].length ? mean(jan[k]) * 100 : null), String(jan[k].length)]; }),
        "\"이후 1년 수익률\"을 매달 세면 이웃한 달끼리 11개월이 겹칩니다. 그래서 개월 수는 많아 보여도 서로 다른 사례는 그 12분의 1쯤입니다. 오른쪽은 겹치지 않게 1월만 뽑아 다시 센 것입니다.");
      verdict("사분면 칸으로 주가 방향을 알 수 있나", pq.p < 0.05 ? "통과" : "약함", `칸 사이 차이 ${fx(os * 100, 1)}%p, 우연 확률 ${fx(pq.p * 100, 0)}%`);
    }
    if (D.fiscal && D.fiscal.cases && D.fiscal.cases.length) {
      const F = D.fiscal, cs = F.cases, a = cs.filter((c) => c.deficit > F.cut && c.ret > 0).length, b = cs.filter((c) => c.deficit > F.cut && c.ret <= 0).length, c2 = cs.filter((c) => c.deficit <= F.cut && c.ret > 0).length, d = cs.filter((c) => c.deficit <= F.cut && c.ret <= 0).length;
      const C = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };
      const n = a + b + c2 + d, r1n = a + b, c1n = a + c2; let pf = 0;
      for (let x = a; x <= Math.min(r1n, c1n); x++) if (c1n - x <= n - r1n) pf += C(r1n, x) * C(n - r1n, c1n - x) / C(n, c1n);
      // 서로 6개월 넘게 떨어진 경보만 한 묶음의 대표로 센다(같은 시기의 경보는 하나로)
      const groups = []; for (const c of cs) { const m = ym(c.start); if (!groups.length || m - groups[groups.length - 1].last > 18) groups.push({ last: m, items: [c] }); else { groups[groups.length - 1].items.push(c); groups[groups.length - 1].last = m; } }
      table(["", "이후 1년 상승", "이후 1년 하락"], [[`적자가 GDP의 ${F.cut}%보다 큼`, String(a), String(b)], [`적자가 ${F.cut}% 이하`, String(c2), String(d)]]);
      p(`재정적자 기준은 경보 ${n}번 중 ${a + d}번과 방향이 같았습니다. 경보들이 서로 무관하다고 치면 우연히 이렇게 나올 확률은 ${fx(pf * 100, 1)}%입니다. 그러나 경보는 무관하지 않습니다. 18개월 안에 이어진 경보를 한 묶음으로 치면 <strong>서로 다른 시기는 ${groups.length}번</strong>뿐입니다(${groups.map((g) => g.items[0].start.slice(0, 4) + (g.items.length > 1 ? `~${g.items[g.items.length - 1].start.slice(0, 4)}` : "")).join(", ")}). 기준값 ${F.cut}%도 결과를 보고 고른 것입니다. 그래서 이 숫자는 "눈여겨볼 만한 관찰"이지 검증된 규칙이 아닙니다.`);
      verdict("재정적자 기준", groups.length >= 10 && pf < 0.05 ? "통과" : "주의", `${n}번 중 ${a + d}번 일치하나 서로 다른 시기는 ${groups.length}번, 기준값은 사후에 고름`);
    }
  }

  // ================= 8. 자료가 제때 들어오고 있나 =================
  h2("8. 자료가 제때 들어오고 있나");
  {
    const gen = new Date(D.generated), rows8 = []; let stale = 0, seen = 0;
    const ids = new Set(); for (const ind of config.indicators) for (const id of parseFormula(ind.formula).ids) ids.add(id);
    for (const id of ["NASDAQCOM", "USREC", "SP500", "MTSDS133FMS", "GDP"]) ids.add(id);
    for (const id of [...ids].sort()) {
      const obs = await raw(id); if (!obs) continue;
      const good = obs.filter(([, v]) => v !== "." && v !== "" && Number.isFinite(Number(v))); if (good.length < 3) continue;
      const last = good[good.length - 1][0], gaps = []; for (let i = Math.max(1, good.length - 24); i < good.length; i++) gaps.push((new Date(good[i][0]) - new Date(good[i - 1][0])) / 864e5);
      gaps.sort((x, y) => x - y); const gap = gaps[Math.floor(gaps.length / 2)], age = Math.round((gen - new Date(last)) / 864e5);
      const kind = gap <= 2 ? "매일" : gap <= 8 ? "매주" : gap <= 35 ? "매달" : "분기";
      const limit = kind === "매일" ? 10 : kind === "매주" ? 21 : kind === "매달" ? 95 : 230;
      const ok = age <= limit; seen++; if (!ok) stale++;
      rows8.push([id, kind, last, String(age) + "일", ok ? "정상" : "늦음"]);
    }
    if (seen) {
      p("받아 온 자료마다 마지막 값의 날짜가 발표 주기에 비해 지나치게 오래되지 않았는지 봤습니다. 매달 자료는 그 달이 끝나고 한두 달 뒤에 나오는 것이 보통이라 95일까지, 분기 자료는 230일까지 정상으로 봅니다.");
      table(["자료", "주기", "마지막 값의 날짜", "지난 날 수", "판정"], rows8.filter((x) => x[4] !== "정상").concat(rows8.filter((x) => x[4] === "정상")));
      verdict("자료 신선도", stale ? "주의" : "통과", stale ? `${seen}개 중 ${stale}개가 늦음` : `${seen}개 모두 정상`);
    } else { p("원자료가 없어 확인하지 못했습니다."); verdict("자료 신선도", "정보", "원자료 없음"); }
  }

  // ================= 요약과 HTML =================
  const color = { "통과": "#7BD88F", "주의": "#F5B841", "약함": "#FF8A7A", "실패": "#FF5C5C", "정보": "#A9AFBA" };
  const genLocal = D.generated.replace("T", " ").slice(0, 16) + " (세계 표준시)";
  const head = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>CYCLE BOARD 검증 보고서</title><link rel="icon" type="image/svg+xml" href="favicon.svg">
<style>body{margin:0;background:#0A0B0D;color:#F2F3F5;font:15px/1.7 "IBM Plex Sans KR","Malgun Gothic",system-ui,sans-serif}main{max-width:1040px;margin:0 auto;padding:32px 20px 80px}h1{font-size:26px;margin:0 0 6px}h2{font-size:18px;margin:44px 0 10px;padding-top:22px;border-top:1px solid #23262D}p{margin:10px 0;color:#D5D8DE}p.mut,.mut{color:#A9AFBA;font-size:13px}strong{color:#F2F3F5}a{color:#8FC4FF}.sx{overflow-x:auto;margin:12px 0}table{border-collapse:collapse;width:100%;font-size:14px}th,td{padding:8px 12px;border-bottom:1px solid #23262D;text-align:left;white-space:nowrap}th{color:#A9AFBA;font-weight:500;font-size:12px}td:first-child{white-space:normal}.g{font-weight:700}</style></head><body><main>`;
  const sumRows = summary.map(([n, g, t]) => `<tr><td>${esc(n)}</td><td class="g" style="color:${color[g] || "#F2F3F5"}">${esc(g)}</td><td style="white-space:normal">${esc(t)}</td></tr>`).join("");
  const html = head + `<p><a href="economic.html">← Economic 화면으로</a></p><h1>검증 보고서</h1><p class="mut">자료 기준 ${esc(genLocal)} · 자료를 만들 때마다 자동으로 다시 계산합니다.</p>
<h2 style="border-top:0;padding-top:0;margin-top:24px">한눈에 보기</h2>
<div class="sx"><table><thead><tr><th>따져 본 것</th><th>결과</th><th>내용</th></tr></thead><tbody>${sumRows}</tbody></table></div>
<p class="mut">통과: 문제 없음 · 주의: 쓸 때 조심 · 약함: 근거가 부족함 · 실패: 고쳐야 함 · 정보: 이번에는 확인하지 못함</p>
<p>이 보고서는 두 가지를 따집니다. 하나는 <strong>계산이 맞는가</strong>(1~3번, 8번)이고, 다른 하나는 <strong>맞게 계산한 그 지표가 쓸모가 있는가</strong>(4~7번)입니다. 계산이 정확해도 지표가 미래를 맞히는 것은 아닙니다.</p>` + out.join("\n") + `<h2>이 보고서가 따지지 못한 것</h2><p>침체가 여섯 번뿐이라 어떤 통계 방법을 써도 확실한 결론은 나오지 않습니다. 침체 날짜(미국 경제연구소가 정함)는 몇 달에서 1년 뒤에야 발표되므로 실제로는 그때 가서야 "맞았다"를 알 수 있습니다. 주가는 월평균을 썼기 때문에 하루하루의 급락은 덜 반영됩니다. 실러 PER 추정값, AI 투자 사이클처럼 과거 기록이 짧은 항목은 여기서 채점하지 않았습니다.</p></main></body></html>`;
  await writeFile(join(ROOT, "web", "audit.html"), html, "utf8");
  return summary;
}

const direct = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (direct) runAudit().then((s) => { for (const [n, g, t] of s) console.log(`[${g}] ${n}: ${t}`); console.log("\n완료. web/audit.html 을 만들었습니다."); }).catch((e) => { console.error("오류: " + e.message); process.exit(1); });
