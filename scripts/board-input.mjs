// 대시보드의 추가 창에서 보낸 입력을 장부(data/manual/board.json)에 반영한다. 깃허브 자동 실행(board-input.yml)이 부른다.
//   node scripts/board-input.mjs apply   열려 있는 입력을 모두 읽어 반영하고, 답글로 쓸 내용을 준비한다
//   node scripts/board-input.mjs reply   답글을 달고 닫는다
// 저장소 주인과 초대받은 사람(협업자)이 보낸 것만 받는다. 앞서 처리하지 못한 입력이 있으면 함께 처리한다.
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import "../web/board-core.js";

const C = globalThis.BCBoard;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BOARD = process.env.BOARD_FILE || join(ROOT, "data", "manual", "board.json");
const REPLIES = join(process.env.RUNNER_TEMP || tmpdir(), "board-replies.json");
const API = (process.env.GITHUB_API_URL || "https://api.github.com") + "/repos/" + (process.env.GITHUB_REPOSITORY || C.REPO);
const [OWNER, NAME] = C.REPO.split("/"), SITE = `https://${OWNER.toLowerCase()}.github.io/${NAME}/`;
const ALLOWED = ["OWNER", "MEMBER", "COLLABORATOR"];

async function api(path, method = "GET", body) {
  const res = await fetch(API + path, { method, headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + process.env.GITHUB_TOKEN, "X-GitHub-Api-Version": "2022-11-28", ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${method} ${path.split("?")[0]} HTTP ${res.status}`);
  return res.json();
}
const mine = (x) => x && !x.pull_request && x.state !== "closed" && String(x.title).startsWith(C.TITLE) && ALLOWED.includes(x.author_association);

async function apply() {
  const list = (await api("/issues?state=open&sort=created&direction=asc&per_page=100")).filter(mine);
  // 방금 열린 것이 목록에 아직 안 잡혔을 수 있어 실행을 일으킨 이슈도 확인한다
  const ev = process.env.GITHUB_EVENT_PATH ? JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, "utf8")).issue : null;
  if (mine(ev) && !list.some((x) => x.number === ev.number)) list.push(ev);
  let board = { ...C.emptyBoard(), ...JSON.parse(await readFile(BOARD, "utf8").catch(() => "{}")) };
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), before = JSON.stringify(board), replies = [];   // 날짜는 한국 시각으로 본다
  for (const x of list) {
    const req = C.parseBody(x.body);
    if (!req) { replies.push({ number: x.number, text: "입력을 읽지 못해 반영하지 않았습니다. 대시보드의 추가 창에서 다시 보내 주세요." }); continue; }
    const r = C.apply(board, req, x.created_at || new Date().toISOString(), today);
    board = r.board;
    replies.push({ number: x.number, text: (r.ok ? `대시보드에 반영했습니다. 화면을 다시 만드는 중이라 2~5분 뒤에 보입니다.\n\n${SITE}dashboard.html` : "반영하지 못했습니다.") + (r.notes.length ? "\n\n" + r.notes.map((n) => "- " + n).join("\n") : "") });
  }
  if (JSON.stringify(board) !== before) await writeFile(BOARD, JSON.stringify(board, null, 1) + "\n", "utf8");
  await writeFile(REPLIES, JSON.stringify(replies), "utf8");
  console.log(`대시보드 입력 ${list.length}건을 읽었습니다.`);
}
async function reply() {
  for (const r of JSON.parse(await readFile(REPLIES, "utf8").catch(() => "[]"))) {
    await api(`/issues/${Number(r.number)}/comments`, "POST", { body: r.text });
    await api(`/issues/${Number(r.number)}`, "PATCH", { state: "closed" });
  }
}
const run = { apply, reply }[process.argv[2]];
if (!run) { console.error("apply 또는 reply 를 붙여 실행합니다."); process.exit(1); }
run().catch((e) => { console.error("대시보드 입력 처리 오류: " + e.message); process.exit(1); });
