// OUR DAY — Garden viewport concept (review only)
//
// Proposes the garden's world shape, camera crops and shadow layer:
//   - a 29x16-tile landscape world that fits a 16:9 venue screen whole at an
//     integer scale (2x of 928x512 = 1856x1024 inside 1920x1080),
//   - phone, landscape and desktop camera crops of that same world,
//   - ground shadows split out of every sprite and baked per ground type, so
//     a shadow on the path is sand-dark instead of grass-green (critique F10).
//
//   node scripts/assets/generate-garden-viewport.mjs
//
// Output (review artifacts, NOT production assets, not in the catalog):
//   docs/design-review/garden-viewport/*.png (phone-festival-390x844.png feeds the Festival review)

import {
  TILE,
  toHex,
  Canvas,
  save,
  rng,
  stamp,
  ellipse,
  P,
  GRASS,
  GRASS_SET,
  grassTiles,
  pathTiles,
  decoFlowers,
  treeRound,
  bushRound,
  shrubSmall,
  fenceTiles,
  bench,
  arch,
  plumTree,
  guestFlower,
} from "./lib/garden-concept.mjs";

const OUT = "docs/design-review/garden-viewport";

// ---------------------------------------------------------------------------
// World: entrance arch in the south fence, the couple's tree on an island in
// the middle, two wings of flower beds east and west, a small plaza at each
// wing's end
// ---------------------------------------------------------------------------
const ROWS = [
  ".............................",
  ".............................",
  ".............................",
  "...........#######...........",
  "...........#######...........",
  "..####.....##...##.....####..",
  "..###########...###########..",
  "..###########...###########..",
  "..####.....#######.....####..",
  "...........#######...........",
  ".............###.............",
  ".............###.............",
  ".............###.............",
  ".............###.............",
  ".............###.............",
  ".............###.............",
];
const GRID = ROWS.map((r) => [...r].map((ch) => ch === "#"));
const W = GRID[0].length;
const H = GRID.length;
if (!ROWS.every((r) => r.length === W)) throw new Error("ragged world grid");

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

function ground() {
  const c = new Canvas(W * TILE, H * TILE);
  const r = rng(8101);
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

// ---------------------------------------------------------------------------
// Shadow layer (F10)
// Batch 01 sprites carry opaque grass-green shadows. Here every pixel in a
// shadow colour moves to a mask, and the mask is baked onto the ground with
// the shadow tone of whatever ground lies under it.
// ---------------------------------------------------------------------------
const SHADOW_TONES = new Set([P.groundShadow, "#A6AB9E", "#92A285"]);
const GRASS_SHADOW = P.groundShadow; // #8C9F7E
const SAND_SHADOW = "#D2BF98"; // one step below the path's own sandShadow #D8C7A3

function splitShadow(sprite) {
  const body = new Canvas(sprite.w, sprite.h);
  const mask = new Canvas(sprite.w, sprite.h);
  for (let y = 0; y < sprite.h; y++)
    for (let x = 0; x < sprite.w; x++) {
      const c = sprite.get(x, y);
      if (c[3] === 0) continue;
      (SHADOW_TONES.has(toHex(c)) ? mask : body).set(x, y, c);
    }
  return { body, mask };
}
function bakeShadow(groundCanvas, mask, dx, dy) {
  for (let y = 0; y < mask.h; y++)
    for (let x = 0; x < mask.w; x++) {
      if (!mask.opaque(x, y)) continue;
      const g = groundCanvas.get(dx + x, dy + y);
      if (g[3] === 0) continue;
      groundCanvas.set(dx + x, dy + y, GRASS_SET.has(toHex(g)) || toHex(g) === GRASS_SHADOW ? GRASS_SHADOW : SAND_SHADOW);
    }
}

// Avatar stand-in (no avatar asset exists yet): a plain figure with a shadow
// mask, so camera crops can show scale, touch size and the path shadow.
function avatarStandIn(tint) {
  const c = new Canvas(TILE, TILE);
  ellipse(c, 16, 29.5, 7, 2, P.groundShadow);
  stamp(c, `
    ....LLLL....
    ...LppppL...
    ..LpppppPL..
    ..LppppppL..
    ..LppppppL..
    ...LppppL...
    ....LLLL....
    ...LLLLLL...
    ..LttttttL..
    .LttTtttttL.
    .LtttttttsL.
    .LtttttttsL.
    .LtttttttsL.
    ..LttttttL..
    ..LttLLttL..
    ..LLL..LLL..
  `, { L: P.ink, p: P.paper, P: P.ivoryShade, t: tint, T: P.paper, s: "#C7D3D9" }, 10, 13);
  return c;
}

// ---------------------------------------------------------------------------
// Objects and flower spots
// ---------------------------------------------------------------------------
const FENCE_ROW = 14;
const fenceCells = new Set();
for (let x = 0; x < W; x++) if (x < 13 || x > 15) fenceCells.add(`${x},${FENCE_ROW}`);
const fenceMask = (x, y) => {
  const has = (xx, yy) => fenceCells.has(`${xx},${yy}`);
  return (has(x, y - 1) ? 1 : 0) | (has(x + 1, y) ? 2 : 0) | (has(x, y + 1) ? 4 : 0) | (has(x - 1, y) ? 8 : 0);
};

const FIXED = [
  [arch, 13, 12],
  [treeRound, 0, 0], [treeRound, 7, 0], [treeRound, 20, 0], [treeRound, 27, 0],
  [treeRound, 0, 9], [treeRound, 27, 9], [treeRound, 8, 11], [treeRound, 19, 11],
  [bench, 2, 4], [bench, 25, 4],
  [bushRound, 6, 9], [bushRound, 22, 9], [shrubSmall, 10, 2], [shrubSmall, 18, 2],
];
const DECO = [[4, 10], [24, 10], [9, 4], [19, 4], [1, 12], [27, 12]];

// Tiles taken by fixed objects: every tile a sprite covers, so flowers never
// hide behind a canopy.
const taken = new Set();
for (const [s, x, y] of FIXED)
  for (let dy = 0; dy < s.h / TILE; dy++) for (let dx = 0; dx < s.w / TILE; dx++) taken.add(`${x + dx},${y + dy}`);
for (const k of fenceCells) taken.add(k);
for (const [x, y] of DECO) taken.add(`${x},${y}`);
for (let y = 5; y <= 7; y++) for (let x = 13; x <= 15; x++) taken.add(`${x},${y}`); // the couple's island
// Guest flower spots: free grass from row 1 to the fence, nearest the heart first.
const SPOTS = [];
for (let y = 1; y < FENCE_ROW; y++)
  for (let x = 0; x < W; x++) if (!GRID[y][x] && !taken.has(`${x},${y}`)) SPOTS.push([x, y]);
SPOTS.sort((a, b) => Math.hypot(a[0] - 14, (a[1] - 6) * 1.3) - Math.hypot(b[0] - 14, (b[1] - 6) * 1.3) || a[1] - b[1] || a[0] - b[0]);
console.log(`world ${W}x${H} tiles, ${SPOTS.length} guest flower spots`);

function compose({ guests, plum, deco, avatars = [], mineIndex = 4 }) {
  const g = ground();
  const items = FIXED.map(([s, x, y]) => ({ s, x: x * TILE, y: y * TILE }));
  items.push({ s: plumTree(plum), x: 13 * TILE, y: 5 * TILE });
  for (const key of fenceCells) {
    const [x, y] = key.split(",").map(Number);
    items.push({ s: fenceTiles[fenceMask(x, y)], x: x * TILE, y: y * TILE });
  }
  SPOTS.slice(0, guests).forEach(([x, y], i) =>
    // a small fixed jitter keeps 200 flowers from reading as a nursery grid
    items.push({ s: guestFlower(i % 3, i % 4, { mine: i === mineIndex }), x: x * TILE + ((x * 7 + y * 3) % 9) - 4, y: y * TILE + ((x * 5 + y * 11) % 7) - 3 }),
  );
  DECO.slice(0, deco).forEach(([x, y], i) => items.push({ s: decoFlowers[i % 3], x: x * TILE, y: y * TILE }));
  for (const a of avatars) items.push({ s: avatarStandIn(a.tint), x: a.x, y: a.y });
  const split = items.map((it) => ({ ...it, ...splitShadow(it.s) }));
  for (const it of split) bakeShadow(g, it.mask, it.x, it.y);
  split.sort((a, b) => a.y + a.s.h - (b.y + b.s.h) || a.x - b.x);
  for (const it of split) g.blit(it.body, it.x, it.y);
  return g;
}

// ---------------------------------------------------------------------------
// Renders
// ---------------------------------------------------------------------------
const ME = { tint: "#DFE9EE" };
const others = [
  { tint: "#F2D5D1", x: 11 * TILE + 4, y: 6 * TILE },
  { tint: "#F4E6BC", x: 17 * TILE - 6, y: 3 * TILE + 10 },
  { tint: "#E3EDDD", x: 7 * TILE, y: 6 * TILE + 14 },
  { tint: "#F2D5D1", x: 21 * TILE, y: 7 * TILE - 4 },
  { tint: "#F4E6BC", x: 3 * TILE + 12, y: 6 * TILE + 4 },
];

// Venue screen: the whole world at 2x, bloom, about 200 guests.
const venue = compose({ guests: Math.min(200, SPOTS.length), plum: "full", deco: 6, avatars: others });
save(`${OUT}/venue-1920x1080.png`, (() => {
  const frame = new Canvas(1920, 1080);
  frame.fill(P.ivory);
  frame.blit(venue.scale(2), (1920 - W * TILE * 2) / 2, (1080 - H * TILE * 2) / 2);
  return frame;
})());

// Guest devices: spring, 90 guests, my avatar in front of the arch or at the heart.
const atArch = compose({ guests: 90, plum: "half", deco: 4, avatars: [...others, { ...ME, x: 14 * TILE, y: 13 * TILE + 8 }] });
const atHeart = compose({ guests: 90, plum: "half", deco: 4, avatars: [...others, { ...ME, x: 14 * TILE, y: 8 * TILE + 12 }] });

// Camera crop in art pixels, clamped to the world; k = art-to-CSS scale.
function camera(world, cx, cy, wCss, hCss, k) {
  const w = Math.round(wCss / k);
  const h = Math.round(hCss / k);
  const x = Math.max(0, Math.min(world.w - w, Math.round(cx - w / 2)));
  const y = Math.max(0, Math.min(world.h - h, Math.round(cy - h / 2)));
  return world.crop(x, y, w, h).scale(k);
}
save(`${OUT}/phone-entry-390x844.png`, camera(atArch, 14.5 * TILE, 13.5 * TILE, 390, 844, 2));
save(`${OUT}/phone-heart-390x844.png`, camera(atHeart, 14.5 * TILE, 8 * TILE, 390, 844, 2));
save(`${OUT}/phone-small-360x780.png`, camera(atHeart, 14.5 * TILE, 8 * TILE, 360, 780, 2));
save(`${OUT}/phone-landscape-844x390.png`, camera(atHeart, 14.5 * TILE, 7.5 * TILE, 844, 390, 2));
save(`${OUT}/desktop-1440x900.png`, camera(atHeart, 14.5 * TILE, 7.5 * TILE, 1440, 900, 2));

// Shadow before/after at the arch (its plinth shadows stand on the path).
{
  const g = ground();
  const before = g.crop(12 * TILE, 12 * TILE, 5 * TILE, 3 * TILE);
  before.blit(arch, TILE, 0);
  before.blit(avatarStandIn("#DFE9EE"), 2 * TILE, 2 * TILE - 6);
  const after = g.crop(12 * TILE, 12 * TILE, 5 * TILE, 3 * TILE);
  for (const [s, x, y] of [[arch, TILE, 0], [avatarStandIn("#DFE9EE"), 2 * TILE, 2 * TILE - 6]]) {
    const { body, mask } = splitShadow(s);
    bakeShadow(after, mask, x, y);
    after.blit(body, x, y);
  }
  const sheet = new Canvas(before.w * 2 + 8, before.h);
  sheet.fill(P.paper);
  sheet.blit(before, 0, 0);
  sheet.blit(after, before.w + 8, 0);
  save(`${OUT}/shadow-before-after@4x.png`, sheet.scale(4));
}

// Festival: a guest phone at the heart when the couple's tree has just bloomed,
// with fallen petals on the paths around the island.
{
  const fest = compose({ guests: 182, plum: "full", deco: 6, avatars: [...others, { ...ME, x: 14 * TILE, y: 8 * TILE + 12 }] });
  const r = rng(8800);
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(9 * TILE + r() * 11 * TILE);
    const y = Math.floor(2 * TILE + r() * 9 * TILE);
    if (GRID[Math.floor(y / TILE)][Math.floor(x / TILE)] && !GRASS_SET.has(toHex(fest.get(x, y))) && toHex(fest.get(x, y)) !== P.ink)
      fest.set(x, y, r() < 0.6 ? P.petalLight : P.paper);
  }
  save(`${OUT}/phone-festival-390x844.png`, camera(fest, 14.5 * TILE, 7.5 * TILE, 390, 844, 2));
}
