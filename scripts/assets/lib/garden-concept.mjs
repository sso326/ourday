// OUR DAY — shared pixel helpers and concept sprites for the garden review
// scripts (generate-garden-seasons.mjs, generate-garden-viewport.mjs).
// Review material only: nothing here is a catalog asset.

import { deflateSync, inflateSync } from "node:zlib";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
export const TILE = 32;

// ---------------------------------------------------------------------------
// Canvas, PNG in/out
// ---------------------------------------------------------------------------
export function hex(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}
export const toHex = ([r, g, b]) => "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();

export class Canvas {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.px = new Uint8Array(w * h * 4);
  }
  set(x, y, color) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const [r, g, b, a] = typeof color === "string" ? hex(color) : color;
    const i = (y * this.w + x) * 4;
    this.px.set([r, g, b, a], i);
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
  scale(k) {
    const out = new Canvas(this.w * k, this.h * k);
    for (let y = 0; y < out.h; y++)
      for (let x = 0; x < out.w; x++) out.set(x, y, this.get(Math.floor(x / k), Math.floor(y / k)));
    return out;
  }
  clone() {
    const c = new Canvas(this.w, this.h);
    c.px.set(this.px);
    return c;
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
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
export function encodePNG(canvas) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(canvas.w, 0);
  ihdr.writeUInt32BE(canvas.h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((canvas.w * 4 + 1) * canvas.h);
  for (let y = 0; y < canvas.h; y++)
    Buffer.from(canvas.px.buffer, y * canvas.w * 4, canvas.w * 4).copy(raw, y * (canvas.w * 4 + 1) + 1);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
// Reads only what the starter kit writes: 8-bit RGBA, every row filter 0.
export function loadPNG(rel) {
  const buf = readFileSync(resolve(ROOT, rel));
  let off = 8;
  let w = 0;
  let h = 0;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString("ascii", off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === "IHDR") {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      if (data[8] !== 8 || data[9] !== 6) throw new Error(`${rel}: expected 8-bit RGBA`);
    } else if (type === "IDAT") idat.push(data);
    off += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const c = new Canvas(w, h);
  for (let y = 0; y < h; y++) {
    if (raw[y * (w * 4 + 1)] !== 0) throw new Error(`${rel}: row ${y} uses a PNG filter; expected none`);
    c.px.set(raw.subarray(y * (w * 4 + 1) + 1, (y + 1) * (w * 4 + 1)), y * w * 4);
  }
  return c;
}
export function save(rel, canvas) {
  const abs = resolve(ROOT, rel);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, encodePNG(canvas));
  console.log(`wrote ${rel} (${canvas.w}x${canvas.h})`);
}
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function stamp(canvas, map, keys, dx, dy) {
  map.trim().split("\n").map((r) => r.trim()).forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === ".") return;
      if (!keys[ch]) throw new Error(`unknown pixel key '${ch}'`);
      canvas.set(dx + x, dy + y, keys[ch]);
    }),
  );
}
export function ellipse(canvas, cx, cy, rx, ry, color) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) canvas.set(x, y, color);
    }
}

// ---------------------------------------------------------------------------
// Palette: Batch 01 colours plus the season ramps proposed here
// ---------------------------------------------------------------------------
export const P = {
  groundShadow: "#8C9F7E",
  woodLight: "#C9A57E",
  wood: "#A9845F",
  woodShade: "#8A6A4C",
  woodLine: "#4E423B",
  plumBark: "#5E4D44", // plum bark reads darker and cooler than the bench wood
  leafLight: "#91A97E",
  leafHi: "#A9BF93",
  leafDark: "#5A7552",
  leafLine: "#3E5440",
  petal: "#DDAFAF",
  petalLight: "#F2D5D1",
  petalShade: "#C48C91",
  petalLine: "#8A5A61",
  butter: "#E8D49B",
  butterLight: "#F4E6BC",
  butterLine: "#8F7038",
  paper: "#FFFCF6",
  ivory: "#F5F0E6",
  ivoryShade: "#E2DACB",
  ivoryLine: "#857A6C",
  ink: "#594F48",
  // snow: paper-white with a cool, not grey, shade
  snow: "#FFFCF6",
  snowMid: "#F1EEE6",
  snowShade: "#D9DBD2",
};

// Grass colours of GAR-001/GAR-002 and their winter / thaw counterparts.
// Winter keeps the sage hue but drops saturation and lifts lightness, so
// every guest flower is the most saturated thing on screen.
export const GRASS = ["#A8B99A", "#9DAF8E", "#B8C7A9", "#7E9370", "#728866", "#8C9F7E"];
export const WINTER = ["#C3C7BA", "#B8BCAE", "#D1D4C8", "#959C8C", "#8A9182", "#A6AB9E"];
export const THAW = ["#AEBCA1", "#A3B295", "#BEC9B0", "#849677", "#788B6C", "#92A285"];
export const GRASS_SET = new Set(GRASS);
export function seasonMap(target) {
  const m = new Map();
  GRASS.forEach((g, i) => m.set(g, target[i]));
  return m;
}
export function recolor(canvas, map) {
  const out = canvas.clone();
  for (let y = 0; y < out.h; y++)
    for (let x = 0; x < out.w; x++) {
      const c = out.get(x, y);
      if (c[3] === 0) continue;
      const to = map.get(toHex(c));
      if (to) out.set(x, y, to);
    }
  return out;
}

// ---------------------------------------------------------------------------
// Batch 01 drafts
// ---------------------------------------------------------------------------
export const grassSheet = loadPNG("assets/pixel/garden/tiles/grass.png");
export const pathSheet = loadPNG("assets/pixel/garden/tiles/path.png");
export const flowerSheet = loadPNG("assets/pixel/garden/nature/flowers.png");
export const treeSheet = loadPNG("assets/pixel/garden/nature/trees-bushes.png");
export const fenceSheet = loadPNG("assets/pixel/garden/decorations/fences.png");
export const bench = loadPNG("assets/pixel/garden/decorations/bench.png");
export const arch = loadPNG("assets/pixel/garden/landmarks/wedding-arch.png");

export const grassTiles = [0, 1, 2, 3].map((i) => grassSheet.crop(i * TILE, 0, TILE, TILE));
export const PATH_LAYOUT = [
  ["NW", "N", "NE", "inner-NW", "inner-NE"],
  ["W", "C", "E", "inner-SW", "inner-SE"],
  ["SW", "S", "SE", "C2", "C3"],
];
export const pathTiles = {};
PATH_LAYOUT.forEach((row, r) => row.forEach((name, c) => (pathTiles[name] = pathSheet.crop(c * TILE, r * TILE, TILE, TILE))));
export const decoFlowers = [0, 1, 2].map((i) => flowerSheet.crop(i * TILE, 0, TILE, TILE));
export const treeRound = treeSheet.crop(0, 0, 64, 64);
export const bushRound = treeSheet.crop(0, 64, 32, 32);
export const shrubSmall = treeSheet.crop(96, 64, 32, 32);
export const fenceTiles = [...Array(16)].map((_, m) => fenceSheet.crop((m % 4) * TILE, Math.floor(m / 4) * TILE, TILE, TILE));

// ---------------------------------------------------------------------------
// Concept sprites
// ---------------------------------------------------------------------------
// Branches: discs along a polyline, then a 1px outline around the union.
export function branches(canvas, strokes, fill, line) {
  const layer = new Canvas(canvas.w, canvas.h);
  for (const { pts, r } of strokes)
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
      for (let s = 0; s <= steps; s++) {
        const cx = x0 + ((x1 - x0) * s) / steps;
        const cy = y0 + ((y1 - y0) * s) / steps;
        if (r === 0) layer.set(Math.round(cx), Math.round(cy), line);
        else
          for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
            for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
              if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) layer.set(x, y, fill);
      }
    }
  const out = new Canvas(canvas.w, canvas.h);
  for (let y = 0; y < canvas.h; y++)
    for (let x = 0; x < canvas.w; x++) {
      if (layer.opaque(x, y)) continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const c = layer.get(x + dx, y + dy);
        return c[3] > 0 && toHex(c) === fill;
      });
      if (near) out.set(x, y, line);
    }
  canvas.blit(out, 0, 0);
  canvas.blit(layer, 0, 0);
  return layer;
}

export function snowOnTop(canvas, seed, chance) {
  const r = rng(seed);
  const tops = [];
  for (let y = 1; y < canvas.h - 8; y++)
    for (let x = 0; x < canvas.w; x++)
      if (canvas.opaque(x, y) && !canvas.opaque(x, y - 1) && toHex(canvas.get(x, y)) !== P.groundShadow) tops.push([x, y]);
  for (const [x, y] of tops) if (r() < chance) canvas.set(x, y - 1, P.snow);
}

export const BARE_STROKES = [
  { pts: [[32, 58], [32, 44], [31, 36]], r: 3 },
  { pts: [[31, 38], [22, 28], [15, 16]], r: 1.4 },
  { pts: [[32, 36], [31, 22], [32, 9]], r: 1.4 },
  { pts: [[33, 40], [42, 30], [50, 17]], r: 1.4 },
  { pts: [[25, 31], [15, 29], [9, 24]], r: 0 },
  { pts: [[31, 24], [24, 14], [22, 7]], r: 0 },
  { pts: [[31, 21], [38, 13], [41, 6]], r: 0 },
  { pts: [[40, 33], [50, 33], [56, 27]], r: 0 },
  { pts: [[18, 21], [12, 12]], r: 0 },
  { pts: [[46, 24], [53, 22]], r: 0 },
];
export function bareTree({ snow = false, buds = false } = {}) {
  const c = new Canvas(64, 64);
  ellipse(c, 32, 57.5, 15, 4, snow ? WINTER[5] : THAW[5]);
  branches(c, BARE_STROKES, P.woodShade, P.woodLine);
  if (snow) snowOnTop(c, 41, 0.45);
  if (buds) {
    const r = rng(43);
    for (let y = 4; y < 40; y++)
      for (let x = 4; x < 60; x++)
        if (toHex(c.get(x, y)) === P.woodLine && !c.opaque(x, y - 1) && r() < 0.35) {
          c.set(x, y - 1, P.leafLight);
          c.set(x + 1, y - 1, P.leafHi);
        }
  }
  return c;
}

// The couple's tree: a plum (매화), the first tree to flower at the end of
// winter. Angular dark branches, blossoms sit on the wood before any leaf.
export const PLUM_STROKES = [
  { pts: [[48, 90], [45, 78], [50, 66], [48, 58]], r: 3.6 },
  { pts: [[48, 60], [39, 50], [41, 40], [30, 31], [25, 19]], r: 1.6 },
  { pts: [[49, 60], [60, 51], [57, 41], [69, 33], [74, 21]], r: 1.6 },
  { pts: [[48, 60], [48, 47], [54, 36], [50, 24], [52, 11]], r: 1.6 },
  { pts: [[41, 41], [31, 45], [19, 40], [13, 30]], r: 1.2 },
  { pts: [[57, 42], [68, 47], [80, 42], [84, 31]], r: 1.2 },
  { pts: [[30, 31], [20, 26], [16, 17]], r: 0 },
  { pts: [[25, 19], [28, 9]], r: 0 },
  { pts: [[25, 19], [18, 12]], r: 0 },
  { pts: [[52, 11], [46, 5]], r: 0 },
  { pts: [[52, 11], [58, 4]], r: 0 },
  { pts: [[50, 24], [42, 18]], r: 0 },
  { pts: [[54, 36], [62, 30], [64, 22]], r: 0 },
  { pts: [[74, 21], [80, 13]], r: 0 },
  { pts: [[74, 21], [70, 12]], r: 0 },
  { pts: [[69, 33], [79, 30]], r: 0 },
  { pts: [[13, 30], [8, 24]], r: 0 },
  { pts: [[19, 40], [10, 40]], r: 0 },
  { pts: [[84, 31], [90, 26]], r: 0 },
  { pts: [[80, 42], [88, 44]], r: 0 },
];
export const BLOSSOM = `
.pPp.
pPhPp
PhcPP
pPPPp
.pPp.
`;
export const BLOSSOM_SMALL = `
.p.
pcp
.p.
`;
export function plumTree(state) {
  const c = new Canvas(96, 96);
  ellipse(c, 48, 90, 20, 4.5, state === "bare" ? WINTER[5] : state === "bud" ? THAW[5] : P.groundShadow);
  branches(c, PLUM_STROKES, P.plumBark, P.woodLine);
  if (state === "bare") snowOnTop(c, 51, 0.5);
  // candidate spots: outline pixels in the crown
  const spots = [];
  for (let y = 2; y < 62; y++) for (let x = 2; x < 94; x++) if (toHex(c.get(x, y)) === P.woodLine) spots.push([x, y]);
  const r = rng(61);
  const pick = (n) => {
    const out = [];
    const taken = [];
    let guard = 0;
    while (out.length < n && guard++ < 4000) {
      const s = spots[Math.floor(r() * spots.length)];
      if (taken.some(([x, y]) => Math.abs(x - s[0]) < 4 && Math.abs(y - s[1]) < 4)) continue;
      taken.push(s);
      out.push(s);
    }
    return out;
  };
  const keys = { p: P.petalLight, P: P.paper, h: P.paper, c: P.petalShade };
  const budKeys = { p: P.petalShade, c: P.petalLine };
  if (state === "bud") for (const [x, y] of pick(30)) stamp(c, BLOSSOM_SMALL, budKeys, x - 1, y - 1);
  if (state === "half") {
    const s = pick(44);
    s.slice(0, 18).forEach(([x, y]) => stamp(c, BLOSSOM, keys, x - 2, y - 2));
    s.slice(18).forEach(([x, y]) => stamp(c, BLOSSOM_SMALL, budKeys, x - 1, y - 1));
  }
  if (state === "full") {
    const s = pick(60);
    s.slice(0, 46).forEach(([x, y]) => stamp(c, BLOSSOM, keys, x - 2, y - 2));
    s.slice(46).forEach(([x, y]) => stamp(c, BLOSSOM_SMALL, { p: P.petalLight, c: P.petalShade }, x - 1, y - 1));
    // a few petals in the air below the crown
    const f = rng(67);
    for (let i = 0; i < 14; i++) {
      const x = 10 + Math.floor(f() * 76);
      const y = 50 + Math.floor(f() * 34);
      if (!c.opaque(x, y)) c.set(x, y, f() < 0.5 ? P.petalLight : P.paper);
    }
  }
  return c;
}

// Guest flower: one stem on a small stake with a bow in the guest's ribbon
// colour. The stake is the cue (shape, not colour) that tells a guest's
// flower from the decorative clumps of GAR-003.
export const TULIP = `
.L.L.L.
LpLpLpL
LpppppL
LphpppL
.LpppL.
..LLL..
`;
export const BOW = `
LL...LL
LRL.LRL
.LRLRL.
..LRL..
.LR.RL.
.L...L.
`;
export const KINDS = [
  { p: P.petal, h: P.petalLight, L: P.petalLine },
  { p: P.butter, h: P.butterLight, L: P.butterLine },
  { p: P.paper, h: P.paper, L: P.ivoryLine },
];
export const RIBBONS = [
  { R: "#DDAFAF", L: "#8A5A61" },
  { R: "#E8D49B", L: "#7A5E2C" },
  { R: "#DFE9EE", L: "#3F6378" },
  { R: "#FFFCF6", L: "#594F48" },
];
export function guestFlower(kind, ribbon, { mine = false } = {}) {
  const c = new Canvas(TILE, TILE);
  if (mine) {
    // dashed paper ring on the ground: the own-flower marker (shape cue)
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
  stamp(c, BOW, RIBBONS[ribbon], 19, 13);
  // stem and leaf
  c.rect(11, 15, 11, 27, P.leafLine);
  c.rect(12, 16, 12, 26, P.leafDark);
  stamp(c, `
  .LL.
  LllL
  .LL.
  `, { L: P.leafLine, l: P.leafLight }, 13, 20);
  stamp(c, TULIP, KINDS[kind], 8, 9);
  return c;
}

