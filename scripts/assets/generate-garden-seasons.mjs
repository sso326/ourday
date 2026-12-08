// OUR DAY — Garden identity concept: winter-to-spring stages (review only)
//
// Draws the review images for the Proposed "guests bring the spring" garden
// identity. It reads the Batch 01 draft PNGs (filter-0 RGBA files written by
// generate-garden-starter-kit.mjs) and adds concept sprites drawn here:
// bare and budding trees, the couple's plum-blossom tree (매화) in four
// states, guest flowers on a ribbon stake, snow patches and melt rings.
//
//   node scripts/assets/generate-garden-seasons.mjs
//
// Output (review artifacts, NOT production assets, not in the catalog):
//   docs/design-review/garden-identity/stage-{1..4}-*.png   12x20-tile gardens @2x
//   docs/design-review/garden-identity/concept-sprites@3x.png
//
// Same conventions as the starter kit: 32px grid, alpha 0/255 only,
// nearest-neighbour scaling, light from the top-left, deterministic output.

import {
  ROOT,
  TILE,
  hex,
  toHex,
  Canvas,
  encodePNG,
  loadPNG,
  save,
  rng,
  stamp,
  ellipse,
  P,
  GRASS,
  WINTER,
  THAW,
  GRASS_SET,
  seasonMap,
  recolor,
  grassSheet,
  pathSheet,
  flowerSheet,
  treeSheet,
  fenceSheet,
  bench,
  arch,
  grassTiles,
  PATH_LAYOUT,
  pathTiles,
  decoFlowers,
  treeRound,
  bushRound,
  shrubSmall,
  fenceTiles,
  branches,
  snowOnTop,
  BARE_STROKES,
  bareTree,
  PLUM_STROKES,
  BLOSSOM,
  BLOSSOM_SMALL,
  plumTree,
  TULIP,
  BOW,
  KINDS,
  RIBBONS,
  guestFlower,
} from "./lib/garden-concept.mjs";

const OUT = "docs/design-review/garden-identity";

// ---------------------------------------------------------------------------
// Garden layout: entrance arch in the fence at the bottom, the couple's tree
// on a grass island in the heart, guest flower spots around both
// ---------------------------------------------------------------------------
const GRID = [
  "............",
  "............",
  "..#######...",
  "..#######...",
  "..##...##...",
  "..##...##...",
  "..##...##...",
  "..##...##...",
  "..#######...",
  "..#######...",
  "....###.....",
  "....###.....",
  "############",
  "############",
  "....###.....",
  "....###.....",
  "....###.....",
  "....###.....",
  "....###.....",
  "....###.....",
].map((r) => [...r].map((ch) => ch === "#"));
const W = GRID[0].length;
const H = GRID.length;

function pathTileFor(x, y) {
  const at = (xx, yy) => GRID[Math.min(H - 1, Math.max(0, yy))][Math.min(W - 1, Math.max(0, xx))];
  const n = at(x, y - 1);
  const s = at(x, y + 1);
  const w = at(x - 1, y);
  const e = at(x + 1, y);
  if ((!n && !s) || (!w && !e)) throw new Error(`path at ${x},${y} is narrower than 2 tiles`);
  if (!n && !w) return "NW";
  if (!n && !e) return "NE";
  if (!s && !w) return "SW";
  if (!s && !e) return "SE";
  if (!n) return "N";
  if (!s) return "S";
  if (!w) return "W";
  if (!e) return "E";
  if (!at(x - 1, y - 1)) return "inner-NW";
  if (!at(x + 1, y - 1)) return "inner-NE";
  if (!at(x - 1, y + 1)) return "inner-SW";
  if (!at(x + 1, y + 1)) return "inner-SE";
  return null;
}

function baseGround() {
  const c = new Canvas(W * TILE, H * TILE);
  const r = rng(7301);
  const weights = [0.42, 0.28, 0.2, 0.1];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let v = r();
      let k = 0;
      while (v > weights[k] && k < 3) v -= weights[k++];
      c.blit(grassTiles[k], x * TILE, y * TILE);
      if (!GRID[y][x]) continue;
      let name = pathTileFor(x, y);
      if (!name) {
        const q = r();
        name = q < 0.1 ? "C2" : q < 0.2 ? "C3" : "C";
      }
      c.blit(pathTiles[name], x * TILE, y * TILE);
    }
  return c;
}

const FENCE_ROW = 17;
const fenceCells = new Set();
for (let x = 0; x < W; x++) if (x < 4 || x > 6) fenceCells.add(`${x},${FENCE_ROW}`);
const fenceMask = (x, y) => {
  const has = (xx, yy) => fenceCells.has(`${xx},${yy}`);
  return (has(x, y - 1) ? 1 : 0) | (has(x + 1, y) ? 2 : 0) | (has(x, y + 1) ? 4 : 0) | (has(x - 1, y) ? 8 : 0);
};

// Guest flower spots in planting order (tile x, y). Index 3 is "mine".
const SPOTS = [
  [3, 1], [9, 3], [1, 5], [7, 15], [2, 14], [10, 8], [6, 1], [0, 7], [9, 6], [3, 10],
  [7, 10], [8, 16], [3, 15], [11, 4], [1, 9], [4, 1], [10, 11], [0, 11], [2, 16], [9, 15],
  [8, 1], [1, 3], [11, 6], [7, 14], [3, 14], [10, 2], [2, 1], [0, 4], [11, 9], [1, 11],
];
const MINE = 3;
const DECO_SPOTS = [[9, 1], [0, 9], [11, 11], [3, 16], [9, 14], [1, 2], [8, 11], [11, 3]];

const STAGES = [
  { id: "1-winter", ground: "winter", trees: "bare-snow", plum: "bare", guests: 3, deco: 0, snow: 70, ring: 19 },
  { id: "2-thaw", ground: "thaw", trees: "bud", plum: "bud", guests: 12, deco: 0, snow: 16, ring: 24 },
  { id: "3-spring", ground: "spring", trees: "leaf", plum: "half", guests: 22, deco: 4, snow: 0, ring: 0 },
  { id: "4-bloom", ground: "spring", trees: "leaf", plum: "full", guests: 30, deco: 8, snow: 0, ring: 0, petals: true },
];

function snowLayer(ground, seed, count) {
  // snow only on grass pixels; patches are unions of small ellipses with a
  // cool shade along their lower edge
  const mask = new Canvas(ground.w, ground.h);
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const cx = r() * ground.w;
    const cy = r() * ground.h;
    const rx = 5 + r() * 14;
    const ry = 2.5 + r() * 5;
    ellipse(mask, cx, cy, rx, ry, P.snow);
    if (r() < 0.6) ellipse(mask, cx + rx * 0.6, cy + 1, rx * 0.6, ry * 0.8, P.snow);
  }
  return mask;
}

function composeStage(stage) {
  const spring = baseGround();
  let ground = spring;
  if (stage.ground !== "spring") {
    const season = recolor(spring, seasonMap(stage.ground === "winter" ? WINTER : THAW));
    const snow = snowLayer(spring, 7400 + stage.guests, stage.snow);
    const guests = SPOTS.slice(0, stage.guests);
    const wobble = rng(7500);
    const rings = guests.map(([x, y]) => [x * TILE + 16, y * TILE + 24, stage.ring + wobble() * 5]);
    ground = new Canvas(spring.w, spring.h);
    for (let y = 0; y < ground.h; y++)
      for (let x = 0; x < ground.w; x++) {
        // melt ring: spring grass near a guest flower, with a ragged edge
        const jag = ((x * 7 + y * 13) % 5) - 2;
        const inRing = rings.some(([cx, cy, rr]) => Math.hypot((x - cx) * 0.9, (y - cy) * 1.25) < rr + jag);
        if (inRing) {
          ground.set(x, y, spring.get(x, y));
          continue;
        }
        const base = season.get(x, y);
        const isGrass = GRASS_SET.has(toHex(spring.get(x, y)));
        if (isGrass && snow.opaque(x, y)) {
          const below = !snow.opaque(x, y + 1);
          const above = !snow.opaque(x, y - 1);
          ground.set(x, y, below ? P.snowShade : above ? P.snow : P.snowMid);
        } else ground.set(x, y, base);
      }
  }

  const objects = [];
  const put = (sprite, x, y) => objects.push({ sprite, x, y, w: sprite.w / TILE, h: sprite.h / TILE });
  put(arch, 4, 15);
  put(plumTree(stage.plum), 4, 5);
  const tree =
    stage.trees === "bare-snow" ? bareTree({ snow: true }) : stage.trees === "bud" ? bareTree({ buds: true }) : treeRound;
  put(tree, 0, 0);
  put(tree, 10, 0);
  put(tree, 0, 14);
  put(tree, 10, 13);
  put(bench, 9, 10);
  put(shrubSmall, 11, 7);
  put(bushRound, 0, 12 - 2);
  for (const key of fenceCells) {
    const [x, y] = key.split(",").map(Number);
    put(fenceTiles[fenceMask(x, y)], x, y);
  }
  SPOTS.slice(0, stage.guests).forEach(([x, y], i) => put(guestFlower(i % 3, i % 4, { mine: i === MINE }), x, y));
  DECO_SPOTS.slice(0, stage.deco).forEach(([x, y], i) => put(decoFlowers[i % 3], x, y));

  const used = new Set();
  const placed = [];
  for (const o of objects) {
    const foot = [];
    for (let dx = 0; dx < o.w; dx++) foot.push(`${o.x + dx},${o.y + o.h - 1}`);
    const onPath = o.sprite !== arch && foot.some((k) => {
      const [fx, fy] = k.split(",").map(Number);
      return GRID[fy]?.[fx];
    });
    if (onPath || foot.some((k) => used.has(k))) {
      console.warn(`  stage ${stage.id}: skipped object at ${o.x},${o.y} (footprint clash)`);
      continue;
    }
    foot.forEach((k) => used.add(k));
    placed.push(o);
  }
  placed.sort((a, b) => a.y + a.h - (b.y + b.h) || a.x - b.x);
  const out = ground.clone();
  if (stage.petals) {
    // fallen plum petals on the path around the heart and down the main path
    const r = rng(7700);
    for (let i = 0; i < 160; i++) {
      const x = Math.floor(r() * out.w);
      const y = Math.floor(2 * TILE + r() * 12 * TILE);
      if (GRID[Math.floor(y / TILE)][Math.floor(x / TILE)] && !GRASS_SET.has(toHex(out.get(x, y))))
        out.set(x, y, r() < 0.6 ? P.petalLight : P.paper);
    }
  }
  for (const o of placed) out.blit(o.sprite, o.x * TILE, o.y * TILE);
  return out;
}

for (const stage of STAGES) save(`${OUT}/stage-${stage.id}@2x.png`, composeStage(stage).scale(2));

// Concept sprite sheet @3x on spring grass (plum states on their own season)
{
  const items = [
    bareTree({ snow: true }),
    bareTree({ buds: true }),
    plumTree("bare"),
    plumTree("bud"),
    plumTree("half"),
    plumTree("full"),
    guestFlower(0, 0),
    guestFlower(1, 2),
    guestFlower(2, 3),
    guestFlower(0, 1, { mine: true }),
  ];
  const gap = 8;
  const sheet = new Canvas(gap + items.reduce((s, it) => s + it.w + gap, 0), 96 + gap * 2);
  sheet.fill(P.paper);
  let x = gap;
  for (const it of items) {
    const g = new Canvas(it.w, it.h);
    for (let yy = 0; yy < it.h; yy += TILE) for (let xx = 0; xx < it.w; xx += TILE) g.blit(grassTiles[0], xx, yy);
    g.blit(it, 0, 0);
    sheet.blit(g, x, gap + 96 - it.h);
    x += it.w + gap;
  }
  save(`${OUT}/concept-sprites@3x.png`, sheet.scale(3));
}
