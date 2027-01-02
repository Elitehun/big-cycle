// 코인 찾기 목록(web/tickers.js)에 새 코인을 넣기 전에, 종가가 실제로 들어오는지 확인하는 도구
// 실행: node scripts/check-coins.mjs BTC,ETH,SOL
//       깃허브에서는 Actions 의 "코인 종가 확인"에서 기호를 적고 실행한다. 코인 하나에 하루 한도(25번) 중 1번을 쓴다.
import { AlphaVantage, series, coinDay } from "./prices.mjs";

const list = [...new Set(String(process.argv[2] || "").toUpperCase().split(/[\s,]+/).map((s) => s.replace(/-USD$/, "")).filter((s) => /^[A-Z0-9]{2,10}$/.test(s)))].slice(0, 25);
const key = (process.env.ALPHAVANTAGE_API_KEY || "").trim();
if (!list.length || !key) { console.error(key ? "확인할 코인 기호를 적어 주세요. 예: BTC,ETH" : "ALPHAVANTAGE_API_KEY 가 없습니다."); process.exit(1); }

const av = new AlphaVantage(key, 0), last = coinDay();
for (const s of list) {
  const r = await av.get({ function: "DIGITAL_CURRENCY_DAILY", symbol: s, market: "USD" });
  if (r.kind !== "ok") { console.log(`${s}: ${{ notfound: "자료 없음", premium: "유료 자료", limit: "하루 한도를 다 씀", badkey: "키가 맞지 않음" }[r.kind] || "받지 못함"}`); if (r.kind === "limit" || r.kind === "badkey") break; continue; }
  const m = series(r.data), d = Object.keys(m).filter((x) => x <= last).sort(), e = d[d.length - 1];
  console.log(e ? `${s}: ${d.length}일치, ${d[0]} ~ ${e}, 마지막 종가 ${m[e][3]}${e < last ? " (늦음)" : ""}` : `${s}: 쓸 수 있는 날이 없음`);
}
