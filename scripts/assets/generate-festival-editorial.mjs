// OUR DAY — Batch 04 Festival editorial style drafts (FES-002, review only)
//
// Three style drafts of FES-002 (the celebration message background), so the
// project owners can pick one editorial style before FES-001 to FES-003 are
// made (U6 code generation plan Step 9):
//   line       line-drawn plum branches (선화 매화 가지)
//   papercut   layered cut-paper plum blossoms (종이 오려 붙이기)
//   watermark  watercolour plum wash around the edge (물자국 매화 테두리)
//
// Each draft is one responsive SVG with no viewBox: the ornaments are anchored
// to the corners and edges in pixels, so the same file fills a phone in
// portrait and the venue screen in landscape without stretching, and the
// centre stays plain Paper for the message (ASSET_PRODUCTION_GUIDE Batch 04
// acceptance 1 "Text remains readable" and 3 "Backgrounds do not compete").
//
// Node built-ins only; seeded randomness only. Rerunning writes byte-identical
// files.
//
//   node scripts/assets/generate-festival-editorial.mjs
//
// Review artifacts only (not production assets, not in the catalog):
//   docs/asset-review/batch-04/drafts/fes-002-{line,papercut,watermark}.svg
//   docs/asset-review/batch-04/index.html   comparison page, drafts inlined

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { ROOT, rng } from "./lib/garden-concept.mjs";

const REVIEW = "docs/asset-review/batch-04";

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

// 1. line: ink plum branch from the top-left corner, a smaller one turned into
// the bottom-right corner, and a thin inset rule.
function lineDraft() {
  const body = [
    `<rect x="1.6%" y="1.6%" width="96.8%" height="96.8%" rx="14" fill="none" stroke="${C.line}" stroke-width="1.5"/>`,
    corner("tl", `<g transform="translate(6 10)">${spray("line")}</g>`),
    corner("br", `<g transform="rotate(180) translate(6 10)">${spray("line", { scale: 0.72 })}</g>`),
  ];
  return svgDoc("FES-002 시안: 선화 매화 가지", body.join("\n"));
}

// 2. papercut: layered cut-paper blossoms with a soft paper shadow, in the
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

// 3. watermark: blurred rose and sage washes along every edge, denser at the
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
  { id: "line", name: "선화 매화 가지", file: "fes-002-line.svg", svg: lineDraft(), note: "먹색 가는 선으로 그린 매화 가지가 왼쪽 위에서 들어오고, 작은 가지가 오른쪽 아래를 받친다. 안쪽에 얇은 테두리 선이 있다. 가장 조용하고 글자와 부딪치는 색이 적다." },
  { id: "papercut", name: "종이 오려 붙이기", file: "fes-002-papercut.svg", svg: papercutDraft(), note: "로즈·연분홍 꽃잎과 세이지 잎을 종이처럼 오려 겹치고, 종이 그림자를 살짝 깔았다. 오른쪽 위와 왼쪽 아래에 모인다. 색이 가장 또렷하고 축제 느낌이 강하다." },
  { id: "watermark", name: "물자국 매화 테두리", file: "fes-002-watermark.svg", svg: watermarkDraft(), note: "로즈와 세이지 물감이 번진 자국이 네 가장자리를 두르고, 모서리에 흐린 매화가 얹힌다. 가운데는 비어 있다. 가장 부드럽고, 큰 화면에서 테두리가 액자처럼 보인다." },
];

for (const d of DRAFTS) write(`${REVIEW}/drafts/${d.file}`, d.svg);

// ---------------------------------------------------------------------------
// Comparison page: each draft under the same sample message, in a phone
// (portrait) and on the venue screen (landscape, shown at half size).
// Drafts are inlined as data URIs so the page opens straight from the repo.
// ---------------------------------------------------------------------------
const dataUri = (svg) => `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
const SAMPLE = {
  phone: { nick: "정원지기 민지", text: "두 사람의 앞날에 매화처럼 환한 봄이 오래 머물기를 바라요." },
  venue: { nick: "하객 지후", text: "오늘 정원에 핀 꽃만큼 웃는 날이 많기를. 결혼 축하해요!" },
};

const sections = DRAFTS.map(
  (d, i) => `
<section aria-labelledby="d-${d.id}">
  <h2 id="d-${d.id}">${String.fromCharCode(65 + i)}. ${d.name} <code>drafts/${d.file}</code></h2>
  <p>${d.note}</p>
  <div class="pair">
    <figure>
      <div class="frame phone" style="background-image:url('${dataUri(d.svg)}')">
        <div class="msg"><p class="text">${SAMPLE.phone.text}</p><p class="nick">${SAMPLE.phone.nick}</p></div>
      </div>
      <figcaption>휴대폰 세로 (360 x 640)</figcaption>
    </figure>
    <figure>
      <div class="frame venue" style="background-image:url('${dataUri(d.svg)}')">
        <div class="msg"><p class="text">${SAMPLE.venue.text}</p><p class="nick">${SAMPLE.venue.nick}</p></div>
      </div>
      <figcaption>큰 화면 가로 (1920 x 1080 화면을 절반 크기 960 x 540으로 보임)</figcaption>
    </figure>
  </div>
</section>`,
).join("\n");

const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>OUR DAY · Batch 04 FES-002 화풍 시안 비교</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<style>
  :root {
    --ivory: ${C.ivory}; --paper: ${C.paper}; --ink: ${C.ink}; --muted: #6E6A62; --line: ${C.line}; --border: #8E8475;
    --forest-deep: ${C.forestDeep};
    --sans: "Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif;
    --serif: "MaruBuri", "Nanum Myeongjo", "Apple SD Gothic Neo", serif;
  }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 40px 32px 64px; background: var(--ivory); color: var(--ink); font: 400 16px/1.7 var(--sans); word-break: keep-all; overflow-wrap: anywhere; }
  main { max-width: 1400px; margin: 0 auto; }
  .status { display: inline-block; margin: 0 0 16px; padding: 2px 10px; border: 1px solid var(--border); border-radius: 999px; font-size: 14px; background: var(--paper); }
  h1 { font: 700 30px/1.35 var(--sans); margin: 0 0 12px; text-wrap: balance; }
  h2 { font: 700 22px/1.4 var(--sans); margin: 56px 0 8px; }
  h2 code { font: 400 14px/1 ui-monospace, monospace; color: var(--muted); margin-left: 8px; }
  p { max-width: 46em; }
  ul { max-width: 46em; padding-left: 1.2em; }
  .pair { display: flex; flex-wrap: wrap; gap: 32px; align-items: flex-start; margin: 20px 0 0; }
  figure { margin: 0; }
  figcaption { font-size: 14px; color: var(--muted); margin: 8px 0 0; }
  .frame { position: relative; display: flex; align-items: center; justify-content: center; background-size: 100% 100%; background-repeat: no-repeat; border-radius: 16px; box-shadow: 0 0 0 1px var(--line); overflow: hidden; }
  .phone { width: 360px; height: 640px; }
  .venue { width: 960px; height: 540px; }
  .msg { max-width: 72%; text-align: center; }
  .msg .text { margin: 0; font: 500 22px/1.7 var(--serif); color: var(--ink); }
  .venue .msg .text { font-size: 30px; }
  .msg .nick { margin: 16px 0 0; font: 500 15px/1.4 var(--sans); color: var(--muted); }
  .venue .msg .nick { font-size: 18px; }
</style>
</head>
<body>
<main>
<p class="status">화풍 고르기 대기 · 시안이며 승인된 에셋이 아님</p>
<h1>Batch 04 FES-002 화풍 시안 비교</h1>
<p>Festival 축하 액자의 메시지 배경(FES-002)을 세 가지 화풍으로 먼저 만들었습니다. 두 분이 하나를 고르면 그 화풍으로 FES-001(환영 알림 배경), FES-002(휴대폰 세로·큰 화면 가로), FES-003(사진 액자 2종)을 만듭니다(코드 생성 계획 Step 9~10).</p>
<p>볼 점은 가이드 Batch 04 기준 두 가지입니다.</p>
<ul>
  <li>1. 글자가 잘 읽히는가: 가운데는 Paper 바탕으로 비워 두었습니다.</li>
  <li>3. 배경이 메시지와 사진보다 눈에 띄지 않는가: 장식은 모서리와 가장자리에만 둡니다.</li>
</ul>
<p>한 SVG 파일이 휴대폰 세로와 큰 화면 가로를 함께 채웁니다. 장식은 모서리에 붙어 늘어나지 않고 가운데만 넓어집니다. 메시지 글꼴은 편집 영역 글꼴 후보(MaruBuri)를 지정했고, 이 컴퓨터에 없으면 다른 명조로 보입니다. 예시 메시지와 이름은 지어낸 것입니다.</p>
${sections}
<h2>고른 뒤</h2>
<p>고른 화풍과 날짜는 <code>docs/asset-review/batch-04/README.md</code>에 적습니다. 그 전까지는 시안 파일을 <code>assets/</code>에 넣지 않고 카탈로그에도 올리지 않습니다.</p>
</main>
</body>
</html>
`;
write(`${REVIEW}/index.html`, html);
