// 주식맵의 네모 나누기와 색. 대시보드와 홈 화면의 작은 그림이 같이 쓴다.
(function (root) {
  "use strict";
  var T = {};

  // 넓이가 값에 비례하면서 되도록 정사각형에 가깝게 나눈다(squarified treemap)
  T.squarify = function (items, x, y, w, h) {
    var out = [], total = items.reduce(function (s, i) { return s + i.v; }, 0);
    if (!total || w <= 0 || h <= 0) return out;
    var k = (w * h) / total, rest = items.slice().sort(function (a, b) { return b.v - a.v; });
    var worst = function (row, side) {
      var s = 0, mx = 0, mn = Infinity;
      row.forEach(function (i) { var a = i.v * k; s += a; if (a > mx) mx = a; if (a < mn) mn = a; });
      return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn));
    };
    while (rest.length) {
      var side = Math.min(w, h), row = [rest.shift()];
      while (rest.length && worst(row.concat([rest[0]]), side) <= worst(row, side)) row.push(rest.shift());
      var area = row.reduce(function (s, i) { return s + i.v * k; }, 0), thick = area / side, pos = 0;
      row.forEach(function (i) {
        var len = (i.v * k) / thick;
        out.push(w >= h ? { x: x, y: y + pos, w: thick, h: len, item: i } : { x: x + pos, y: y, w: len, h: thick, item: i });
        pos += len;
      });
      if (w >= h) { x += thick; w -= thick; } else { y += thick; h -= thick; }
    }
    return out;
  };

  // 묶음(사이클 항목)별로 큰 네모를 나누고, 그 안을 다시 종목으로 나눈다. head 는 묶음 이름 줄의 높이.
  T.layout = function (groups, W, H, head, gap) {
    var g = groups.map(function (x) { return { v: x.items.reduce(function (s, i) { return s + i.v; }, 0), group: x }; }).filter(function (x) { return x.v > 0; });
    return T.squarify(g, 0, 0, W, H).map(function (r) {
      var bx = { x: r.x, y: r.y, w: r.w, h: r.h, group: r.item.group };
      var top = Math.min(head, r.h * 0.4);
      bx.head = top;
      bx.tiles = T.squarify(bx.group.items, r.x, r.y + top, r.w, r.h - top).map(function (t) {
        return { x: t.x + gap / 2, y: t.y + gap / 2, w: Math.max(0, t.w - gap), h: Math.max(0, t.h - gap), item: t.item };
      });
      return bx;
    });
  };

  // ---------- 색: 오르면 빨강, 내리면 파랑, 0이면 회색(국내 증권 화면과 같은 방향) ----------
  var lin = function (c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  var gam = function (c) { c = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; return Math.round(Math.max(0, Math.min(1, c)) * 255); };
  var lab = function (hex) {
    var n = parseInt(hex.slice(1), 16), r = lin(n >> 16), g = lin((n >> 8) & 255), b = lin(n & 255);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  };
  var rgb = function (o) {
    var l = Math.pow(o[0] + 0.3963377774 * o[1] + 0.2158037573 * o[2], 3), m = Math.pow(o[0] - 0.1055613458 * o[1] - 0.0638541728 * o[2], 3), s = Math.pow(o[0] - 0.0894841775 * o[1] - 1.291485548 * o[2], 3);
    return "rgb(" + gam(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) + "," + gam(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) + "," + gam(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s) + ")";
  };
  T.UP = "#C23B3B"; T.DOWN = "#2F66C4"; T.FLAT = "#2A2E36";
  var U = lab(T.UP), D = lab(T.DOWN), F = lab(T.FLAT);
  // v: 수익률(0.12 = 12%), full: 색이 가장 진해지는 수익률
  // 조금만 움직여도 빨강·파랑이 분명하게 보이도록 절반 넘는 진하기(0.55)에서 시작한다. 화면에 0.0%로 적히는 값만 회색이다
  T.color = function (v, full) {
    if (v === null || v === undefined || Number(Math.abs(v * 100).toFixed(1)) === 0) return T.FLAT;
    var t = Math.min(1, Math.abs(v) / full), p = v < 0 ? D : U, k = 0.55 + 0.45 * Math.pow(t, 0.75);
    return rgb([0, 1, 2].map(function (i) { return F[i] + (p[i] - F[i]) * k; }));
  };
  root.BCTreemap = T;
})(typeof window !== "undefined" ? window : globalThis);
