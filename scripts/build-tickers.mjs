// 티커 찾기 목록 만들기: 미국에 상장된 주식과 ETF 전체를 web/us-tickers.js 로 만든다.
// 실행: node scripts/build-tickers.mjs
// 출처: 나스닥이 공개하는 상장 종목 목록을 옮겨 담은 공개 저장소(datasets/nasdaq-listings, datasets/nyse-other-listings)
// 받지 못하거나 내용이 이상하면 저장소에 있는 목록을 그대로 쓴다.
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "web", "us-tickers.js");
const BASE = process.env.TICKER_BASE_URL || "https://raw.githubusercontent.com/datasets/";
const FILES = [["nasdaq-listings/main/data/nasdaq-listed-symbols.csv", "Symbol"], ["nyse-other-listings/main/data/other-listed.csv", "ACT Symbol"]];

export function parseCsv(text) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift() || [];
  return rows.filter((r) => r.length >= head.length).map((r) => Object.fromEntries(head.map((h, k) => [h, r[k]])));
}
// 우선주, 신주인수권, 유닛, 채권처럼 보통주나 ETF가 아닌 것
const NOT_STOCK = /\b(warrants?|rights?|units?|preferred|preference|debentures?|notes?|bonds?|subordinated|contingent value|perpetual|trust preferred|fixed[- ]to[- ]floating|fixed[- ]rate reset)\b/i;
const KEEP_UNITS = /\b(common units?|limited partner|limited partnership|partnership units?|depositary units?|units? of beneficial interest|beneficial (unit )?interests?)\b/i;
// 이름 끝이 보통주면 회사 이름에 Bond, Note 같은 말이 있어도 남긴다
const PLAIN = /\b(common stock|common shares?|ordinary shares?|american depositary shares?)\s*(when[- ]issued)?\s*$/i, SIDE = /\b(warrants?|rights?|units?|preferred|preference)\b/i;
export function cleanName(name, etf) {
  let s = String(name).replace(/[|\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim();
  if (etf) return s.slice(0, 60).trim();
  s = s.split(" - ")[0];
  // "Roblox Corporation Class A Common Stock" 처럼 뒤에 붙는 증권 종류는 뗀다
  s = s.replace(/^(.{3,}?)[\s,]*(\b(class|series) [a-z]\b\s*(sub\S* )?)?(\(?(common st(oc|co)k|common shares?|common units?|ordinary shares?|american depositary|depositary shares?|beneficial unit|ny registry|shares? of beneficial)\b).*$/i, "$1");
  s = s.replace(/[,(]?\s*(each|every) (ads |ordinary share )?(representing|represents).*$/i, "").replace(/\((the )?["“]?(new|netherlands|bermuda|ireland|canada|de|holding company|virginia|ny registry shares|marshall islands)["”]?\)/gi, " ");
  for (let i = 0; i < 4; i++) s = s.replace(/[\s,.-]*\b((new |american |global |sponsored |registered |unsponsored )*(class|series) [a-z](-?\d)?( new)?|(american|global|new york|sponsored|unsponsored)?\s*(depositary|registry|registered) (shares?|receipts?|units?)|ads|adr|(new |voting |non-voting |subordinate |restricted |limited |multiple |ordinary |common |capital )*(common stock|common shares?|common units?|ordinary shares?|ordinary stock|capital stock|voting shares?|shares of beneficial interest|shares?|units?|stock)( of beneficial interest)?( representing limited partner(ship)? interests?)?)\s*[).]?$/i, "");
  s = s.replace(/\s+(common )?new$/i, "").replace(/[\s,]+(class|series) [a-z]\b.*$/i, "").replace(/\s*\((delaware|the)\)$/i, "");
  return (s.replace(/[\s,(-]+$/, "").trim() || String(name).trim()).slice(0, 60);
}
export function build(tables) {
  const map = new Map();
  tables.forEach(([rows, key]) => {
    for (const r of rows) {
      const raw = String(r[key] || "").trim(), name = String(r["Security Name"] || r["Company Name"] || ""), etf = r.ETF === "Y";
      if (r["Test Issue"] === "Y" || !/^[A-Z][A-Z0-9]{0,5}(\.[A-Z])?$/.test(raw)) continue;
      if (/\.[WURZV]$/.test(raw) && !etf) continue;                                 // 신주인수권·유닛·권리·발행 전 거래
      if (!etf && NOT_STOCK.test(name) && !KEEP_UNITS.test(name) && !(PLAIN.test(name) && !SIDE.test(name))) continue;
      const t = raw.replace(".", "-"); if (!map.has(t)) map.set(t, [cleanName(name, etf), etf ? "E" : ""]);
    }
  });
  return [...map].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([t, [n, k]]) => `${t}|${n}|${k}`);
}
export const looksRight = (lines) => lines.length > 7000 && ["AAPL", "NVDA", "BRK-B", "SPY", "QQQ", "RBLX", "CEG", "SNDK"].every((t) => lines.some((l) => l.startsWith(t + "|")));

async function main() {
  const tables = [];
  for (const [path, key] of FILES) {
    const res = await fetch(BASE + path, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error("HTTP " + res.status);
    tables.push([parseCsv(await res.text()), key]);
  }
  const lines = build(tables);
  if (!looksRight(lines)) throw new Error("목록이 예상과 다릅니다(" + lines.length + "개)");
  const old = await readFile(OUT, "utf8").catch(() => "");
  const text = "// 미국 상장 주식·ETF 목록. scripts/build-tickers.mjs 가 만든다. 한 줄에 \"티커|이름|E(ETF)\"\n(typeof window !== \"undefined\" ? window : globalThis).BC_US_TICKERS = `\n" + lines.join("\n").replace(/[`\\$]/g, "") + "\n`;\n";
  if (text !== old) await writeFile(OUT, text, "utf8");
  console.log(`티커 목록: ${lines.length}개 (ETF ${lines.filter((l) => l.endsWith("|E")).length}개)`);
}
const direct = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (direct) main().catch((e) => { console.log("티커 목록을 새로 받지 못해 있던 목록을 씁니다: " + e.message); });
