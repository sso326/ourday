import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { AVATAR_PRESETS, avatarLayers } from '../../domain/avatar-options';
import { FLOWER_STYLES } from '@contracts/flower-style';
import { REPO_ROOT } from '../support/test-catalog';
const path = (p: string) => join(REPO_ROOT, p);
describe('garden polish pixel sheets', () => {
  it('retains the three original resting designs and has three complete breeze rows', async () => {
    const original = await sharp(path('assets/pixel/interactions/flowers/guest-flowers.png')).ensureAlpha().raw().toBuffer();
    const selection = path('assets/pixel/interactions/flowers/guest-flower-selection.png');
    const meta = await sharp(selection).metadata();
    expect([meta.width, meta.height]).toEqual([FLOWER_STYLES.length * 32, 96]);
    const legacy = await sharp(selection).extract({ left: 0, top: 0, width: 96, height: 32 }).ensureAlpha().raw().toBuffer();
    expect(legacy.equals(original)).toBe(true);
    for (let i = 0; i < FLOWER_STYLES.length; i++) {
      for (let row = 0; row < 3; row++) {
        const bytes = await sharp(selection).extract({left:i*32,top:row*32,width:32,height:32}).ensureAlpha().raw().toBuffer();
        const alpha = bytes.filter((_, index) => index % 4 === 3);
        expect(alpha.some(a => a === 255)).toBe(true);
        expect(alpha.every(a => a === 0 || a === 255)).toBe(true);
      }
    }
  });
  it.each(AVATAR_PRESETS)('renders distinct directional walk frames for $id in the real combined pixel sheet', async ({ parts }) => {
    const sheet = await sharp({ create: { width: 192, height: 144, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite(avatarLayers(parts).map(layer => ({ input: path(layer.path) }))).png().toBuffer();
    for (let row = 0; row < 3; row++) {
      const frames = await Promise.all(Array.from({ length: 4 }, (_, col) => sharp(sheet)
        .extract({ left: (col + 2) * 32, top: row * 48, width: 32, height: 48 }).ensureAlpha().raw().toBuffer()));
      expect(new Set(frames.map(frame => frame.toString('base64'))).size).toBe(4);
      expect(frames.every(frame => frame.some((value, index) => index % 4 === 3 && value === 255))).toBe(true);
    }
  });
  it('retains a crisp, transparent walk-gate silhouette', async () => {
    const { data, info } = await sharp(path('assets/pixel/garden/memory-walk/walk-gate.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect([info.width, info.height]).toEqual([96, 84]);
    expect(data[(55 * 96 + 48) * 4 + 3]).toBe(0);
    expect(data[(57 * 96 + 12) * 4 + 3]).toBe(255);
    expect(data[(57 * 96 + 84) * 4 + 3]).toBe(255);
    expect(data.every((value, index) => index % 4 !== 3 || value === 0 || value === 255)).toBe(true);
  });
  it('ships the original 64x48 transparent two-tile memory bench', async () => {
    const bytes = await readFile(path('assets/pixel/garden/memory-walk/memory-bench.png'));
    const metadata = await sharp(bytes).metadata();
    expect([metadata.width,metadata.height,metadata.hasAlpha]).toEqual([64,48,true]);
  });
});

describe('photo-zone greeting sheets', () => {
  it.each(['bride', 'groom'])('keeps the original %s idle and lower body with three distinct waving poses', async person => {
    const original = await sharp(path(`assets/pixel/characters/couple/${person}.png`))
      .extract({left:0,top:0,width:32,height:48}).ensureAlpha().raw().toBuffer();
    const sheet = path(`assets/pixel/characters/couple/greetings/${person}-wave.png`);
    const meta = await sharp(sheet).metadata();
    expect([meta.width, meta.height]).toEqual([128,48]);
    const frames = await Promise.all(Array.from({length:4}, (_, i) => sharp(sheet)
      .extract({left:i*32,top:0,width:32,height:48}).ensureAlpha().raw().toBuffer()));
    expect(frames[0]!.equals(original)).toBe(true);
    expect(new Set(frames.map(frame => frame.toString('base64'))).size).toBe(4);
    for (const frame of frames) {
      expect(frame.subarray(34*32*4).equals(original.subarray(34*32*4))).toBe(true);
      expect(frame.every((value, index) => index % 4 !== 3 || value === 0 || value === 255)).toBe(true);
    }
  });
});

describe('couple dance and camera-only poses', () => {
  it('ships ten distinct, crisp composed dance frames with a joined hand', async () => {
    const dance = path('assets/pixel/characters/couple/dance/couple-dance.png');
    const meta = await sharp(dance).metadata();
    expect([meta.width, meta.height]).toEqual([960,56]);
    const frames = await Promise.all(Array.from({length:10},(_,i)=>sharp(dance)
      .extract({left:96*i,top:0,width:96,height:56}).ensureAlpha().raw().toBuffer()));
    expect(new Set(frames.map(f=>f.toString('base64'))).size).toBe(10);
    for (const f of frames) expect(f.every((v,i)=>i%4!==3 || v===0 || v===255)).toBe(true);
    // Joined hands exist at the centre of the inward-facing pose.
    expect(frames[1]![(35*96+48)*4+3]).toBe(255);
    expect(frames[0]![(35*96+48)*4+3]).toBe(0);
  });
  it.each(['bride','groom'])('has two distinct camera-only poses for %s', async person => {
    const portrait = path(`assets/pixel/characters/couple/dance/${person}-photo.png`);
    const meta = await sharp(portrait).metadata();
    expect([meta.width,meta.height]).toEqual([64,48]);
    const original = await sharp(path(`assets/pixel/characters/couple/${person}.png`)).extract({left:0,top:0,width:32,height:48}).ensureAlpha().raw().toBuffer();
    const poses = await Promise.all([0,1].map(i=>sharp(portrait).extract({left:i*32,top:0,width:32,height:48}).ensureAlpha().raw().toBuffer()));
    expect(new Set([original,...poses].map(f=>f.toString('base64'))).size).toBe(3);
    for (const f of poses) expect(f.subarray(34*32*4).equals(original.subarray(34*32*4))).toBe(true);
  });
});
