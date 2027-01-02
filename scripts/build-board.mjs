// BIG CYCLE 대시보드 자료 만들기
// 실행: node scripts/build-board.mjs            (종가를 새로 받음. ALPHAVANTAGE_API_KEY 필요, 없으면 위치만 만든다)
//                                               (비트코인 ETF 자금까지 넣으려면 COINMICO_API_KEY)
//       node scripts/build-board.mjs --offline  (받아 둔 자료만 씀)
// 결과: web/board-data.js (현황판·주식맵·홈 화면이 읽는 파일), web/prices/<티커>.js (차트가 읽는 파일)
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { updatePrices, chartRows, splitFactorAfter, isCoin } from "./prices.mjs";
import { coinCycle } from "./coin-cycle.mjs";
import "../web/board-core.js";
import "../web/tickers.js";

const C = globalThis.BCBoard, TK = globalThis.BCTickers;
try { await import("../web/us-tickers.js"); TK.load(globalThis.BC_US_TICKERS); } catch { /* 전체 목록이 없으면 이름만 티커로 보인다 */ }
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const argVal = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const BOARD = argVal("--board", join(ROOT, "data", "manual", "board.json"));
const RAW = argVal("--raw", join(ROOT, "data", "raw", "prices"));
const WEB = argVal("--web", join(ROOT, "web"));
const STATE = argVal("--state", join(ROOT, "data", "state", "board-prices.json"));
// 설정일 종가 기록은 깃허브 자동 실행에서만 파일로 남긴다. PC에서 돌릴 때는 읽기만 한다.
const SAVE_STATE = !!process.env.GITHUB_ACTIONS || args.includes("--save-state");
const readJson = async (file, fallback) => { try { return JSON.parse(await readFile(file, "utf8")); } catch (e) { if (e.code === "ENOENT") return fallback; throw e; } };
const r4 = (v) => (v === null || v === undefined ? null : Math.round(v * 1e4) / 1e4);
const rp = (v) => (v === null || v === undefined || v >= 1 ? r4(v) : Number(v.toPrecision(6)));      // 1달러가 안 되는 코인은 자릿수를 더 남긴다
const r6 = (v) => (v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 1e6) / 1e6);
const onOrAfter = (rows, d) => (rows.length && rows[0].d <= d ? rows.find((r) => r.d >= d) || null : null);   // 자료가 그날을 덮고 있을 때만 찾는다
const upTo = (rows, d) => { for (let i = rows.length - 1; i >= 0; i--) if (rows[i].d <= d) return rows[i]; return null; };

// 종목 하나의 설정일 종가, 최근 종가, 수익률. 한 번 정해진 설정일 종가는 state 에 적어 두고, 자료가 그날을 벗어나면 그 기록을 쓴다.
// 코인은 주말에도 종가가 있으므로, 견주는 S&P500은 그날이나 그 직전 거래일 종가를 쓴다.
export function measure(h, rec, rows, spy, state) {
  const at = (d, box) => {
    const hit = onOrAfter(rows, d), old = box[h.id] && box[h.id].on === d ? box[h.id] : null;   // on: 어느 설정일로 정한 값인지. 설정일을 고치면 다시 정한다
    if (hit) { const s = upTo(spy, hit.d); box[h.id] = { on: d, d: hit.d, c: rec.daily[hit.d][3], s: s && (s.d === hit.d || isCoin(h.ticker)) ? r4(s.c) : old ? old.s : null }; return { d: hit.d, c: hit.c, s: box[h.id].s }; }
    return old ? { d: old.d, c: old.c / splitFactorAfter(rec.splits, old.d), s: old.s } : null;
  };
  const last = rows[rows.length - 1] || null, prev = rows[rows.length - 2] || null, base = at(h.date, state.base);
  if (!last && !base) return { status: rec.missing ? "missing" : "wait" };
  const show = (x) => (x ? { d: x.d, c: rp(x.c) } : null);
  if (!base) return { status: "wait", last: show(last), day: last && prev ? r6(last.c / prev.c - 1) : null };
  const end = h.end ? at(h.end, state.end) : null, to = end || last;
  if (!to || to.d < base.d) return { status: "wait", base: show(base) };
  const s = end ? end.s : (upTo(spy, to.d) || {}).c;
  return { status: "ok", base: show(base), last: show(last), end: show(end), ret: r6(to.c / base.c - 1), day: last && prev ? r6(last.c / prev.c - 1) : null, bench: base.s && s ? r6(s / base.s - 1) : null };
}

// 홈 화면의 Economic 칸: 상황판 자료(web/data.js)에서 지금 위치만 가져온다
async function economy() {
  try {
    const t = await readFile(join(WEB, "data.js"), "utf8"), D = JSON.parse(t.slice(t.indexOf("window.BC_DATA = ") + 17).trim().replace(/;$/, "")), q = D.quad;
    if (!q || !q.now) return null;
    const path = []; for (let i = Math.max(0, q.now.index - 23); i <= q.now.index; i++) if (q.econ[i] !== null && q.liq[i] !== null) path.push([q.econ[i], q.liq[i]]);
    return { name: q.now.q, month: q.now.month, cut: q.cut, path, alarm: D.alert ? D.alert.on : null };
  } catch { return null; }
}

export async function build({ now = new Date() } = {}) {
  const board = { ...C.emptyBoard(), ...(await readJson(BOARD, {})) }, state = { base: {}, end: {}, ...(await readJson(STATE, {})) };
  const active = board.holdings.filter((h) => !h.end), tickers = [...new Set(board.holdings.map((h) => h.ticker))];
  // 빼고 나서 끝낸 날 종가까지 정해진 종목은 더 받지 않는다
  const live = [...new Set(board.holdings.filter((h) => !h.end || !state.end[h.id] || state.end[h.id].on !== h.end).map((h) => h.ticker))];
  const got = await updatePrices({ tickers: live, bench: C.BENCH, dir: RAW, key: (process.env.ALPHAVANTAGE_API_KEY || "").trim(), known: (t) => TK.get(t), now, offline: args.includes("--offline") || !live.length });
  const rest = await updatePrices({ tickers, bench: C.BENCH, dir: RAW, offline: true });   // 이미 뺀 종목의 차트는 받아 둔 자료로
  const recs = { ...rest.recs, ...got.recs }, spy = chartRows(recs[C.BENCH]).daily, metrics = {}, names = {};
  await rm(join(WEB, "prices"), { recursive: true, force: true }); await mkdir(join(WEB, "prices"), { recursive: true });
  const pack = (rows) => rows.map((r) => [Number(r.d.replace(/-/g, "")), rp(r.o), rp(r.h), rp(r.l), rp(r.c)]);
  for (const t of tickers) {
    const rec = recs[t], rows = chartRows(rec);
    const known = TK.get(t); if (!known || known.full) { const n = known ? known.n : rec.name; if (n) names[t] = n; }   // 한글 이름이 없는 종목만 영문 이름을 함께 보낸다
    for (const h of board.holdings.filter((x) => x.ticker === t)) metrics[h.id] = measure(h, rec, rows.daily, spy, state);
    if (rows.daily.length) await writeFile(join(WEB, "prices", t + ".js"), "window.BC_PRICES=window.BC_PRICES||{};window.BC_PRICES[" + JSON.stringify(t) + "]=" + JSON.stringify({ d: pack(rows.daily), w: pack(rows.weekly.slice(-270)) }) + ";\n", "utf8");
  }
  const coins = live.filter(isCoin).map((t) => Object.keys(recs[t].daily).sort().pop()).filter(Boolean).sort();
  const cycle = await coinCycle({ dir: RAW, etfKey: (process.env.COINMICO_API_KEY || "").trim(), now, offline: args.includes("--offline") });
  for (const box of [state.base, state.end]) for (const id of Object.keys(box)) if (!C.byId(board.holdings, id)) delete box[id];
  const data = { generated: now.toISOString(), board, metrics, names, prices: { state: live.length ? got.state : "ok", asof: got.asof, coin: coins.pop() || null, missing: got.missing }, coin: cycle.data, econ: await economy() };
  await writeFile(join(WEB, "board-data.js"), "// 자동 생성 파일. 직접 고치지 않는다. 만든 시각: " + data.generated + "\nwindow.BC_BOARD = " + JSON.stringify(data).replace(/</g, "\\u003c") + ";\n", "utf8");
  if (SAVE_STATE) { await mkdir(dirname(STATE), { recursive: true }); await writeFile(STATE, JSON.stringify(state, null, 1) + "\n", "utf8"); }
  const n = Object.values(metrics), count = (s) => n.filter((m) => m.status === s).length;
  console.log(`대시보드: 위치 ${board.subjects.filter((s) => !s.end).length}개, ETF·종목 ${active.length}개 (종가 있음 ${count("ok")}, 대기 ${count("wait")}, 찾지 못함 ${count("missing")}) · 가격 상태 ${data.prices.state} · 최근 종가일 ${got.asof || "없음"}${got.used === undefined ? "" : ` · 오늘 쓴 요청 ${got.used}번`}`);
  console.log("비트코인 사이클: " + (cycle.data ? `${cycle.data.asof} MVRV ${cycle.data.mvrv}, 반감기 뒤 ${cycle.data.days}일, 실현 시총 석 달 ${(cycle.data.rc90 * 100).toFixed(1)}% · ETF 자금 ${cycle.data.etf ? cycle.data.etf.asof : "없음(" + cycle.data.etfState + ")"}` : "자료 없음") + (cycle.notes.length ? " · " + cycle.notes.join(", ") : ""));
  if (got.state === "nokey" && live.length) console.log("ALPHAVANTAGE_API_KEY 가 없어 종가를 받지 않았습니다.");
  return data;
}

const direct = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (direct) build().catch((e) => { console.error("대시보드 자료를 만들지 못했습니다: " + e.message); process.exit(1); });
