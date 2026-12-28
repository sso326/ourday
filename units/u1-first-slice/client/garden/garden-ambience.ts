import * as Phaser from 'phaser';
import { MEMORY_FOUNTAIN_POINT, type GardenRoom } from '@contracts/garden-rooms';
import type { Position } from '@contracts/garden-realtime';
import type { GardenMood } from './garden-atmosphere';

/** Tiny world-space accents, sampled at 12fps; the visible environment remains primary. */
export class GardenAmbience {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly lights: Phaser.GameObjects.Graphics;
  private readonly petals: Phaser.GameObjects.Sprite[];
  private readonly motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  private last = -Infinity;
  private mood: GardenMood;
  private motionActive = true;
  private enabled = true;

  constructor(private readonly scene: Phaser.Scene, private readonly room: GardenRoom, lamps: readonly Position[], mood: GardenMood) {
    this.mood = mood;
    this.graphics = scene.add.graphics().setDepth(575);
    this.lights = scene.add.graphics().setDepth(1.2);
    for (const { x, y } of lamps) {
      // Warm square bands fit the pixel world; no shader or per-frame light render.
      this.lights.fillStyle(0xffcf75, .10).fillRect(x - 23, y - 21, 46, 42);
      this.lights.fillStyle(0xffdc91, .16).fillRect(x - 15, y - 15, 30, 30);
      this.lights.fillStyle(0xffe6aa, .22).fillRect(x - 8, y - 8, 16, 16);
    }
    this.lights.setVisible(mood === 'evening');
    this.petals = scene.textures.exists('ambientPetal')
      ? Array.from({ length: 4 }, () => scene.add.sprite(0, 0, 'ambientPetal', 0).setDepth(574).setAlpha(.85).setVisible(false)) : [];
  }

  setMood(mood: GardenMood, enabled = true): void {
    this.mood = mood;
    this.enabled = enabled;
    this.lights.setVisible(enabled && mood === 'evening');
  }

  update(time: number): void {
    if (time - this.last < 83) return;
    this.last = time;
    if (!this.enabled || document.hidden || this.motion?.matches) {
      if (this.motionActive) {
        this.graphics.clear();
        for (const petal of this.petals) petal.setVisible(false);
        this.motionActive = false;
      }
      return;
    }
    this.motionActive = true;
    const view = this.scene.cameras.main.worldView;
    const visible = (x: number, y: number) => view.contains(x, y);
    this.graphics.clear();
    if (this.room === 'memory-walk') {
      const { x, y } = MEMORY_FOUNTAIN_POINT;
      // The fixed fountain has its water surface at y-23; tiny upward jets and ripples.
      if (visible(x, y - 35)) {
        for (let i = 0; i < 5; i++) {
          const phase = (time / 900 + i / 5) % 1;
          const xx = x + Math.round((i - 2) * (1 + phase * 3));
          const yy = y - 25 - Math.round(22 * Math.sin(Math.PI * phase));
          this.graphics.fillStyle(i % 2 ? 0xb9e3e2 : 0xe9f7ef, .9).fillRect(xx, yy, 2, 3);
        }
        const ripple = Math.floor((time / 110) % 5);
        this.graphics.lineStyle(1, 0xd0edeb, .75).strokeEllipse(x, y - 19, 12 + ripple * 4, 4 + ripple);
      }
    }
    const centres = this.room === 'garden'
      ? [{ x: 565, y: 250 }, { x: 930, y: 420 }]
      : [{ x: 440, y: 210 }, { x: 740, y: 196 }];
    // Butterflies rest at night; in daylight they fly gently around planted scenery.
    if (this.mood !== 'evening') {
      for (let i = 0; i < centres.length; i++) {
        const c = centres[i]!;
        const a = time / 2200 + i * 2;
        const x = Math.round(c.x + Math.sin(a) * 44);
        const y = Math.round(c.y + Math.cos(a * 1.7) * 18);
        if (!visible(x, y)) continue;
        const wing = Math.floor(time / 160) % 2 ? 3 : 5;
        // Stepped, outlined wings read as a butterfly instead of floating rectangles.
        const outline = i ? 0x956a6e : 0x9c7951;
        const main = i ? 0xd6a0b0 : 0xe8bc73;
        const light = i ? 0xf3d9dd : 0xffe0a2;
        this.graphics.fillStyle(outline)
          .fillRect(x - wing, y - 4, wing, 4).fillRect(x - wing + 1, y, wing - 1, 3)
          .fillRect(x + 1, y - 4, wing, 4).fillRect(x + 1, y, wing - 1, 3);
        this.graphics.fillStyle(main)
          .fillRect(x - wing + 1, y - 3, wing - 1, 3).fillRect(x + 1, y - 3, wing - 1, 3);
        this.graphics.fillStyle(light).fillRect(x - wing + 1, y - 3, 1, 2).fillRect(x + 2, y - 3, 1, 2);
        this.graphics.fillStyle(0x68574d).fillRect(x, y - 3, 1, 6);
      }
    }
    for (const [i, petal] of this.petals.entries()) {
      const c = centres[i % centres.length]!;
      const phase = ((time / 4200) + i * .31) % 1;
      const x = Math.round(c.x - 38 + phase * 78 + 8 * Math.sin(phase * 6.28 + i));
      const y = Math.round(c.y - 48 + phase * 76);
      petal.setPosition(x, y).setFrame(Math.floor(time / 220 + i) % 4).setVisible(visible(x, y));
    }
  }
}
