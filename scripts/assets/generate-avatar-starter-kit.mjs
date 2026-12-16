// OUR DAY — Batch 02 Hybrid Avatar Starter Kit generator
//
// Draws the guest avatar layers from code-authored shape rules and pixel maps,
// the same way Batch 01 drew the garden (Node built-ins only, no randomness
// outside seeded review samples). Rerunning produces byte-identical files.
//
//   node scripts/assets/generate-avatar-starter-kit.mjs
//
// Spec: .impeccable/surfaces/garden-avatar.md §6 (approved 2026-12-09).
// File names match avatarLayers() in units/u1-first-slice/domain/avatar-options.ts.
//
// Production files (CHR-001 to CHR-007 approved 2026-12-11 by the project owners):
//   assets/pixel/characters/base/body-skin-{1..4}.png                 CHR-001   4 sheets
//   assets/pixel/characters/hair/{style}-{color}-{front|back}.png     CHR-002  32 sheets
//   assets/pixel/characters/faces/face-01.png                         CHR-003   1 sheet
//   assets/pixel/characters/outfits/{outfit}-{color}.png              CHR-004  16 sheets
//   assets/pixel/characters/animations/avatar-animations.json         CHR-005   metadata
//   assets/pixel/characters/accessories/{glasses,scarf,corsage}.png   CHR-006   3 sheets
//   assets/pixel/characters/shadows/avatar-shadow-{grass,path}.png    CHR-007   2 masks
// Review artifacts (not production assets):
//   docs/asset-review/batch-02/*.png, docs/asset-review/batch-02/preview/*.png
//
// Sheet layout shared by every layer (192 x 144):
//   columns idle0, idle1, walk0, walk1, walk2, walk3 (32 px each)
//   rows    front, back, right (48 px each); left = right mirrored (O-3)
// Every layer uses the same canvas and the same foot anchor (x 16, y 47), so
// the client stacks them with one drawImage(0, 0) each, bottom to top:
//   back hair, body, face, outfit, neck accessory, face accessory, front hair.
//
// Head-borne layers (hair, face, glasses) are drawn once per direction and
// moved by the per-frame body-bob table; only body and outfit legs change
// per frame. Colour variants are recoloured from one key ramp per part.
//
// The drawing rules, palette, frame layout and PNG writing live in
// lib/avatar-kit.mjs (moved there unchanged for Batch 04, which draws the
// couple on the same body). This script writes the same files in the same order.

import { TILE, arch, grassTiles, pathTiles, rng } from "./lib/garden-concept.mjs";
import {
  ACCESSORIES,
  Canvas,
  DIRS,
  FH,
  FRAMES,
  FW,
  HAIR,
  HAIR_STYLES,
  OUTFIT,
  OUTFITS,
  PRESETS,
  PROPORTIONS,
  SHADOW,
  SKIN,
  TIMINGS,
  buildLayers,
  compose,
  frameOf,
  save,
  shadowMask,
  writeJSON,
} from "./lib/avatar-kit.mjs";

const CH = "assets/pixel/characters";
const REVIEW = "docs/asset-review/batch-02";

const A = buildLayers(PROPORTIONS.A);
const B = buildLayers(PROPORTIONS.B);

// production files (proportion A)
for (const [id, c] of Object.entries(A.body)) save(`${CH}/base/body-${id}.png`, c);
for (const [key, { front, back }] of Object.entries(A.hair)) {
  save(`${CH}/hair/${key}-front.png`, front);
  save(`${CH}/hair/${key}-back.png`, back);
}
save(`${CH}/faces/face-01.png`, A.face);
for (const outfit of OUTFITS) for (const color of Object.keys(OUTFIT)) save(`${CH}/outfits/${outfit}-${color}.png`, A.outfit[`${outfit}-${color}`]);
for (const acc of ACCESSORIES) save(`${CH}/accessories/${acc}.png`, A.acc[acc]);
save(`${CH}/shadows/avatar-shadow-grass.png`, shadowMask(SHADOW.grass));
save(`${CH}/shadows/avatar-shadow-path.png`, shadowMask(SHADOW.path));

writeJSON(`${CH}/animations/avatar-animations.json`, {
  asset: "CHR-005",
  status: "approved",
  spec: ".impeccable/surfaces/garden-avatar.md §6",
  frame: { width: FW, height: FH, anchor: { x: 16, y: 47, note: "bottom centre: the outline row under the shoes" } },
  sheet: {
    width: FW * FRAMES.length,
    height: FH * DIRS.length,
    columns: FRAMES.map((f) => f.name),
    rows: DIRS,
    mirrored: { left: { from: "right", flipX: true } },
  },
  layerOrder: ["backHair", "body", "face", "outfit", "neckAccessory", "faceAccessory", "frontHair"],
  animations: {
    idle: { columns: [0, 1], frameMs: TIMINGS.A.idle, loop: true },
    walk: { columns: [2, 3, 4, 5], frameMs: TIMINGS.A.walk, loop: true },
  },
  bodyBob: {
    note: "Vertical offset (px, + is down) of everything above the hips in each column. Head-borne layers are drawn once per direction and moved by this table.",
    columns: Object.fromEntries(FRAMES.map((f) => [f.name, f.bob])),
  },
  decisions: {
    "O-2": "2026-12-11: hanbok kept (outfit-hanbok).",
    "O-8": "2026-12-11: proportion A (about 2.5 heads, head 16 x 14 px) and timing A (idle 500 ms, walk 150 ms).",
    "O-7": "2026-12-11: CHR-006 (accessories) and CHR-007 (shadow masks) created as draft; UI-001 icons stay in Batch 03.",
  },
});

// ---------------------------------------------------------------------------
// Review images
// ---------------------------------------------------------------------------
const IVORY = "#F5F0E6";
const LINE = "#DDD5C6";
const GUIDE = "#C48C91";

function grassField(w, h, seed = 7) {
  const r = rng(seed);
  const c = new Canvas(w, h);
  for (let y = 0; y < h; y += TILE)
    for (let x = 0; x < w; x += TILE) {
      const p = r();
      c.blit(grassTiles[p < 0.5 ? 0 : p < 0.8 ? 1 : 2], x, y);
    }
  return c;
}
function pathField(w, h) {
  const c = new Canvas(w, h);
  for (let y = 0; y < h; y += TILE) for (let x = 0; x < w; x += TILE) c.blit(pathTiles.C, x, y);
  return c;
}
const shadowGrass = shadowMask(SHADOW.grass);
const shadowPath = shadowMask(SHADOW.path);
function stand(c, fr, x, y, ground = "grass") {
  c.blit(ground === "path" ? shadowPath : shadowGrass, x, y);
  c.blit(fr, x, y);
}

// 1. presets: 4 directions standing, then the front and right walk cycles
{
  const cols = 4 + 4 + 4;
  const cellW = 40;
  const c = grassField(cols * cellW + 24, PRESETS.length * 64 + 16);
  PRESETS.forEach((p, i) => {
    const s = compose(A, p.parts);
    const y = 8 + i * 64 + 8;
    ["front", "right", "back", "left"].forEach((d, j) => stand(c, frameOf(s, d, 0), 8 + j * cellW, y));
    for (let k = 0; k < 4; k++) stand(c, frameOf(s, "front", 2 + k), 16 + (4 + k) * cellW, y);
    for (let k = 0; k < 4; k++) stand(c, frameOf(s, "right", 2 + k), 24 + (8 + k) * cellW, y);
  });
  save(`${REVIEW}/presets@3x.png`, c.scale(3));
}

// 2. O-8 proportion A vs B: presets on grass and one avatar in the arch
{
  const w = 2 * (4 * 40 + 8) + 32;
  const c = new Canvas(w, 96 + 64 + 24);
  c.fill(IVORY);
  [A, B].forEach((L, side) => {
    const x0 = side * (4 * 40 + 8 + 32);
    const field = grassField(4 * 40 + 8, 64, 11);
    PRESETS.forEach((p, i) => stand(field, frameOf(compose(L, p.parts), "front", 0), 4 + i * 40, 8));
    c.blit(field, x0, 0);
    const scene = pathField(4 * 40 + 8, 112);
    const g2 = grassField(32, 112, 3);
    scene.blit(g2, 0, 0);
    scene.blit(grassField(40, 112, 5), 4 * 40 + 8 - 40, 0);
    scene.blit(arch, Math.round((4 * 40 + 8 - 96) / 2), 4);
    stand(scene, frameOf(compose(L, PRESETS[1].parts), "front", 0), Math.round((4 * 40 + 8 - 32) / 2), 56, "path");
    c.blit(scene, x0, 72);
  });
  save(`${REVIEW}/o8-proportion-a-vs-b@3x.png`, c.scale(3));
}

// 3. O-2 hanbok vs blouse and long skirt: 4 colours, front / right / back
{
  const colors = Object.keys(OUTFIT);
  const blockW = colors.length * 3 * 34 + 8;
  const c = new Canvas(blockW * 2 + 16, 64);
  c.fill(IVORY);
  ["hanbok", "blouse"].forEach((kind, b) => {
    const field = grassField(blockW, 64, 13 + b);
    colors.forEach((color, i) => {
      const parts = { ...PRESETS[1].parts, outfit: `outfit-${kind}`, outfitColor: `outfit-${color}`, accessory: "none", skinTone: `skin-${(i % 4) + 1}` };
      const s = compose(A, parts);
      ["front", "right", "back"].forEach((d, j) => stand(field, frameOf(s, d, 0), 4 + (i * 3 + j) * 34, 8));
    });
    c.blit(field, b * (blockW + 16), 0);
  });
  save(`${REVIEW}/o2-hanbok-vs-blouse@4x.png`, c.scale(4));
}

// 4. random sample of combinations + every layer option at least once
{
  const r = rng(20261211);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const cols = 8;
  const rows = 4;
  const c = grassField(cols * 40 + 8, rows * 56 + 8, 17);
  for (let i = 0; i < cols * rows; i++) {
    const parts = {
      skinTone: pick(Object.keys(SKIN)),
      hairStyle: `hair-${pick(HAIR_STYLES)}`,
      hairColor: `hair-${pick(Object.keys(HAIR))}`,
      outfit: `outfit-${pick(OUTFITS)}`,
      outfitColor: `outfit-${pick(Object.keys(OUTFIT))}`,
      accessory: pick(["none", "acc-glasses", "acc-scarf", "acc-corsage"]),
    };
    const d = ["front", "right", "back", "left"][i % 4];
    stand(c, frameOf(compose(A, parts), d, 0), 8 + (i % cols) * 40, 6 + Math.floor(i / cols) * 56);
  }
  save(`${REVIEW}/combinations-sample@3x.png`, c.scale(3));
}

// 5. every layer sheet in its key colour, on ivory with the frame grid
{
  const items = [
    A.body["skin-1"],
    A.face,
    ...HAIR_STYLES.flatMap((s) => [A.hair[`${s}-dark-brown`].back, A.hair[`${s}-dark-brown`].front]),
    ...OUTFITS.map((o) => A.outfit[`${o}-forest`]),
    ...ACCESSORIES.map((a) => A.acc[a]),
  ];
  const per = 4;
  const gap = 8;
  const sw = FW * FRAMES.length;
  const sh = FH * DIRS.length;
  const c = new Canvas(per * (sw + gap) + gap, Math.ceil(items.length / per) * (sh + gap) + gap);
  c.fill(LINE);
  items.forEach((it, i) => {
    const x0 = gap + (i % per) * (sw + gap);
    const y0 = gap + Math.floor(i / per) * (sh + gap);
    for (let y = 0; y < sh; y++)
      for (let x = 0; x < sw; x++) {
        const checker = ((x >> 3) + (y >> 3)) % 2 === 0;
        c.set(x0 + x, y0 + y, checker ? IVORY : "#ECE5D8");
      }
    c.blit(it, x0, y0);
  });
  save(`${REVIEW}/layer-sheets@2x.png`, c.scale(2));
}

// 6. frames with guides: foot row, head top, centre line (stability check)
{
  const s = compose(A, PRESETS[0].parts);
  const sB = compose(B, PRESETS[0].parts);
  const c = new Canvas(FW * FRAMES.length * 2 + 16, FH * DIRS.length);
  c.fill(IVORY);
  [s, sB].forEach((sh, k) => {
    const x0 = k * (FW * FRAMES.length + 16);
    for (let row = 0; row < DIRS.length; row++)
      for (let col = 0; col < FRAMES.length; col++) {
        const ox = x0 + col * FW;
        const oy = row * FH;
        for (let y = 0; y < FH; y++) c.set(ox + 15, oy + y, LINE);
        for (let x = 0; x < FW; x++) {
          c.set(ox + x, oy + 47, GUIDE);
          c.set(ox + x, oy + (k === 0 ? PROPORTIONS.A.headTop : PROPORTIONS.B.headTop), LINE);
        }
        c.blit(sh.crop(col * FW, row * FH, FW, FH), ox, oy);
      }
  });
  save(`${REVIEW}/frames-with-guides@4x.png`, c.scale(4));
}

// 7. composed preview sheets for the animated review page (index.html)
for (const [pid, L] of [["A", A], ["B", B]]) {
  PRESETS.forEach((p) => save(`${REVIEW}/preview/${p.id}-${pid}.png`, compose(L, p.parts)));
}
Object.keys(OUTFIT).forEach((color, i) => {
  for (const kind of ["hanbok", "blouse"]) {
    const parts = { ...PRESETS[1].parts, outfit: `outfit-${kind}`, outfitColor: `outfit-${color}`, accessory: "none", skinTone: `skin-${(i % 4) + 1}` };
    save(`${REVIEW}/preview/o2-${kind}-${color}.png`, compose(A, parts));
  }
});
