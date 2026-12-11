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
// Production files (CHR-001 to CHR-006 approved 2026-12-11 by the project owners):
//   assets/pixel/characters/base/body-skin-{1..4}.png                 CHR-001   4 sheets
//   assets/pixel/characters/hair/{style}-{color}-{front|back}.png     CHR-002  32 sheets
//   assets/pixel/characters/faces/face-01.png                         CHR-003   1 sheet
//   assets/pixel/characters/outfits/{outfit}-{color}.png              CHR-004  16 sheets
//   assets/pixel/characters/animations/avatar-animations.json         CHR-005   metadata
//   assets/pixel/characters/accessories/{glasses,scarf,corsage}.png   CHR-006   3 sheets
// Registered as draft (O-7: ID created 2026-12-11, art not yet approved):
//   assets/pixel/characters/shadows/avatar-shadow-{grass,path}.png    CHR-007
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

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { Canvas, ROOT, TILE, arch, grassTiles, pathTiles, recolor, rng, save } from "./lib/garden-concept.mjs";

const FW = 32;
const FH = 48;
const DIRS = ["front", "back", "right"];
const ANKLE = 44; // last leg row; shoes on rows 45-46; outline on 47 (the foot anchor row)

// ---------------------------------------------------------------------------
// Frames and the body-bob table (CHR-005)
// lift: how far each foot is off the ground. Front/back: [viewer-left, viewer-right].
// Side: far leg then near leg, each { dx, lift }. swing: arm length (front) or hand offset (side).
// ---------------------------------------------------------------------------
const FRAMES = [
  { name: "idle0", bob: 0, lift: [0, 0], side: [{ dx: -1, lift: 0 }, { dx: 1, lift: 0 }], swing: 0 },
  { name: "idle1", bob: 1, lift: [0, 0], side: [{ dx: -1, lift: 0 }, { dx: 1, lift: 0 }], swing: 0 },
  { name: "walk0", bob: 0, lift: [0, 1], side: [{ dx: -2, lift: 1 }, { dx: 2, lift: 0 }], swing: 1 },
  { name: "walk1", bob: -1, lift: [0, 2], side: [{ dx: 1, lift: 2 }, { dx: -1, lift: 0 }], swing: 0 },
  { name: "walk2", bob: 0, lift: [1, 0], side: [{ dx: 2, lift: 0 }, { dx: -2, lift: 1 }], swing: -1 },
  { name: "walk3", bob: -1, lift: [2, 0], side: [{ dx: -1, lift: 0 }, { dx: 1, lift: 2 }], swing: 0 },
];

// O-8: two head proportions compared at the Batch 02 review. A (the §6 spec,
// about 2.5 heads) was chosen on 2026-12-11 and is written to assets/; B (about
// 2.2 heads, bigger face) stays in the review folder as the record.
const PROPORTIONS = {
  A: { id: "A", headW: 16, headH: 14, headTop: 6, torsoTop: 21, waist: 31, eyeDX: 3.5 },
  B: { id: "B", headW: 20, headH: 17, headTop: 5, torsoTop: 23, waist: 31, eyeDX: 4.5 },
};
// O-8: two frame-timing options (ms). A (the §6 spec) was chosen on 2026-12-11.
const TIMINGS = {
  A: { idle: 500, walk: 150 },
  B: { idle: 400, walk: 120 },
};

// ---------------------------------------------------------------------------
// Palette. Ramps are [highlight, base, shade, outline]. Outfit ramps carry a
// fifth, deeper step for the darker trousers of the suit.
// ---------------------------------------------------------------------------
const SKIN = {
  "skin-1": ["#FBE3D0", "#F2CDB0", "#DDAE8E", "#8A5F4A"],
  "skin-2": ["#F0CBA6", "#DDAE85", "#C28E66", "#76503A"],
  "skin-3": ["#C99872", "#AE7C56", "#8C5F41", "#563826"],
  "skin-4": ["#946A4E", "#77523C", "#5B3D2C", "#33221A"],
};
const HAIR = {
  black: ["#5B5560", "#3D3942", "#2C2931", "#1B191E"],
  "dark-brown": ["#8C6449", "#6B4A35", "#523726", "#2E1F16"],
  "light-brown": ["#CDA273", "#AC7F55", "#8A6241", "#4F3826"],
  silver: ["#F1EFEA", "#D3CFC8", "#ACA79F", "#6B6761"],
};
// DESIGN.md colours: forest #526B50, rose #DDAFAF, butter #E8D49B; charcoal is new.
// Rose and butter keep the Batch 01 dark outlines (#8A5A61, #8F7038) so they
// stay visible on sage (DESIGN.md "Color over the garden").
const OUTFIT = {
  forest: ["#7A9672", "#526B50", "#3E5440", "#283829", "#1C281D"],
  rose: ["#F2D5D1", "#DDAFAF", "#C48C91", "#8A5A61", "#6A424A"],
  butter: ["#F4E6BC", "#E8D49B", "#CFB46E", "#8F7038", "#6B522A"],
  charcoal: ["#7D7873", "#5E5A56", "#4A4643", "#2E2B29", "#1F1D1C"],
};
const PAPER = ["#FFFCF6", "#F5F0E6", "#E2DACB", "#857A6C"]; // shirt, jeogori, blouse
const TEE = ["#F1EBDF", "#E2DACB", "#CFC4B2", "#857A6C"]; // plain base garment under every outfit
const SLACKS = ["#8E8475", "#6E655B", "#585048", "#36302B"];
const SHOES = ["#8A6A54", "#6B4F3E", "#4E3A2E", "#2B211B"];
const SCARF = ["#C98A84", "#A8636A", "#8A4E57", "#55303A"];
const LEAF = ["#91A97E", "#6F8A62", "#5A7552", "#3E5440"];
const EYE = "#2E2622";
const MOUTH = "#A45E5A";
const GLASSES = "#3E3530";
const BUTTER_CENTER = "#E8D49B";
const SHADOW = { grass: "#8C9F7E", path: "#D2BF98" }; // DESIGN.md Shadows (F10)

const KEY = { skin: SKIN["skin-1"], hair: HAIR["dark-brown"], outfit: OUTFIT.forest };
const trouserRamp = (r) => [r[1], r[2], r[3], r[4]];

function rampMap(from, to) {
  const m = new Map();
  from.forEach((c, i) => m.set(c.toUpperCase(), to[i].toUpperCase()));
  return m;
}

// ---------------------------------------------------------------------------
// Masks: sets of frame-local pixels (may stray outside the frame; clipped on paint)
// ---------------------------------------------------------------------------
class M {
  constructor() {
    this.s = new Set();
  }
  static k(x, y) {
    return (y + 64) * 256 + (x + 64);
  }
  add(x, y) {
    this.s.add(M.k(x, y));
    return this;
  }
  del(x, y) {
    this.s.delete(M.k(x, y));
    return this;
  }
  has(x, y) {
    return this.s.has(M.k(x, y));
  }
  *[Symbol.iterator]() {
    for (const k of this.s) yield [(k % 256) - 64, Math.floor(k / 256) - 64];
  }
  rect(x0, y0, x1, y1) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.add(x, y);
    return this;
  }
  or(...ms) {
    for (const m of ms) for (const k of m.s) this.s.add(k);
    return this;
  }
  minus(m) {
    for (const k of m.s) this.s.delete(k);
    return this;
  }
  filter(pred) {
    const out = new M();
    for (const [x, y] of this) if (pred(x, y)) out.add(x, y);
    return out;
  }
  clone() {
    const out = new M();
    for (const k of this.s) out.s.add(k);
    return out;
  }
  dilate(n = 1) {
    let cur = this.clone();
    for (let i = 0; i < n; i++) {
      const next = cur.clone();
      for (const [x, y] of cur) for (const [dx, dy] of N4) next.add(x + dx, y + dy);
      cur = next;
    }
    return cur;
  }
  border() {
    const out = new M();
    for (const [x, y] of this) for (const [dx, dy] of N4) if (!this.has(x + dx, y + dy)) out.add(x + dx, y + dy);
    return out;
  }
  get size() {
    return this.s.size;
  }
}
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function superellipse(x0, y0, w, h, n) {
  const m = new M();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = ((x + 0.5) / w) * 2 - 1;
      const v = ((y + 0.5) / h) * 2 - 1;
      if (Math.abs(u) ** n + Math.abs(v) ** n <= 1) m.add(x0 + x, y0 + y);
    }
  return m;
}
function disc(cx, cy, r) {
  const m = new M();
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) m.add(x, y);
  return m;
}

// Paint one part into a frame: 1px outline ring outside the mask, then the
// fill, lit from the top-left (shade on right and bottom edges).
function paint(c, ox, oy, mask, ramp, { ring = true, ringIf = null, hi = true, shade = true } = {}) {
  const [H, B, S, L] = ramp;
  const put = (x, y, col) => {
    if (x >= 0 && y >= 0 && x < FW && y < FH) c.set(ox + x, oy + y, col);
  };
  if (ring) for (const [x, y] of mask.border()) if (!ringIf || ringIf(x, y)) put(x, y, L);
  for (const [x, y] of mask) {
    let col = B;
    if (shade && (!mask.has(x + 1, y) || !mask.has(x, y + 1))) col = S;
    else if (hi && !mask.has(x, y - 1) && !mask.has(x - 1, y)) col = H;
    put(x, y, col);
  }
}
function dot(c, ox, oy, x, y, col) {
  if (x >= 0 && y >= 0 && x < FW && y < FH) c.set(ox + x, oy + y, col);
}

// ---------------------------------------------------------------------------
// Figure geometry: one shared body plan per proportion, direction and frame.
// Every layer derives its shapes from this, so layers line up without gaps.
// ---------------------------------------------------------------------------
function figure(P, dir, f) {
  const side = dir === "right";
  const b = f.bob;
  const g = { P, dir, side, f };
  g.hx0 = 16 - P.headW / 2;
  g.hx1 = 15 + P.headW / 2;
  g.hy0 = P.headTop + b;
  g.hy1 = P.headTop + P.headH - 1 + b;
  g.hx = (u) => g.hx0 + Math.round(u * (P.headW - 1));
  g.hy = (v) => g.hy0 + Math.round(v * (P.headH - 1));
  g.head = superellipse(g.hx0, g.hy0, P.headW, P.headH, 2.6);
  g.tTop = P.torsoTop + b;
  g.waist = P.waist + b;
  [g.tx0, g.tx1] = side ? [12, 19] : [11, 20];
  g.torso = new M().rect(g.tx0, g.tTop, g.tx1, g.waist);
  g.hip = new M().rect(g.tx0, g.waist + 1, g.tx1, g.waist + 2);

  // legs + shoes, drawn in list order (far leg first in the side view)
  g.legs = [];
  if (!side) {
    [[12, 14], [17, 19]].forEach(([x0, x1], i) => {
      const lift = f.lift[i];
      const leg = new M().rect(x0, g.waist + 1, x1, ANKLE - lift);
      const shoe = new M().rect(i === 0 ? x0 - 1 : x0, ANKLE + 1 - lift, i === 0 ? x1 : x1 + 1, ANKLE + 2 - lift);
      g.legs.push({ leg, shoe, lift });
    });
  } else {
    for (const { dx, lift } of f.side) {
      const leg = new M().rect(14 + dx, g.waist + 1, 16 + dx, ANKLE - lift);
      const shoe = new M().rect(14 + dx, ANKLE + 1 - lift, 17 + dx, ANKLE + 2 - lift);
      g.legs.push({ leg, shoe, lift, dx });
    }
  }

  // arms: { arm, hand, sleeve (arm minus hand), upper (top 3 rows) }
  g.arms = [];
  const armTop = g.tTop + 1;
  if (!side) {
    [[8, 9, -f.swing], [22, 23, f.swing]].forEach(([x0, x1, d]) => {
      const bottom = g.waist + 1 + d;
      const arm = new M().rect(x0, armTop, x1, bottom);
      g.arms.push(armParts(arm, armTop, bottom, x0 < 16 ? -1 : 1));
    });
  } else {
    const d = -f.swing;
    const bottom = g.waist + 1;
    const arm = new M().rect(14, armTop, 16, armTop + 3).rect(14 + d, armTop + 4, 16 + d, bottom);
    g.arms.push(armParts(arm, armTop, bottom, 0));
  }
  return g;
}
function armParts(arm, top, bottom, out) {
  const hand = arm.filter((x, y) => y >= bottom - 1);
  const sleeve = arm.clone().minus(hand);
  const upper = arm.filter((x, y) => y <= top + 2);
  return { arm, hand, sleeve, upper, top, bottom, out };
}

// ---------------------------------------------------------------------------
// Layers. Each draw function paints one frame at (ox, oy).
// ---------------------------------------------------------------------------
function drawBody(c, ox, oy, g) {
  for (const { leg, shoe } of g.legs) {
    paint(c, ox, oy, leg, KEY.skin);
    paint(c, ox, oy, shoe, SHOES);
  }
  const under = g.torso.clone().or(g.hip);
  for (const { leg } of g.legs) under.or(leg.filter((x, y) => y <= g.waist + 3));
  paint(c, ox, oy, under, TEE);
  for (const a of g.arms) paint(c, ox, oy, a.arm, KEY.skin);
  paint(c, ox, oy, g.head, KEY.skin);
}

function eyes(g) {
  const P = g.P;
  const ey = g.hy(0.55);
  if (g.dir === "front") return { ey, xs: [Math.round(15.5 - P.eyeDX), Math.round(15.5 + P.eyeDX)] };
  if (g.dir === "right") return { ey, xs: [g.hx1 - 3] };
  return { ey, xs: [] };
}
function drawFace(c, ox, oy, g) {
  const { ey, xs } = eyes(g);
  for (const x of xs) {
    dot(c, ox, oy, x, ey, EYE);
    dot(c, ox, oy, x, ey + 1, EYE);
  }
  if (g.dir === "front") {
    dot(c, ox, oy, 15, ey + 3, MOUTH);
    dot(c, ox, oy, 16, ey + 3, MOUTH);
  } else if (g.dir === "right") {
    dot(c, ox, oy, g.hx1 - 1, ey + 3, MOUTH);
  }
}

// Hair: { front, back } masks per style. "front" sits on top of everything,
// "back" sits behind the body (long hair behind the shoulders, the bun).
const HAIR_STYLES = ["short", "wave-bob", "long", "bun"];
function hairMasks(style, g) {
  const { hx, hy, hx0, hx1, hy1 } = g;
  const D1 = g.head.dilate(1);
  const D2 = g.head.dilate(2);
  const front = new M();
  const back = new M();
  const extras = []; // separately outlined pieces painted on top (bun knot)
  const wave = (x) => ((x >> 1) & 1); // 0/1 every two columns

  if (g.dir === "front") {
    if (style === "short") {
      front.or(D1.filter((x, y) => y <= hy(0.3)));
      front.or(D1.filter((x, y) => (x <= hx(0.1) || x >= hx(0.9)) && y <= hy(0.5)));
      front.or(D1.filter((x, y) => y === hy(0.3) + 1 && x >= hx(0.5) && x <= hx(0.8)));
      front.del(hx(0.3), hy(0.3));
    } else if (style === "wave-bob") {
      front.or(D2.filter((x, y) => y <= hy(0.26)));
      front.or(D1.filter((x, y) => y === hy(0.26) + 1 && x >= hx(0.45)));
      for (const sx of [hx0 - 2, hx1 - 1])
        for (let x = sx; x <= sx + 3; x++) for (let y = hy(0.15); y <= hy1 + 1 + wave(x); y++) front.add(x, y);
      back.rect(hx0, hy(0.6), hx1, hy1 + 2);
    } else if (style === "long") {
      front.or(D1.filter((x, y) => y <= hy(0.26)));
      front.del(15, hy(0.26)).del(16, hy(0.26));
      for (const sx of [hx0 - 1, hx1 - 1])
        for (let x = sx; x <= sx + 2; x++) for (let y = hy(0.2); y <= g.tTop + 5 - (x === sx + 1 ? 0 : 1); y++) front.add(x, y);
      back.rect(hx0 - 2, hy(0.45), hx1 + 2, g.waist - 2);
    } else if (style === "bun") {
      front.or(D1.filter((x, y) => y <= hy(0.2)));
      front.or(D1.filter((x, y) => y === hy(0.2) + 1 && x <= hx(0.45)));
      front.or(D1.filter((x, y) => (x <= hx(0.06) || x >= hx(0.94)) && y <= hy(0.42)));
      back.or(disc(16, hy0Bun(g), bunR(g)));
    }
  } else if (g.dir === "back") {
    if (style === "short") {
      front.or(D1.filter((x, y) => y <= hy(0.8) - (x % 3 === 0 ? 1 : 0)));
    } else if (style === "wave-bob") {
      front.or(D2.filter((x, y) => y <= hy1 + 1 + wave(x)));
      for (const sx of [hx0 - 2, hx1 - 1]) for (let x = sx; x <= sx + 3; x++) for (let y = hy(0.5); y <= hy1 + 1 + wave(x); y++) front.add(x, y);
    } else if (style === "long") {
      front.or(D1.filter(() => true));
      front.rect(hx0, hy(0.5), hx1, g.waist - 2);
      front.add(hx0 + 1, g.waist - 1).add(hx1 - 1, g.waist - 1);
      for (let x = hx0 + 2; x <= hx1 - 2; x++) front.add(x, g.waist - 1);
    } else if (style === "bun") {
      front.or(D1.filter((x, y) => y <= hy(0.82)));
      extras.push(disc(16, hy(0.12), bunR(g)));
    }
  } else {
    // right-facing: the face is on the right, the back of the head on the left
    if (style === "short") {
      front.or(D1.filter((x, y) => y <= hy(0.28) || (x <= hx(0.5) && y <= hy(0.78))));
      front.or(D1.filter((x, y) => x <= hx(0.62) && y <= hy(0.5)));
    } else if (style === "wave-bob") {
      front.or(D2.filter((x, y) => y <= hy(0.26) || (x <= hx(0.55) && y <= hy1 + 1 + wave(x))));
      front.or(D1.filter((x, y) => x <= hx(0.68) && y <= hy(0.6)));
    } else if (style === "long") {
      front.or(D1.filter((x, y) => y <= hy(0.26) || (x <= hx(0.55) && y <= hy1)));
      front.or(D1.filter((x, y) => x <= hx(0.65) && y <= hy(0.55)));
      front.rect(hx0 - 1, hy(0.5), hx(0.4), g.waist - 2);
      front.rect(hx0, g.waist - 1, hx(0.4) - 1, g.waist - 1);
    } else if (style === "bun") {
      front.or(D1.filter((x, y) => y <= hy(0.22) || (x <= hx(0.5) && y <= hy(0.7))));
      extras.push(disc(hx(0.06), hy(0.15), bunR(g)));
    }
  }
  return { front, back, extras };
}
const bunR = (g) => (g.P.headW >= 20 ? 4.2 : 3.6);
const hy0Bun = (g) => g.hy0 - 1;

function drawHair(c, ox, oy, g, style, which) {
  const { front, back, extras } = hairMasks(style, g);
  const ramp = KEY.hair;
  if (which === "back") {
    paint(c, ox, oy, back, ramp);
    return;
  }
  paint(c, ox, oy, front, ramp);
  for (const e of extras) paint(c, ox, oy, e, ramp);
  // shine: a short highlight arc on the crown, lit from the top-left
  const shineY = g.hy(0.1);
  for (let x = g.hx(0.18); x <= g.hx(0.42); x++) if (front.has(x, shineY) && front.has(x, shineY + 1)) dot(c, ox, oy, x, shineY, ramp[0]);
  // strands: short vertical shade streaks low on wide hair masses (back views, long sheets)
  for (const [x, y] of front)
    if (
      y > g.hy(0.45) &&
      (x - g.hx0) % 4 === 2 &&
      (y + x) % 6 !== 0 &&
      front.has(x, y + 1) &&
      front.has(x, y + 2) &&
      front.has(x + 1, y) &&
      front.has(x - 1, y) &&
      front.has(x, y - 1)
    )
      dot(c, ox, oy, x, y, ramp[2]);
}

// Outfits. Outlines are not drawn above the torso top, so the chin keeps its skin outline.
const OUTFITS = ["suit", "dress", "knit", "hanbok"];
function drawOutfit(c, ox, oy, g, outfit) {
  const R = KEY.outfit;
  const below = (x, y) => y >= g.tTop;
  const opt = { ringIf: below };
  const front = g.dir === "front";
  const side = g.side;

  if (outfit === "suit") {
    const trousers = g.hip.clone();
    for (const { leg } of g.legs) trousers.or(leg);
    for (const { leg } of g.legs) paint(c, ox, oy, leg, trouserRamp(R), opt);
    const jacket = g.torso.clone().or(g.hip.filter((x, y) => y <= g.waist + 1));
    paint(c, ox, oy, jacket, R, opt);
    if (front) {
      for (let r = 0; r <= 2; r++) for (let x = 13 + r; x <= 18 - r; x++) dot(c, ox, oy, x, g.tTop + r, x === 13 + r || x === 18 - r ? PAPER[2] : PAPER[0]);
      for (let y = g.tTop + 3; y <= g.waist + 1; y++) dot(c, ox, oy, 16, y, R[2]);
      dot(c, ox, oy, 15, g.tTop + 5, R[3]);
      dot(c, ox, oy, 15, g.tTop + 8, R[3]);
    } else if (side) {
      dot(c, ox, oy, 19, g.tTop, PAPER[0]);
      dot(c, ox, oy, 18, g.tTop, PAPER[2]);
      dot(c, ox, oy, 19, g.tTop + 1, PAPER[2]);
    } else {
      for (let y = g.waist - 1; y <= g.waist + 1; y++) dot(c, ox, oy, 16, y, R[2]);
      for (let x = g.tx0; x <= g.tx1; x++) dot(c, ox, oy, x, g.tTop, R[2]);
    }
    for (const a of g.arms) paint(c, ox, oy, a.sleeve, R, opt);
  } else if (outfit === "dress") {
    const hem = g.waist + 7;
    const skirt = new M();
    for (let y = g.waist - 1; y <= hem; y++) {
      const e = Math.floor((y - g.waist + 2) / 2);
      skirt.rect(g.tx0 - e, y, g.tx1 + e, y);
    }
    paint(c, ox, oy, skirt, R, opt);
    const bodice = g.torso.filter((x, y) => y <= g.waist - 2);
    paint(c, ox, oy, bodice, R, opt);
    for (let x = g.tx0; x <= g.tx1; x++) dot(c, ox, oy, x, g.waist - 1, R[2]);
    if (front) {
      for (const x of [13, 14, 17, 18]) dot(c, ox, oy, x, g.tTop, PAPER[0]);
      dot(c, ox, oy, 14, g.tTop + 1, PAPER[2]);
      dot(c, ox, oy, 17, g.tTop + 1, PAPER[2]);
    } else if (side) {
      dot(c, ox, oy, 18, g.tTop, PAPER[0]);
      dot(c, ox, oy, 19, g.tTop, PAPER[2]);
    }
    for (const a of g.arms) paint(c, ox, oy, a.upper, R, opt);
  } else if (outfit === "knit") {
    for (const { leg } of g.legs) paint(c, ox, oy, leg, SLACKS, opt);
    paint(c, ox, oy, g.hip.clone(), SLACKS, opt);
    const sweater = g.torso.clone().or(g.hip.filter((x, y) => y <= g.waist + 2));
    paint(c, ox, oy, sweater, R, opt);
    for (let x = g.tx0; x <= g.tx1; x++) if (x % 2 === 0) dot(c, ox, oy, x, g.waist + 2, R[2]);
    if (!side)
      for (const cx of [13, 18]) for (let y = g.tTop + 2; y <= g.waist; y += 2) dot(c, ox, oy, cx, y, R[2]);
    if (front) for (let x = 14; x <= 17; x++) dot(c, ox, oy, x, g.tTop, R[2]);
    for (const a of g.arms) {
      paint(c, ox, oy, a.sleeve, R, opt);
      for (const [x, y] of a.sleeve) if (y === a.bottom - 2 && x % 2 === 0) dot(c, ox, oy, x, y, R[2]);
    }
  } else if (outfit === "hanbok") {
    drawLongSkirtOutfit(c, ox, oy, g, "hanbok");
  } else if (outfit === "blouse") {
    drawLongSkirtOutfit(c, ox, oy, g, "blouse");
  }
}

// O-2 pair: both share the long-skirt silhouette, so swapping one for the
// other costs no new animation. Hanbok was chosen on 2026-12-11; the blouse
// stays in the review folder as the record. Hanbok: white jeogori with coloured cuffs,
// collar band and goreum over a full chima. Blouse: puff sleeves, a slimmer skirt.
function drawLongSkirtOutfit(c, ox, oy, g, kind) {
  const R = KEY.outfit;
  const opt = { ringIf: (x, y) => y >= g.tTop };
  const hanbok = kind === "hanbok";
  const tLen = g.waist - g.tTop;
  const cTop = hanbok ? g.tTop + Math.round(tLen * 0.5) : g.waist - 1;
  const maxE = hanbok ? 5 : 3;
  const skirt = new M();
  for (let y = cTop; y <= ANKLE; y++) {
    const k = y - cTop;
    const e = Math.min(maxE, hanbok ? Math.floor((k + 1) / 2) : Math.floor(k / 3));
    const eBack = g.side ? Math.max(0, e - 2) : e;
    skirt.rect(g.tx0 - eBack, y, g.tx1 + e, y);
  }
  // hem sways with the walk
  const sway = g.side ? g.f.swing : 0;
  if (sway) {
    const hemRows = skirt.filter((x, y) => y >= ANKLE - 1);
    skirt.minus(hemRows);
    for (const [x, y] of hemRows) skirt.add(x - sway, y);
  }
  paint(c, ox, oy, skirt, R, opt);
  // pleats on the chima
  if (hanbok && !g.side)
    for (const [x, y] of skirt) if (y > cTop + 2 && (x - 1) % 3 === 0 && skirt.has(x + 1, y) && skirt.has(x, y + 1)) dot(c, ox, oy, x, y, R[2]);

  const top = g.torso.filter((x, y) => y <= (hanbok ? cTop : g.waist - 2));
  paint(c, ox, oy, top, PAPER, opt);
  if (!hanbok) for (let x = g.tx0; x <= g.tx1; x++) dot(c, ox, oy, x, g.waist - 1, R[2]); // belt

  for (const a of g.arms) {
    if (hanbok) {
      // baerae: the sleeve widens toward the cuff; kkeutdong: coloured cuff
      const sl = a.sleeve.clone();
      for (const [x, y] of a.sleeve) if (y >= a.bottom - 4 && a.out !== 0) sl.add(x + a.out, y);
      if (a.out === 0) for (const [x, y] of a.sleeve) if (y >= a.bottom - 4) sl.add(x - 1, y);
      paint(c, ox, oy, sl, PAPER, opt);
      for (const [x, y] of sl) if (y >= a.bottom - 3) dot(c, ox, oy, x, y, y === a.bottom - 2 ? R[2] : R[1]);
    } else {
      const puff = a.upper.clone().or(a.sleeve.filter((x, y) => y <= a.top + 4));
      if (a.out !== 0) for (const [x, y] of puff.clone()) if (y >= a.top + 1 && y <= a.top + 3) puff.add(x + a.out, y);
      paint(c, ox, oy, puff, PAPER, opt);
    }
  }

  if (hanbok) {
    if (g.dir === "front") {
      // git (collar band) crossing right over left, and the goreum bow
      for (let r = 0; r <= 3; r++) {
        dot(c, ox, oy, 12 + r, g.tTop + r, R[2]);
        dot(c, ox, oy, 13 + r, g.tTop + r, R[1]);
      }
      dot(c, ox, oy, 19, g.tTop, R[2]);
      dot(c, ox, oy, 18, g.tTop, R[1]);
      const goreum = new M().rect(16, g.tTop + 4, 17, g.tTop + 4).rect(17, g.tTop + 5, 17, g.tTop + 8).rect(18, g.tTop + 5, 18, g.tTop + 7);
      paint(c, ox, oy, goreum, R, { ringIf: (x, y) => y >= g.tTop + 4 && !goreum.has(x, y), hi: false });
    } else if (g.dir === "back") {
      for (let x = 13; x <= 18; x++) dot(c, ox, oy, x, g.tTop, R[1]);
    } else {
      for (let r = 0; r <= 2; r++) dot(c, ox, oy, 18 + (r > 1 ? 1 : 0), g.tTop + r, R[1]);
      const goreum = new M().rect(19, g.tTop + 4, 19, g.tTop + 7).rect(20, g.tTop + 4, 20, g.tTop + 5);
      paint(c, ox, oy, goreum, R, { hi: false });
    }
  } else if (g.dir === "front") {
    // small bow at the collar in the outfit colour
    const bow = new M().rect(14, g.tTop, 17, g.tTop).rect(15, g.tTop + 1, 16, g.tTop + 1);
    paint(c, ox, oy, bow, R, { ring: false, hi: false });
    dot(c, ox, oy, 15, g.tTop, R[3]);
    dot(c, ox, oy, 16, g.tTop, R[3]);
  }
}

// Accessories (CHR-006 proposed). Scarf and corsage share the neck layer.
const ACCESSORIES = ["glasses", "scarf", "corsage"];
function drawAccessory(c, ox, oy, g, acc) {
  if (acc === "glasses") {
    const { ey, xs } = eyes(g);
    if (!xs.length) return;
    const lenses = g.dir === "front" ? xs.map((x, i) => (i === 0 ? x : x - 1)) : [xs[0] - 1];
    for (const lx of lenses) {
      const ringM = new M().rect(lx - 1, ey - 1, lx + 2, ey + 2);
      ringM.minus(new M().rect(lx, ey, lx + 1, ey + 1));
      for (const [x, y] of [[lx - 1, ey - 1], [lx + 2, ey - 1], [lx - 1, ey + 2], [lx + 2, ey + 2]]) ringM.del(x, y);
      for (const [x, y] of ringM) dot(c, ox, oy, x, y, GLASSES);
      dot(c, ox, oy, lx + 1, ey, PAPER[0]); // glint, top right of each lens
    }
    if (g.dir === "front") {
      for (let x = lenses[0] + 3; x <= lenses[1] - 2; x++) dot(c, ox, oy, x, ey, GLASSES);
    } else {
      for (let x = g.hx(0.48); x <= lenses[0] - 2; x++) dot(c, ox, oy, x, ey, GLASSES);
    }
  } else if (acc === "scarf") {
    const opt = { ringIf: (x, y) => y >= g.tTop };
    const band = new M().rect(g.tx0 - 1, g.tTop, g.tx1 + 1, g.tTop + 1);
    paint(c, ox, oy, band, SCARF, opt);
    for (let x = g.tx0 - 1; x <= g.tx1 + 1; x++) if (x % 3 === 0) dot(c, ox, oy, x, g.tTop + 1, SCARF[2]);
    let tail = null;
    if (g.dir === "front") tail = new M().rect(12, g.tTop + 2, 14, g.tTop + 7);
    else if (g.side) tail = new M().rect(18, g.tTop + 2, 19, g.tTop + 6);
    if (tail) {
      paint(c, ox, oy, tail, SCARF, opt);
      const ys = [...tail].map(([, y]) => y);
      const end = Math.max(...ys);
      for (const [x, y] of tail) {
        if (y === end - 2) dot(c, ox, oy, x, y, PAPER[1]);
        if (y === end && x % 2 === 1) dot(c, ox, oy, x, y + 1, SCARF[3]);
      }
    }
  } else if (acc === "corsage") {
    if (g.dir === "back") return;
    const cx = 18;
    const cy = g.tTop + 3;
    const leaf = new M().rect(cx - 2, cy + 1, cx - 1, cy + 2);
    paint(c, ox, oy, leaf, LEAF, { hi: false });
    const petals = new M().rect(cx - 1, cy, cx + 1, cy).rect(cx, cy - 1, cx, cy + 1);
    paint(c, ox, oy, petals, PAPER, { hi: false, shade: false });
    dot(c, ox, oy, cx, cy, BUTTER_CENTER);
  }
}

// ---------------------------------------------------------------------------
// Sheets
// ---------------------------------------------------------------------------
function sheet(P, draw) {
  const c = new Canvas(FW * FRAMES.length, FH * DIRS.length);
  DIRS.forEach((dir, row) =>
    FRAMES.forEach((f, col) => draw(c, col * FW, row * FH, figure(P, dir, f), f, dir)),
  );
  return c;
}

function buildLayers(P) {
  const L = { body: {}, hair: {}, outfit: {}, acc: {} };
  const bodyKey = sheet(P, (c, ox, oy, g) => drawBody(c, ox, oy, g));
  for (const [id, ramp] of Object.entries(SKIN)) L.body[id] = recolor(bodyKey, rampMap(KEY.skin, ramp));
  L.face = sheet(P, (c, ox, oy, g) => drawFace(c, ox, oy, g));
  for (const style of HAIR_STYLES) {
    const keyFront = sheet(P, (c, ox, oy, g) => drawHair(c, ox, oy, g, style, "front"));
    const keyBack = sheet(P, (c, ox, oy, g) => drawHair(c, ox, oy, g, style, "back"));
    for (const [color, ramp] of Object.entries(HAIR)) {
      const m = rampMap(KEY.hair, ramp);
      L.hair[`${style}-${color}`] = { front: recolor(keyFront, m), back: recolor(keyBack, m) };
    }
  }
  for (const outfit of [...OUTFITS, "blouse"]) {
    const key = sheet(P, (c, ox, oy, g) => drawOutfit(c, ox, oy, g, outfit));
    for (const [color, ramp] of Object.entries(OUTFIT)) L.outfit[`${outfit}-${color}`] = recolor(key, rampMap(KEY.outfit, ramp));
  }
  for (const acc of ACCESSORIES) L.acc[acc] = sheet(P, (c, ox, oy, g) => drawAccessory(c, ox, oy, g, acc));
  return L;
}

// Mirrors avatarLayers(): same names, same order (bottom to top).
function layerStack(L, parts) {
  const style = parts.hairStyle.replace(/^hair-/, "");
  const hairColor = parts.hairColor.replace(/^hair-/, "");
  const outfit = parts.outfit.replace(/^outfit-/, "");
  const outfitColor = parts.outfitColor.replace(/^outfit-/, "");
  const hair = L.hair[`${style}-${hairColor}`];
  const stack = [hair.back, L.body[parts.skinTone], L.face, L.outfit[`${outfit}-${outfitColor}`]];
  if (parts.accessory === "acc-scarf") stack.push(L.acc.scarf);
  if (parts.accessory === "acc-corsage") stack.push(L.acc.corsage);
  if (parts.accessory === "acc-glasses") stack.push(L.acc.glasses);
  stack.push(hair.front);
  return stack;
}
function compose(L, parts) {
  const out = new Canvas(FW * FRAMES.length, FH * DIRS.length);
  for (const layer of layerStack(L, parts)) out.blit(layer, 0, 0);
  return out;
}

// Frame access; dir "left" mirrors the right row (O-3).
function frameOf(sheetC, dir, col) {
  const row = dir === "left" ? 2 : DIRS.indexOf(dir);
  const fr = sheetC.crop(col * FW, row * FH, FW, FH);
  return dir === "left" ? flipX(fr) : fr;
}
function flipX(cv) {
  const out = new Canvas(cv.w, cv.h);
  for (let y = 0; y < cv.h; y++) for (let x = 0; x < cv.w; x++) out.set(cv.w - 1 - x, y, cv.get(x, y));
  return out;
}

// ---------------------------------------------------------------------------
// Shadow masks (CHR-007 proposed): one 32 x 48 frame per ground, same anchor
// ---------------------------------------------------------------------------
function shadowMask(color) {
  const c = new Canvas(FW, FH);
  const m = superellipse(9, 44, 14, 4, 2);
  for (const [x, y] of m) c.set(x, y, color);
  return c;
}

// ---------------------------------------------------------------------------
// Presets (mirrors AVATAR_PRESETS) and output
// ---------------------------------------------------------------------------
const PRESETS = [
  { id: "preset-1", parts: { skinTone: "skin-1", hairStyle: "hair-short", hairColor: "hair-dark-brown", outfit: "outfit-suit", outfitColor: "outfit-forest", accessory: "none" } },
  { id: "preset-2", parts: { skinTone: "skin-2", hairStyle: "hair-wave-bob", hairColor: "hair-black", outfit: "outfit-dress", outfitColor: "outfit-rose", accessory: "acc-corsage" } },
  { id: "preset-3", parts: { skinTone: "skin-3", hairStyle: "hair-long", hairColor: "hair-light-brown", outfit: "outfit-knit", outfitColor: "outfit-butter", accessory: "acc-scarf" } },
  { id: "preset-4", parts: { skinTone: "skin-4", hairStyle: "hair-short", hairColor: "hair-silver", outfit: "outfit-suit", outfitColor: "outfit-charcoal", accessory: "acc-glasses" } },
];

const CH = "assets/pixel/characters";
const REVIEW = "docs/asset-review/batch-02";

function writeJSON(rel, data) {
  const abs = resolve(ROOT, rel);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, JSON.stringify(data, null, 2) + "\n");
  console.log(`wrote ${rel}`);
}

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
