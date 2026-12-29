// Dedicated front-only greeting art. Derive from the approved couple's idle pose;
// the dress, faces, bouquet, boutonniere and feet stay exactly where they were.
import { Canvas, loadPNG, save } from './lib/garden-concept.mjs';

const base = 'assets/pixel/characters/couple';
const transparent = [0, 0, 0, 0];

function stroke(canvas, points, radius, color) {
  for (let n = 1; n < points.length; n++) {
    const [x0, y0] = points[n - 1], [x1, y1] = points[n];
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) {
      const x = Math.round(x0 + (x1 - x0) * i / steps);
      const y = Math.round(y0 + (y1 - y0) * i / steps);
      for (let dy = -radius; dy <= radius; dy++)
        for (let dx = -radius; dx <= radius; dx++)
          if (Math.abs(dx) + Math.abs(dy) <= radius + 1) canvas.set(x + dx, y + dy, color);
    }
  }
}

function palm(c, x, y, colors, mirror) {
  const { outline, skin, shade } = colors;
  // The inner thumb and upper fingers are legible at native scale.
  c.rect(x - 1, y - 3, x + 1, y + 2, outline);
  c.rect(x - 2, y - 2, x + 2, y + 1, outline);
  c.rect(x - 1, y - 2, x + 1, y, skin);
  c.rect(x, y + 1, x + 1, y + 1, shade);
  c.set(x + mirror * 2, y - 1, shade);
}

const brideColors = { outline: '#8A5F4A', skin: '#F2CDB0', shade: '#DDAE8E' };
const groomColors = { outline: '#76503A', skin: '#DDAE85', shade: '#C28E66' };
function brideWave(rest, wrist) {
  const c = rest.clone();
  // Remove the lowered arm only, reconstructing the veil behind it.
  c.rect(7, 25, 9, 30, '#F4F1EA');
  c.rect(7, 31, 8, 32, '#F4F1EA');
  const elbow = [5, 24];
  stroke(c, [[8, 23], elbow, wrist], 2, brideColors.outline);
  stroke(c, [[8, 23], elbow, wrist], 1, brideColors.skin);
  // Ivory sleeve at the shoulder; the guest-facing hand is uncovered.
  stroke(c, [[9, 22], [7, 23]], 2, '#857A6C');
  stroke(c, [[9, 22], [7, 23]], 1, '#F5F0E6');
  palm(c, wrist[0], wrist[1], brideColors, 1);
  return c;
}
function groomWave(rest, wrist) {
  const c = rest.clone();
  c.rect(22, 23, 24, 32, transparent);
  c.rect(22, 33, 23, 33, transparent);
  const elbow = [27, 25];
  stroke(c, [[23, 23], elbow, [wrist[0], wrist[1] + 2]], 2, '#1D2233');
  stroke(c, [[23, 23], elbow, [wrist[0], wrist[1] + 2]], 1, '#3B4560');
  stroke(c, [[wrist[0], wrist[1] + 2], [wrist[0], wrist[1] + 3]], 1, '#F5F0E6');
  palm(c, wrist[0], wrist[1], groomColors, -1);
  return c;
}

for (const [person, draw, wrists] of [
  ['bride', brideWave, [[3, 19], [3, 15], [5, 17]]],
  ['groom', groomWave, [[28, 19], [28, 15], [26, 17]]],
]) {
  const rest = loadPNG(`${base}/${person}.png`).crop(0, 0, 32, 48);
  const sheet = new Canvas(128, 48);
  [rest, ...wrists.map(wrist => draw(rest, wrist))].forEach((frame, i) => sheet.blit(frame, i * 32, 0));
  save(`${base}/greetings/${person}-wave.png`, sheet);
}
