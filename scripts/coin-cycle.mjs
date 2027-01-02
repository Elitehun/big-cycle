// 비트코인 사이클의 오늘 수치: MVRV, 반감기 뒤 날수, 실현 시총의 증감, 미국 ETF 자금
//  - 가격·MVRV·공급량: Coin Metrics 공개 자료(CC BY-NC 4.0). 열쇠가 필요 없다.
//  - 미국 현물 비트코인 ETF 순유입: Coinmico 무료 키(COINMICO_API_KEY). 키가 없으면 ETF 칸만 비워 둔다.
//  - 단계를 나누는 경계와 판정 규칙은 web/board-core.js 의 C.COIN, C.coinRead 에 있다.
// 받지 못하면 앞서 받아 둔 값을 쓰고, 그 값의 날짜를 그대로 보여 준다.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";

const CM = process.env.CM_BASE_URL || "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics";
const ETF = process.env.COINMICO_BASE_URL || "https://api.coinmico.com/v1/etf-flows/btc";
const FROM = "2022-01-01";                               // MVRV가 마지막으로 1배 아래였던 때를 늘 품을 만큼
// 반감기는 정해진 수량이 나올 때마다 온다. 지난 날짜는 적어 두고, 다음부터는 공급량이 그 수량을 넘은 날로 찾는다.
const HALVING = [[10500000, "2012-11-28"], [15750000, "2016-07-09"], [18375000, "2020-05-11"], [19687500, "2024-04-20"], [20343750, null], [20671875, null]];
const DAY = 86400000;
const gap = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / DAY);
const plus = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
const round = (v, n) => Math.round(v * 10 ** n) / 10 ** n;
const readJson = async (file, fallback) => { try { return JSON.parse(await readFile(file, "utf8")); } catch { return fallback; } };

// rows: [{ d, m(MVRV), p(가격), s(공급량) }] 날짜순. 하루도 빠지지 않은 자료여야 한다.
export function cycleNumbers(rows) {
  const n = rows.length, last = rows[n - 1];
  if (n < 200 || gap(rows[n - 200].d, last.d) !== 199) return null;      // 중간이 빈 자료로는 계산하지 않는다
  const cap = (r) => (r.p * r.s) / r.m, at = (k) => rows[n - 1 - k];     // 실현 시총 = 시가총액 ÷ MVRV
  let i = n - 1, peak = 0; while (i >= 0 && rows[i].m >= 1) { peak = Math.max(peak, rows[i].m); i--; }
  const past = HALVING.map(([q, d]) => d || (rows.find((r) => r.s >= q) || {}).d).filter((d) => d && d <= last.d), half = past[past.length - 1], next = HALVING[past.length];
  const speed = (50 / 2 ** past.length) * 144;                           // 하루에 새로 나오는 수량: 10분에 한 번씩, 반감기마다 절반
  return {
    asof: last.d, price: round(last.p, 2), cost: round(last.p / last.m, 2), mvrv: round(last.m, 4), peak: round(peak, 4), above: n - 1 - i,
    half, days: gap(half, last.d), next: next ? plus(last.d, Math.round((next[0] - last.s) / speed)) : null,
    rc90: round(cap(last) / cap(at(90)) - 1, 5), rc30: round(cap(last) / cap(at(30)) - 1, 5)
  };
}
// days: [{ day, net }] 거래일마다 한 줄. 최근 30일과 90일(달력 날수) 순유입 합계
export function etfNumbers(days, today) {
  const a = (days || []).map((x) => ({ d: String(x && x.day).slice(0, 10), v: x && x.net })).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.d) && typeof x.v === "number" && Number.isFinite(x.v)).sort((x, y) => (x.d < y.d ? -1 : 1));
  const last = a[a.length - 1];
  if (!last || gap(last.d, today) > 10 || gap(a[0].d, last.d) < 90) return null;      // 오래됐거나 석 달이 안 되면 쓰지 않는다
  const sum = (k) => round(a.reduce((s, x) => (gap(x.d, last.d) < k ? s + x.v : s), 0) / 1e6, 1) * 1e6;
  return { asof: last.d, d30: sum(30), d90: sum(90) };
}

async function get(url, headers) {
  for (let turn = 0; ; turn++) {
    try {
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(40000) });
      if (!res.ok) throw Object.assign(new Error("HTTP " + res.status), { status: res.status });
      return await res.json();
    } catch (e) { if (turn >= 2 || (e.status >= 400 && e.status < 500 && e.status !== 429)) throw e; await new Promise((r) => setTimeout(r, 2000 * (turn + 1))); }
  }
}
export async function coinCycle({ dir, etfKey = "", now = new Date(), offline = false }) {
  const file = join(dir, "_coin.json"), old = await readJson(file, {}), today = now.toISOString().slice(0, 10), out = { ...old }, notes = [];
  if (!offline) {
    try {
      const j = await get(CM + "?" + new URLSearchParams({ assets: "btc", metrics: "CapMVRVCur,PriceUSD,SplyCur", frequency: "1d", start_time: FROM, page_size: "10000" }));
      const rows = (j.data || []).map((r) => ({ d: String(r.time).slice(0, 10), m: Number(r.CapMVRVCur), p: Number(r.PriceUSD), s: Number(r.SplyCur) })).filter((r) => r.m > 0 && r.p > 0 && r.s > 0).sort((a, b) => (a.d < b.d ? -1 : 1));
      const x = cycleNumbers(rows);
      if (x) out.btc = x; else notes.push("비트코인 자료가 비어 있음");
    } catch (e) { notes.push("비트코인 자료를 받지 못함(" + (e.status || "연결 오류") + ")"); }
    if (etfKey) {
      try {
        const j = await get(ETF, { "x-api-key": etfKey }), x = etfNumbers((j.data || j).days, today);
        out.etf = x || out.etf; out.etfState = x ? "ok" : "error"; if (!x) notes.push("ETF 자금 자료가 비어 있음");
      } catch (e) { out.etfState = e.status === 401 || e.status === 403 ? "badkey" : "error"; notes.push("ETF 자금을 받지 못함(" + (e.status || "연결 오류") + ")"); }
    } else { out.etfState = "nokey"; delete out.etf; }
    await mkdir(dir, { recursive: true }); await writeFile(file, JSON.stringify(out), "utf8");
  }
  if (!out.btc) return { data: null, notes };
  const e = out.etf && gap(out.etf.asof, today) <= 14 ? out.etf : null;      // 두 주 넘게 새로 받지 못한 ETF 값은 보여 주지 않는다
  return { data: { ...out.btc, etf: e, etfState: out.etfState || "nokey" }, notes };
}
