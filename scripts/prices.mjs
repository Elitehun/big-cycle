// 종가 받기: Alpha Vantage 무료 키(하루 25번)로 미국 ETF·주식과 코인의 일봉과 주봉을 받아 둔다.
//  - 받은 원자료는 data/raw/prices 에만 둔다. 저장소에는 올리지 않고, 깃허브 자동 실행의 캐시에만 남긴다.
//  - 하루 한도 안에서 급한 것부터 받는다: S&P500 → 새로 넣은 종목 → 오래된 종목 → 분할 기록 → 주봉 → 이름
//  - 장중 가격은 쓰지 않는다. 미국 장이 끝난 날의 종가만 쓴다.
//  - 코인은 쉬는 날이 없다. 하루는 세계 표준시 자정(한국 시각 오전 9시)에 끝나고, 다 끝난 날의 종가만 쓴다. 요청은 하루에 한 번이면 된다.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";

const DAY_LIMIT = Number(process.env.AV_DAY_LIMIT || 25);
const BASE = process.env.AV_BASE_URL || "https://www.alphavantage.co/query";
const GAP = Number(process.env.AV_GAP_MS || 1300);        // 무료 키는 1초에 한 번까지
const JUMP = Math.log(1.35);                              // 하루 사이 이만큼 뛰면 액면분할을 의심한다
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJson = async (file, fallback) => { try { return JSON.parse(await readFile(file, "utf8")); } catch { return fallback; } };

// ---------- 날짜 ----------
export function newYork(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}
const addDays = (s, n) => { const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const weekday = (s) => new Date(s + "T00:00:00Z").getUTCDay();
export const mondayOf = (s) => addDays(s, -((weekday(s) + 6) % 7));
// 지금 종가가 나와 있어야 하는 마지막 평일(뉴욕 오후 4시 20분 이후면 오늘). 공휴일은 모르므로 S&P500 자료로 다시 확인한다.
export function lastSession(now = new Date()) {
  const ny = newYork(now);
  let d = ny.minutes >= 16 * 60 + 20 ? ny.date : addDays(ny.date, -1);
  while (weekday(d) === 0 || weekday(d) === 6) d = addDays(d, -1);
  return d;
}
// 코인 티커는 "BTC-USD" 처럼 적는다. 미국 종목에도 BTC, ETH 같은 티커가 있어 섞이지 않게 한다.
export const isCoin = (t) => /^[A-Z0-9]{2,10}-USD$/.test(t);
export const coinDay = (now = new Date()) => addDays(now.toISOString().slice(0, 10), -1);   // 다 끝난 마지막 하루(세계 표준시)

// ---------- Alpha Vantage ----------
// 서버가 보내는 안내 문장에는 키가 들어 있을 수 있어, 문장을 그대로 남기거나 화면에 싣지 않는다.
export class AlphaVantage {
  constructor(key, used) { this.key = key; this.used = used; this.stop = null; this.gap = GAP; this.last = 0; this.failed = 0; }
  left() { return this.stop ? 0 : Math.max(0, DAY_LIMIT - this.used); }
  async get(params) {
    for (let turn = 0; turn < 4 && this.left() > 0; turn++) {
      const wait = this.last + this.gap - Date.now(); if (wait > 0) await sleep(wait);
      this.last = Date.now();
      let j;
      try {
        const res = await fetch(BASE + "?" + new URLSearchParams({ ...params, apikey: this.key }), { signal: AbortSignal.timeout(30000) });
        if (!res.ok) throw new Error("HTTP " + res.status);
        j = await res.json();
      } catch (e) { if (turn >= 1) { this.failed++; return { kind: "error" }; } await sleep(GAP * 3); continue; }
      const info = String(j.Information || j.Note || ""), err = String(j["Error Message"] || "");
      if (/sparingly|per second|burst|per minute/i.test(info)) { this.gap = Math.max(this.gap, GAP * 10); await sleep(this.gap); continue; }   // 너무 빨리 물었다: 쉬었다가 다시
      this.used++;
      if (/apikey/i.test(err) || /demo/i.test(info)) { this.stop = "badkey"; return { kind: "badkey" }; }
      if (err) return { kind: "notfound" };
      if (/premium endpoint/i.test(info)) return { kind: "premium" };
      if (/per day|rate limit/i.test(info)) { this.stop = "limit"; this.used = DAY_LIMIT; return { kind: "limit" }; }
      if (info) { this.failed++; return { kind: "error" }; }
      return { kind: "ok", data: j };
    }
    return { kind: this.stop || (this.left() > 0 ? "error" : "limit") };
  }
}
export function series(j) {
  const key = Object.keys(j).find((k) => /Time Series/i.test(k)), out = {};
  for (const [d, v] of Object.entries((key && j[key]) || {})) {
    const r = ["1. open", "2. high", "3. low", "4. close"].map((k) => Number(v[k]));
    if (/^\d{4}-\d{2}-\d{2}$/.test(d) && r.every((x) => Number.isFinite(x) && x > 0)) out[d] = r;
  }
  return out;
}

// ---------- 분할 반영 ----------
// 원자료는 그날 실제로 거래된 값이다. 분할 전 값을 분할 비율로 나눠 지금 값과 이어지게 한다.
// 이미 분할이 반영된 자료면 분할 앞뒤 값이 이어져 있으므로 건드리지 않는다.
export function adjustRows(rows, splits) {
  const out = rows.map((r) => ({ ...r }));
  for (const s of [...(splits || [])].sort((a, b) => (a.d < b.d ? 1 : -1))) {
    if (!(s.f > 0) || s.f === 1) continue;
    const i = out.findIndex((r) => r.d >= s.d);
    if (i <= 0) continue;
    const ratio = Math.log(out[i - 1].c / out[i].c), f = Math.log(s.f);
    if (Math.abs(f) > 0.22 && Math.abs(ratio - f) >= Math.abs(ratio)) continue;
    for (let k = 0; k < i; k++) for (const x of ["o", "h", "l", "c"]) out[k][x] /= s.f;
    const w = out[i], gap = Math.log(w.o / w.c);        // 주봉: 분할이 주 중간에 끼면 시가가 분할 전 값이다
    if (Math.abs(f) > 0.22 && Math.abs(gap - f) < Math.abs(gap)) { w.o /= s.f; if (f > 0) w.h /= s.f; else w.l /= s.f; w.h = Math.max(w.h, w.o, w.c); w.l = Math.min(w.l, w.o, w.c); }
  }
  return out;
}
export const splitFactorAfter = (splits, d) => (splits || []).reduce((k, s) => (s.d > d && s.f > 0 ? k * s.f : k), 1);
const toRows = (map) => Object.keys(map || {}).sort().map((d) => ({ d, o: map[d][0], h: map[d][1], l: map[d][2], c: map[d][3] }));
function weeksOf(rows) {
  const by = new Map();
  for (const r of rows) { const m = mondayOf(r.d), w = by.get(m); if (!w) by.set(m, { m, ...r }); else { w.d = r.d; w.h = Math.max(w.h, r.h); w.l = Math.min(w.l, r.l); w.c = r.c; } }
  return [...by.values()];
}
// 화면에 쓸 일봉과 주봉. 주봉은 오래된 구간은 받아 둔 주봉으로, 최근 구간은 일봉을 묶어서 만든다.
export function chartRows(rec) {
  const daily = adjustRows(toRows(rec.daily), rec.splits), old = adjustRows(toRows(rec.weekly), rec.splits), mine = weeksOf(daily);
  const from = mine.length ? (old.length ? addDays(mine[0].m, weekday(daily[0].d) === 1 ? 0 : 7) : mine[0].m) : "9999";
  const weekly = old.filter((w) => mondayOf(w.d) < from).concat(mine.filter((w) => w.m >= from)).map(({ d, o, h, l, c }) => ({ d, o, h, l, c }));
  return { daily, weekly };
}

// ---------- 받아 두기 ----------
const blank = (t) => ({ ticker: t, daily: {}, weekly: null, splits: null, splitsAt: null, name: null, missing: null });
const lastOf = (rec) => { const k = Object.keys(rec.daily); return k.length ? k.reduce((a, b) => (a > b ? a : b)) : ""; };
function jumped(rec) {
  const r = toRows(rec.daily).slice(-12);
  return r.some((x, i) => i && Math.abs(Math.log(x.c / r[i - 1].c)) > JUMP && !(rec.splits || []).some((s) => s.d > r[i - 1].d && s.d <= x.d));
}
export async function updatePrices({ tickers, bench, dir, key, known = () => null, now = new Date(), offline = false }) {
  await mkdir(dir, { recursive: true });
  const all = [...new Set([bench, ...tickers])], recs = {}, dirty = new Set();
  for (const t of all) recs[t] = { ...blank(t), ...(await readJson(join(dir, t + ".json"), {})) };
  const done = (state) => ({ state, recs, asof: lastOf(recs[bench]) || null, missing: tickers.filter((t) => recs[t].missing && !lastOf(recs[t])) });
  if (offline) return done("ok");
  if (!key) return done("nokey");

  const session = lastSession(now), coin = coinDay(now), asked = new Set(), ny = newYork(now), qFile = join(dir, "_quota.json"), q = await readJson(qFile, {});
  const av = new AlphaVantage(key, q.date === ny.date ? q.used : 0);
  const daily = async (t) => {
    const c = isCoin(t), rec = recs[t], to = c ? coin : session;
    const r = await av.get(c ? { function: "DIGITAL_CURRENCY_DAILY", symbol: t.slice(0, -4), market: "USD" } : { function: "TIME_SERIES_DAILY", symbol: t, outputsize: "compact" });
    if (r.kind === "ok") {
      const got = series(r.data);
      asked.add(t);
      for (const d of Object.keys(got)) if (d <= to) rec.daily[d] = got[d]; else delete got[d];      // 끝나지 않은 날의 값은 버린다
      if (c) rec.weekly = Object.fromEntries(weeksOf(toRows(got)).slice(-320).map((w) => [w.d, [w.o, w.h, w.l, w.c]]));   // 코인은 일봉이 처음부터 다 오므로 오래된 주봉도 여기서 만든다
      for (const d of Object.keys(rec.daily).sort().slice(0, -800)) delete rec.daily[d];
      if (Object.keys(got).length) { rec.missing = null; dirty.add(t); }
    } else if (r.kind === "notfound" || (c && r.kind === "premium")) { rec.missing = ny.date; dirty.add(t); }
  };
  if (lastOf(recs[bench]) < session) await daily(bench);
  const fresh = lastOf(recs[bench]) || session, due = (t) => (isCoin(t) ? coin : fresh);
  const need = tickers.filter((t) => lastOf(recs[t]) < due(t) && !(recs[t].missing && addDays(recs[t].missing, 3) > ny.date)).sort((a, b) => (lastOf(recs[a]) < lastOf(recs[b]) ? -1 : lastOf(recs[a]) > lastOf(recs[b]) ? 1 : 0));
  for (const t of need) if (av.left() > 0) await daily(t);
  for (const t of all) {
    const rec = recs[t];
    if (isCoin(t) || av.left() <= 0 || !lastOf(rec) || (rec.splitsAt && !(jumped(rec) && rec.splitsAt < ny.date))) continue;
    const r = await av.get({ function: "SPLITS", symbol: t });
    if (r.kind === "ok" && Array.isArray(r.data.data)) { rec.splits = r.data.data.map((s) => ({ d: String(s.effective_date), f: Number(s.split_factor) })).filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s.d) && s.f > 0); rec.splitsAt = ny.date; dirty.add(t); }
    else if (r.kind === "notfound" || r.kind === "premium") { rec.splits = rec.splits || []; rec.splitsAt = ny.date; dirty.add(t); }
  }
  for (const t of tickers) {
    const rec = recs[t]; if (isCoin(t) || av.left() <= 0 || rec.weekly || !lastOf(rec)) continue;
    const r = await av.get({ function: "TIME_SERIES_WEEKLY", symbol: t });
    if (r.kind === "ok") { const w = series(r.data), keep = Object.keys(w).sort().slice(-320); rec.weekly = Object.fromEntries(keep.map((d) => [d, w[d]])); dirty.add(t); }
    else if (r.kind === "notfound" || r.kind === "premium") { rec.weekly = {}; dirty.add(t); }
  }
  for (const t of tickers) {
    const rec = recs[t]; if (isCoin(t) || av.left() <= 0 || rec.name || known(t) || !lastOf(rec)) continue;
    const r = await av.get({ function: "SYMBOL_SEARCH", keywords: t });
    if (r.kind === "ok") { const m = (r.data.bestMatches || []).find((x) => x["1. symbol"] === t); rec.name = m ? String(m["2. name"]).slice(0, 80) : t; dirty.add(t); }
  }
  for (const t of dirty) await writeFile(join(dir, t + ".json"), JSON.stringify(recs[t]), "utf8");
  await writeFile(qFile, JSON.stringify({ date: ny.date, used: av.used }), "utf8");
  const late = tickers.some((t) => !recs[t].missing && !asked.has(t) && lastOf(recs[t]) < due(t));
  const out = done(av.stop === "badkey" ? "badkey" : late ? (av.failed ? "error" : "limit") : "ok");
  out.used = av.used; out.failed = av.failed;
  return out;
}
