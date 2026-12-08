// OUR DAY — Batch 01 Garden Starter Kit generator (draft)
//
// Generates the Batch 01 pixel-art set from code-authored pixel maps and
// shape rules, with no third-party dependencies (Node built-ins only).
// Output is deterministic: rerunning the script produces byte-identical PNGs.
//
//   node scripts/assets/generate-garden-starter-kit.mjs
//
// Production files (catalog status: draft — not approved for application use):
//   assets/pixel/garden/tiles/grass.png              GAR-001  4 grass tiles            128x32
//   assets/pixel/garden/tiles/path.png               GAR-002  15-tile path autotile    160x96
//   assets/pixel/garden/nature/flowers.png           GAR-003  3 flower clumps           96x32
//   assets/pixel/garden/nature/trees-bushes.png      GAR-004  2 trees + 4 bushes       128x96
//   assets/pixel/garden/decorations/fences.png       GAR-005  16-tile fence autotile   128x128
//   assets/pixel/garden/decorations/bench.png        GAR-006  garden bench              64x32
//   assets/pixel/garden/landmarks/wedding-arch.png   GAR-007  wedding arch              96x96
// Review artifacts (not production assets):
//   docs/asset-review/batch-01/*.png
//
// Conventions shared by every file:
//   - 32px grid. Multi-tile sprites are whole multiples of 32px and are placed
//     by their top-left corner on the grid; depth-sort by the bottom row.
//   - Alpha is 0 or 255 only. Enlarge with nearest-neighbour scaling only.
//   - Light comes from the top-left. Ground shadows are opaque pixels in
//     `groundShadow` (a darker grass tone), so objects belong on grass, not on
//     the path.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const TILE = 32;

// ---------------------------------------------------------------------------
// Proposed pixel palette (derived from the DESIGN.md seed; not final).
// Outlines and shadows are one step darker than the first sample, as asked in
// the sample review, so objects separate from the sage ground at phone size.
// ---------------------------------------------------------------------------
const PALETTE = {
  // grass — sage is the base surface
  grassBase: "#A8B99A", // DESIGN seed: sage
  grassSpeck: "#9DAF8E",
  grassLight: "#B8C7A9",
  grassBlade: "#7E9370",
  grassEdge: "#728866",
  groundShadow: "#8C9F7E",
  // path — warm sand toward ivory
  sandBase: "#EADDC2",
  sandSpeck: "#E1D2B4",
  sandShadow: "#D8C7A3",
  sandRim: "#BFA67C",
  pebble: "#CDB991",
  pebbleLight: "#F5F0E6", // DESIGN seed: ivory
  // rose
  petal: "#DDAFAF", // DESIGN seed: rose
  petalShade: "#C48C91",
  petalLight: "#F2D5D1",
  petalLine: "#8A5A61",
  // butter
  butter: "#E8D49B", // DESIGN seed: butter
  butterLight: "#F4E6BC",
  butterShade: "#CFB46E",
  butterLine: "#8F7038",
  butterCenter: "#A9794F",
  // ivory blossoms
  ivoryPetal: "#FFFCF6", // DESIGN seed: paper
  ivoryShade: "#E2DACB",
  ivoryLine: "#857A6C",
  // greenery (flower leaves, bushes, trees, arch)
  leafHi: "#A9BF93",
  leafLight: "#91A97E",
  leaf: "#6F8A62",
  leafDark: "#5A7552",
  leafLine: "#3E5440", // a step darker than DESIGN seed forest #526B50
  // painted white wood (fence, arch)
  paintLight: "#FFFCF6",
  paint: "#F1EBDF",
  paintShade: "#D6CCBB",
  paintLine: "#6E6258",
  // natural wood (bench, trunks)
  woodLight: "#C9A57E",
  wood: "#A9845F",
  woodShade: "#8A6A4C",
  woodLine: "#4E423B", // a step darker than DESIGN seed ink #594F48
  // review sheets only
  paper: "#FFFCF6",
  ink: "#594F48",
};

// ---------------------------------------------------------------------------
// Minimal RGBA canvas + PNG encoder
// ---------------------------------------------------------------------------
function hex(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}

class Canvas {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.px = new Uint8Array(w * h * 4); // transparent
  }
  set(x, y, color) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const [r, g, b, a] = typeof color === "string" ? hex(color) : color;
    const i = (y * this.w + x) * 4;
    this.px[i] = r;
    this.px[i + 1] = g;
    this.px[i + 2] = b;
    this.px[i + 3] = a;
  }
  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return [0, 0, 0, 0];
    const i = (y * this.w + x) * 4;
    return [this.px[i], this.px[i + 1], this.px[i + 2], this.px[i + 3]];
  }
  opaque(x, y) {
    return this.get(x, y)[3] > 0;
  }
  fill(color) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.set(x, y, color);
  }
  rect(x0, y0, x1, y1, color) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, color);
  }
  // Alpha-over composite (alpha is 0 or 255, so this is a stamp).
  blit(src, dx, dy) {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        const c = src.get(x, y);
        if (c[3] > 0) this.set(dx + x, dy + y, c);
      }
  }
  crop(sx, sy, w, h) {
    const out = new Canvas(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.set(x, y, this.get(sx + x, sy + y));
    return out;
  }
  // Nearest-neighbour upscale only — never smooth pixel art.
  scale(k) {
    const out = new Canvas(this.w * k, this.h * k);
    for (let y = 0; y < out.h; y++)
      for (let x = 0; x < out.w; x++) out.set(x, y, this.get(Math.floor(x / k), Math.floor(y / k)));
    return out;
  }
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function encodePNG(canvas) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(canvas.w, 0);
  ihdr.writeUInt32BE(canvas.h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((canvas.w * 4 + 1) * canvas.h);
  for (let y = 0; y < canvas.h; y++) {
    raw[y * (canvas.w * 4 + 1)] = 0; // filter: none
    Buffer.from(canvas.px.buffer, y * canvas.w * 4, canvas.w * 4).copy(raw, y * (canvas.w * 4 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function save(rel, canvas) {
  const abs = resolve(ROOT, rel);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, encodePNG(canvas));
  console.log(`wrote ${rel} (${canvas.w}x${canvas.h})`);
}

// Deterministic PRNG so every run produces identical files.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Stamp an ASCII pixel map. '.' is transparent / untouched.
function stamp(canvas, map, keys, dx, dy, { flipX = false } = {}) {
  const rows = map.trim().split("\n").map((r) => r.trim());
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (ch === ".") return;
      const color = keys[ch];
      if (!color) throw new Error(`unknown pixel key '${ch}'`);
      canvas.set(dx + (flipX ? row.length - 1 - x : x), dy + y, color);
    });
  });
}

// Filled ellipse (pixel-centre test), used for ground shadows.
function ellipse(canvas, cx, cy, rx, ry, color) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) canvas.set(x, y, color);
    }
}

// Outlined box with a top-left light and bottom-right shade, for wood parts.
function box(canvas, x0, y0, x1, y1, ramp) {
  canvas.rect(x0, y0, x1, y1, ramp.line);
  if (x1 - x0 < 2 || y1 - y0 < 2) return;
  canvas.rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, ramp.base);
  canvas.rect(x0 + 1, y0 + 1, x1 - 1, y0 + 1, ramp.light);
  if (y1 - y0 >= 4) canvas.rect(x0 + 1, y1 - 1, x1 - 1, y1 - 1, ramp.shade);
}

// Cluster foliage: the union of circles, each lit from the top-left with a
// darker crescent on its lower right, then a 1px outline around the union.
// Circles are drawn in list order, so later circles sit in front.
function foliage(canvas, circles, ramp, { outline = true } = {}) {
  const layer = new Canvas(canvas.w, canvas.h);
  for (const [cx, cy, r] of circles) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const dx = (x + 0.5 - cx) / r;
        const dy = (y + 0.5 - cy) / r;
        const d2 = dx * dx + dy * dy;
        if (d2 > 1) continue;
        const lit = -(dx * 0.62 + dy * 0.78); // + toward the top-left
        let color = ramp.base;
        if (d2 > 0.62 && dx * 0.62 + dy * 0.78 > 0.38) color = ramp.dark;
        else if (lit > 0.42 && d2 < 0.55) color = ramp.hi;
        else if (lit > 0.08) color = ramp.light;
        layer.set(x, y, color);
      }
  }
  if (outline) {
    const out = new Canvas(canvas.w, canvas.h);
    for (let y = 0; y < canvas.h; y++)
      for (let x = 0; x < canvas.w; x++) {
        if (layer.opaque(x, y)) continue;
        if (layer.opaque(x + 1, y) || layer.opaque(x - 1, y) || layer.opaque(x, y + 1) || layer.opaque(x, y - 1))
          out.set(x, y, ramp.line);
      }
    canvas.blit(out, 0, 0);
  }
  canvas.blit(layer, 0, 0);
}

const GREEN = {
  hi: PALETTE.leafHi,
  light: PALETTE.leafLight,
  base: PALETTE.leaf,
  dark: PALETTE.leafDark,
  line: PALETTE.leafLine,
};
const BLOSSOM_RAMP = {
  hi: PALETTE.petalLight,
  light: "#E8C3C2",
  base: PALETTE.petal,
  dark: PALETTE.petalShade,
  line: PALETTE.petalLine,
};
const WOOD = { light: PALETTE.woodLight, base: PALETTE.wood, shade: PALETTE.woodShade, line: PALETTE.woodLine };
const PAINT = { light: PALETTE.paintLight, base: PALETTE.paint, shade: PALETTE.paintShade, line: PALETTE.paintLine };

// ---------------------------------------------------------------------------
// GAR-001 Grass — 4 seamless variants
// Seam safety: speckles are single pixels; tufts and clovers are placed fully
// inside a 2px margin, so any variant can sit next to any other.
// ---------------------------------------------------------------------------
const TUFT = `
b.b.b
.bbb.
`;
const TUFT_LIT = `
l...l
.b.b.
..b..
`;
const CLOVER = `
.c.
cCc
.c.
`;
const TUFT_KEYS = { b: PALETTE.grassBlade, l: PALETTE.grassLight };
const CLOVER_KEYS = { c: PALETTE.pebbleLight, C: PALETTE.butter };

function grassBase(seed, { specks = 34, lights = 14 } = {}) {
  const c = new Canvas(TILE, TILE);
  c.fill(PALETTE.grassBase);
  const r = rng(seed);
  for (let i = 0; i < specks; i++) c.set(Math.floor(r() * TILE), Math.floor(r() * TILE), PALETTE.grassSpeck);
  for (let i = 0; i < lights; i++) c.set(Math.floor(r() * TILE), Math.floor(r() * TILE), PALETTE.grassLight);
  return c;
}

// Place stamps without overlap, inside the margin, and only where allowed().
function scatter(canvas, seed, count, map, keys, w, h, allowed = () => true, margin = 2) {
  const r = rng(seed);
  const placed = [];
  let tries = 0;
  while (placed.length < count && tries++ < 500) {
    const x = margin + Math.floor(r() * (TILE - w - margin * 2 + 1));
    const y = margin + Math.floor(r() * (TILE - h - margin * 2 + 1));
    const clash = placed.some((p) => x < p.x + p.w + 2 && x + w + 2 > p.x && y < p.y + p.h + 2 && y + h + 2 > p.y);
    if (clash || !allowed(x, y, w, h)) continue;
    stamp(canvas, map, keys, x, y);
    placed.push({ x, y, w, h });
  }
}

function grassVariant(i) {
  const c = grassBase(1001 + i * 17);
  const plan = [
    { tufts: 3, lit: 1, clovers: 0 },
    { tufts: 4, lit: 2, clovers: 0 },
    { tufts: 2, lit: 1, clovers: 0 },
    { tufts: 2, lit: 1, clovers: 2 },
  ][i];
  scatter(c, 2001 + i, plan.tufts, TUFT, TUFT_KEYS, 5, 2);
  scatter(c, 3001 + i, plan.lit, TUFT_LIT, TUFT_KEYS, 5, 3);
  if (plan.clovers) scatter(c, 4001 + i, plan.clovers, CLOVER, CLOVER_KEYS, 3, 3);
  return c;
}

// ---------------------------------------------------------------------------
// GAR-002 Path — 15-tile autotile
//   row 0: NW  N  NE  inner-NW  inner-NE
//   row 1: W   C  E   inner-SW  inner-SE
//   row 2: SW  S  SE  C2        C3
// Outer tiles carry grass on their named sides. An inner-XX tile is path with
// a grass notch in its XX corner; it sits where two path arms meet (an L, T
// or cross). C2 and C3 are centre variants for breaking up large plazas.
//
// The edge profile is hand-set and periodic over 32px: every step is one
// pixel and every run is at least 3px long, so edges stay clean and every
// tile joins its neighbours without steps. The path mask is evaluated one
// pixel beyond the tile on each side with the same periodic rule, so the rim,
// shadow and grass-edge lines are computed exactly as they will look once the
// neighbour is placed.
// ---------------------------------------------------------------------------
const PROFILE = [
  10, 10, 10, 10, 9, 9, 9, 9, 9, 9, 10, 10, 10, 11, 11, 11,
  11, 11, 11, 10, 10, 10, 10, 9, 9, 9, 9, 10, 10, 10, 10, 10,
];
const wrap = (t) => ((t % TILE) + TILE) % TILE;
const edgeAt = (phase) => (t) => PROFILE[wrap(t + phase)];
const EDGE = { top: edgeAt(0), bottom: edgeAt(11), left: edgeAt(5), right: edgeAt(19) };
const OUTER_R = 6;
const INNER_R = 3;

const PATH_TILES = [
  // [name, col, row, outer sides, inner notch]
  ["NW", 0, 0, { top: 1, left: 1 }],
  ["N", 1, 0, { top: 1 }],
  ["NE", 2, 0, { top: 1, right: 1 }],
  ["inner-NW", 3, 0, {}, "nw"],
  ["inner-NE", 4, 0, {}, "ne"],
  ["W", 0, 1, { left: 1 }],
  ["C", 1, 1, {}],
  ["E", 2, 1, { right: 1 }],
  ["inner-SW", 3, 1, {}, "sw"],
  ["inner-SE", 4, 1, {}, "se"],
  ["SW", 0, 2, { bottom: 1, left: 1 }],
  ["S", 1, 2, { bottom: 1 }],
  ["SE", 2, 2, { bottom: 1, right: 1 }],
  ["C2", 3, 2, {}],
  ["C3", 4, 2, {}],
];

// Distances into the path from each grass side (negative = grass).
function sideDist(x, y) {
  return {
    top: y - EDGE.top(x),
    bottom: TILE - 1 - EDGE.bottom(x) - y,
    left: x - EDGE.left(y),
    right: TILE - 1 - EDGE.right(y) - x,
  };
}

function pathMask(sides, notch) {
  return (x, y) => {
    const d = sideDist(x, y);
    if (notch) {
      // Grass notch: the corner where both adjoining edges would be grass.
      const v = notch[0] === "n" ? "top" : "bottom";
      const h = notch[1] === "w" ? "left" : "right";
      const dv = d[v];
      const dh = d[h];
      if (dv < 0 && dh < 0) {
        // Round the notch's convex corner back into path.
        const a = -dv - 1;
        const b = -dh - 1;
        if (a < INNER_R && b < INNER_R) {
          const ox = INNER_R - b;
          const oy = INNER_R - a;
          if (ox * ox + oy * oy > INNER_R * INNER_R) return true;
        }
        return false;
      }
      return true;
    }
    const active = Object.keys(sides).filter((k) => sides[k]);
    if (active.some((k) => d[k] < 0)) return false;
    for (const [a, b] of [["top", "left"], ["top", "right"], ["bottom", "left"], ["bottom", "right"]]) {
      if (!sides[a] || !sides[b]) continue;
      if (d[a] < OUTER_R && d[b] < OUTER_R) {
        const ox = OUTER_R - d[b];
        const oy = OUTER_R - d[a];
        if (ox * ox + oy * oy > OUTER_R * OUTER_R) return false;
      }
    }
    return true;
  };
}

const PEBBLE = `
pp
pL
`;
const PEBBLE_SMALL = `
p
`;
const PEBBLE_KEYS = { p: PALETTE.pebble, L: PALETTE.pebbleLight };

function pathTile(name, sides, notch, seed) {
  const c = grassBase(seed, { specks: 30, lights: 12 });
  const isPath = pathMask(sides, notch);
  const isGrass = (x, y) => !isPath(x, y);
  for (let y = 0; y < TILE; y++)
    for (let x = 0; x < TILE; x++) {
      if (isPath(x, y)) {
        const rim = isGrass(x + 1, y) || isGrass(x - 1, y) || isGrass(x, y + 1) || isGrass(x, y - 1);
        let color = PALETTE.sandBase;
        if (rim) color = PALETTE.sandRim;
        else if (isGrass(x, y - 2) || isGrass(x - 2, y)) color = PALETTE.sandShadow;
        c.set(x, y, color);
      } else if (isPath(x + 1, y) || isPath(x - 1, y) || isPath(x, y + 1) || isPath(x, y - 1)) {
        c.set(x, y, PALETTE.grassEdge);
      }
    }
  const deep = (x, y, k) => {
    for (let yy = y - k; yy <= y + k; yy++) for (let xx = x - k; xx <= x + k; xx++) if (!isPath(xx, yy)) return false;
    return true;
  };
  const r = rng(seed + 77);
  const specks = name === "C3" ? 40 : 24;
  for (let i = 0; i < specks; i++) {
    const x = Math.floor(r() * TILE);
    const y = Math.floor(r() * TILE);
    if (deep(x, y, 2)) c.set(x, y, PALETTE.sandSpeck);
  }
  const allSand = (x, y, w, h) => {
    for (let yy = y - 1; yy <= y + h; yy++) for (let xx = x - 1; xx <= x + w; xx++) if (!deep(xx, yy, 1)) return false;
    return true;
  };
  const allGrass = (x, y, w, h) => {
    for (let yy = y - 2; yy <= y + h + 1; yy++) for (let xx = x - 2; xx <= x + w + 1; xx++) if (isPath(xx, yy)) return false;
    return true;
  };
  const pebbles = name === "C2" ? 5 : name === "C3" ? 0 : 2;
  scatter(c, seed + 1, pebbles, PEBBLE, PEBBLE_KEYS, 2, 2, allSand, 3);
  scatter(c, seed + 2, name === "C3" ? 1 : 3, PEBBLE_SMALL, PEBBLE_KEYS, 1, 1, allSand, 3);
  scatter(c, seed + 3, 1, TUFT, TUFT_KEYS, 5, 2, allGrass, 2);
  return c;
}

// ---------------------------------------------------------------------------
// GAR-003 Flowers — 3 clumps, 32x32 each, transparent
//   0 rose: three full blossoms and a bud
//   1 butter: four small cup flowers on stems
//   2 ivory: a low leafy mound dotted with tiny white blossoms
// Flowers lie flat on the ground, so they carry no ground shadow.
// ---------------------------------------------------------------------------
const ROSE = `
..ooooo..
.oRhhRRo.
oRRhhRRRo
oRRRYYRRo
oRrYyyrRo
oRrrRRrro
.orrrrro.
..ooooo..
`;
const ROSE_BUD = `
.ooo.
oRhRo
orRro
.ooo.
`;
const LEAF = `
....FF
..FFlF
.FLlLF
FLLLF.
FFFF..
`;
const CUP = `
.oooo.
oBhhBo
oBYYBo
oBYyso
.osso.
..oo..
`;
const STEM = `
F
F
F
`;
const TINY = `
.oo.
oWho
oWso
.oo.
`;
const FLOWER_KEYS = {
  o: PALETTE.petalLine,
  R: PALETTE.petal,
  r: PALETTE.petalShade,
  h: PALETTE.petalLight,
  Y: PALETTE.butter,
  y: PALETTE.butterShade,
  F: PALETTE.leafLine,
  L: PALETTE.leaf,
  l: PALETTE.leafLight,
};
const CUP_KEYS = {
  o: PALETTE.butterLine,
  B: PALETTE.butter,
  h: PALETTE.butterLight,
  s: PALETTE.butterShade,
  Y: PALETTE.butterCenter,
  y: PALETTE.woodShade,
  F: PALETTE.leafLine,
};
const TINY_KEYS = { o: PALETTE.ivoryLine, W: PALETTE.ivoryPetal, h: PALETTE.paintLight, s: PALETTE.ivoryShade };

function flowerRose() {
  const c = new Canvas(TILE, TILE);
  stamp(c, LEAF, FLOWER_KEYS, 3, 20);
  stamp(c, LEAF, FLOWER_KEYS, 23, 20, { flipX: true });
  stamp(c, LEAF, FLOWER_KEYS, 10, 23);
  stamp(c, LEAF, FLOWER_KEYS, 16, 23, { flipX: true });
  stamp(c, LEAF, FLOWER_KEYS, 1, 10, { flipX: true });
  stamp(c, LEAF, FLOWER_KEYS, 25, 7);
  stamp(c, ROSE_BUD, FLOWER_KEYS, 21, 3);
  stamp(c, ROSE, FLOWER_KEYS, 13, 6);
  stamp(c, ROSE, FLOWER_KEYS, 4, 12);
  stamp(c, ROSE, FLOWER_KEYS, 18, 14);
  return c;
}

function flowerButter() {
  const c = new Canvas(TILE, TILE);
  stamp(c, LEAF, FLOWER_KEYS, 4, 22);
  stamp(c, LEAF, FLOWER_KEYS, 22, 22, { flipX: true });
  stamp(c, LEAF, FLOWER_KEYS, 13, 24);
  stamp(c, LEAF, FLOWER_KEYS, 2, 13, { flipX: true });
  stamp(c, LEAF, FLOWER_KEYS, 24, 11);
  const cups = [
    [12, 3],
    [5, 9],
    [19, 8],
    [11, 15],
  ];
  for (const [x, y] of cups) stamp(c, STEM, CUP_KEYS, x + 2, y + 6);
  for (const [x, y] of cups) stamp(c, CUP, CUP_KEYS, x, y);
  return c;
}

function flowerIvory() {
  const c = new Canvas(TILE, TILE);
  foliage(c, [
    [9, 19, 6],
    [22, 18, 6],
    [15, 14, 7],
    [15, 22, 6.5],
  ], GREEN);
  const tiny = [
    [10, 7],
    [17, 8],
    [5, 13],
    [22, 11],
    [12, 15],
    [19, 17],
    [6, 21],
    [24, 21],
    [14, 22],
  ];
  for (const [x, y] of tiny) stamp(c, TINY, TINY_KEYS, x, y);
  return c;
}

// ---------------------------------------------------------------------------
// GAR-004 Trees and bushes — 128x96 sheet
//   row 0-1 (64x64 cells): round tree, blossom tree
//   row 2   (32x32 cells): round bush, rose bush, butter bush, small shrub
// Each sprite carries its own ground shadow.
// ---------------------------------------------------------------------------
function trunk(c, cx, top, bottom) {
  box(c, cx - 4, top, cx + 3, bottom, WOOD);
  // root flare
  c.rect(cx - 6, bottom - 1, cx + 5, bottom, PALETTE.woodLine);
  c.rect(cx - 5, bottom - 2, cx + 4, bottom - 1, PALETTE.woodShade);
  c.set(cx - 6, bottom - 2, PALETTE.woodLine);
  c.set(cx + 5, bottom - 2, PALETTE.woodLine);
  c.rect(cx - 5, bottom, cx + 4, bottom, PALETTE.woodLine);
}

function treeRound() {
  const c = new Canvas(64, 64);
  ellipse(c, 32, 57.5, 17, 4.5, PALETTE.groundShadow);
  trunk(c, 32, 38, 58);
  foliage(c, [
    [32, 15, 12],
    [20, 20, 10],
    [44, 20, 10],
    [26, 28, 11],
    [40, 29, 11],
    [17, 32, 8],
    [47, 33, 8],
    [32, 36, 9],
  ], GREEN);
  return c;
}

function treeBlossom() {
  const c = new Canvas(64, 64);
  ellipse(c, 32, 57.5, 18, 4.5, PALETTE.groundShadow);
  trunk(c, 32, 36, 58);
  // a few green leaves behind the blossom crown
  foliage(c, [
    [14, 30, 6],
    [50, 29, 6],
  ], GREEN);
  foliage(c, [
    [27, 14, 10],
    [40, 15, 9],
    [17, 23, 9],
    [47, 23, 9],
    [31, 24, 12],
    [22, 33, 8],
    [42, 33, 8],
  ], BLOSSOM_RAMP);
  return c;
}

function blossomDot(c, x, y, ramp) {
  // 3x3 plus-shaped blossom with an outline cap
  c.set(x, y - 1, ramp.line);
  c.set(x - 1, y, ramp.line);
  c.set(x + 1, y, ramp.line);
  c.set(x, y + 1, ramp.line);
  c.set(x, y, ramp.base);
  c.set(x - 1, y - 1, ramp.light);
}

function bushRound(seed, { flowers = null, small = false } = {}) {
  const c = new Canvas(TILE, TILE);
  if (small) {
    ellipse(c, 16, 26.5, 10, 3, PALETTE.groundShadow);
    foliage(c, [
      [11, 22, 5.5],
      [21, 22, 5.5],
      [16, 19, 6],
    ], GREEN);
    return c;
  }
  ellipse(c, 16, 27, 13, 3.5, PALETTE.groundShadow);
  foliage(c, [
    [16, 11, 7],
    [9, 17, 6.5],
    [23, 17, 6.5],
    [16, 20, 8],
  ], GREEN);
  if (flowers) {
    const r = rng(seed);
    const spots = [
      [12, 9],
      [19, 11],
      [8, 16],
      [23, 16],
      [15, 17],
      [11, 22],
      [20, 22],
    ];
    for (const [x, y] of spots) if (r() < 0.86) blossomDot(c, x, y, flowers);
  }
  return c;
}

// ---------------------------------------------------------------------------
// GAR-005 Fences — 16-tile autotile, 128x128 (4x4)
// Tile index = connection bitmask: N=1, E=2, S=4, W=8. Index 0 is a
// standalone post; 10 (E+W) and 5 (N+S) are straight runs; any other tile has
// a corner post where its arms meet. Painted white pickets on a 8px period
// (centred on the tile, with one picket straddling each tile boundary), so
// horizontal runs join seamlessly. Light from the top-left: shadows fall
// below horizontal parts and to the right of vertical parts.
// ---------------------------------------------------------------------------
const FENCE = { N: 1, E: 2, S: 4, W: 8 };

function fenceTile(mask) {
  const c = new Canvas(TILE, TILE);
  const n = mask & FENCE.N;
  const e = mask & FENCE.E;
  const s = mask & FENCE.S;
  const w = mask & FENCE.W;
  const straightH = mask === (FENCE.E | FENCE.W);
  const straightV = mask === (FENCE.N | FENCE.S);
  const post = !straightH && !straightV;
  const SH = PALETTE.groundShadow;

  // horizontal x-range covered by the W and E arms
  const hx = [];
  if (straightH) hx.push([0, 31]);
  else {
    if (w) hx.push([0, 13]);
    if (e) hx.push([18, 31]);
  }

  // 1. ground shadows
  for (const [a, b] of hx) c.rect(a, 26, b, 27, SH);
  if (straightV) c.rect(18, 0, 19, 31, SH);
  if (n && !straightV) c.rect(18, 0, 19, 5, SH);
  if (s && !straightV) c.rect(18, 26, 19, 31, SH);
  if (post) {
    c.rect(13, 26, 19, 27, SH);
    c.rect(19, 10, 20, 25, SH);
  }

  // vertical rail segment (seen from above): line | light | base | line
  const vRail = (y0, y1) => {
    for (let y = y0; y <= y1; y++) {
      c.set(14, y, PALETTE.paintLine);
      c.set(15, y, PALETTE.paintLight);
      c.set(16, y, PALETTE.paint);
      c.set(17, y, PALETTE.paintLine);
    }
  };
  // small post on a vertical run
  const vPost = (y0) => {
    c.rect(13, y0, 18, y0 + 7, PALETTE.paintLine);
    c.rect(14, y0 + 1, 17, y0 + 2, PALETTE.paintLight);
    c.rect(14, y0 + 3, 17, y0 + 6, PALETTE.paint);
    c.rect(17, y0 + 3, 17, y0 + 6, PALETTE.paintShade);
    c.rect(19, y0 + 1, 20, y0 + 7, SH);
  };

  // 2. north arm (behind everything else)
  if (straightV) {
    vRail(0, 31);
    vPost(4);
    vPost(20);
  } else if (n) vRail(0, 6);

  // 3. horizontal rails, behind the pickets
  for (const [a, b] of hx) {
    for (const y0 of [13, 19]) {
      c.rect(a, y0, b, y0, PALETTE.paintLine);
      c.rect(a, y0 + 1, b, y0 + 1, PALETTE.paintShade);
      c.rect(a, y0 + 2, b, y0 + 2, PALETTE.paintLine);
    }
  }

  // 4. pickets (4px wide, period 8, phase 6; the boundary picket is split
  //    across neighbouring tiles at x=30..31 | 0..1)
  const picket = (x0) => {
    for (let k = 0; k < 4; k++) {
      const x = x0 + k;
      if (x < 0 || x > 31) continue;
      const inRange = hx.some(([a, b]) => x >= a && x <= b);
      if (!inRange) continue;
      const edge = k === 0 || k === 3;
      // pointed top
      if (k === 1 || k === 2) c.set(x, 9, PALETTE.paintLine);
      c.set(x, 10, edge ? PALETTE.paintLine : PALETTE.paintLight);
      for (let y = 11; y <= 23; y++) c.set(x, y, edge ? PALETTE.paintLine : k === 1 ? PALETTE.paintLight : PALETTE.paint);
      c.set(x, 24, edge ? PALETTE.paintLine : PALETTE.paintShade);
      c.set(x, 25, PALETTE.paintLine);
    }
  };
  for (const x0 of [-2, 6, 14, 22, 30]) {
    if (post && x0 === 14) continue;
    picket(x0);
  }

  // 5. corner / end post
  if (post) {
    c.rect(14, 6, 17, 6, PALETTE.paintLine);
    c.rect(13, 7, 18, 25, PALETTE.paintLine);
    c.rect(14, 7, 17, 8, PALETTE.paintLight); // cap top face
    c.rect(14, 10, 14, 24, PALETTE.paintLight);
    c.rect(15, 10, 16, 24, PALETTE.paint);
    c.rect(17, 10, 17, 24, PALETTE.paintShade);
  }

  // 6. south arm (in front)
  if (s && !straightV) vRail(26, 31);
  return c;
}

// ---------------------------------------------------------------------------
// GAR-006 Bench — 64x32 (two tiles wide), facing the viewer
// ---------------------------------------------------------------------------
function bench() {
  const c = new Canvas(64, 32);
  ellipse(c, 32, 26.5, 28, 3.5, PALETTE.groundShadow);
  // back legs and posts
  box(c, 6, 4, 10, 24, WOOD);
  box(c, 53, 4, 57, 24, WOOD);
  // backrest slats
  box(c, 4, 5, 59, 9, WOOD);
  box(c, 4, 10, 59, 13, WOOD);
  // seat surface (seen from above) and front edge
  box(c, 2, 15, 61, 21, WOOD);
  c.rect(3, 18, 60, 18, PALETTE.woodShade); // gap between seat boards
  c.rect(3, 20, 60, 20, PALETTE.woodShade);
  // front legs
  box(c, 5, 21, 9, 27, WOOD);
  box(c, 54, 21, 58, 27, WOOD);
  c.rect(5, 21, 9, 21, PALETTE.woodLine);
  c.rect(54, 21, 58, 21, PALETTE.woodLine);
  return c;
}

// ---------------------------------------------------------------------------
// GAR-007 Wedding arch — 96x96 (3x3 tiles)
// Two painted lattice pillars carry a greenery arc dressed with rose, ivory
// and butter blossoms. The opening between the pillars is transparent and
// spans about two tiles, so a 3-tile-wide path passes through the arch.
// ---------------------------------------------------------------------------
const ARCH_ROSE = `
.ooo.
oRhRo
oRYro
.oro.
`;
const ARCH_BIG = `
..ooo..
.oRhRo.
oRhhRRo
oRRYrRo
.oRrro.
..ooo..
`;

function pillar(c, x0) {
  const x1 = x0 + 9;
  box(c, x0, 36, x1, 86, PAINT);
  c.rect(x1 - 1, 37, x1 - 1, 85, PALETTE.paintShade);
  // lattice bands
  for (let y = 44; y < 84; y += 8) c.rect(x0 + 1, y, x1 - 1, y, PALETTE.paintShade);
  for (let y = 44; y < 84; y += 8) c.rect(x0 + 1, y + 1, x1 - 2, y + 1, PALETTE.paintLight);
  // plinth
  box(c, x0 - 2, 84, x1 + 2, 89, PAINT);
}

function weddingArch() {
  const c = new Canvas(96, 96);
  ellipse(c, 11, 89.5, 9, 3.5, PALETTE.groundShadow);
  ellipse(c, 85, 89.5, 9, 3.5, PALETTE.groundShadow);
  pillar(c, 6);
  pillar(c, 80);

  // greenery along an upper semicircle, plus trailing vines down the pillars
  const cx = 48;
  const cy = 47;
  const R = 37;
  const circles = [];
  for (let i = 0; i <= 18; i++) {
    const a = Math.PI + (i / 18) * Math.PI; // 180..360 deg, left to right over the top
    const wobble = i % 2 ? 1.5 : -1;
    circles.push([cx + Math.cos(a) * (R + wobble), cy + Math.sin(a) * (R + wobble), i % 3 === 0 ? 8 : 7]);
  }
  circles.push([11, 52, 6.5], [85, 52, 6.5], [10, 60, 5], [86, 59, 5]);
  circles.sort((p, q) => p[1] - q[1]); // lower clusters in front
  foliage(c, circles, GREEN);

  const ROSE_KEYS = {
    o: PALETTE.petalLine,
    R: PALETTE.petal,
    r: PALETTE.petalShade,
    h: PALETTE.petalLight,
    Y: PALETTE.butter,
  };
  const IVORY_KEYS = {
    o: PALETTE.ivoryLine,
    R: PALETTE.ivoryPetal,
    r: PALETTE.ivoryShade,
    h: PALETTE.paintLight,
    Y: PALETTE.butter,
  };
  const BUTTER_KEYS = {
    o: PALETTE.butterLine,
    R: PALETTE.butter,
    r: PALETTE.butterShade,
    h: PALETTE.butterLight,
    Y: PALETTE.butterCenter,
  };
  // crown cluster at the top centre
  stamp(c, ARCH_BIG, ROSE_KEYS, 37, 5);
  stamp(c, ARCH_BIG, ROSE_KEYS, 51, 6);
  stamp(c, ARCH_ROSE, IVORY_KEYS, 46, 2);
  stamp(c, ARCH_ROSE, IVORY_KEYS, 46, 11);
  // blossoms along the arc
  const along = [
    [0.08, IVORY_KEYS],
    [0.16, ROSE_KEYS],
    [0.25, BUTTER_KEYS],
    [0.33, IVORY_KEYS],
    [0.67, IVORY_KEYS],
    [0.75, ROSE_KEYS],
    [0.84, BUTTER_KEYS],
    [0.92, IVORY_KEYS],
  ];
  for (const [t, keys] of along) {
    const a = Math.PI + t * Math.PI;
    const x = Math.round(cx + Math.cos(a) * R) - 2;
    const y = Math.round(cy + Math.sin(a) * R) - 2;
    stamp(c, ARCH_ROSE, keys, x, y);
  }
  // vine blossoms on the pillars
  stamp(c, ARCH_ROSE, ROSE_KEYS, 7, 54);
  stamp(c, ARCH_ROSE, IVORY_KEYS, 82, 56);
  stamp(c, ARCH_ROSE, BUTTER_KEYS, 9, 63);
  return c;
}

// ---------------------------------------------------------------------------
// Build production files
// ---------------------------------------------------------------------------
const grassTiles = [0, 1, 2, 3].map(grassVariant);
const grass = new Canvas(TILE * 4, TILE);
grassTiles.forEach((t, i) => grass.blit(t, i * TILE, 0));

const pathSheet = new Canvas(TILE * 5, TILE * 3);
const pathTiles = {};
PATH_TILES.forEach(([name, col, row, sides, notch], i) => {
  const t = pathTile(name, sides, notch, 5001 + i * 7);
  pathTiles[name] = t;
  pathSheet.blit(t, col * TILE, row * TILE);
});

const flowerTiles = [flowerRose(), flowerButter(), flowerIvory()];
const flowers = new Canvas(TILE * 3, TILE);
flowerTiles.forEach((t, i) => flowers.blit(t, i * TILE, 0));

const roseRamp = { line: PALETTE.petalLine, base: PALETTE.petal, light: PALETTE.petalLight };
const butterRamp = { line: PALETTE.butterLine, base: PALETTE.butter, light: PALETTE.butterLight };
const nature = {
  treeRound: treeRound(),
  treeBlossom: treeBlossom(),
  bushRound: bushRound(0),
  bushRose: bushRound(61, { flowers: roseRamp }),
  bushButter: bushRound(73, { flowers: butterRamp }),
  shrubSmall: bushRound(0, { small: true }),
};
const trees = new Canvas(128, 96);
trees.blit(nature.treeRound, 0, 0);
trees.blit(nature.treeBlossom, 64, 0);
trees.blit(nature.bushRound, 0, 64);
trees.blit(nature.bushRose, 32, 64);
trees.blit(nature.bushButter, 64, 64);
trees.blit(nature.shrubSmall, 96, 64);

const fenceTiles = [];
const fences = new Canvas(TILE * 4, TILE * 4);
for (let m = 0; m < 16; m++) {
  fenceTiles[m] = fenceTile(m);
  fences.blit(fenceTiles[m], (m % 4) * TILE, Math.floor(m / 4) * TILE);
}

const benchSprite = bench();
const arch = weddingArch();

save("assets/pixel/garden/tiles/grass.png", grass);
save("assets/pixel/garden/tiles/path.png", pathSheet);
save("assets/pixel/garden/nature/flowers.png", flowers);
save("assets/pixel/garden/nature/trees-bushes.png", trees);
save("assets/pixel/garden/decorations/fences.png", fences);
save("assets/pixel/garden/decorations/bench.png", benchSprite);
save("assets/pixel/garden/landmarks/wedding-arch.png", arch);

// ---------------------------------------------------------------------------
// Review artifacts
// ---------------------------------------------------------------------------
const REVIEW = "docs/asset-review/batch-01";

// Autotile selection used by every test map: grass outside, path cells pick a
// tile from their 4 neighbours, then their diagonals for inner corners.
function pathTileFor(grid, x, y) {
  const H = grid.length;
  const W = grid[0].length;
  const at = (xx, yy) => grid[Math.min(H - 1, Math.max(0, yy))][Math.min(W - 1, Math.max(0, xx))];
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
  return null; // centre: caller picks C / C2 / C3
}

function gridFrom(rows) {
  return rows.map((r) => [...r].map((ch) => ch === "#"));
}

function paintGround(canvas, grid, seed) {
  const r = rng(seed);
  const weights = [0.42, 0.28, 0.2, 0.1];
  for (let y = 0; y < grid.length; y++)
    for (let x = 0; x < grid[0].length; x++) {
      let v = r();
      let k = 0;
      while (v > weights[k] && k < 3) v -= weights[k++];
      canvas.blit(grassTiles[k], x * TILE, y * TILE);
      if (!grid[y][x]) continue;
      let name = pathTileFor(grid, x, y);
      if (!name) {
        const c = r();
        name = c < 0.1 ? "C2" : c < 0.2 ? "C3" : "C";
      }
      canvas.blit(pathTiles[name], x * TILE, y * TILE);
    }
}

function fenceMaskAt(cells, x, y) {
  const has = (xx, yy) => cells.has(`${xx},${yy}`);
  return (has(x, y - 1) ? FENCE.N : 0) | (has(x + 1, y) ? FENCE.E : 0) | (has(x, y + 1) ? FENCE.S : 0) | (has(x - 1, y) ? FENCE.W : 0);
}

// 1. Seam test: each grass variant tiled 4x4, plus all variants mixed.
{
  const seams = new Canvas(TILE * 4 * 4 + 3 * 8, TILE * 4 * 2 + 8);
  seams.fill(PALETTE.paper);
  grassTiles.forEach((t, i) => {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) seams.blit(t, i * (TILE * 4 + 8) + x * TILE, y * TILE);
  });
  const r = rng(9001);
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 16; x++)
      seams.blit(grassTiles[Math.floor(r() * 4)], x * TILE + Math.floor(x / 4) * 8, TILE * 4 + 8 + y * TILE);
  save(`${REVIEW}/seam-test-grass@2x.png`, seams.scale(2));
}

// 2. Path autotile test: straight runs, L turns, a T, a cross and a plaza,
//    which together use all 15 tiles.
{
  const grid = gridFrom([
    "..............",
    ".######.......",
    ".######..####.",
    ".##..##..####.",
    ".##..########.",
    ".##..########.",
    ".############.",
    ".############.",
    "......##......",
    "......##......",
    "..............",
  ]);
  const c = new Canvas(grid[0].length * TILE, grid.length * TILE);
  paintGround(c, grid, 9101);
  save(`${REVIEW}/path-autotile-test@2x.png`, c.scale(2));
}

// 3. Fence test: an enclosure with a gate, a free-standing run with end posts,
//    a T junction, a cross and a lone post.
{
  const fenceRows = [
    "..........",
    ".#####....",
    ".#...#.#..",
    ".#...###..",
    ".#...#.#..",
    ".##.##....",
    "..........",
    ".####..#..",
    "......###.",
    ".#.....#..",
    "..........",
  ];
  const cells = new Set();
  fenceRows.forEach((row, y) => [...row].forEach((ch, x) => ch === "#" && cells.add(`${x},${y}`)));
  const W = fenceRows[0].length;
  const H = fenceRows.length;
  const c = new Canvas(W * TILE, H * TILE);
  paintGround(c, gridFrom(fenceRows.map((r) => ".".repeat(r.length))), 9201);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) if (cells.has(`${x},${y}`)) c.blit(fenceTiles[fenceMaskAt(cells, x, y)], x * TILE, y * TILE);
  save(`${REVIEW}/fence-autotile-test@2x.png`, c.scale(2));
}

// 4. Sample garden: 12 x 20 tiles, portrait like a phone viewport, built only
//    from the seven catalog files above.
{
  const grid = gridFrom([
    "............",
    "....###.....",
    "....###.....",
    "....###.....",
    "..#######...",
    "..#######...",
    "..#######...",
    "....###.....",
    "....###.....",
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
    "....###.....",
  ]);
  const W = grid[0].length;
  const H = grid.length;
  const garden = new Canvas(W * TILE, H * TILE);
  paintGround(garden, grid, 7001);

  // fence enclosure with a two-tile gate facing the cross path
  const fenceCells = new Set();
  const fencePlan = [
    "#..#",
    "#..#",
    "#..#",
    "#..#",
    "####",
  ];
  fencePlan.forEach((row, dy) => [...row].forEach((ch, dx) => ch === "#" && fenceCells.add(`${dx},${14 + dy}`)));

  const objects = []; // [sprite, tileX, tileY, widthTiles, heightTiles]
  const put = (sprite, x, y) => objects.push([sprite, x, y, sprite.w / TILE, sprite.h / TILE]);
  put(arch, 4, 1);
  put(nature.treeBlossom, 0, 0);
  put(nature.treeRound, 9, 0);
  put(nature.treeRound, 9, 14);
  put(nature.treeBlossom, 8, 17);
  put(nature.bushRose, 2, 2);
  put(nature.bushButter, 7, 2);
  put(nature.bushRound, 7, 9);
  put(benchSprite, 8, 9);
  put(nature.bushRound, 10, 9);
  put(nature.shrubSmall, 11, 4);
  put(nature.shrubSmall, 2, 8);
  put(nature.shrubSmall, 11, 7);
  put(nature.bushRose, 7, 14);
  for (const key of fenceCells) {
    const [x, y] = key.split(",").map(Number);
    put(fenceTiles[fenceMaskAt(fenceCells, x, y)], x, y);
  }
  const flowerPlan = [
    [0, 3, 1], [1, 7, 2], [0, 9, 0], [10, 5, 2], [9, 5, 1], [10, 13, 2],
    [1, 15, 0], [2, 15, 1], [1, 16, 2], [2, 16, 0], [1, 17, 1], [2, 17, 2],
    [7, 18, 1], [1, 10, 2], [11, 16, 0], [3, 9, 1], [3, 0, 2], [7, 0, 0],
  ];
  for (const [x, y, k] of flowerPlan) put(flowerTiles[k], x, y);

  // reject overlaps: objects may not cover path cells (the arch excepted) or
  // each other's footprint (bottom row)
  const used = new Set();
  const placed = [];
  for (const o of objects) {
    const [sprite, x, y, w, h] = o;
    const foot = [];
    for (let dx = 0; dx < w; dx++) foot.push(`${x + dx},${y + h - 1}`);
    const onPath = sprite !== arch && foot.some((k) => {
      const [fx, fy] = k.split(",").map(Number);
      return grid[fy]?.[fx];
    });
    if (onPath || foot.some((k) => used.has(k))) {
      console.warn(`  sample garden: skipped object at ${x},${y} (footprint clash)`);
      continue;
    }
    foot.forEach((k) => used.add(k));
    placed.push(o);
  }
  placed.sort((a, b) => a[2] + a[4] - (b[2] + b[4]) || a[1] - b[1]);
  for (const [sprite, x, y] of placed) garden.blit(sprite, x * TILE, y * TILE);

  save(`${REVIEW}/sample-garden@1x.png`, garden);
  // 390 CSS px phone width ≈ 12 tiles at 1x; @2x shows a typical device-pixel
  // ratio so pixel edges can be checked.
  save(`${REVIEW}/sample-garden@2x.png`, garden.scale(2));
}

// 5. Asset sheet: every production file at 3x on paper, transparent sprites
//    shown on grass so their outlines and shadows are judged in context.
{
  const K = 3;
  const onGrass = (sprite) => {
    const g = new Canvas(sprite.w, sprite.h);
    for (let y = 0; y < sprite.h; y += TILE) for (let x = 0; x < sprite.w; x += TILE) g.blit(grassTiles[0], x, y);
    g.blit(sprite, 0, 0);
    return g;
  };
  const items = [
    [grass, false],
    [pathSheet, false],
    [flowers, true],
    [fences, true],
    [trees, true],
    [benchSprite, true],
    [arch, true],
  ];
  // two columns
  const colA = [grass, pathSheet, flowers, benchSprite];
  const colB = [fences, trees, arch];
  const gap = 12;
  const colH = (col) => col.reduce((s, it) => s + it.h * K + gap, gap);
  const colW = (col) => Math.max(...col.map((it) => it.w * K));
  const sheet = new Canvas(gap + colW(colA) + gap + colW(colB) + gap, Math.max(colH(colA), colH(colB)));
  sheet.fill(PALETTE.paper);
  const transparent = new Set(items.filter(([, t]) => t).map(([s]) => s));
  let y = gap;
  for (const it of colA) {
    sheet.blit((transparent.has(it) ? onGrass(it) : it).scale(K), gap, y);
    y += it.h * K + gap;
  }
  y = gap;
  for (const it of colB) {
    sheet.blit((transparent.has(it) ? onGrass(it) : it).scale(K), gap + colW(colA) + gap, y);
    y += it.h * K + gap;
  }
  save(`${REVIEW}/asset-sheet@3x.png`, sheet);
}
