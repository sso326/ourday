// OUR DAY — Batch 03 Interaction and UI generator (draft)
//
// Scope decided 2026-12-11 (docs/asset-review/batch-03/README.md): only what
// R1 needs. Hearts and sparkles (INT-003) and badges (INT-004) wait for R2.
//
// Production files (catalog status: draft — not approved for application use):
//   assets/pixel/interactions/flowers/guest-flowers.png   INT-001  96 x 32, 3 kinds
//   assets/pixel/garden/landmarks/couple-plum-tree.png    GAR-008  96 x 96, bud state
//   assets/ui/bubbles/tail-{down,up,side}.svg             INT-002  card tails
//   assets/ui/icons/*.svg                                  UI-001   12 line icons
// Review artifacts (not production assets):
//   docs/asset-review/batch-03/*.png
//
// Run: node scripts/assets/generate-interaction-kit.mjs   (no dependencies)

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import {
  Canvas,
  ROOT,
  TILE,
  P,
  ellipse,
  loadPNG,
  plumTree,
  recolor,
  save,
  stamp,
  THAW,
  grassTiles,
  pathTiles,
  decoFlowers,
  treeRound,
} from "./lib/garden-concept.mjs";

const REVIEW = "docs/asset-review/batch-03";

function write(rel, text) {
  const abs = resolve(ROOT, rel);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, text);
  console.log(`wrote ${rel}`);
}

// ---------------------------------------------------------------------------
// INT-001 guest flowers: one stem beside a ribbon stake (DESIGN.md F16).
// The stake tells a guest flower from a decorative GAR-003 clump by shape;
// the three kinds differ by silhouette, not only colour ("Color is never the
// only cue"). The kind comes from the planting spot, not from the guest.
// Light from the top left. The ground shadow is baked in, as in GAR-004:
// flowers stand only on grass and never move.
// ---------------------------------------------------------------------------
const TULIP = `
.L.L.L.
LpLpLpL
LpppppL
LphpppL
.LpppL.
..LLL..
`;
const DAISY = `
..LwL..
.LwwwL.
LwwcwwL
wwcCcww
LwwcwwL
.LwwwL.
..LwL..
`;
const FREESIA = `
...LL..
..LbbL.
.LbhbL.
.LbbL.L
..LL.LbL
....LbhL
.LL..LL.
LbbL....
LbhL....
.LL.....
`;
const BOW = `
LL...LL
LRL.LRL
.LRLRL.
..LRL..
.LR.RL.
.L...L.
`;
// Blue (info-surface / info) so the ribbon never shares a colour with a flower kind.
const RIBBON = { R: "#DFE9EE", L: "#3F6378" };
const LEAF = `
.LL.
LllL
.LL.
`;

export const FLOWER_KINDS = [
  { name: "tulip", label: "튤립", head: TULIP, keys: { p: P.petal, h: P.petalLight, L: P.petalLine }, at: [8, 9] },
  { name: "daisy", label: "데이지", head: DAISY, keys: { w: P.paper, c: P.butter, C: P.butterLine, L: P.ivoryLine }, at: [8, 8] },
  { name: "freesia", label: "프리지어", head: FREESIA, keys: { b: P.butter, h: P.butterLight, L: P.butterLine }, at: [7, 6] },
];

function guestFlower(kind, { mine = false } = {}) {
  const c = new Canvas(TILE, TILE);
  if (mine) {
    // Review only: the "my flower" dashed paper ring is drawn by the renderer.
    for (let a = 0; a < 64; a++) {
      if (a % 4 > 1) continue;
      const t = (a / 64) * Math.PI * 2;
      c.set(Math.round(16 + Math.cos(t) * 13.5), Math.round(27 + Math.sin(t) * 4.2), P.paper);
    }
  }
  ellipse(c, 16, 27.5, 8, 2.2, P.groundShadow);
  // stake
  c.rect(21, 17, 24, 28, P.woodLine);
  c.rect(22, 18, 22, 27, P.woodLight);
  c.rect(23, 18, 23, 27, P.woodShade);
  stamp(c, BOW, RIBBON, 19, 13);
  // stem and leaf
  c.rect(11, 15, 11, 27, P.leafLine);
  c.rect(12, 16, 12, 26, P.leafDark);
  stamp(c, LEAF, { L: P.leafLine, l: P.leafLight }, 13, 20);
  const k = FLOWER_KINDS[kind];
  stamp(c, k.head, k.keys, k.at[0], k.at[1]);
  return c;
}

const flowerSheet = new Canvas(TILE * 3, TILE);
FLOWER_KINDS.forEach((_, i) => flowerSheet.blit(guestFlower(i), i * TILE, 0));
save("assets/pixel/interactions/flowers/guest-flowers.png", flowerSheet);

// ---------------------------------------------------------------------------
// GAR-008 the couple's plum tree (매화), everyday state: dark angular branches
// with rose buds, no leaves. Decided 2026-12-11: no date-driven seasons (Q3),
// so the ground shadow is the normal grass shadow, not the thaw tone.
// Full bloom belongs to Festival (R3) and is not drawn here.
// ---------------------------------------------------------------------------
const plum = recolor(plumTree("bud"), new Map([[THAW[5], P.groundShadow]]));
save("assets/pixel/garden/landmarks/couple-plum-tree.png", plum);

// ---------------------------------------------------------------------------
// INT-002 flower card tails. The card is HTML (Paper, 1px forest-deep edge, as
// the on-garden label); a tail turns it into a speech bubble that points at
// its flower. down = card above the flower, up = card below, side = card to
// the right (mirror with CSS scaleX(-1) for the left). The edge stroke stops
// where the tail meets the card so the seam is invisible.
// ---------------------------------------------------------------------------
const TAILS = {
  down: { w: 20, h: 11, fill: "M0 0 L20 0 L10 10 Z", edge: "M0 0.5 L10 10 L20 0.5" },
  up: { w: 20, h: 11, fill: "M0 11 L20 11 L10 1 Z", edge: "M0 10.5 L10 1 L20 10.5" },
  side: { w: 11, h: 20, fill: "M11 0 L11 20 L1 10 Z", edge: "M10.5 0 L1 10 L10.5 20" },
};
for (const [name, t] of Object.entries(TAILS)) {
  write(
    `assets/ui/bubbles/tail-${name}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${t.w}" height="${t.h}" viewBox="0 0 ${t.w} ${t.h}" aria-hidden="true">` +
      `<path d="${t.fill}" fill="#FFFCF6"/>` +
      `<path d="${t.edge}" fill="none" stroke="#3E5440" stroke-width="1" stroke-linejoin="round"/>` +
      `</svg>\n`,
  );
}

// ---------------------------------------------------------------------------
// UI-001 line icons: 24 x 24 grid, 1.75 stroke, round caps and joins,
// currentColor so the status colour comes from CSS. Each status has its own
// shape (DESIGN.md "Color is never the only cue"): check in a circle for
// success, triangle for warning, cross in a circle for error, i in a circle
// for info. Connection states have their own glyphs.
// ---------------------------------------------------------------------------
export const ICONS = {
  "status-success": { label: "성공", d: ['<circle cx="12" cy="12" r="9"/>', '<path d="M8 12.5l2.7 2.7L16 9.5"/>'] },
  "status-warning": { label: "주의", d: ['<path d="M12 3.8L21 19.5H3z"/>', '<path d="M12 9.5v4.5"/>', '<path d="M12 17h.01"/>'] },
  "status-error": { label: "오류", d: ['<circle cx="12" cy="12" r="9"/>', '<path d="M9 9l6 6M15 9l-6 6"/>'] },
  "status-info": { label: "안내", d: ['<circle cx="12" cy="12" r="9"/>', '<path d="M12 11v5.5"/>', '<path d="M12 7.5h.01"/>'] },
  "connection-online": { label: "연결됨", d: ['<path d="M4.5 9.5a11 11 0 0 1 15 0"/>', '<path d="M7.5 12.8a6.5 6.5 0 0 1 9 0"/>', '<path d="M12 17h.01"/>'] },
  "connection-reconnecting": { label: "다시 연결하는 중", d: ['<path d="M19 12a7 7 0 1 1-2.05-4.95"/>', '<path d="M19 4.5v3.5h-3.5"/>'] },
  "connection-offline": { label: "연결 끊김", d: ['<path d="M4.5 9.5a11 11 0 0 1 15 0"/>', '<path d="M7.5 12.8a6.5 6.5 0 0 1 9 0"/>', '<path d="M12 17h.01"/>', '<path d="M4.5 4.5l15 15"/>'] },
  rotate: { label: "돌려 보기", d: ['<path d="M4 12a8 4 0 0 0 16 0"/>', '<path d="M20 12a8 4 0 0 0-12.5-3.3"/>', '<path d="M7 5.5v3.4h3.4"/>'] },
  restart: { label: "처음으로", d: ['<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/>', '<path d="M4.5 3.5v4.2h4.2"/>'] },
  check: { label: "체크", d: ['<path d="M5 12.5l4.5 4.5L19 7.5"/>'] },
  close: { label: "닫기", d: ['<path d="M6 6l12 12M18 6L6 18"/>'] },
  copy: { label: "복사", d: ['<rect x="8.5" y="8.5" width="11" height="11" rx="2"/>', '<path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>'] },
};
for (const [name, icon] of Object.entries(ICONS)) {
  write(
    `assets/ui/icons/${name}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
      icon.d.join("") +
      `</svg>\n`,
  );
}

// ---------------------------------------------------------------------------
// Review images
// ---------------------------------------------------------------------------
// An avatar for scale: preset 1 standing, front idle frame (approved CHR art).
function avatarFrame() {
  const CH = "assets/pixel/characters";
  const layers = [
    `${CH}/hair/short-dark-brown-back.png`,
    `${CH}/base/body-skin-2.png`,
    `${CH}/faces/face-01.png`,
    `${CH}/outfits/suit-forest.png`,
    `${CH}/hair/short-dark-brown-front.png`,
  ];
  const out = new Canvas(32, 48);
  out.blit(loadPNG(`${CH}/shadows/avatar-shadow-grass.png`), 0, 0);
  for (const l of layers) out.blit(loadPNG(l).crop(0, 0, 32, 48), 0, 0);
  return out;
}
const avatar = avatarFrame();

// 1) Flowers on grass next to decorative GAR-003 clumps, plus "my flower".
{
  const cols = 8;
  const rows = 3;
  const c = new Canvas(cols * TILE, rows * TILE);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) c.blit(grassTiles[(x * 7 + y * 3) % 4], x * TILE, y * TILE);
  // row 0: the three kinds; row 1: decorative clumps for comparison; row 2: my flower + a mixed bed
  FLOWER_KINDS.forEach((_, i) => c.blit(guestFlower(i), (1 + i * 2) * TILE, 0));
  decoFlowers.forEach((f, i) => c.blit(f, (1 + i * 2) * TILE, TILE));
  c.blit(guestFlower(0, { mine: true }), 1 * TILE, 2 * TILE);
  [1, 2, 0, 2].forEach((k, i) => c.blit(guestFlower(k), (3 + i) * TILE + (i % 2 ? 3 : -2), 2 * TILE + (i % 2 ? -3 : 2)));
  c.blit(avatar, 7 * TILE, 2 * TILE - 16);
  save(`${REVIEW}/flowers-on-grass@4x.png`, c.scale(4));
}

// 2) The plum tree on its grass island ringed by path, with an ordinary tree and an avatar.
{
  const cols = 9;
  const rows = 6;
  const c = new Canvas(cols * TILE, rows * TILE);
  const isPath = (x, y) => y === 0 || y === rows - 1 || x === 1 || x === cols - 2;
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      c.blit(grassTiles[(x * 5 + y * 3) % 4], x * TILE, y * TILE);
      if (isPath(x, y) && x > 0 && x < cols - 1) c.blit(pathTiles.C ?? Object.values(pathTiles)[0], x * TILE, y * TILE);
    }
  c.blit(plum, 3 * TILE, 1 * TILE + 8);
  c.blit(treeRound, 6 * TILE + 4, 2 * TILE);
  c.blit(avatar, 2 * TILE + 4, 3 * TILE + 4);
  [0, 1, 2].forEach((k, i) => c.blit(guestFlower(k), (3 + i) * TILE + 6, 4 * TILE + 2));
  save(`${REVIEW}/plum-tree-in-garden@3x.png`, c.scale(3));
  save(`${REVIEW}/plum-tree@4x.png`, plum.scale(4));
}

// 3) Sheet of the three flower kinds at 6x for detail review.
save(`${REVIEW}/guest-flowers@6x.png`, flowerSheet.scale(6));

// 4) Review page: icons and card tails are inlined so the page works from disk.
{
  const svgIcon = (name, size = 24) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name].d.join("")}</svg>`;
  const tail = (name) => {
    const t = TAILS[name];
    return `<svg class="tail tail-${name}" width="${t.w}" height="${t.h}" viewBox="0 0 ${t.w} ${t.h}" aria-hidden="true"><path d="${t.fill}" fill="#FFFCF6"/><path d="${t.edge}" fill="none" stroke="#3E5440" stroke-width="1" stroke-linejoin="round"/></svg>`;
  };
  const chips = [
    ["status-success", "success", "저장됐어요"],
    ["status-warning", "warning", "다시 연결하는 중"],
    ["status-error", "error", "연결 끊김"],
    ["status-info", "info", "연결되면 꽃이 심어져요"],
  ];
  const card = (dir, cls) => `
      <div class="card ${cls}">
        <div class="card-top"><strong>민지</strong><span>D-18에 심음</span></div>
        <p>결혼 축하해요! 늘 행복하세요</p>
        ${tail(dir)}
      </div>`;
  const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>OUR DAY · Batch 03 검수 (꽃, 매화, 아이콘, 말풍선)</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<style>
  :root {
    --ivory: #F5F0E6; --paper: #FFFCF6; --ink: #594F48; --muted: #6E6A62; --line: #DDD5C6; --border: #8E8475;
    --forest: #526B50; --forest-deep: #3E5440;
    --success: #3E6B45; --success-surface: #E3EDDD; --warning: #8A5A12; --warning-surface: #F6EACB;
    --error: #A23E36; --error-surface: #F7E1DC; --info: #3F6378; --info-surface: #DFE9EE;
    --sans: "Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif;
  }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 40px 32px 64px; background: var(--ivory); color: var(--ink); font: 400 16px/1.7 var(--sans); word-break: keep-all; overflow-wrap: anywhere; }
  main { max-width: 1120px; margin: 0 auto; }
  .status { display: inline-block; margin: 0 0 16px; padding: 2px 10px; border: 1px solid var(--border); border-radius: 999px; font-size: 14px; background: var(--paper); }
  h1 { font: 700 30px/1.35 var(--sans); margin: 0 0 12px; text-wrap: balance; }
  h2 { font: 700 22px/1.4 var(--sans); margin: 56px 0 8px; }
  p { max-width: 42em; }
  .meta { font-size: 14px; color: var(--muted); }
  figure { margin: 20px 0 0; }
  figure img { display: block; max-width: 100%; height: auto; image-rendering: pixelated; border-radius: 4px; }
  figcaption { font-size: 14px; color: var(--muted); margin: 6px 0 0; max-width: 48em; }
  .icons { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; margin: 20px 0 0; }
  .icon { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 16px 8px 12px; background: var(--paper); border: 1px solid var(--line); border-radius: 12px; color: var(--ink); }
  .icon .sizes { display: flex; align-items: end; gap: 14px; }
  .icon code { font-size: 12px; color: var(--muted); }
  .icon span { font-size: 14px; }
  .chips { display: flex; flex-wrap: wrap; gap: 10px; margin: 20px 0 0; }
  .chip { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px 6px 10px; border-radius: 999px; font: 500 15px/1.2 var(--sans); }
  .chip.success { background: var(--success-surface); color: var(--success); }
  .chip.warning { background: var(--warning-surface); color: var(--warning); }
  .chip.error { background: var(--error-surface); color: var(--error); }
  .chip.info { background: var(--info-surface); color: var(--info); }
  .chip .t { color: var(--ink); }
  .stage { position: relative; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 40px 24px; padding: 40px 24px; margin: 20px 0 0; border-radius: 12px; background: url("flowers-on-grass@4x.png") center / 512px auto repeat; image-rendering: pixelated; }
  .card { position: relative; max-width: 300px; padding: 12px 14px; background: var(--paper); border: 1px solid var(--forest-deep); border-radius: 12px; font-size: 15px; line-height: 1.6; image-rendering: auto; }
  .card p { margin: 4px 0 0; }
  .card-top { display: flex; justify-content: space-between; gap: 12px; }
  .card-top span { color: var(--muted); font-size: 14px; }
  .tail { position: absolute; display: block; }
  .tail-down { left: calc(50% - 10px); top: calc(100% - 1px); }
  .tail-up { left: calc(50% - 10px); bottom: calc(100% - 1px); }
  .tail-side { right: calc(100% - 1px); top: calc(50% - 10px); }
  .card.mirror .tail-side { right: auto; left: calc(100% - 1px); transform: scaleX(-1); }
  .stage small { display: block; margin: 0 0 8px; color: var(--paper); font-size: 13px; text-shadow: 0 1px 2px rgba(0,0,0,.4); }
  @media (max-width: 720px) { body { padding: 24px 16px 48px; } .stage { grid-template-columns: 1fr; } }
</style>
</head>
<body>
<main>
  <p class="status">Draft · 승인 전 · 화면에 쓰지 않음</p>
  <h1>Batch 03 검수: 하객 꽃, 두 사람의 매화, UI 아이콘, 꽃 카드 말풍선</h1>
  <p>R1에 필요한 것만 그렸습니다(2026-12-11 결정). 하트·반짝임(INT-003)과 배지(INT-004)는 R2로 미뤘습니다.</p>
  <p class="meta">생성: node scripts/assets/generate-interaction-kit.mjs · 자세한 내용은 같은 폴더의 README.md</p>

  <h2>INT-001 하객 꽃</h2>
  <p>줄기 하나와 파란 리본을 묶은 말뚝입니다. 말뚝 모양으로 장식 꽃(GAR-003)과 구별되고, 세 종류는 색이 아니라 실루엣으로 구별됩니다. 어느 꽃이 될지는 심는 자리가 정합니다.</p>
  <figure><img src="guest-flowers@6x.png" width="576" height="192" alt="튤립, 데이지, 프리지어 세 하객 꽃을 6배로 키운 모습"><figcaption>왼쪽부터 튤립(로즈), 데이지(페이퍼), 프리지어(버터). 6배.</figcaption></figure>
  <figure><img src="flowers-on-grass@4x.png" width="1024" height="384" alt="잔디 위의 하객 꽃과 장식 꽃 무더기, 아바타"><figcaption>윗줄은 하객 꽃 세 종류, 가운데 줄은 Batch 01 장식 꽃 무더기, 아랫줄 왼쪽은 "내 꽃" 점선 고리(렌더러가 그림, 이 에셋에는 없음)와 섞어 심은 모습. 오른쪽 아바타로 크기를 봅니다. 4배.</figcaption></figure>

  <h2>GAR-008 두 사람의 매화 나무 (새 ID)</h2>
  <p>평소 모습: 잎 없는 어두운 가지에 분홍 꽃봉오리. 날짜로 바뀌는 계절은 없습니다(Q3). 만개는 Festival(R3) 몫입니다.</p>
  <figure><img src="plum-tree-in-garden@3x.png" width="864" height="576" alt="길로 둘러싸인 잔디 섬 위의 매화 나무와 일반 나무, 아바타, 하객 꽃"><figcaption>길로 둘러싼 잔디 섬에 둔 모습. 오른쪽은 Batch 01 나무(GAR-004). 3배.</figcaption></figure>
  <figure><img src="plum-tree@4x.png" width="384" height="384" alt="매화 나무만 4배로 키운 모습"><figcaption>96×96 한 장, 4배.</figcaption></figure>

  <h2>UI-001 아이콘 12개</h2>
  <p>HTML 화면용 선 아이콘입니다. 24×24, 선 굵기 1.75, 색은 글자색(currentColor)을 따릅니다. 상태마다 모양이 다릅니다.</p>
  <div class="icons">
${Object.entries(ICONS).map(([name, i]) => `    <div class="icon"><div class="sizes">${svgIcon(name, 24)}${svgIcon(name, 40)}</div><span>${i.label}</span><code>${name}</code></div>`).join("\n")}
  </div>
  <div class="chips">
${chips.map(([n, tone, text]) => `    <span class="chip ${tone}">${svgIcon(n, 20)}<span class="t">${text}</span></span>`).join("\n")}
  </div>

  <h2>INT-002 꽃 카드 말풍선 꼬리</h2>
  <p>HTML 꽃 카드(G10)에 붙여 꽃을 가리키게 하는 꼬리 세 가지입니다. 아래(카드가 꽃 위), 위(카드가 꽃 아래), 옆(카드가 꽃 오른쪽, 왼쪽은 좌우 뒤집기). 꼬리가 없어도 카드는 나옵니다.</p>
  <div class="stage">
    <div><small>tail-down</small>${card("down", "")}</div>
    <div><small>tail-up</small>${card("up", "")}</div>
    <div><small>tail-side 좌우 뒤집기 (카드가 꽃 왼쪽)</small>${card("side", "mirror")}</div>
  </div>
</main>
</body>
</html>
`;
  write(`${REVIEW}/index.html`, html);
}
