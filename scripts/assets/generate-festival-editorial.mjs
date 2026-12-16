// OUR DAY — Batch 04 Festival editorial assets (FES-001 to FES-003, draft)
//
// 1. Three style drafts of FES-002 (the celebration message background) were
//    made first so the project owners could pick one editorial style
//    (U6 code generation plan Step 9). They stay in the review folder:
//      line       line-drawn plum branches (선화 매화 가지)  <- chosen 2026-12-16
//      papercut   layered cut-paper plum blossoms (종이 오려 붙이기)
//      watermark  watercolour plum wash around the edge (물자국 매화 테두리)
// 2. FES-001 to FES-003 in the chosen line style (Step 10).
// 3. The Batch 04 review page, with every new picture inlined so it opens
//    straight from the repo. It embeds the pixel files written by
//    generate-festival-kit.mjs, so run that script first.
//
// Every SVG here is responsive with no viewBox: ornaments are anchored to the
// corners and edges in pixels, so one file fills a phone in portrait or the
// venue screen in landscape without stretching, and the centre stays plain
// Paper for the message or the photo (ASSET_PRODUCTION_GUIDE Batch 04
// acceptance 1 "Text remains readable" and 3 "Backgrounds do not compete").
//
// Node built-ins only; seeded randomness only. Rerunning writes byte-identical
// files.
//
//   node scripts/assets/generate-festival-kit.mjs
//   node scripts/assets/generate-festival-editorial.mjs
//
// Files (FES IDs from the guide; approved 2026-12-16 and in the catalog):
//   assets/editorial/festival/fes-001-welcome.svg              FES-001 welcome toast background
//   assets/editorial/festival/fes-002-message-mobile.svg       FES-002 message background, phone portrait
//   assets/editorial/festival/fes-002-message-landscape.svg    FES-002 message background, venue landscape
//   assets/editorial/festival/fes-003-frame-a.svg              FES-003 photo frame A (even mat)
//   assets/editorial/festival/fes-003-frame-b.svg              FES-003 photo frame B (caption band)
// Review artifacts (not production assets):
//   docs/asset-review/batch-04/drafts/fes-002-{line,papercut,watermark}.svg
//   docs/asset-review/batch-04/index.html

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { ROOT, rng } from "./lib/garden-concept.mjs";

const REVIEW = "docs/asset-review/batch-04";
const FES = "assets/editorial/festival";

function write(rel, text) {
  const abs = resolve(ROOT, rel);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, text);
  console.log(`wrote ${rel}`);
}

// DESIGN.md colours (plus the pixel petal ramp for the blossom tones)
const C = {
  paper: "#FFFCF6",
  ivory: "#F5F0E6",
  ivoryShade: "#E2DACB",
  line: "#DDD5C6",
  ink: "#594F48",
  rose: "#DDAFAF",
  roseLight: "#F2D5D1",
  roseShade: "#C48C91",
  roseDeep: "#8A5A61",
  sage: "#A8B99A",
  forest: "#526B50",
  forestDeep: "#3E5440",
  butter: "#E8D49B",
  butterDeep: "#7A5E2C",
  bark: "#5E4D44",
};

const n = (v) => String(Math.round(v * 10) / 10);
const rad = (deg) => (deg * Math.PI) / 180;

// Five-petal plum blossom centred on (cx, cy), radius r, turned by rot degrees.
function blossom(style, cx, cy, r, rot = 0, tone = 0) {
  const petals = [];
  for (let k = 0; k < 5; k++) {
    const a = rad(-90 + rot + k * 72);
    petals.push([cx + Math.cos(a) * r * 0.58, cy + Math.sin(a) * r * 0.58]);
  }
  const pr = r * 0.5;
  if (style === "line") {
    const out = petals.map(([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(pr)}" fill="${C.paper}" stroke="${C.roseDeep}" stroke-width="1.3"/>`);
    for (let k = 0; k < 5; k++) {
      const a = rad(-54 + rot + k * 72);
      out.push(`<line x1="${n(cx)}" y1="${n(cy)}" x2="${n(cx + Math.cos(a) * r * 0.42)}" y2="${n(cy + Math.sin(a) * r * 0.42)}" stroke="${C.butterDeep}" stroke-width="0.8" stroke-linecap="round"/>`);
    }
    out.push(`<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r * 0.16)}" fill="${C.butter}"/>`);
    return out.join("");
  }
  if (style === "papercut") {
    const fill = tone % 2 === 0 ? C.rose : C.roseLight;
    const shadow = petals.map(([x, y]) => `<circle cx="${n(x + 1.6)}" cy="${n(y + 2.2)}" r="${n(pr)}" fill="${C.ivoryShade}"/>`).join("");
    const body = petals.map(([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(pr)}" fill="${fill}"/>`).join("");
    return `${shadow}${body}<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r * 0.24)}" fill="${C.butter}"/><circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r * 0.1)}" fill="${C.butterDeep}"/>`;
  }
  // watermark: soft wash, no outline
  const body = petals.map(([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(pr)}" fill="${C.roseShade}" fill-opacity="0.32"/>`).join("");
  return `${body}<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r * 0.18)}" fill="${C.butterDeep}" fill-opacity="0.35"/>`;
}

// One plum spray in local coordinates, about 230 x 130, growing from (0, 40).
const SPRAY = {
  branches: [
    { d: "M -12 40 C 40 30 70 62 110 52 S 172 28 222 44", w: 3.2 },
    { d: "M 70 54 C 82 76 96 90 122 100", w: 1.8 },
    { d: "M 128 46 C 138 26 150 16 166 8", w: 1.6 },
    { d: "M 28 38 C 32 60 40 82 36 112", w: 1.4 },
    { d: "M 182 38 C 194 54 204 62 220 66", w: 1.2 },
  ],
  blossoms: [
    [110, 52, 11, 8],
    [166, 8, 9, 30],
    [122, 100, 10, 12],
    [36, 112, 8, 40],
    [204, 42, 9, 18],
    [58, 46, 7, 50],
    [220, 66, 7, 4],
  ],
  buds: [
    [90, 58],
    [150, 30],
    [82, 80],
    [226, 44],
    [32, 76],
  ],
};

function spray(style, { scale = 1, branch = C.ink } = {}) {
  const parts = [];
  for (const b of SPRAY.branches) {
    if (style === "papercut") {
      parts.push(`<path d="${b.d}" fill="none" stroke="${C.ivoryShade}" stroke-width="${n(b.w * 2.2)}" stroke-linecap="round" transform="translate(1.6 2.2)"/>`);
      parts.push(`<path d="${b.d}" fill="none" stroke="${C.bark}" stroke-width="${n(b.w * 2.2)}" stroke-linecap="round"/>`);
    } else if (style === "watermark") {
      parts.push(`<path d="${b.d}" fill="none" stroke="${C.bark}" stroke-opacity="0.28" stroke-width="${n(b.w * 1.8)}" stroke-linecap="round"/>`);
    } else {
      parts.push(`<path d="${b.d}" fill="none" stroke="${branch}" stroke-width="${n(b.w)}" stroke-linecap="round" stroke-linejoin="round"/>`);
    }
  }
  for (const [x, y] of SPRAY.buds) {
    if (style === "line") parts.push(`<circle cx="${x}" cy="${y}" r="2.6" fill="${C.paper}" stroke="${C.roseDeep}" stroke-width="1.1"/>`);
    else if (style === "papercut") parts.push(`<circle cx="${x + 1.2}" cy="${y + 1.6}" r="3.4" fill="${C.ivoryShade}"/><circle cx="${x}" cy="${y}" r="3.4" fill="${C.roseShade}"/>`);
    else parts.push(`<circle cx="${x}" cy="${y}" r="3.2" fill="${C.roseShade}" fill-opacity="0.3"/>`);
  }
  SPRAY.blossoms.forEach(([x, y, r, rot], i) => parts.push(blossom(style, x, y, style === "papercut" ? r * 1.25 : r, rot, i)));
  return `<g transform="scale(${scale})">${parts.join("")}</g>`;
}

// Responsive frame: no viewBox; nested <svg> viewports put a group at a corner.
function svgDoc(title, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" role="img" aria-label="${title}">
<title>${title}</title>
<rect width="100%" height="100%" fill="${C.paper}"/>
${body}
</svg>
`;
}
const corner = (where, inner) => {
  const at = { tl: 'x="0" y="0"', tr: 'x="100%" y="0"', bl: 'x="0" y="100%"', br: 'x="100%" y="100%"' }[where];
  return `<svg ${at} overflow="visible">${inner}</svg>`;
};

// ---------------------------------------------------------------------------
// 1. Style drafts (Step 9). Kept unchanged as the record of the choice.
// ---------------------------------------------------------------------------

// line: ink plum branch from the top-left corner, a smaller one turned into
// the bottom-right corner, and a thin inset rule.
function lineDraft() {
  const body = [
    `<rect x="1.6%" y="1.6%" width="96.8%" height="96.8%" rx="14" fill="none" stroke="${C.line}" stroke-width="1.5"/>`,
    corner("tl", `<g transform="translate(6 10)">${spray("line")}</g>`),
    corner("br", `<g transform="rotate(180) translate(6 10)">${spray("line", { scale: 0.72 })}</g>`),
  ];
  return svgDoc("FES-002 시안: 선화 매화 가지", body.join("\n"));
}

// papercut: layered cut-paper blossoms with a soft paper shadow, in the
// top-right and bottom-left corners, over a sage paper leaf.
function papercutDraft() {
  const leaf = (x, y, rot, fill) =>
    `<ellipse cx="${x + 1.6}" cy="${y + 2.2}" rx="26" ry="11" fill="${C.ivoryShade}" transform="rotate(${rot} ${x + 1.6} ${y + 2.2})"/>` +
    `<ellipse cx="${x}" cy="${y}" rx="26" ry="11" fill="${fill}" transform="rotate(${rot} ${x} ${y})"/>`;
  const leaves = [leaf(150, 70, -20, C.sage), leaf(96, 22, 24, C.forest), leaf(60, 84, 10, C.sage)].join("");
  const body = [
    corner("tr", `<g transform="scale(-1 1) translate(4 6)">${leaves}${spray("papercut", { scale: 0.92 })}</g>`),
    corner("bl", `<g transform="scale(1 -1) translate(4 6)">${leaves}${spray("papercut", { scale: 0.7 })}</g>`),
  ];
  return svgDoc("FES-002 시안: 종이 오려 붙이기 매화", body.join("\n"));
}

// watermark: blurred rose and sage washes along every edge, denser at the
// corners, with faint blossoms on top; the centre stays clear Paper.
function watermarkDraft() {
  const r = rng(20270227);
  const tones = [C.rose, C.roseLight, C.sage, C.roseShade];
  const blob = (cx, cy, rr, tone, op) => `<circle cx="${cx}" cy="${cy}" r="${n(rr)}" fill="${tone}" fill-opacity="${op}"/>`;
  const pick = () => tones[Math.floor(r() * tones.length)];
  const edge = [];
  // top and bottom: x in %, y in px from the edge
  for (let i = 0; i <= 12; i++) {
    edge.push(blob(`${n((i / 12) * 100)}%`, n(4 + r() * 16), 16 + r() * 18, pick(), n(0.28 + r() * 0.18)));
  }
  const bottom = [];
  for (let i = 0; i <= 12; i++) {
    bottom.push(blob(`${n((i / 12) * 100)}%`, n(-4 - r() * 16), 16 + r() * 18, pick(), n(0.28 + r() * 0.18)));
  }
  const left = [];
  const right = [];
  for (let i = 0; i <= 8; i++) {
    left.push(blob(n(4 + r() * 14), `${n((i / 8) * 100)}%`, 14 + r() * 16, pick(), n(0.26 + r() * 0.16)));
    right.push(blob(n(-4 - r() * 14), `${n((i / 8) * 100)}%`, 14 + r() * 16, pick(), n(0.26 + r() * 0.16)));
  }
  const cornerWash = () => {
    const out = [];
    for (let i = 0; i < 7; i++) out.push(blob(n(r() * 90), n(r() * 70), 22 + r() * 26, i % 3 === 2 ? C.sage : C.rose, n(0.3 + r() * 0.2)));
    return out.join("");
  };
  const flowers = (k) => {
    const out = [];
    for (let i = 0; i < 4; i++) out.push(blossom("watermark", n(20 + r() * 110), n(18 + r() * 60), 9 + r() * 6, Math.floor(r() * 72), i + k));
    return out.join("");
  };
  const body = [
    `<defs><filter id="wash" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter></defs>`,
    `<g filter="url(#wash)">`,
    edge.join(""),
    `<svg x="0" y="100%" overflow="visible">${bottom.join("")}</svg>`,
    left.join(""),
    `<svg x="100%" y="0" overflow="visible">${right.join("")}</svg>`,
    corner("tl", cornerWash()),
    corner("tr", `<g transform="scale(-1 1)">${cornerWash()}</g>`),
    corner("bl", `<g transform="scale(1 -1)">${cornerWash()}</g>`),
    corner("br", `<g transform="scale(-1 -1)">${cornerWash()}</g>`),
    `</g>`,
    corner("tl", `<g transform="translate(4 4)">${flowers(0)}</g>`),
    corner("br", `<g transform="scale(-1 -1) translate(4 4)">${flowers(1)}</g>`),
  ];
  return svgDoc("FES-002 시안: 물자국 매화 테두리", body.join("\n"));
}

const DRAFTS = [
  { id: "line", name: "선화 매화 가지", file: "fes-002-line.svg", svg: lineDraft(), chosen: true, note: "먹색 가는 선으로 그린 매화 가지가 왼쪽 위에서 들어오고, 작은 가지가 오른쪽 아래를 받친다. 안쪽에 얇은 테두리 선이 있다." },
  { id: "papercut", name: "종이 오려 붙이기", file: "fes-002-papercut.svg", svg: papercutDraft(), chosen: false, note: "로즈·연분홍 꽃잎과 세이지 잎을 종이처럼 오려 겹치고 종이 그림자를 깔았다." },
  { id: "watermark", name: "물자국 매화 테두리", file: "fes-002-watermark.svg", svg: watermarkDraft(), chosen: false, note: "로즈와 세이지 물감 번짐이 네 가장자리를 두르고 모서리에 흐린 매화가 얹힌다." },
];

for (const d of DRAFTS) write(`${REVIEW}/drafts/${d.file}`, d.svg);

// ---------------------------------------------------------------------------
// 2. FES-001 to FES-003 in the chosen line style (decided 2026-12-16).
// ---------------------------------------------------------------------------

// A thin rule a fixed number of pixels inside the edge, at any size: two
// full-size stroked rects (a stroke is centred on the edge, so half of it
// falls inside). The Paper stroke covers all but the last 1.5 px of the line.
function insetRule(inset, color = C.line) {
  const w = 1.5;
  return (
    `<rect width="100%" height="100%" fill="none" stroke="${color}" stroke-width="${n(2 * (inset + w))}"/>` +
    `<rect width="100%" height="100%" fill="none" stroke="${C.paper}" stroke-width="${n(2 * inset)}"/>`
  );
}

// FES-001 welcome toast background: a short wide card. A small spray at the
// left edge, a smaller one turned into the bottom-right corner; the middle
// holds "지금 두 사람의 매화가 피었어요". Rounded corners are part of the file;
// the 1px forest-deep edge of an on-garden card is drawn by CSS, as for INT-002.
function fes001() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" role="img" aria-label="FES-001 환영 알림 배경">
<title>FES-001 환영 알림 배경</title>
<rect width="100%" height="100%" rx="16" fill="${C.paper}"/>
${corner("tl", `<g transform="translate(2 6)">${spray("line", { scale: 0.36 })}</g>`)}
${corner("br", `<g transform="rotate(180) translate(2 4)">${spray("line", { scale: 0.28 })}</g>`)}
</svg>
`;
}

// FES-002 message background. Phone portrait: the chosen draft's layout with
// an exact 10 px rule. Venue landscape: larger sprays for a screen seen from
// across the room, 16 px rule.
function fes002(kind) {
  const big = kind === "landscape";
  const title = big ? "FES-002 메시지 배경 (큰 화면 가로)" : "FES-002 메시지 배경 (휴대폰 세로)";
  const body = [
    insetRule(big ? 16 : 10),
    corner("tl", `<g transform="translate(${big ? "10 16" : "6 10"})">${spray("line", { scale: big ? 1.4 : 1 })}</g>`),
    corner("br", `<g transform="rotate(180) translate(${big ? "10 16" : "6 10"})">${spray("line", { scale: big ? 1 : 0.72 })}</g>`),
  ];
  return svgDoc(title, body.join("\n"));
}

// FES-003 photo frames: the photo shows through a transparent window, so the
// frame is laid over the photo. Any size works: the mat is drawn with
// full-size strokes and edge-anchored rects, never with the frame's size.
// A: an even 24 px Paper mat, a rule 8 px in, a line at the photo edge, and a
//    small spray resting on the top-left corner.
function fes003a() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" role="img" aria-label="FES-003 사진 액자 A">
<title>FES-003 사진 액자 A</title>
<rect width="100%" height="100%" fill="none" stroke="${C.line}" stroke-width="50"/>
<rect width="100%" height="100%" fill="none" stroke="${C.paper}" stroke-width="48"/>
<rect width="100%" height="100%" fill="none" stroke="${C.line}" stroke-width="19"/>
<rect width="100%" height="100%" fill="none" stroke="${C.paper}" stroke-width="16"/>
${corner("tl", `<g transform="translate(0 2)">${spray("line", { scale: 0.42 })}</g>`)}
</svg>
`;
}
// B: a 14 px mat with a 56 px caption band below the photo (for the
//    nickname), and a small spray in the band's right corner.
function fes003b() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" role="img" aria-label="FES-003 사진 액자 B">
<title>FES-003 사진 액자 B</title>
<rect width="100%" height="100%" fill="none" stroke="${C.line}" stroke-width="30"/>
<rect width="100%" height="100%" fill="none" stroke="${C.paper}" stroke-width="28"/>
<svg x="0" y="100%" overflow="visible"><rect y="-56" width="100%" height="56" fill="${C.paper}"/><rect x="14" y="-57.5" width="100%" height="1.5" fill="${C.line}"/></svg>
<svg x="100%" y="0" overflow="visible"><rect x="-14" width="14" height="100%" fill="${C.paper}"/></svg>
${corner("br", `<g transform="translate(-96 -50)">${spray("line", { scale: 0.36 })}</g>`)}
</svg>
`;
}

const FES_FILES = [
  { id: "FES-001", file: "fes-001-welcome.svg", svg: fes001() },
  { id: "FES-002", file: "fes-002-message-mobile.svg", svg: fes002("mobile") },
  { id: "FES-002", file: "fes-002-message-landscape.svg", svg: fes002("landscape") },
  { id: "FES-003", file: "fes-003-frame-a.svg", svg: fes003a() },
  { id: "FES-003", file: "fes-003-frame-b.svg", svg: fes003b() },
];
for (const f of FES_FILES) write(`${FES}/${f.file}`, f.svg);
const fesSvg = Object.fromEntries(FES_FILES.map((f) => [f.file, f.svg]));

// ---------------------------------------------------------------------------
// 3. Review page: every Batch 04 picture inlined (data URIs).
// ---------------------------------------------------------------------------
const svgUri = (svg) => `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
const pngUri = (rel) => `data:image/png;base64,${readFileSync(resolve(ROOT, rel)).toString("base64")}`;

const PX = {
  bloom: pngUri("assets/pixel/garden/landmarks/couple-plum-bloom.png"),
  falling: pngUri("assets/pixel/garden/overlays/plum-petals-falling.png"),
  path: pngUri("assets/pixel/garden/overlays/plum-petals-path.png"),
  bride: pngUri("assets/pixel/characters/couple/bride.png"),
  groom: pngUri("assets/pixel/characters/couple/groom.png"),
  garden3: pngUri(`${REVIEW}/festival-garden@3x.png`),
  garden4: pngUri(`${REVIEW}/festival-garden@4x.png`),
  sequence: pngUri(`${REVIEW}/plum-bloom-sequence@4x.png`),
  couple: pngUri(`${REVIEW}/couple-with-guests@4x.png`),
  pathReview: pngUri(`${REVIEW}/path-petals@4x.png`),
  fallingReview: pngUri(`${REVIEW}/petals-falling@6x.png`),
  hairVariants: pngUri(`${REVIEW}/groom-hair-variants.png`),
  groomInward: pngUri(`${REVIEW}/drafts/groom-hair-inward.png`),
};
const FU = Object.fromEntries(Object.entries(fesSvg).map(([k, v]) => [k, svgUri(v)]));

// Sample text (invented; no real guest).
const SAMPLE = {
  welcome: "지금 두 사람의 매화가 피었어요",
  phone: { nick: "정원지기 민지", text: "두 사람의 앞날에 매화처럼 환한 봄이 오래 머물기를 바라요." },
  venue: { nick: "하객 지후", text: "오늘 정원에 핀 꽃만큼 웃는 날이 많기를. 결혼 축하해요!" },
  photoNick: "하객 서연",
};

const pixelRows = [
  { label: "GAR-009 두 사람의 매화 피는 단계", file: "assets/pixel/garden/landmarks/couple-plum-bloom.png", uri: PX.bloom, w: 288, h: 96, layout: "288 x 96. 96 x 96 세 칸: 봉오리(GAR-008과 같음), 반개, 만개" },
  { label: "GAR-010 흩날리는 매화 꽃잎", file: "assets/pixel/garden/overlays/plum-petals-falling.png", uri: PX.falling, w: 64, h: 16, layout: "64 x 16. 16 x 16 네 칸: 앞면, 기울임, 옆면, 뒷면" },
  { label: "GAR-010 길 위 매화 꽃잎", file: "assets/pixel/garden/overlays/plum-petals-path.png", uri: PX.path, w: 128, h: 32, layout: "128 x 32. 32 x 32 네 칸, 투명 배경, 꽃잎 5·7·10·13장" },
  { label: "CHR-008 신부", file: "assets/pixel/characters/couple/bride.png", uri: PX.bride, w: 192, h: 144, layout: "192 x 144. CHR-005와 같은 배치: 열 idle0, idle1, walk0~3 / 행 front, back, right (32 x 48). 피부 1" },
  { label: "CHR-009 신랑, 바가지머리", file: "assets/pixel/characters/couple/groom.png", uri: PX.groom, w: 192, h: 144, layout: "192 x 144. CHR-005와 같은 배치. 피부 2" },
  { label: "신랑 고르지 않은 안: 안으로 모은 가르마 앞머리 (기록)", file: "docs/asset-review/batch-04/drafts/groom-hair-inward.png", uri: PX.groomInward, w: 192, h: 144, layout: "192 x 144. 머리만 다르고 나머지는 CHR-009와 같음" },
];

const pixelSection = pixelRows
  .map(
    (p) => `
  <figure class="px">
    <div class="px-row"><img src="${p.uri}" width="${p.w}" height="${p.h}" alt="${p.label} 실제 크기"><img src="${p.uri}" width="${p.w * 3}" height="${p.h * 3}" alt="${p.label} 3배"></div>
    <figcaption><strong>${p.label}</strong> <code>${p.file}</code><br>${p.layout}. 왼쪽이 실제 크기(1x), 오른쪽이 3배입니다.</figcaption>
  </figure>`,
  )
  .join("\n");

const draftCards = DRAFTS.map(
  (d) => `
    <figure class="draft${d.chosen ? " chosen" : ""}">
      <div class="frame" style="width:240px;height:320px;background-image:url('${svgUri(d.svg)}')"></div>
      <figcaption>${d.chosen ? "<strong>선택 (2026-12-16)</strong> · " : ""}${d.name} <code>drafts/${d.file}</code><br>${d.note}</figcaption>
    </figure>`,
).join("\n");

const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>OUR DAY · Batch 04 검수 (Festival: 매화, 꽃잎, 신랑·신부, FES-001~003)</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<style>
  :root {
    --ivory: ${C.ivory}; --paper: ${C.paper}; --ink: ${C.ink}; --muted: #6E6A62; --line: ${C.line}; --border: #8E8475;
    --forest: ${C.forest}; --forest-deep: ${C.forestDeep};
    --sans: "Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif;
    --serif: "MaruBuri", "Nanum Myeongjo", "Apple SD Gothic Neo", serif;
  }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 40px 32px 64px; background: var(--ivory); color: var(--ink); font: 400 16px/1.7 var(--sans); word-break: keep-all; overflow-wrap: anywhere; }
  main { max-width: 1400px; margin: 0 auto; }
  .status { display: inline-block; margin: 0 0 16px; padding: 2px 10px; border: 1px solid var(--border); border-radius: 999px; font-size: 14px; background: var(--paper); }
  h1 { font: 700 30px/1.35 var(--sans); margin: 0 0 12px; text-wrap: balance; }
  h2 { font: 700 22px/1.4 var(--sans); margin: 56px 0 8px; }
  h3 { font: 700 17px/1.4 var(--sans); margin: 28px 0 6px; }
  p, ul { max-width: 48em; }
  code { font: 400 13px/1.4 ui-monospace, monospace; color: var(--muted); }
  figure { margin: 20px 0 0; }
  figcaption { font-size: 14px; color: var(--muted); margin: 8px 0 0; max-width: 60em; }
  img { image-rendering: pixelated; }
  .wide img { display: block; max-width: 100%; height: auto; border-radius: 4px; }
  .px-row { display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-end; padding: 16px; background: repeating-conic-gradient(#ECE5D8 0 25%, var(--paper) 0 50%) 0 0 / 16px 16px; border-radius: 8px; }
  .row { display: flex; flex-wrap: wrap; gap: 32px; align-items: flex-start; }
  .frame { position: relative; display: flex; align-items: center; justify-content: center; background-size: 100% 100%; background-repeat: no-repeat; border-radius: 16px; box-shadow: 0 0 0 1px var(--line); overflow: hidden; }
  .msg { max-width: 72%; text-align: center; }
  .msg .text { margin: 0; font: 500 21px/1.7 var(--serif); color: var(--ink); }
  .msg .nick { margin: 14px 0 0; font: 500 15px/1.4 var(--sans); color: var(--muted); }
  .big .msg .text { font-size: 60px; }
  .big .msg .nick { margin-top: 28px; font-size: 34px; }
  .big .card { box-shadow: 0 0 0 4px var(--forest-deep); }
  .big .photo .cap { font-size: 26px; }
  .venue-wrap { width: 960px; height: 540px; overflow: hidden; border-radius: 16px; box-shadow: 0 0 0 1px var(--line); }
  .venue-wrap > * { transform: scale(0.5); transform-origin: 0 0; border-radius: 0; box-shadow: none; }
  .scene { position: relative; overflow: hidden; border-radius: 16px; background-size: cover; background-position: center; image-rendering: pixelated; box-shadow: 0 0 0 1px var(--line); }
  .scene > * { image-rendering: auto; }
  .chip { position: absolute; top: 12px; right: 12px; padding: 4px 10px; border-radius: 999px; background: var(--forest-deep); color: var(--paper); font: 600 13px/1.3 var(--sans); box-shadow: 0 0 0 2px var(--paper); }
  .toast { position: absolute; left: 50%; transform: translateX(-50%); display: flex; align-items: center; justify-content: center; background-size: 100% 100%; font: 600 16px/1.4 var(--sans); color: var(--ink); box-shadow: 0 0 0 1px var(--forest-deep); border-radius: 16px; }
  .card { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); display: flex; align-items: center; justify-content: center; background-size: 100% 100%; border-radius: 16px; box-shadow: 0 0 0 2px var(--forest-deep); }
  .photo { position: relative; background-size: cover; background-position: center; image-rendering: pixelated; }
  .photo .over { position: absolute; inset: 0; background-size: 100% 100%; image-rendering: auto; }
  .photo .cap { position: absolute; left: 0; right: 0; bottom: 0; height: 56px; display: flex; align-items: center; padding: 0 20px; font: 500 15px/1.3 var(--sans); color: var(--muted); image-rendering: auto; }
  .sprite { image-rendering: pixelated; background-repeat: no-repeat; }
  .bloom { width: 288px; height: 288px; background-size: 864px 288px; background-position: -576px 0; }
  .bloom.play { animation: bloom 2s step-end 1 both; }
  @keyframes bloom { 0% { background-position: 0 0; } 33.3% { background-position: -288px 0; } 66.6%, 100% { background-position: -576px 0; } }
  .petal { width: 64px; height: 64px; background-size: 256px 64px; animation: petal 0.8s steps(4) infinite; }
  @keyframes petal { from { background-position: 0 0; } to { background-position: -256px 0; } }
  .walk { width: 96px; height: 144px; background-size: 576px 432px; animation: walk 0.6s steps(4) infinite; }
  @keyframes walk { from { background-position: -192px 0; } to { background-position: -576px 0; } }
  .still .petal, .still .walk { animation: none; }
  .still .petal { background-position: 0 0; }
  .still .walk { background-position: 0 0; }
  @media (prefers-reduced-motion: reduce) {
    .bloom.play, .petal, .walk { animation: none; }
    .bloom.play { background-position: -576px 0; }
    .petal { background-position: 0 0; }
    .walk { background-position: 0 0; }
  }
  button { font: 500 15px/1 var(--sans); padding: 10px 16px; border-radius: 999px; border: 1px solid var(--border); background: var(--paper); color: var(--ink); cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--forest-deep); outline-offset: 2px; }
  .drafts { display: flex; flex-wrap: wrap; gap: 24px; }
  .draft { margin: 0; max-width: 260px; }
  .draft.chosen .frame { box-shadow: 0 0 0 3px var(--forest-deep); }
</style>
</head>
<body>
<main>
<p class="status">승인 · 2026-12-16 두 분 승인, 카탈로그 등록 (GAR-009, GAR-010, CHR-008, CHR-009, FES-001~003)</p>
<h1>Batch 04 검수: Festival</h1>
<p>결혼식 당일 Festival(G12, 큰 화면 V1)에 쓰는 그림입니다. 픽셀 그림(두 사람의 매화 피는 단계, 매화 꽃잎, 신부, 신랑)과 에디토리얼 그림(FES-001 환영 알림 배경, FES-002 메시지 배경, FES-003 사진 액자)을 한 페이지에 모았습니다. FES 화풍은 2026-12-16 두 분이 고른 <strong>선화 매화 가지</strong>입니다. 모든 그림은 페이지 안에 넣어 두어 저장소에서 바로 열어도 보입니다. 자세한 규격과 확인할 점은 같은 폴더의 <code>README.md</code>에 있습니다.</p>
<p>메시지와 이름은 지어낸 예시입니다. 사진 자리에는 정원 검수 그림을 대신 넣었습니다. 메시지 글꼴은 편집 영역 후보(MaruBuri)를 지정했지만 웹폰트를 불러오지 않으므로, 그 글꼴이 없는 컴퓨터에서는 다른 명조로 보입니다.</p>

<h2>1. 새 픽셀 그림 (실제 크기와 3배)</h2>
${pixelSection}

<h2>2. 정원 안 G12 모습</h2>
<p>만개한 매화, 길 위 꽃잎, 매화 나무 앞 좌우 칸에 선 신부와 신랑, 길 위 하객, 공중에 흩날리는 꽃잎입니다. 신랑·신부 자리는 검수용이며 실제 자리는 U6 작업에서 정합니다.</p>
<figure class="wide"><img src="${PX.garden3}" width="1152" height="672" alt="정원 안 Festival 모습, 정원 배율 3배"><figcaption><code>festival-garden@3x.png</code> 정원 배율 3배</figcaption></figure>
<figure class="wide"><img src="${PX.garden4}" width="1536" height="896" alt="정원 안 Festival 모습, 4배"><figcaption><code>festival-garden@4x.png</code> 4배</figcaption></figure>

<h2>3. 피는 장면과 동작 줄이기</h2>
<p>Festival이 시작되면 봉오리 → 반개 → 만개를 약 2초에 걸쳐 보입니다. 동작 줄이기를 켠 하객과 나중에 들어온 하객은 바로 만개를 봅니다(BR2.2, BR2.6). 이 페이지도 기기의 동작 줄이기 설정을 따릅니다.</p>
<div class="row">
  <figure><div id="bloom" class="sprite bloom play" style="background-image:url('${PX.bloom}')" role="img" aria-label="매화 피는 장면 재생"></div><figcaption>피는 장면 (3배) <button type="button" id="replay">다시 재생</button></figcaption></figure>
  <figure><div class="sprite bloom" style="background-image:url('${PX.bloom}')" role="img" aria-label="동작 줄이기: 바로 만개"></div><figcaption>동작 줄이기: 바로 만개</figcaption></figure>
  <figure><div class="sprite petal" style="background-image:url('${PX.falling}')" role="img" aria-label="꽃잎이 뒤집히며 떨어지는 네 칸 재생"></div><figcaption>흩날리는 꽃잎 네 칸 (4배, 칸당 200ms 예시)</figcaption></figure>
  <figure class="still"><div class="sprite petal" style="background-image:url('${PX.falling}')" role="img" aria-label="동작 줄이기: 꽃잎 멈춤"></div><figcaption>동작 줄이기: 꽃잎을 그리지 않음 (멈춘 모습은 비교용)</figcaption></figure>
  <figure><div class="sprite walk" style="background-image:url('${PX.bride}')" role="img" aria-label="신부 앞으로 걷기"></div><figcaption>신부 걷기 (3배, CHR-005 150ms)</figcaption></figure>
  <figure><div class="sprite walk" style="background-image:url('${PX.groom}')" role="img" aria-label="신랑 앞으로 걷기"></div><figcaption>신랑 걷기</figcaption></figure>
</div>
<figure class="wide"><img src="${PX.sequence}" width="1408" height="512" alt="매화 세 단계를 나란히 놓은 그림"><figcaption><code>plum-bloom-sequence@4x.png</code> 봉오리(GAR-008), 반개, 만개</figcaption></figure>

<h2 id="hair">4. 신랑 머리 두 가지 (바가지머리 선택)</h2>
<p>두 줄 모두 왼쪽부터 신부(피부 1), 하객 프리셋 1(짧은 짙은 갈색 머리), 신랑 앞·뒤·오른쪽입니다. 윗줄이 <strong>안으로 모은 가르마 앞머리</strong>, 아랫줄이 <strong>바가지머리</strong>입니다. 2026-12-16 승인 때 두 분이 <strong>바가지머리</strong>를 골라 CHR-009에 넣었습니다. 안으로 모은 앞머리 시트는 기록으로 <code>drafts/groom-hair-inward.png</code>에 남겼습니다.</p>
<figure class="px">
  <div class="px-row"><img src="${PX.hairVariants}" width="216" height="144" alt="신랑 머리 두 가지, 실제 크기"><img src="${PX.hairVariants}" width="864" height="576" alt="신랑 머리 두 가지, 4배"></div>
  <figcaption>왼쪽 실제 크기(1x), 오른쪽 4배. <code>groom-hair-variants.png</code>, <code>groom-hair-variants@4x.png</code></figcaption>
</figure>

<h2>5. 신랑·신부와 꽃잎 검수 그림</h2>
<figure class="wide"><img src="${PX.couple}" width="1984" height="832" alt="하객 프리셋 옆에 선 신부와 신랑, 네 방향과 걷기"><figcaption><code>couple-with-guests@4x.png</code> 첫 줄은 신부, 신랑, 하객 프리셋 4명. 둘째·셋째 줄은 앞·오른쪽·뒤·왼쪽과 앞·오른쪽 걷기. 신랑 왼쪽 가슴에 작은 매화 부토니에르가 있습니다(2026-12-16 결정).</figcaption></figure>
<figure class="wide"><img src="${PX.pathReview}" width="1504" height="320" alt="길 타일 위의 꽃잎"><figcaption><code>path-petals@4x.png</code> 길(GAR-002) 가운데 칸 위의 네 칸, 그리고 섞어 깐 길</figcaption></figure>
<figure class="wide"><img src="${PX.fallingReview}" width="624" height="192" alt="잔디 위 흩날리는 꽃잎 네 칸"><figcaption><code>petals-falling@6x.png</code> 잔디 위 흩날리는 꽃잎 네 칸</figcaption></figure>

<h2 id="phone">6. 하객 휴대폰: 환영 알림(FES-001)과 메시지(FES-002 세로)</h2>
<div class="row">
  <figure>
    <div class="scene" style="width:360px;height:640px;background-image:url('${PX.garden3}')">
      <span class="chip">Festival</span>
      <div class="toast" style="top:56px;width:320px;height:72px;background-image:url('${FU["fes-001-welcome.svg"]}')">${SAMPLE.welcome}</div>
    </div>
    <figcaption>환영 알림 (한 번만, 320 x 72)</figcaption>
  </figure>
  <figure>
    <div class="scene" style="width:360px;height:640px;background-image:url('${PX.garden3}')">
      <span class="chip">Festival</span>
      <div class="card" style="width:320px;height:420px;background-image:url('${FU["fes-002-message-mobile.svg"]}')"><div class="msg"><p class="text">${SAMPLE.phone.text}</p><p class="nick">${SAMPLE.phone.nick}</p></div></div>
    </div>
    <figcaption>축하 액자의 메시지 카드 (320 x 420)</figcaption>
  </figure>
  <figure>
    <div class="frame" style="width:360px;height:640px;background-image:url('${FU["fes-002-message-mobile.svg"]}')"><div class="msg"><p class="text">${SAMPLE.phone.text}</p><p class="nick">${SAMPLE.phone.nick}</p></div></div>
    <figcaption>같은 파일을 화면 전체(360 x 640)로</figcaption>
  </figure>
  <figure>
    <div class="frame" style="width:342px;height:96px;background-image:url('${FU["fes-001-welcome.svg"]}');font:600 16px/1.4 var(--sans)">${SAMPLE.welcome}</div>
    <div class="frame" style="width:520px;height:72px;margin-top:16px;background-image:url('${FU["fes-001-welcome.svg"]}');font:600 16px/1.4 var(--sans)">${SAMPLE.welcome}</div>
    <figcaption>FES-001은 크기가 바뀌어도 장식이 늘어나지 않습니다 (342 x 96, 520 x 72)</figcaption>
  </figure>
</div>

<h2 id="venue">7. 예식장 큰 화면 가로 (V1)</h2>
<p>큰 화면은 정원 전체와 축하 액자만 보입니다(U6 기능 설계 [Q1]). 1920 x 1080 실제 크기로 그린 뒤 절반(960 x 540)으로 줄여 보였습니다. 장식은 픽셀 크기가 고정이라 실제 크기로 그려야 비율이 맞습니다.</p>
<div class="row">
  <figure>
    <div class="venue-wrap"><div class="scene big" style="width:1920px;height:1080px;background-image:url('${PX.garden4}')">
      <div class="card" style="width:1200px;height:680px;background-image:url('${FU["fes-002-message-landscape.svg"]}')"><div class="msg"><p class="text">${SAMPLE.venue.text}</p><p class="nick">${SAMPLE.venue.nick}</p></div></div>
    </div></div>
    <figcaption>메시지 차례 (FES-002 가로, 카드 1200 x 680)</figcaption>
  </figure>
  <figure>
    <div class="venue-wrap"><div class="scene big" style="width:1920px;height:1080px;background-image:url('${PX.garden4}')">
      <div class="card photo" style="width:840px;height:680px;background-image:url('${PX.couple}')"><div class="over" style="background-image:url('${FU["fes-003-frame-b.svg"]}')"></div><div class="cap">${SAMPLE.photoNick}</div></div>
    </div></div>
    <figcaption>사진 차례 (FES-003 액자 B, 840 x 680)</figcaption>
  </figure>
  <figure>
    <div class="venue-wrap"><div class="frame big" style="width:1920px;height:1080px;background-image:url('${FU["fes-002-message-landscape.svg"]}')"><div class="msg"><p class="text">${SAMPLE.venue.text}</p><p class="nick">${SAMPLE.venue.nick}</p></div></div></div>
    <figcaption>FES-002 가로 파일을 화면 전체(1920 x 1080)로</figcaption>
  </figure>
</div>

<h2>8. 사진 액자 (FES-003, 크기 가변)</h2>
<p>사진 위에 액자를 겹칩니다. 가운데는 투명이라 사진이 보입니다. 같은 파일을 여러 크기로 보였습니다.</p>
<div class="row">
  <figure><div class="photo" style="width:300px;height:300px;background-image:url('${PX.garden3}')"><div class="over" style="background-image:url('${FU["fes-003-frame-a.svg"]}')"></div></div><figcaption>액자 A, 300 x 300</figcaption></figure>
  <figure><div class="photo" style="width:440px;height:300px;background-image:url('${PX.couple}')"><div class="over" style="background-image:url('${FU["fes-003-frame-a.svg"]}')"></div></div><figcaption>액자 A, 440 x 300</figcaption></figure>
  <figure><div class="photo" style="width:280px;height:340px;background-image:url('${PX.garden3}')"><div class="over" style="background-image:url('${FU["fes-003-frame-b.svg"]}')"></div><div class="cap">${SAMPLE.photoNick}</div></div><figcaption>액자 B, 280 x 340 (아래 띠에 닉네임)</figcaption></figure>
  <figure><div class="photo" style="width:440px;height:330px;background-image:url('${PX.couple}')"><div class="over" style="background-image:url('${FU["fes-003-frame-b.svg"]}')"></div><div class="cap">${SAMPLE.photoNick}</div></div><figcaption>액자 B, 440 x 330</figcaption></figure>
</div>

<h2>9. 화풍 시안 기록</h2>
<p>Step 9에서 만든 FES-002 시안 세 장입니다. 2026-12-16 두 분이 선화 매화 가지를 골랐습니다. 시안은 기록으로만 남기고 <code>assets/</code>에는 넣지 않습니다.</p>
<div class="drafts">
${draftCards}
</div>
</main>
<script>
  document.getElementById("replay").addEventListener("click", () => {
    const el = document.getElementById("bloom");
    el.classList.remove("play");
    void el.offsetWidth;
    el.classList.add("play");
  });
</script>
</body>
</html>
`;
// Each picture used as a CSS background more than once is inlined once, as a
// custom property on :root, so the page does not carry the same data twice.
const shared = {
  ...Object.fromEntries(Object.entries(PX).map(([k, u]) => [k, u])),
  ...Object.fromEntries(Object.entries(FU).map(([k, u]) => [k.replace(/\.svg$/, ""), u])),
};
let page = html;
const vars = [];
for (const [k, u] of Object.entries(shared)) {
  const ref = `url('${u}')`;
  if (!page.includes(ref)) continue;
  page = page.split(ref).join(`var(--img-${k})`);
  vars.push(`--img-${k}: ${ref};`);
}
page = page.replace(":root {", `:root {\n    ${vars.join("\n    ")}`);
write(`${REVIEW}/index.html`, page);
