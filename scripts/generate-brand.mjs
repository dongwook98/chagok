// 차곡 브랜드 에셋 생성기 (apps/web/public/brand/*).
// 의존성은 레포에 넣지 않아요. 다시 만들 때:
//   임시 폴더에서 `npm i pretendard opentype.js` 후 이 파일을 복사해
//   node generate-brand.mjs <repo>/apps/web/public/brand <repo>/node_modules/.pnpm/sharp@*/node_modules/sharp
// 생성 후 favicon.ico·favicon.svg(→icon.svg)·apple-touch-icon.png(→apple-icon.png)를 apps/web/src/app/에 복사해요.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import opentype from "opentype.js";

const [, , OUT, SHARP] = process.argv;
const require = createRequire(import.meta.url);
const sharp = require(SHARP);
const FONT_DIR = "node_modules/pretendard/dist/public/static";
const xb = opentype.parse(fs.readFileSync(path.join(FONT_DIR, "Pretendard-ExtraBold.otf")).buffer);
const bd = opentype.parse(fs.readFileSync(path.join(FONT_DIR, "Pretendard-Bold.otf")).buffer);

const C = {
  primary: "#0E8A60",
  primaryOnDark: "#3CC48C",
  text: "#191C1A",
  textOnDark: "#F2F4F3",
  white: "#FFFFFF",
};

// ── 심볼: 24 grid. 같은 길이 막대 3개, 위로 갈수록 오른쪽으로 어긋나고 옅어짐 ──
const BAR = { w: 15, h: 5, r: 2, step: 2 };
const OPACITY = [1, 0.7, 0.4]; // 아래 → 위 (밝은 배경)
const OPACITY_DARK = [1, 0.75, 0.52]; // 어두운 배경: 너무 탁해지지 않게
function symbolBars({ gap = 1.25, fill, x0 = 0, y0 = 0, s = 1, ops = OPACITY }) {
  const total = BAR.h * 3 + gap * 2;
  const top = (24 - total) / 2;
  const left = (24 - (BAR.w + BAR.step * 2)) / 2;
  const n = (v) => +(v * s).toFixed(3);
  return [0, 1, 2]
    .map((i) => {
      const x = x0 + n(left + BAR.step * i);
      const y = y0 + n(top + (BAR.h + gap) * (2 - i));
      const op = ops[i] === 1 ? "" : ` fill-opacity="${ops[i]}"`;
      return `<rect x="${+x.toFixed(3)}" y="${+y.toFixed(3)}" width="${n(BAR.w)}" height="${n(BAR.h)}" rx="${n(BAR.r)}" fill="${fill}"${op}/>`;
    })
    .join("");
}
// 심볼의 실제 잉크 영역 (24 grid 기준)
const SYM = { x: 2.5, w: 19, y: (24 - 17.5) / 2, h: 17.5 };

// ── 워드마크: 글자를 path로 변환 ──
function textPath(font, text, size, trackingEm) {
  let x = 0;
  const parts = [];
  const glyphs = font.stringToGlyphs(text);
  glyphs.forEach((g, i) => {
    parts.push(g.getPath(x, 0, size).toPathData(2));
    x += (g.advanceWidth / font.unitsPerEm) * size;
    if (i < glyphs.length - 1) x += trackingEm * size;
  });
  const d = parts.join("");
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  // tracking 반영된 bbox: 개별 glyph path bbox 합집합
  x = 0;
  glyphs.forEach((g, i) => {
    const b = g.getPath(x, 0, size).getBoundingBox();
    minX = Math.min(minX, b.x1);
    minY = Math.min(minY, b.y1);
    maxX = Math.max(maxX, b.x2);
    maxY = Math.max(maxY, b.y2);
    x += (g.advanceWidth / font.unitsPerEm) * size;
    if (i < glyphs.length - 1) x += trackingEm * size;
  });
  return { d, minX, minY, w: maxX - minX, h: maxY - minY };
}

const svg = (w, h, body, title) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${+w.toFixed(2)} ${+h.toFixed(2)}" width="${Math.round(w)}" height="${Math.round(h)}" role="img" aria-label="${title}">${body}</svg>\n`;

const files = {};

// 심볼 단독
for (const [name, fill] of [
  ["symbol", C.primary],
  ["symbol-dark", C.primaryOnDark],
  ["symbol-white", C.white],
  ["symbol-black", C.text],
]) {
  files[`${name}.svg`] = svg(
    24,
    24,
    symbolBars({ fill, ops: name === "symbol-dark" ? OPACITY_DARK : OPACITY }),
    "차곡",
  );
}

// 워드마크
const KO = textPath(xb, "차곡", 100, -0.04);
const EN = textPath(bd, "chagok", 100, -0.02);
const wm = (t, fill) =>
  `<g transform="translate(${(-t.minX).toFixed(2)} ${(-t.minY).toFixed(2)})"><path d="${t.d}" fill="${fill}"/></g>`;
files["wordmark.svg"] = svg(KO.w, KO.h, wm(KO, C.text), "차곡");
files["wordmark-dark.svg"] = svg(KO.w, KO.h, wm(KO, C.textOnDark), "차곡");
files["wordmark-en.svg"] = svg(EN.w, EN.h, wm(EN, C.text), "chagok");
files["wordmark-en-dark.svg"] = svg(EN.w, EN.h, wm(EN, C.textOnDark), "chagok");

// 가로 조합: 심볼 잉크 높이 = 워드마크 높이 × 1.1, 간격 = 워드마크 높이 × 0.38
function lockup(symFill, textFill, ops = OPACITY) {
  const symInkH = KO.h * 1.1;
  const s = symInkH / SYM.h;
  const symW = SYM.w * s;
  const gap = KO.h * 0.38;
  const H = symInkH;
  const W = symW + gap + KO.w;
  const sx = -SYM.x * s;
  const sy = -SYM.y * s;
  const ty = (H - KO.h) / 2;
  const body =
    symbolBars({ fill: symFill, x0: sx, y0: sy, s, ops }) +
    `<g transform="translate(${(symW + gap - KO.minX).toFixed(2)} ${(ty - KO.minY).toFixed(2)})"><path d="${KO.d}" fill="${textFill}"/></g>`;
  return svg(W, H, body, "차곡");
}
files["logo.svg"] = lockup(C.primary, C.text);
files["logo-dark.svg"] = lockup(C.primaryOnDark, C.textOnDark, OPACITY_DARK);
files["logo-white.svg"] = lockup(C.white, C.white);

// 앱 아이콘: 그린 배경 + 흰 심볼. full-bleed(OS가 마스킹) / rounded(표시용)
function appIcon({ rounded, symbolRatio = 0.56, gap = 1.25 }) {
  const S = 1024;
  const s = (S * symbolRatio) / SYM.w;
  const x0 = (S - SYM.w * s) / 2 - SYM.x * s;
  const y0 = (S - 24 * s) / 2;
  const rx = rounded ? ` rx="${S * 0.225}"` : "";
  return svg(
    S,
    S,
    `<rect width="${S}" height="${S}"${rx} fill="${C.primary}"/>` +
      symbolBars({ fill: C.white, x0, y0, s, gap }),
    "차곡",
  );
}
files["app-icon.svg"] = appIcon({ rounded: false });
files["app-icon-rounded.svg"] = appIcon({ rounded: true });
// 작은 크기(파비콘)용: 심볼을 더 크게, 막대 간격을 넓게
files["favicon.svg"] = appIcon({ rounded: true, symbolRatio: 0.74, gap: 1.6 });

fs.mkdirSync(OUT, { recursive: true });
for (const [n, c] of Object.entries(files)) fs.writeFileSync(path.join(OUT, n), c);

// PNG
const png = (src, size, out) =>
  sharp(Buffer.from(files[src]), { density: 300 })
    .resize(size, size)
    .png()
    .toFile(path.join(OUT, out));
await png("app-icon.svg", 180, "apple-touch-icon.png");
await png("app-icon.svg", 192, "icon-192.png");
await png("app-icon.svg", 512, "icon-512.png");
await png("app-icon.svg", 1024, "app-icon-1024.png");

// favicon.ico (16/32/48, PNG 엔트리)
const sizes = [16, 32, 48];
const bufs = await Promise.all(
  sizes.map((sz) =>
    sharp(Buffer.from(files["favicon.svg"]), { density: 300 }).resize(sz, sz).png().toBuffer(),
  ),
);
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let off = header.length;
sizes.forEach((sz, i) => {
  const e = 6 + 16 * i;
  header.writeUInt8(sz, e);
  header.writeUInt8(sz, e + 1);
  header.writeUInt8(0, e + 2);
  header.writeUInt8(0, e + 3);
  header.writeUInt16LE(1, e + 4);
  header.writeUInt16LE(32, e + 6);
  header.writeUInt32LE(bufs[i].length, e + 8);
  header.writeUInt32LE(off, e + 12);
  off += bufs[i].length;
});
fs.writeFileSync(path.join(OUT, "favicon.ico"), Buffer.concat([header, ...bufs]));
console.log("ok", Object.keys(files).length + 5, "files", { KO: [KO.w, KO.h], EN: [EN.w, EN.h] });
