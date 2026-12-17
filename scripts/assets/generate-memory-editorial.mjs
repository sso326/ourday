// OUR DAY — Batch 05 Memory Garden editorial assets (MEM-001, MEM-002, approved 2026-12-17)
//
// Line-drawn plum style (선화 매화 가지), the style both owners chose for
// FES-001 to FES-003: ink branches, Paper petals with a rose-deep edge, butter
// hearts. Colours come from DESIGN.md. The blossom is drawn exactly as in
// generate-festival-editorial.mjs; that script writes its files when imported,
// so the function is repeated here instead of shared.
//
// Node built-ins only; seeded randomness only. Rerunning writes byte-identical
// files. No approved asset is written.
//
//   node scripts/assets/generate-memory-editorial.mjs
//
// Files (approved by both owners 2026-12-17 and in the catalog; changing one
// needs a new review and catalog update):
//   assets/editorial/memory/mem-001-banner-ornament.svg   MEM-001 plum branches along the full-width banner
//   assets/editorial/memory/mem-002-farewell.svg          MEM-002 closed garden arch, petals left behind
// Review artifacts (not production assets):
//   docs/asset-review/batch-05/memory-garden.png
//   docs/asset-review/batch-05/index.html   self-contained, also used for the phone check

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { Canvas, ROOT, TILE, decoFlowers, grassTiles, guestFlower, loadPNG, pathTiles, rng, save } from "./lib/garden-concept.mjs";

const REVIEW = "docs/asset-review/batch-05";
const MEM = "assets/editorial/memory";

function write(rel, text) {
  const abs = resolve(ROOT, rel);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, text);
  console.log(`wrote ${rel}`);
}

// DESIGN.md colours (roseLight is the petal tone already used in Batch 04)
const C = {
  paper: "#FFFCF6",
  ivory: "#F5F0E6",
  line: "#DDD5C6",
  ink: "#594F48",
  roseLight: "#F2D5D1",
  roseDeep: "#8A5A61",
  forest: "#526B50",
  forestDeep: "#3E5440",
  butter: "#E8D49B",
  butterDeep: "#7A5E2C",
};

const n = (v) => String(Math.round(v * 10) / 10);
const rad = (deg) => (deg * Math.PI) / 180;

const stroke = (d, w, color = C.ink) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${n(w)}" stroke-linecap="round" stroke-linejoin="round"/>`;

// Five-petal plum blossom centred on (cx, cy), radius r, turned by rot degrees.
function blossom(cx, cy, r, rot = 0, edge = 1) {
  const out = [];
  for (let k = 0; k < 5; k++) {
    const a = rad(-90 + rot + k * 72);
    out.push(`<circle cx="${n(cx + Math.cos(a) * r * 0.58)}" cy="${n(cy + Math.sin(a) * r * 0.58)}" r="${n(r * 0.5)}" fill="${C.paper}" stroke="${C.roseDeep}" stroke-width="${n(edge)}"/>`);
  }
  for (let k = 0; k < 5; k++) {
    const a = rad(-54 + rot + k * 72);
    out.push(`<line x1="${n(cx)}" y1="${n(cy)}" x2="${n(cx + Math.cos(a) * r * 0.42)}" y2="${n(cy + Math.sin(a) * r * 0.42)}" stroke="${C.butterDeep}" stroke-width="0.7" stroke-linecap="round"/>`);
  }
  out.push(`<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(Math.max(1, r * 0.18))}" fill="${C.butter}"/>`);
  return out.join("");
}
const bud = (x, y, r = 2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${C.paper}" stroke="${C.roseDeep}" stroke-width="1"/>`;

// One fallen petal: round with a small notch at the tip, as GAR-010.
function petal(x, y, s, rot, flat = 1) {
  return `<path transform="translate(${n(x)} ${n(y)}) scale(1 ${flat}) rotate(${n(rot)})" d="M 0 ${n(s)} C ${n(-s)} ${n(s * 0.5)} ${n(-s * 0.9)} ${n(-s * 0.9)} ${n(-s * 0.25)} ${n(-s)} L 0 ${n(-s * 0.82)} L ${n(s * 0.25)} ${n(-s)} C ${n(s * 0.9)} ${n(-s * 0.9)} ${n(s)} ${n(s * 0.5)} 0 ${n(s)} Z" fill="${C.roseLight}" stroke="${C.roseDeep}" stroke-width="0.9" stroke-linejoin="round"/>`;
}

// ---------------------------------------------------------------------------
// MEM-001 banner ornament: the banner runs from screen edge to screen edge, and
// one plum branch runs unbroken along its top, another along its bottom, so
// the words sit between them. One 360px length of branch (a phone's width, so
// the repeat does not show there) is laid end to end outward from the centre.
// The bottom row is the same length turned half a circle and shifted, so the
// rows are not a mirror pair. Everything is in px: a wider screen shows more
// branch, never a stretched one. Copies are <use>, not <pattern>: a pattern
// clips at its tile edge and can show a hairline there at fractional scales.
// Each row keeps to its own BAND_ROW px. No viewBox and no background: the
// banner plate and its edge lines are CSS.
// ---------------------------------------------------------------------------
const BAND_STEP = 360;
const BAND_ROW = 20;
const BAND_COPIES = 8; // each side of the centre: covers screens up to 5760px

const branch = [
  // first and last handles line up, so the joint between copies is smooth
  stroke("M 0 9 C 12 12.5 24 6 40 7 S 68 14 86 12.5 S 110 6 128 7 S 154 14 174 12 S 204 5.5 224 8 S 252 14.5 272 12 S 300 6 318 6.5 S 348 5.5 360 9", 1.7),
  stroke("M 44 7.2 C 52 8 58 3.5 70 3.6", 1.2),
  stroke("M 92 11.6 C 100 12 106 16.6 119 16.4", 1.2),
  stroke("M 136 8.4 C 144 8 149 3.6 160 3.4", 1.2),
  stroke("M 197 8.9 C 205 9.4 212 15.4 226 16.6", 1.2),
  stroke("M 236 10 C 244 10 249 4.4 261 4", 1.2),
  stroke("M 290 8.4 C 298 9 304 15.8 317 16", 1.2),
  stroke("M 334 6.8 C 340 5.6 344 3 351 3", 1.1),
  bud(70, 3.6), bud(58, 5.6, 1.7), bud(119, 16.4), bud(160, 3.4), bud(149, 5.2, 1.7), bud(226, 16.6), bud(213, 13.2, 1.7),
  bud(261, 4), bud(317, 16), bud(351, 3, 1.7), bud(180, 11.2, 1.8),
  blossom(26, 8.4, 6.4, 8), blossom(13, 12.6, 4.8, 30, 0.9), blossom(38, 13.4, 4.6, 14, 0.9),
  blossom(100, 8.8, 5.6, 22, 0.9),
  blossom(166, 11.8, 6, 40), blossom(128, 8, 4.4, 4, 0.9),
  blossom(246, 12.4, 5.6, 16, 0.9),
  blossom(302, 8.6, 6.4, 26), blossom(289, 12.8, 4.8, 50, 0.9), blossom(328, 7.4, 4.6, 12, 0.9),
].join("");

const branchRow = (shift) => {
  const out = [];
  for (let i = -BAND_COPIES; i <= BAND_COPIES; i++) out.push(`<use href="#mem-001-branch" x="${i * BAND_STEP + shift}"/>`);
  return out.join("");
};

const mem001 = `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" role="img" aria-label="MEM-001 안내 띠 매화 가지 장식">
<title>MEM-001 안내 띠 매화 가지 장식</title>
<defs><g id="mem-001-branch">${branch}</g></defs>
<svg x="50%" y="0" overflow="visible">${branchRow(-BAND_STEP / 2)}</svg>
<svg x="50%" y="100%" overflow="visible"><g transform="rotate(180)">${branchRow(-BAND_STEP / 2 + 64)}</g></svg>
</svg>
`;

// ---------------------------------------------------------------------------
// MEM-002 farewell: the wedding arch, its gate closed. The plum on it has
// nearly finished flowering (a few blossoms, young leaves) and its petals lie
// on the ground and along the path to the gate. 320 x 240, transparent.
// ---------------------------------------------------------------------------
const GROUND = 198;
const CX = 160;

function leaf(x, y, len, rot) {
  const w = len * 0.34;
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)})"><path d="M 0 0 C ${n(len * 0.3)} ${n(-w)} ${n(len * 0.75)} ${n(-w)} ${n(len)} 0 C ${n(len * 0.75)} ${n(w)} ${n(len * 0.3)} ${n(w)} 0 0 Z" fill="${C.paper}" stroke="${C.forest}" stroke-width="1.1" stroke-linejoin="round"/><path d="M 1 0 L ${n(len * 0.72)} 0" stroke="${C.forest}" stroke-width="0.8" stroke-linecap="round"/></g>`;
}

function gate() {
  const out = [];
  // two leaves; pickets dip toward the middle, as on an old garden gate
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = CX + side * (5.5 + i * 9.4);
      const top = 139 - i * i * 1.15;
      out.push(`<path d="M ${n(x - 2.6)} ${GROUND - 4} V ${n(top)} L ${n(x)} ${n(top - 4)} L ${n(x + 2.6)} ${n(top)} V ${GROUND - 4} Z" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.2" stroke-linejoin="round"/>`);
    }
    const a = CX + side * 1.6;
    const b = CX + side * 48;
    for (const y of [150, 182]) {
      out.push(`<path d="M ${n(a)} ${y} L ${n(b)} ${y} L ${n(b)} ${y + 4.4} L ${n(a)} ${y + 4.4} Z" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.2" stroke-linejoin="round"/>`);
    }
  }
  // the latch, shut
  out.push(`<rect x="${CX - 7}" y="160" width="14" height="5" rx="2.5" fill="${C.butter}" stroke="${C.butterDeep}" stroke-width="1.1"/>`);
  return out.join("");
}

function archFrame() {
  const post = (x) =>
    `<path d="M ${x - 5} ${GROUND} V 92 H ${x + 5} V ${GROUND} Z" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.5" stroke-linejoin="round"/>` +
    `<path d="M ${x - 8} ${GROUND} V ${GROUND - 9} H ${x + 8} V ${GROUND} Z" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.5" stroke-linejoin="round"/>`;
  return (
    `<path d="M 98 92 A 62 62 0 0 1 222 92 L 212 92 A 52 52 0 0 0 108 92 Z" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.5" stroke-linejoin="round"/>` +
    post(103) + post(217)
  );
}

// Point on the arch band, angle in degrees from the left foot (0) over the top (180).
const onArch = (deg, r = 57) => [CX - Math.cos(rad(deg)) * r, 92 - Math.sin(rad(deg)) * r];

function vine() {
  const out = [];
  // Two plum branches climb the posts and weave over and under the band.
  const weave = (from, to, amp, w) => {
    const pts = [];
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      pts.push(onArch(from + (to - from) * t, 57 + Math.sin(t * Math.PI * 3.2) * amp));
    }
    let d = `M ${n(pts[0][0])} ${n(pts[0][1])}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2;
      const my = (pts[i][1] + pts[i + 1][1]) / 2;
      d += ` Q ${n(pts[i][0])} ${n(pts[i][1])} ${n(mx)} ${n(my)}`;
    }
    const last = pts[pts.length - 1];
    d += ` L ${n(last[0])} ${n(last[1])}`;
    return stroke(d, w);
  };
  out.push(stroke("M 92 198 C 88 176 112 162 103 140 S 92 112 103 92", 2.2));
  out.push(stroke("M 229 198 C 232 172 209 160 217 136 S 228 108 217 92", 1.8));
  out.push(weave(0, 104, 9, 2.2));
  out.push(weave(180, 92, -9, 1.8));
  // side twigs
  out.push(stroke("M 109 62 C 98 56 90 47 86 36", 1.4));
  out.push(stroke("M 138 36 C 136 26 140 17 148 11", 1.3));
  out.push(stroke("M 196 47 C 208 42 218 33 222 24", 1.4));
  out.push(stroke("M 208 80 C 222 77 237 83 245 92", 1.2));
  out.push(stroke("M 96 108 C 88 107 81 110 74 118", 1.2));
  out.push(stroke("M 215.5 148 C 218 149 221 151 224 152", 1.1));
  const leaves = [
    [86, 36, 12, -112], [88, 42, 10, 188], [97, 54, 10, 205], [148, 11, 11, -38], [139, 22, 10, 190],
    [222, 24, 12, -58], [214, 36, 10, 12], [245, 92, 11, 42], [233, 82, 9, -34], [74, 118, 11, 136],
    [86, 108, 9, 218], [166, 34, 10, -70], [181, 39, 10, -22], [120, 46, 10, -118], [97, 160, 10, 168], [224, 152, 10, 14],
  ];
  for (const l of leaves) out.push(leaf(...l));
  for (const [x, y] of [[112, 58], [152, 34], [206, 43], [228, 80], [93, 106]]) out.push(bud(x, y, 2.1));
  // what is still in flower
  out.push(blossom(128, 43, 8.6, 8, 1.2), blossom(189, 43, 7.6, 24, 1.2), blossom(216, 112, 6.6, 40, 1.1), blossom(103, 78, 6.6, 16, 1.1));
  return out.join("");
}

function ground() {
  const out = [];
  // the ground line breaks where the path meets the gate
  out.push(stroke(`M 22 ${GROUND + 1} C 44 ${GROUND - 2} 66 ${GROUND + 1} 94 ${GROUND}`, 1.4));
  out.push(stroke(`M 226 ${GROUND} C 252 ${GROUND + 2} 276 ${GROUND - 1} 300 ${GROUND + 1}`, 1.4));
  out.push(stroke(`M 112 ${GROUND + 1} C 108 212 96 222 78 234`, 1.3));
  out.push(stroke(`M 208 ${GROUND + 1} C 212 212 224 222 242 234`, 1.3));
  const tuft = (x, y, k = 1) => stroke(`M ${x} ${y} C ${x - 1} ${y - 4 * k} ${x - 3} ${y - 7 * k} ${x - 5} ${y - 8 * k} M ${x} ${y} V ${y - 10 * k} M ${x} ${y} C ${x + 1} ${y - 4 * k} ${x + 3} ${y - 6 * k} ${x + 5} ${y - 7 * k}`, 1.1, C.forest);
  out.push(tuft(48, GROUND - 1), tuft(76, GROUND, 0.8), tuft(262, GROUND + 1), tuft(284, GROUND, 0.7), tuft(62, 224, 0.8), tuft(266, 222, 0.8));
  return out.join("");
}

function petals() {
  const r = rng(20280227);
  const out = [];
  // Lying petals: flattened, gathered on the path below the gate, thinner outward.
  const spots = [
    [136, 206], [149, 211], [166, 205], [181, 212], [194, 206], [158, 220], [127, 218], [175, 224], [201, 221], [143, 229],
    [112, 228], [188, 232], [219, 231], [84, 208], [98, 214], [56, 210], [236, 209], [251, 215], [278, 208], [34, 206],
  ];
  for (const [x, y] of spots) out.push(petal(x + r() * 4 - 2, y + r() * 2 - 1, 3.3 + r() * 1.2, r() * 360, 0.72));
  // Three still on their way down.
  out.push(petal(148, 78, 3.8, 34), petal(177, 101, 3.5, -58), petal(250, 136, 3.8, 112));
  return out.join("");
}

const mem002 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240" width="320" height="240" role="img" aria-label="MEM-002 닫힌 정원 문과 남은 꽃잎">
<title>MEM-002 닫힌 정원 문과 남은 꽃잎</title>
${ground()}
${gate()}
${archFrame()}
${vine()}
${petals()}
</svg>
`;

write(`${MEM}/mem-001-banner-ornament.svg`, mem001);
write(`${MEM}/mem-002-farewell.svg`, mem002);

// ---------------------------------------------------------------------------
// Review picture: the garden as Memory Garden keeps it. Approved sprites only:
// full bloom (GAR-009 frame 2), petals on the path (GAR-010), guest flowers.
// No couple and no falling petals (BR3.1).
// ---------------------------------------------------------------------------
const gardenPng = (() => {
  const cols = 8;
  const rows = 12;
  const r = rng(5501);
  const c = new Canvas(cols * TILE, rows * TILE);
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const p = r();
      c.blit(grassTiles[p < 0.5 ? 0 : p < 0.8 ? 1 : 2], x * TILE, y * TILE);
    }
  const pathPetals = loadPNG("assets/pixel/garden/overlays/plum-petals-path.png");
  for (let x = 0; x < cols; x++) {
    c.blit(pathTiles.N, x * TILE, 7 * TILE);
    c.blit(pathTiles.S, x * TILE, 8 * TILE);
    for (const y of [7, 8]) c.blit(pathPetals.crop(((x * 5 + y) % 4) * TILE, 0, TILE, TILE), x * TILE, y * TILE);
  }
  const bloom = loadPNG("assets/pixel/garden/landmarks/couple-plum-bloom.png").crop(192, 0, 96, 96);
  c.blit(bloom, 3 * TILE, 4 * TILE);
  c.blit(decoFlowers[0], 0, 5 * TILE);
  c.blit(decoFlowers[1], 7 * TILE, 9 * TILE);
  [[1, 4, 0, 0], [2, 6, 1, 1], [6, 5, 2, 2], [1, 9, 1, 2], [3, 10, 0, 1], [5, 9, 2, 0], [7, 4, 0, 2]].forEach(([x, y, k, b]) => c.blit(guestFlower(k, b), x * TILE, y * TILE));
  return c;
})();
save(`${REVIEW}/memory-garden.png`, gardenPng);

// ---------------------------------------------------------------------------
// Review page: everything inlined, no network, made for a phone first.
// ---------------------------------------------------------------------------
const svgUri = (svg) => `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
const garden = `data:image/png;base64,${readFileSync(resolve(ROOT, `${REVIEW}/memory-garden.png`)).toString("base64")}`;

const BANNER = "함께 가꾼 정원이 남아 있어요";
const FAREWELL = "약속한 날이 지나 정원에 남은 이름과 꽃, 메시지, 사진을 모두 지웠어요. 함께해 주셔서 고맙습니다.";

const banner = (art, extra = "") => `<p class="band${art ? " art" : ""}" ${extra}><span>${BANNER}</span></p>`;
// A slice of the screen at a given width, the banner touching both of its sides.
const screen = (width, extra = "") => `<div class="screen garden" style="width:${width}px">${banner(true, extra)}</div>`;
// A wide screen drawn as one picture, so a phone can show the whole of it.
const WIDE = 1024;
const wide = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDE} 113" width="${WIDE}" height="113">
<rect width="${WIDE}" height="113" fill="#A8B99A"/><rect y="24" width="${WIDE}" height="65" fill="${C.paper}"/>
<path d="M 0 24.5 H ${WIDE} M 0 88.5 H ${WIDE}" stroke="${C.forestDeep}" stroke-width="1"/>
<svg y="25" width="${WIDE}" height="63">${mem001.replace(/<title>.*<\/title>\n/, "")}</svg>
<text x="${WIDE / 2}" y="62" text-anchor="middle" fill="${C.ink}" font-family="Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif" font-size="15" font-weight="600">${BANNER}</text>
</svg>`;
const phone = (art) => `
    <div class="phone garden">
      <span class="pill">청첩장 보기</span>
      ${banner(art)}
      <div class="dock"><span>전체 보기</span><span>사진 보기</span><span>내 꽃 보기</span></div>
    </div>`;
const farewell = (art) => `
    <div class="phone bye">
      <div class="sheet">
        ${art ? `<img src="${svgUri(mem002)}" width="320" height="240" alt="">` : ""}
        <p class="say">${FAREWELL}</p>
        <p class="info">2027년 2월 27일 토요일<br>마리아쥬스퀘어</p>
        <span class="link">청첩장 열기</span>
      </div>
    </div>`;

const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>OUR DAY · Batch 05 검수 (Memory Garden: MEM-001, MEM-002)</title>
<style>
  :root {
    --ivory: ${C.ivory}; --paper: ${C.paper}; --ink: ${C.ink}; --muted: #6E6A62; --line: ${C.line}; --border: #8E8475;
    --forest: ${C.forest}; --forest-deep: ${C.forestDeep};
    --garden: url('${garden}');
    --ornament: url('${svgUri(mem001)}');
    --sans: Pretendard, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif;
  }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 32px 15px 64px; background: var(--ivory); color: var(--ink); font: 400 16px/1.7 var(--sans); word-break: keep-all; overflow-wrap: anywhere; }
  main { max-width: 1180px; margin: 0 auto; }
  .status { display: inline-block; margin: 0 0 12px; padding: 2px 12px; border: 1px solid var(--border); border-radius: 999px; font-size: 14px; background: var(--paper); }
  h1 { font: 700 26px/1.35 var(--sans); margin: 0 0 12px; text-wrap: balance; }
  h2 { font: 700 21px/1.4 var(--sans); margin: 56px 0 8px; text-wrap: balance; }
  main > p, li { max-width: 40em; }
  ul { padding-left: 1.2em; }
  code { font: 400 13px/1.4 ui-monospace, monospace; color: var(--muted); }
  figure { margin: 24px 0 0; max-width: 100%; }
  figcaption { margin-top: 8px; font-size: 14px; color: var(--muted); }
  .row { display: flex; flex-wrap: wrap; gap: 8px 32px; align-items: flex-start; }
  .phone { position: relative; width: 360px; max-width: 100%; height: 640px; overflow: hidden; border-radius: 16px; outline: 1px solid var(--line); }
  .garden { background: var(--garden) 50% 58% / 576px auto; image-rendering: pixelated; }
  .pill { position: absolute; top: 12px; right: 12px; padding: 10px 14px; border-radius: 999px; border: 2px solid var(--paper); background: var(--forest-deep); color: var(--paper); font: 600 14px/1.3 var(--sans); }
  .band { position: relative; display: flex; align-items: center; justify-content: center; width: 100%; min-height: 48px; margin: 0; padding: 8px 20px; background: var(--paper); border: solid var(--forest-deep); border-width: 1px 0; font: 600 15px/1.4 var(--sans); text-align: center; text-wrap: balance; }
  .band.art { padding-block: 21px; }
  .band.art::before { content: ""; position: absolute; inset: 0; background: var(--ornament) 0 0 / 100% 100% no-repeat; }
  .band span { position: relative; }
  .phone .band { position: absolute; top: 68px; left: 0; }
  .dock { position: absolute; left: 8px; right: 8px; bottom: 16px; display: flex; gap: 6px; justify-content: center; }
  .dock span { padding: 11px 13px; border: 2px solid var(--paper); border-radius: 12px; background: var(--forest-deep); color: var(--paper); font: 600 15px/1.2 var(--sans); white-space: nowrap; }
  .bye { display: flex; align-items: center; padding: 16px; background: var(--ivory); }
  .sheet { width: 100%; padding: 24px 20px; background: var(--paper); border: 1px solid var(--line); border-radius: 16px; text-align: center; }
  .sheet img { display: block; width: 100%; max-width: 320px; height: auto; margin: 0 auto 20px; }
  .say { margin: 0; text-wrap: pretty; }
  .info { margin: 20px 0; font-weight: 600; }
  .link { display: block; padding: 11px 16px; border: 1px solid var(--border); border-radius: 12px; font-weight: 600; }
  .stack { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; }
  .stack figure { margin: 0; }
  .screen { max-width: 100%; padding: 20px 0; background-position: 50% 0; outline: 1px solid var(--line); }
  .wide { display: block; width: 100%; height: auto; outline: 1px solid var(--line); }
  /* On a phone the mock-up is the phone: it fills the real screen, so the banner meets both edges. */
  @media (max-width: 440px) {
    .bleed { margin-inline: -15px; }
    .bleed figcaption { padding-inline: 15px; }
    .row.bleed, .row.bleed figure { width: 100vw; }
    .bleed .phone { width: 100%; border-radius: 0; }
    .bleed .screen { margin-inline: auto; }
  }
  .plain { display: block; width: 640px; max-width: 100%; height: auto; background: var(--paper); border: 1px solid var(--line); border-radius: 16px; }
</style>
</head>
<body>
<main>
<p class="status">승인 · 2026-12-17 두 분 승인, 카탈로그 등록</p>
<h1>Batch 05 검수: Memory Garden</h1>
<p>결혼식 뒤에 쓸 그림 두 장입니다. 화풍은 Festival에서 두 분이 고른 선화 매화 가지를 그대로 이었습니다. 화면 속 버튼과 글은 자리를 보려고 흉내 낸 것이라 눌리지 않습니다.</p>

<h2>정한 것</h2>
<ul>
  <li>MEM-001 안내 띠 장식: 화면 끝에서 끝까지 이어지는 모양으로 승인</li>
  <li>MEM-002 작별 그림: 승인</li>
  <li>이미 승인한 정원 그림을 Memory Garden에서도 씁니다 (목록은 <code>README.md</code>)</li>
</ul>

<h2>MEM-001 안내 띠 장식</h2>
<p>결혼식 뒤 정원 위쪽에 놓는 안내 띠입니다. 띠는 화면 왼쪽 끝에서 오른쪽 끝까지 이어지고 매화 가지가 끊기지 않고 글자 위아래를 감쌉니다. 정원에는 만개한 매화와 길 위 꽃잎이 그대로 남습니다.</p>
<div class="row bleed">
  <figure>${phone(true)}<figcaption>장식 있음</figcaption></figure>
  <figure>${phone(false)}<figcaption>장식 없음 (비교용)</figcaption></figure>
</div>
<div class="stack bleed" style="margin-top:32px">
  <figure>${screen(320)}<figcaption>화면 폭 320px</figcaption></figure>
  <figure>${screen(360)}<figcaption>화면 폭 360px</figcaption></figure>
  <figure>${screen(320, 'style="font-size:30px"')}<figcaption>화면 폭 320px, 글자 200%</figcaption></figure>
  <figure><img class="wide" src="${svgUri(wide)}" width="${WIDE}" height="113" alt="넓은 화면에서 안내 띠와 매화 가지가 양 끝까지 이어진 모습"><figcaption>넓은 화면(${WIDE}px) 전체를 한눈에 보이게 줄인 모습. 화면이 넓어져도 꽃은 늘어나지 않고 가지가 더 이어집니다</figcaption></figure>
</div>

<h2>MEM-002 작별 그림</h2>
<p>보관 기한이 지난 뒤 정원 주소를 열면 나오는 화면입니다. 정원 문은 닫혔고, 매화는 거의 져서 꽃잎이 길에 남았습니다. 이름이나 글자는 넣지 않았습니다.</p>
<div class="row">
  <figure>${farewell(true)}<figcaption>그림 있음 (360 × 640)</figcaption></figure>
  <figure>${farewell(false)}<figcaption>그림 없음 (비교용)</figcaption></figure>
</div>
<figure><img class="plain" src="${svgUri(mem002)}" width="640" height="480" alt="닫힌 정원 문과 아치, 길에 남은 매화 꽃잎을 그린 선화"><figcaption>크게 본 모습</figcaption></figure>
</main>
</body>
</html>
`;
write(`${REVIEW}/index.html`, html);
