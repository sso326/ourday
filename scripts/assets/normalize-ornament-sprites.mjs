// Technical pixel-art export: remove incidental antialiased alpha, reduce the
// oversampled ImageGen colors without repainting or altering the footprint.
// Input is an approved source sprite at its catalogued native dimensions.
import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';

const root = 'assets/pixel/garden/wedding-ornaments';

// Weighted median-cut on the original opaque RGB values, retaining the existing
// hue/shading distribution. Unlike a raw 4-bit PNG, this allows up to 40 colors.
function reducePalette(data, limit) {
  const hist = new Map();
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const key = data[i] * 65536 + data[i + 1] * 256 + data[i + 2];
    const found = hist.get(key);
    if (found) found.count++;
    else hist.set(key, { rgb: [data[i], data[i + 1], data[i + 2]], count: 1 });
  }
  if (hist.size <= limit) return;
  const boxes = [[...hist.values()]];
  const range = box => [0, 1, 2].map(c => Math.max(...box.map(p => p.rgb[c])) - Math.min(...box.map(p => p.rgb[c])));
  while (boxes.length < limit) {
    const scores = boxes.map(box => box.length > 1 ? Math.max(...range(box)) * Math.sqrt(box.reduce((sum, p) => sum + p.count, 0)) : -1);
    const best = scores.indexOf(Math.max(...scores));
    if (scores[best] < 0) break;
    const box = boxes[best], ranges = range(box), axis = ranges.indexOf(Math.max(...ranges));
    box.sort((a, b) => a.rgb[axis] - b.rgb[axis]);
    const total = box.reduce((sum, p) => sum + p.count, 0);
    let sum = 0, split = 1;
    for (; split < box.length - 1; split++) { sum += box[split - 1].count; if (sum >= total / 2) break; }
    boxes.splice(best, 1, box.slice(0, split), box.slice(split));
  }
  const palette = boxes.map(box => {
    const total = box.reduce((sum, p) => sum + p.count, 0);
    return [0, 1, 2].map(c => Math.round(box.reduce((sum, p) => sum + p.rgb[c] * p.count, 0) / total));
  });
  const nearest = new Map();
  for (const [key, { rgb }] of hist) {
    let best = palette[0], error = Infinity;
    for (const color of palette) {
      const distance = (rgb[0]-color[0])**2 + (rgb[1]-color[1])**2 + (rgb[2]-color[2])**2;
      if (distance < error) { error = distance; best = color; }
    }
    nearest.set(key, best);
  }
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]) data.set(nearest.get(data[i]*65536 + data[i+1]*256 + data[i+2]), i);
  }
}
for (const file of ['flower-planter.png', 'garden-lantern.png', 'photo-backdrop.png', 'photo-table.png']) {
  const path = root + '/' + file;
  const { data, info: { width, height } } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    if (data[i+3] < 128) data.fill(0, i, i + 4);
    else data[i+3] = 255;
  }
  // No dithering: neighboring pixels representing a single surface retain
  // a single color instead of becoming checkerboard noise at 2x zoom.
  reducePalette(data, 40);
  const output = await sharp(data, { raw: { width, height, channels: 4 } })
    .png({ compressionLevel: 9 }).toBuffer();
  await writeFile(path, output);
}
