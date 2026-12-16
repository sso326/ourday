// OUR DAY — Batch 04 Festival pixel kit generator (approved 2026-12-16)
//
// Draws the Festival pixel assets from code, with the same palette and branch
// strokes as GAR-008 and the same avatar body as CHR-001 to CHR-007, so the
// couple's tree and the couple look like they belong to the approved garden.
// Node built-ins only; seeded randomness only. Rerunning writes byte-identical
// files.
//
//   node scripts/assets/generate-festival-kit.mjs
//
// Files (approved by the project owners 2026-12-16 and registered in
// assets/asset-catalog.json; changing one needs a new review and catalog update):
//   assets/pixel/garden/landmarks/couple-plum-bloom.png    GAR-009   288 x 96, 3 frames of 96 x 96
//   assets/pixel/garden/overlays/plum-petals-falling.png   GAR-010    64 x 16, 4 frames of 16 x 16
//   assets/pixel/garden/overlays/plum-petals-path.png      GAR-010   128 x 32, 4 frames of 32 x 32
//   assets/pixel/characters/couple/bride.png               CHR-008   192 x 144, CHR-005 layout
//   assets/pixel/characters/couple/groom.png               CHR-009   192 x 144, CHR-005 layout
// Review artifacts (not production assets):
//   docs/asset-review/batch-04/*.png
//   docs/asset-review/batch-04/drafts/groom-hair-<variant>.png   the groom hair variant not in groom.png
//
// Source: functional-spec.md "Batch 04 에셋" (U6, 2026-12-15) and the U6 code
// generation plan Step 8.

import { P, TILE, THAW, Canvas, grassTiles, loadPNG, pathTiles, plumTree, recolor, rng, save, stamp } from "./lib/garden-concept.mjs";
import {
  ANKLE,
  FH,
  FW,
  HAIR,
  KEY,
  M,
  OUTFIT,
  PAPER,
  PRESETS,
  PROPORTIONS,
  SHADOW,
  SKIN,
  buildLayers,
  compose,
  dot,
  drawOutfit,
  hairMasks,
  flipX,
  frameOf,
  paint,
  rampMap,
  shadowMask,
  sheet,
} from "./lib/avatar-kit.mjs";

const REVIEW = "docs/asset-review/batch-04";
const A = PROPORTIONS.A;

// ---------------------------------------------------------------------------
// GAR-009 the couple's plum, three bloom stages: bud, half, full.
// Same strokes, same blossom spots (the first picks of one seed) and the same
// ground shadow as GAR-008; only the flowers grow. Frame 0 is GAR-008 itself.
// ---------------------------------------------------------------------------
const PLUM = 96;
const bud = recolor(plumTree("bud"), new Map([[THAW[5], P.groundShadow]]));
const half = plumTree("half");
const full = plumTree("full");

const approvedPlum = loadPNG("assets/pixel/garden/landmarks/couple-plum-tree.png");
if (Buffer.compare(Buffer.from(approvedPlum.px), Buffer.from(bud.px)) !== 0)
  throw new Error("bud stage no longer matches the approved GAR-008; stop and check the plum drawing");

const bloom = new Canvas(PLUM * 3, PLUM);
[bud, half, full].forEach((c, i) => bloom.blit(c, i * PLUM, 0));
save("assets/pixel/garden/landmarks/couple-plum-bloom.png", bloom);

// ---------------------------------------------------------------------------
// GAR-010 plum petals.
// Falling: one petal turning over in four frames (face, tilt, edge, underside).
// The face frame is round with a small dark notch, not a heart, so it is not
// read as a reaction heart (INT-003).
// Outlined in the rose-deep pixel tone so it stays visible over sage
// (DESIGN.md "Color over the garden"). Drawn by the guest overlay, not the map.
// ---------------------------------------------------------------------------
const PETAL_KEYS = { p: P.petalLight, h: P.paper, s: P.petalShade, L: P.petalLine };
const PETAL_FACE = `
................
................
................
................
......LLLLL.....
.....LhpsppL....
.....LhpppsL....
.....LppppsL....
.....LpppssL....
......LpssL.....
.......LLL......
................
................
................
................
................
`;
const PETAL_TILT = `
................
................
................
................
........LL......
.......LhpL.....
......LhppL.....
.....LhppsL.....
.....LppssL.....
.....LpssL......
......LLL.......
................
................
................
................
................
`;
const PETAL_EDGE = `
................
................
................
................
................
..........LL....
.........LpsL...
........LpsL....
.......LpsL.....
......LpsL......
......LL........
................
................
................
................
................
`;
const PF = 16;
function petalFrame(map) {
  const c = new Canvas(PF, PF);
  stamp(c, map, PETAL_KEYS, 0, 0);
  return c;
}
const tilt = petalFrame(PETAL_TILT);
// underside: the tilt frame mirrored and one step darker
const underside = recolor(
  flipX(tilt),
  new Map([
    [P.petalLight, P.petalShade],
    [P.paper, P.petalLight],
  ]),
);
const falling = new Canvas(PF * 4, PF);
[petalFrame(PETAL_FACE), tilt, petalFrame(PETAL_EDGE), underside].forEach((c, i) => falling.blit(c, i * PF, 0));
save("assets/pixel/garden/overlays/plum-petals-falling.png", falling);

// Path: petals lying on the path (GAR-002), transparent around them so the
// renderer lays them over any path tile. Four densities so a run of path does
// not repeat. They lie flat: no shadow, like GAR-003.
const LYING = [
  { map: ".pp.\nphps\n.ss.", w: 4, h: 3 },
  { map: "pp\nps", w: 2, h: 2 },
  { map: ".p.\nphs\n.s.", w: 3, h: 3 },
  { map: "hp", w: 2, h: 1 },
  { map: "s", w: 1, h: 1 },
];
const PATH_COUNTS = [5, 7, 10, 13];
function pathPetals(i) {
  const c = new Canvas(TILE, TILE);
  const r = rng(4041 + i);
  const taken = [];
  let placed = 0;
  let guard = 0;
  while (placed < PATH_COUNTS[i] && guard++ < 2000) {
    const shape = LYING[Math.floor(r() * LYING.length)];
    const x = 1 + Math.floor(r() * (TILE - shape.w - 2));
    const y = 1 + Math.floor(r() * (TILE - shape.h - 2));
    if (taken.some((t) => x < t.x + t.w + 1 && t.x < x + shape.w + 1 && y < t.y + t.h + 1 && t.y < y + shape.h + 1)) continue;
    taken.push({ x, y, w: shape.w, h: shape.h });
    stamp(c, shape.map, PETAL_KEYS, x, y);
    placed++;
  }
  return c;
}
const pathSheet = new Canvas(TILE * 4, TILE);
for (let i = 0; i < 4; i++) pathSheet.blit(pathPetals(i), i * TILE, 0);
save("assets/pixel/garden/overlays/plum-petals-path.png", pathSheet);

// ---------------------------------------------------------------------------
// The couple (CHR-008, CHR-009). Same body, proportions, frames and
// foot anchor as the guests (CHR-001, CHR-005), so they move with the same
// animation table. Composed into one 192 x 144 sheet each: the couple has one
// fixed look, so there is nothing to layer at runtime.
// ---------------------------------------------------------------------------
const L = buildLayers(A);
// Skin tones: bride skin 1 (the lightest ramp, changed from skin 2 at the
// 2026-12-16 review), groom skin 2.
const BRIDE_SKIN = "skin-1";
const GROOM_SKIN = "skin-2";

// Bride: skin 1, the approved bun in black, ivory dress, long veil, bouquet.
const DRESS = PAPER; // paper, ivory, ivory shade, ivory line
const VEIL = ["#FFFCF6", "#F4F1EA", "#E6E2D8", "#B9B3A8"];
const BOUQUET = `
.LrL.
LrPrL
rPbPr
LrPrL
.lgl.
..g..
`;
const BOUQUET_KEYS = { L: P.petalLine, r: P.petal, P: P.paper, b: P.butter, l: P.leafLight, g: P.leafDark };

function drawDress(c, ox, oy, g) {
  const opt = { ringIf: (x, y) => y >= g.tTop };
  const cTop = g.waist - 1;
  const skirt = new M();
  for (let y = cTop; y <= ANKLE; y++) {
    const e = Math.min(5, Math.floor((y - cTop + 1) / 2));
    if (g.side) skirt.rect(g.tx0 - (e + 1), y, g.tx1 + Math.max(0, e - 2), y); // the train trails behind
    else skirt.rect(g.tx0 - e, y, g.tx1 + e, y);
  }
  const sway = g.side ? g.f.swing : 0;
  if (sway) {
    const hemRows = skirt.filter((x, y) => y >= ANKLE - 1);
    skirt.minus(hemRows);
    for (const [x, y] of hemRows) skirt.add(x - sway, y);
  }
  paint(c, ox, oy, skirt, DRESS, opt);
  // soft folds down the skirt
  for (const [x, y] of skirt) if (y > cTop + 3 && x % 3 === 0 && skirt.has(x + 1, y) && skirt.has(x, y + 1)) dot(c, ox, oy, x, y, DRESS[2]);
  const bodice = g.torso.filter((x, y) => y <= g.waist - 2);
  paint(c, ox, oy, bodice, DRESS, opt);
  for (let x = g.tx0; x <= g.tx1; x++) dot(c, ox, oy, x, g.waist - 1, DRESS[2]); // sash
  if (g.dir === "front") {
    // open neckline: skin shows above the bodice
    for (const x of [14, 15, 16, 17]) dot(c, ox, oy, x, g.tTop, SKIN[BRIDE_SKIN][1]);
    dot(c, ox, oy, 15, g.tTop + 1, SKIN[BRIDE_SKIN][1]);
    dot(c, ox, oy, 16, g.tTop + 1, SKIN[BRIDE_SKIN][2]);
  }
  // cap sleeves; no outline over the bodice, or the side view shows a ring on the chest
  const sleeveOpt = { ringIf: (x, y) => y >= g.tTop && !bodice.has(x, y) && !skirt.has(x, y) };
  for (const a of g.arms) paint(c, ox, oy, a.upper, DRESS, sleeveOpt);
}

function veilMask(g, which) {
  const m = new M();
  const bottom = 42;
  if (which === "behind" && g.dir === "front") {
    const y0 = g.hy(0.25);
    for (let y = y0; y <= bottom; y++) {
      const e = Math.floor((y - y0) / 6);
      m.rect(g.hx0 - 1 - e, y, g.hx1 + 1 + e, y);
    }
  } else if (which === "behind" && g.side) {
    const y0 = g.hy(0.15);
    for (let y = y0; y <= bottom; y++) m.rect(g.hx0 - 1 - Math.floor((y - y0) / 5), y, g.hx0 + 4, y);
  } else if (which === "over" && g.dir === "back") {
    const y0 = g.hy(0.2);
    for (let y = y0; y <= bottom; y++) {
      const e = Math.min(9, 3 + Math.floor((y - y0) / 3));
      m.rect(16 - e, y, 15 + e, y);
    }
  }
  return m;
}
function drawVeil(c, ox, oy, g, which) {
  const m = veilMask(g, which);
  if (!m.size) return;
  paint(c, ox, oy, m, VEIL, { hi: false });
  // a faint hem line two rows above the edge
  for (const [x, y] of m) if (y === 40 && x % 2 === 0) dot(c, ox, oy, x, y, VEIL[2]);
}

function drawBouquet(c, ox, oy, g) {
  if (g.dir === "back") return;
  const arm = g.dir === "front" ? g.arms[1] : g.arms[0];
  const hx = g.dir === "front" ? 21 : 15 - g.f.swing;
  stamp(c, BOUQUET, BOUQUET_KEYS, ox + hx, oy + arm.bottom - 3);
}

function bride() {
  const hair = L.hair["bun-black"];
  const out = new Canvas(FW * 6, FH * 3);
  const layers = [
    sheet(A, (c, ox, oy, g) => drawVeil(c, ox, oy, g, "behind")),
    hair.back,
    L.body[BRIDE_SKIN],
    L.face,
    sheet(A, (c, ox, oy, g) => drawDress(c, ox, oy, g)),
    sheet(A, (c, ox, oy, g) => drawBouquet(c, ox, oy, g)),
    hair.front,
    sheet(A, (c, ox, oy, g) => drawVeil(c, ox, oy, g, "over")),
  ];
  for (const layer of layers) out.blit(layer, 0, 0);
  return out;
}

// Groom: skin 2, short dark-brown hair, dark navy tuxedo with satin lapels,
// white tie and a plum boutonnière. The tuxedo is the approved suit cut
// recoloured from its key ramp.
const NAVY = ["#56617E", "#3B4560", "#2D354B", "#1D2233", "#151926"];

// Two hair variants (2026-12-16 review: "the parted fringe tips should gather
// in toward the centre of the forehead; if that does not read at 32 x 48, a
// bowl cut"). Both are drawn; GROOM_HAIR picks the one in groom.png and the
// other goes to the review drafts so the owners can switch.
//   inward: short hair with the side part kept; the fringe edge is high at the
//           temples and comes down to a point over the middle of the forehead,
//           with two shade strands running in toward that point.
//   bowl:   바가지머리, a rounded cap with one straight hem: a straight fringe
//           two rows above the eyes, cut level at the ears and the nape.
// Bowl cut chosen at the Batch 04 approval (2026-12-16).
const GROOM_HAIR = "bowl";
const GROOM_HAIR_VARIANTS = ["inward", "bowl"];
const BROWN = HAIR["dark-brown"];

// Fringe depth below hy0 for each column of the front view (A head: columns
// 8..23). Columns outside the table keep the short cut's crown (to hy0 + 4 in
// the temple columns is the approved short style's side hair).
const INWARD_FRINGE = { 11: 2, 12: 2, 13: 3, 14: 4, 15: 5, 16: 5, 17: 4, 18: 3, 19: 2, 20: 2, 21: 2 };

function groomHairMask(g, variant) {
  const { hx, hy, hy0 } = g;
  const D1 = g.head.dilate(1);
  const m = new M();
  if (variant === "inward") {
    if (g.dir !== "front") return hairMasks("short", g).front; // back and side keep the short cut
    // temple hair stops at the fringe's deepest row, so nothing flares out below it
    m.or(D1.filter((x, y) => y <= hy0 + 2));
    m.or(D1.filter((x, y) => (x <= hx(0.1) || x >= hx(0.9)) && y <= hy0 + 5));
    for (const [x, depth] of Object.entries(INWARD_FRINGE)) for (let y = hy0 + 3; y <= hy0 + depth; y++) m.add(Number(x), y);
    return m;
  }
  // bowl
  if (g.dir === "front") {
    m.or(D1.filter((x, y) => y <= hy0 + 4));
    m.or(D1.filter((x, y) => (x <= hx(0.06) || x >= hx(0.94)) && y <= hy0 + 6));
  } else if (g.dir === "back") {
    m.or(D1.filter((x, y) => y <= hy0 + 8));
  } else {
    m.or(D1.filter((x, y) => y <= hy0 + 4 || (x <= hx(0.55) && y <= hy0 + 8)));
  }
  return m;
}

function drawGroomHair(c, ox, oy, g, variant = GROOM_HAIR) {
  const m = groomHairMask(g, variant);
  paint(c, ox, oy, m, BROWN);
  // shine on the crown, lit from the top-left, as drawHair does
  const shineY = g.hy(0.1);
  for (let x = g.hx(0.18); x <= g.hx(0.42); x++) if (m.has(x, shineY) && m.has(x, shineY + 1)) dot(c, ox, oy, x, shineY, BROWN[0]);
  if (g.dir !== "front") return;
  const y0 = g.hy0;
  if (variant === "inward") {
    // the side part, a dark line from the crown down to the fringe edge
    for (let y = y0 - 1; y <= y0 + 2; y++) dot(c, ox, oy, 12, y, BROWN[3]);
    dot(c, ox, oy, 13, y0 + 1, BROWN[0]); // the lifted side of the part catches the light
    // strands running in toward the point over the middle of the forehead
    for (const [x, y] of [[13, y0 + 2], [14, y0 + 3], [19, y0 + 1], [18, y0 + 2], [17, y0 + 3]]) dot(c, ox, oy, x, y, BROWN[2]);
  } else {
    // cut ends along the straight fringe
    for (let x = 10; x <= 21; x += 3) dot(c, ox, oy, x, y0 + 4, BROWN[2]);
  }
}

function drawTie(c, ox, oy, g) {
  if (g.dir === "front") {
    for (let r = 0; r <= 2; r++) {
      dot(c, ox, oy, 12 + r, g.tTop + r, NAVY[3]); // satin lapels
      dot(c, ox, oy, 19 - r, g.tTop + r, NAVY[3]);
    }
    dot(c, ox, oy, 15, g.tTop, PAPER[2]); // knot
    dot(c, ox, oy, 16, g.tTop, PAPER[2]);
    for (let y = g.tTop + 1; y <= g.tTop + 6; y++) {
      dot(c, ox, oy, 15, y, PAPER[0]);
      dot(c, ox, oy, 16, y, PAPER[1]);
    }
  } else if (g.side) {
    dot(c, ox, oy, 19, g.tTop + 1, PAPER[2]);
    for (let y = g.tTop + 2; y <= g.tTop + 4; y++) dot(c, ox, oy, 19, y, PAPER[0]);
  }
}

// Boutonnière: a tiny plum blossom on the groom's left chest (decided
// 2026-12-16, matching garden-avatar.md "턱시도와 부토니에르"). His left is the
// viewer's right in the front view; the right-facing row shows his left side,
// so it is drawn there too. Hidden from behind.
const BOUTONNIERE = `
.p.
pcp
lp.
`;
const BOUTONNIERE_KEYS = { p: P.petalLight, c: P.butter, l: P.leafLight };
function drawBoutonniere(c, ox, oy, g) {
  if (g.dir === "front") stamp(c, BOUTONNIERE, BOUTONNIERE_KEYS, ox + 17, oy + g.tTop + 3);
  else if (g.side) stamp(c, BOUTONNIERE, BOUTONNIERE_KEYS, ox + 16, oy + g.tTop + 3);
}

function groom(variant) {
  const suit = recolor(
    sheet(A, (c, ox, oy, g) => drawOutfit(c, ox, oy, g, "suit")),
    rampMap(KEY.outfit, NAVY),
  );
  const out = new Canvas(FW * 6, FH * 3);
  const layers = [
    L.body[GROOM_SKIN],
    L.face,
    suit,
    sheet(A, (c, ox, oy, g) => drawTie(c, ox, oy, g)),
    sheet(A, (c, ox, oy, g) => drawBoutonniere(c, ox, oy, g)),
    sheet(A, (c, ox, oy, g) => drawGroomHair(c, ox, oy, g, variant)),
  ];
  for (const layer of layers) out.blit(layer, 0, 0);
  return out;
}

if (OUTFIT.forest !== KEY.outfit) throw new Error("the suit key ramp moved; the navy recolour would miss");
if (KEY.hair !== BROWN) throw new Error("the hair key ramp moved; the groom's hair colour would drift");
const brideSheet = bride();
const groomSheets = Object.fromEntries(GROOM_HAIR_VARIANTS.map((v) => [v, groom(v)]));
const groomSheet = groomSheets[GROOM_HAIR];
save("assets/pixel/characters/couple/bride.png", brideSheet);
save("assets/pixel/characters/couple/groom.png", groomSheet);
// the other variant, kept with the review drafts so the owners can switch
for (const v of GROOM_HAIR_VARIANTS) if (v !== GROOM_HAIR) save(`${REVIEW}/drafts/groom-hair-${v}.png`, groomSheets[v]);

// ---------------------------------------------------------------------------
// Review images
// ---------------------------------------------------------------------------
const IVORY = "#F5F0E6";

function grassField(w, h, seed) {
  const r = rng(seed);
  const c = new Canvas(w, h);
  for (let y = 0; y < h; y += TILE)
    for (let x = 0; x < w; x += TILE) {
      const p = r();
      c.blit(grassTiles[p < 0.5 ? 0 : p < 0.8 ? 1 : 2], x, y);
    }
  return c;
}
const shadowGrass = shadowMask(SHADOW.grass);
const shadowPath = shadowMask(SHADOW.path);
// stand an avatar frame bottom-centre on tile (tx, ty)
function standOnTile(c, fr, tx, ty, ground = "grass") {
  const x = tx * TILE;
  const y = (ty + 1) * TILE - FH;
  c.blit(ground === "path" ? shadowPath : shadowGrass, x, y);
  c.blit(fr, x, y);
}

// 1. G12 in the garden: full bloom, petals on the path, the couple in front of
// the tree (left and right of the trunk tile), guests on the path, petals in
// the air. 12 x 7 tiles; written at the garden scales 3x and 4x.
{
  const cols = 12;
  const rows = 7;
  const c = grassField(cols * TILE, rows * TILE, 4401);
  for (let x = 0; x < cols; x++) {
    c.blit(pathTiles.N, x * TILE, 5 * TILE);
    c.blit(pathTiles.S, x * TILE, 6 * TILE);
    c.blit(pathSheet.crop(((x * 3) % 4) * TILE, 0, TILE, TILE), x * TILE, 5 * TILE);
    c.blit(pathSheet.crop(((x * 3 + 2) % 4) * TILE, 0, TILE, TILE), x * TILE, 6 * TILE);
  }
  c.blit(full, 4 * TILE, 1 * TILE); // trunk on tile (5, 3)
  standOnTile(c, frameOf(brideSheet, "front", 0), 4, 4);
  standOnTile(c, frameOf(groomSheet, "front", 0), 6, 4);
  const guests = [
    [PRESETS[0], "right", 1, 5],
    [PRESETS[1], "front", 2, 6],
    [PRESETS[2], "left", 9, 5],
    [PRESETS[3], "front", 10, 6],
  ];
  for (const [p, d, tx, ty] of guests) standOnTile(c, frameOf(compose(L, p.parts), d, 0), tx, ty, "path");
  const air = rng(4402);
  for (let i = 0; i < 10; i++) {
    const f = falling.crop((i % 4) * PF, 0, PF, PF);
    c.blit(f, Math.floor(air() * (cols * TILE - PF)), Math.floor(air() * (5 * TILE - PF)));
  }
  save(`${REVIEW}/festival-garden@3x.png`, c.scale(3));
  save(`${REVIEW}/festival-garden@4x.png`, c.scale(4));
}

// 2. The bloom sequence: bud (GAR-008) -> half -> full on grass, as the
// Festival start plays it (about 2 s; reduced motion shows full bloom at once).
{
  const gap = 16;
  const c = grassField(3 * PLUM + 4 * gap, PLUM + 2 * gap, 4403);
  [bud, half, full].forEach((s, i) => c.blit(s, gap + i * (PLUM + gap), gap));
  save(`${REVIEW}/plum-bloom-sequence@4x.png`, c.scale(4));
}

// 3. The couple beside the guests: front idle row with the four presets, then
// the couple in four directions and the front and right walk cycles.
{
  const cellW = 40;
  const c = grassField(12 * cellW + 16, 3 * 64 + 16, 4404);
  const lineup = [brideSheet, groomSheet, ...PRESETS.map((p) => compose(L, p.parts))];
  lineup.forEach((s, i) => {
    c.blit(shadowGrass, 8 + i * cellW, 8);
    c.blit(frameOf(s, "front", 0), 8 + i * cellW, 8);
  });
  [brideSheet, groomSheet].forEach((s, k) => {
    const y = 8 + (k + 1) * 64;
    ["front", "right", "back", "left"].forEach((d, j) => {
      c.blit(shadowGrass, 8 + j * cellW, y);
      c.blit(frameOf(s, d, 0), 8 + j * cellW, y);
    });
    for (let f = 0; f < 4; f++) {
      c.blit(shadowGrass, 8 + (4 + f) * cellW, y);
      c.blit(frameOf(s, "front", 2 + f), 8 + (4 + f) * cellW, y);
      c.blit(shadowGrass, 8 + (8 + f) * cellW, y);
      c.blit(frameOf(s, "right", 2 + f), 8 + (8 + f) * cellW, y);
    }
  });
  save(`${REVIEW}/couple-with-guests@4x.png`, c.scale(4));
}

// 3b. The groom's two hair variants (2026-12-16 review). One row each:
// bride front, a preset guest front (preset-1, short dark-brown hair), then
// the groom front, back and right. Written at 1x and 4x.
{
  const cellW = 40;
  const guest = compose(L, PRESETS[0].parts);
  const c = grassField(5 * cellW + 16, 2 * 64 + 16, 4406);
  GROOM_HAIR_VARIANTS.forEach((v, k) => {
    const y = 8 + k * 64;
    const cells = [
      frameOf(brideSheet, "front", 0),
      frameOf(guest, "front", 0),
      frameOf(groomSheets[v], "front", 0),
      frameOf(groomSheets[v], "back", 0),
      frameOf(groomSheets[v], "right", 0),
    ];
    cells.forEach((fr, j) => {
      c.blit(shadowGrass, 8 + j * cellW, y);
      c.blit(fr, 8 + j * cellW, y);
    });
  });
  save(`${REVIEW}/groom-hair-variants.png`, c);
  save(`${REVIEW}/groom-hair-variants@4x.png`, c.scale(4));
}

// 4. Petals on the path (GAR-002): each frame alone on a centre tile, then a
// 6 x 2 run of path with the frames mixed; and the falling frames over grass.
{
  const c = new Canvas(4 * (TILE + 8) + 8 + 6 * TILE + 16, 2 * TILE + 16);
  c.fill(IVORY);
  for (let i = 0; i < 4; i++) {
    c.blit(pathTiles.C, 8 + i * (TILE + 8), 8);
    c.blit(pathSheet.crop(i * TILE, 0, TILE, TILE), 8 + i * (TILE + 8), 8);
  }
  const x0 = 4 * (TILE + 8) + 16;
  for (let x = 0; x < 6; x++) {
    c.blit(pathTiles.N, x0 + x * TILE, 8);
    c.blit(pathTiles.S, x0 + x * TILE, 8 + TILE);
    c.blit(pathSheet.crop(((x * 3) % 4) * TILE, 0, TILE, TILE), x0 + x * TILE, 8);
    c.blit(pathSheet.crop(((x * 3 + 1) % 4) * TILE, 0, TILE, TILE), x0 + x * TILE, 8 + TILE);
  }
  save(`${REVIEW}/path-petals@4x.png`, c.scale(4));

  const g = grassField(4 * (PF + 8) + 8, PF + 16, 4405);
  for (let i = 0; i < 4; i++) g.blit(falling.crop(i * PF, 0, PF, PF), 8 + i * (PF + 8), 8);
  save(`${REVIEW}/petals-falling@6x.png`, g.scale(6));
}
