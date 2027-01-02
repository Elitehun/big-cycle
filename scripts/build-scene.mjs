// 세 화면의 바탕 그림을 만든다: web/scene-night.svg(밤), web/scene-mist.svg(안개 낀 낮)
// 사진이 아니라 계산으로 그린 그림이다. 가장 먼 능선이 사이클 곡선이다: 천천히 오르고 빨리 내린다.
// 모양이나 색을 바꾸고 싶을 때만 아래 숫자를 고치고 node scripts/build-scene.mjs 를 한 번 실행한다.
import { writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..", "web");
const W = 1600, T = 1000, HZ = 360;   // 가로, 세로, 수면이 시작되는 높이

// 먼 능선부터 가까운 능선까지. at 은 [가로 위치, 높이(0~1)]
const HILLS = [
  { base: 322, amp: 266, at: [[0, 0.3], [150, 0.4], [300, 0.25], [520, 0.35], [640, 0.3], [1060, 0.97], [1200, 0.52], [1380, 0.8], [1500, 0.46], [1600, 0.55]] },
  { base: 334, amp: 196, at: [[0, 0.5], [210, 0.62], [420, 0.32], [760, 0.42], [890, 0.34], [1270, 0.84], [1420, 0.46], [1600, 0.7]] },
  { base: 346, amp: 132, at: [[0, 0.62], [120, 0.7], [360, 0.28], [600, 0.52], [820, 0.32], [1080, 0.56], [1340, 0.38], [1600, 0.94]] },
  { base: 356, amp: 82, at: [[0, 0.9], [260, 0.4], [520, 0.58], [900, 0.28], [1200, 0.52], [1600, 0.64]] },
  { base: 362, amp: 30, at: [[0, 0.9], [330, 0.4], [700, 0.62], [1100, 0.3], [1600, 0.8]] }
];
// 색: 하늘(위, 가운데, 수평선), 능선(꼭대기, 밑동), 물(수평선, 가운데, 아래), 안개
const NIGHT = { sky: ["#0A1219", "#1B2F3C", "#5E8192"], hill: [["#39566A", "#7C9CAB"], ["#28414F", "#587886"], ["#1B303C", "#385461"], ["#122129", "#213640"], ["#09131A", "#101D25"]], sea: ["#2C4654", "#14232D", "#070C11"], fog: "#9DBCCA", fogA: 0.3, ripple: "#CFE3EE" };
const MIST = { sky: ["#8093A0", "#A9BAC3", "#E3EAEC"], hill: [["#8FA5B1", "#DCE5E8"], ["#718996", "#BFCDD3"], ["#546C79", "#97ACB6"], ["#3C525F", "#6C838F"], ["#2A3D48", "#394E59"]], sea: ["#A3B5BD", "#627984", "#33474F"], fog: "#F0F5F6", fogA: 0.6, ripple: "#FFFFFF" };

// 정한 점들을 부드럽게 잇고 잔굴곡을 얹는다
function ridge(h, k) {
  const P = h.at, s = k * 2.3 + 1;
  let d = `M0 ${T}`, j = 0;
  for (let x = 0; x <= W; x += 4) {
    while (j < P.length - 2 && x > P[j + 1][0]) j++;
    const t = (x - P[j][0]) / (P[j + 1][0] - P[j][0]), e = (1 - Math.cos(Math.PI * t)) / 2;
    const n = 0.5 * Math.sin(x * 0.023 + s) + 0.3 * Math.sin(x * 0.051 + s * 2.1) + 0.2 * Math.sin(x * 0.11 + s * 3.7) + 0.13 * Math.sin(x * 0.23 + s * 5.3);
    d += `L${x} ${(h.base - h.amp * (P[j][1] + (P[j + 1][1] - P[j][1]) * e + n * 0.055)).toFixed(1)}`;
  }
  return d + `L${W} ${T}Z`;
}
const grad = (id, y1, y2, stops) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${y1}" y2="${y2}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? "" : ` stop-opacity="${a}"`}/>`).join("")}</linearGradient>`;

function scene(c) {
  const sea = T - HZ;
  const defs = grad("sky", 0, HZ, [[0, c.sky[0]], [0.5, c.sky[1]], [1, c.sky[2]]]) + grad("sea", HZ, T, [[0, c.sea[0]], [0.45, c.sea[1]], [1, c.sea[2]]]) + grad("fog", HZ - 70, HZ + 90, [[0, c.fog, 0], [0.45, c.fog, c.fogA], [1, c.fog, 0]]) +
    HILLS.map((h, i) => grad("h" + i, h.base - h.amp, HZ, [[0, c.hill[i][0]], [1, c.hill[i][1]]])).join("") +
    `<filter id="soft" x="-5%" y="-20%" width="110%" height="140%"><feGaussianBlur stdDeviation="4 11"/></filter><clipPath id="up"><rect width="${W}" height="${HZ}"/></clipPath><clipPath id="down"><rect y="${HZ}" width="${W}" height="${sea}"/></clipPath>`;
  const hills = HILLS.map((h, i) => `<path d="${ridge(h, i)}" fill="url(#h${i})"/>`).join("\n");
  let ripple = "";
  for (let i = 0; i < 30; i++) {
    const y = HZ + 12 + Math.pow(i / 30, 1.6) * sea;
    ripple += `<rect x="${(i * 397) % 1300 - 60}" y="${y.toFixed(1)}" width="${160 + (i * 211) % 560}" height="${(0.8 + i * 0.05).toFixed(2)}" opacity="${(0.03 + 0.09 * (1 - i / 30)).toFixed(3)}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${T}" viewBox="0 0 ${W} ${T}">
<defs>${defs}</defs>
<rect width="${W}" height="${HZ}" fill="url(#sky)"/>
<g id="hills" clip-path="url(#up)">
${hills}
</g>
<rect y="${HZ}" width="${W}" height="${sea}" fill="url(#sea)"/>
<g clip-path="url(#down)"><use href="#hills" transform="translate(0 ${2 * HZ}) scale(1 -1)" opacity=".5" filter="url(#soft)"/><g fill="${c.ripple}">${ripple}</g></g>
<rect y="${HZ - 70}" width="${W}" height="160" fill="url(#fog)"/>
</svg>
`;
}
for (const [name, c] of [["night", NIGHT], ["mist", MIST]]) await writeFile(join(WEB, `scene-${name}.svg`), scene(c), "utf8");
console.log("바탕 그림 2장을 만들었습니다: web/scene-night.svg, web/scene-mist.svg");
