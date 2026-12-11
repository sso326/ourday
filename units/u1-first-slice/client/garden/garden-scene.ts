/**
 * GardenViewport in Phaser 3 (G4). Draws the map from the approved GAR-001..007
 * sheets only, at an integer zoom, with pixel-art sampling. Avatars use the
 * composed texture (client/avatar/compose.ts) and draw nothing while their assets
 * are unapproved; name plates are plain text objects, never HTML (BR2.6).
 * Ground shadows are a separate CHR-007 mask under each avatar, swapped by the
 * ground under its feet and drawn only once CHR-007 is approved (DESIGN.md F10).
 */
import * as Phaser from 'phaser';
import { TILE_SIZE, WORLD_HEIGHT, WORLD_WIDTH, type Position } from '@contracts/garden-realtime';
import type { AvatarConfig } from '@contracts/guest-identity';
import { GARDEN_MAP, tileCenter, tileOf, type Tile } from '../../domain/garden-map';
import { findPath } from '../../domain/pathfinding';
import { composeAvatar, FRAME_HEIGHT, FRAME_WIDTH, loadImage } from '../avatar/compose';
import {
  BUSH_FRAMES,
  fenceFrame,
  pathFrame,
  isPathTile,
  SHADOW_FILES,
  shadowGround,
  tileHash,
  TREE_FRAMES,
  type ShadowGround,
} from './map-tiles';
import { createMoveSender } from './move-sender';
import type { RemoteGuest } from './remote-guests';
import type { GardenViewport, GardenViewportOptions } from './viewport';

/** Slightly under the server's 128 px/s so moves are never "too fast" (BR5.7). */
const WALK_PX_PER_SECOND = 112;
const REMOTE_PX_PER_SECOND = 128;
const SNAP_DISTANCE = 96;
const ZOOM = 2;
const NAME_FONT =
  '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';

interface Actor {
  container: Phaser.GameObjects.Container;
  target: Position;
  /** Set once the avatar is drawn and CHR-007 is approved. */
  shadow?: Phaser.GameObjects.Image;
  ground?: ShadowGround;
}

const SHEETS = {
  grass: 'GAR-001',
  path: 'GAR-002',
  flowers: 'GAR-003',
  nature: 'GAR-004',
  fence: 'GAR-005',
  bench: 'GAR-006',
  arch: 'GAR-007',
  plum: 'GAR-008',
  shadows: 'CHR-007',
} as const;

/** Same origin as the avatar sprite, so the 32 x 48 mask lines up with the frame. */
const AVATAR_ORIGIN_Y = 0.875;

const NATURE_FRAMES: Record<string, { x: number; y: number; w: number; h: number }> = {
  'tree-round': { x: 0, y: 0, w: 64, h: 64 },
  'tree-blossom': { x: 64, y: 0, w: 64, h: 64 },
  'bush-round': { x: 0, y: 64, w: 32, h: 32 },
  'bush-rose': { x: 32, y: 64, w: 32, h: 32 },
  'bush-butter': { x: 64, y: 64, w: 32, h: 32 },
  'shrub-small': { x: 96, y: 64, w: 32, h: 32 },
};

export async function createGardenViewport(
  container: HTMLElement,
  options: GardenViewportOptions,
): Promise<GardenViewport> {
  const approved = new Set(options.approvedAssetIds);
  const urlOf = (id: string) => {
    const asset = options.assets.find((a) => a.id === id);
    return asset && approved.has(id) ? `/${asset.path}` : undefined;
  };
  const sender = createMoveSender(options.onMove);

  let scene!: GardenScene;
  const ready = new Promise<void>((resolve) => {
    class Scene extends Phaser.Scene {
      constructor() {
        super('garden');
      }
      preload() {
        const sheet = (key: string, id: string) => {
          const url = urlOf(id);
          if (url)
            this.load.spritesheet(key, url, { frameWidth: TILE_SIZE, frameHeight: TILE_SIZE });
        };
        const image = (key: string, id: string) => {
          const url = urlOf(id);
          if (url) this.load.image(key, url);
        };
        sheet('grass', SHEETS.grass);
        sheet('path', SHEETS.path);
        sheet('flowers', SHEETS.flowers);
        sheet('fence', SHEETS.fence);
        image('nature', SHEETS.nature);
        image('bench', SHEETS.bench);
        image('arch', SHEETS.arch);
        image('plum', SHEETS.plum);
        // CHR-007 is a folder entry: one mask file per ground.
        const shadows = urlOf(SHEETS.shadows);
        if (shadows)
          for (const [ground, file] of Object.entries(SHADOW_FILES))
            this.load.image(`shadow-${ground}`, `${shadows}${file}`);
      }
      create() {
        scene = new GardenScene(this, options, sender);
        resolve();
      }
      override update(time: number, delta: number) {
        scene?.tick(time, delta);
      }
    }

    new Phaser.Game({
      type: Phaser.AUTO,
      parent: container,
      pixelArt: true,
      roundPixels: true,
      backgroundColor: '#A8B99A',
      scale: {
        mode: Phaser.Scale.RESIZE,
        width: container.clientWidth || 390,
        height: container.clientHeight || 600,
      },
      scene: Scene,
    });
  });
  await ready;

  return {
    showGuests: (guests) => scene.showGuests(guests),
    addGuest: (guest) => scene.addGuest(guest),
    moveGuest: (guestId, position) => scene.moveGuest(guestId, position),
    removeGuest: (guestId) => scene.removeGuest(guestId),
    resetSelf: () => scene.resetSelf(),
    destroy: () => scene.destroy(),
  };
}

class GardenScene {
  private readonly others = new Map<string, Actor>();
  private readonly self: Actor;
  private path: Tile[] = [];
  private tapped = false;
  private avatarCounter = 0;

  constructor(
    private readonly phaser: Phaser.Scene,
    private readonly options: GardenViewportOptions,
    private readonly sender: ReturnType<typeof createMoveSender>,
  ) {
    this.drawMap();
    this.self = this.makeActor(
      options.self.nickname,
      options.self.avatar,
      GARDEN_MAP.entryPosition,
    );
    const camera = phaser.cameras.main;
    camera.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    camera.setZoom(ZOOM);
    camera.setRoundPixels(true);
    camera.startFollow(this.self.container, true);
    phaser.input.on('pointerup', (pointer: Phaser.Input.Pointer) =>
      this.onTap(pointer.worldX, pointer.worldY),
    );
  }

  private hasTexture(key: string): boolean {
    return this.phaser.textures.exists(key);
  }

  private drawMap(): void {
    const add = this.phaser.add;
    const nature = this.hasTexture('nature') ? this.phaser.textures.get('nature') : null;
    if (nature)
      for (const [name, f] of Object.entries(NATURE_FRAMES))
        nature.add(name, 0, f.x, f.y, f.w, f.h);

    GARDEN_MAP.rows.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;
        if (isPathTile(GARDEN_MAP, x, y)) {
          if (this.hasTexture('path'))
            add
              .image(px, py, 'path', pathFrame(GARDEN_MAP, x, y))
              .setOrigin(0)
              .setDepth(0);
        } else if (this.hasTexture('grass')) {
          add
            .image(px, py, 'grass', tileHash(x, y) % 4)
            .setOrigin(0)
            .setDepth(0);
        }
        if (ch === '#' && this.hasTexture('fence')) {
          add
            .image(px, py, 'fence', fenceFrame(GARDEN_MAP, x, y))
            .setOrigin(0)
            .setDepth(py + TILE_SIZE);
        }
        if (ch === ',' && this.hasTexture('flowers')) {
          add
            .image(px, py, 'flowers', tileHash(x, y) % 3)
            .setOrigin(0)
            .setDepth(1);
        }
        if (ch === 'b' && nature) {
          add
            .image(px, py, 'nature', BUSH_FRAMES[tileHash(x, y) % BUSH_FRAMES.length])
            .setOrigin(0)
            .setDepth(py + TILE_SIZE);
        }
        if (ch === 'T' && row[x - 1] !== 'T' && nature) {
          // Trees are 2 x 2 sprites whose bottom row is the blocked footprint.
          add
            .image(px, py - TILE_SIZE, 'nature', TREE_FRAMES[tileHash(x, y) % TREE_FRAMES.length])
            .setOrigin(0)
            .setDepth(py + TILE_SIZE);
        }
        if (ch === 'M') {
          // The couple's plum tree: a 3 x 3 sprite whose bottom-centre tile is the trunk.
          // Until GAR-008 is approved the blossom tree from GAR-004 stands in (mockups assumption).
          if (this.hasTexture('plum'))
            add
              .image(px - TILE_SIZE, py - 2 * TILE_SIZE, 'plum')
              .setOrigin(0)
              .setDepth(py + TILE_SIZE);
          else if (nature)
            add
              .image(px - TILE_SIZE / 2, py - TILE_SIZE, 'nature', 'tree-blossom')
              .setOrigin(0)
              .setDepth(py + TILE_SIZE);
        }
        if (ch === 'B' && row[x - 1] !== 'B' && this.hasTexture('bench')) {
          add
            .image(px, py, 'bench')
            .setOrigin(0)
            .setDepth(py + TILE_SIZE);
        }
        if (ch === 'P' && row[x + 2] === 'P' && this.hasTexture('arch')) {
          // The 3 x 3 arch sits on its two pillars and the opening between them.
          add
            .image(px, py - 2 * TILE_SIZE, 'arch')
            .setOrigin(0)
            .setDepth(py + TILE_SIZE);
        }
      });
    });
  }

  private makeActor(nickname: string, avatar: AvatarConfig, position: Position): Actor {
    const label = this.phaser.add
      .text(0, -FRAME_HEIGHT + 6, nickname, {
        fontFamily: NAME_FONT,
        fontSize: '8px',
        color: '#594F48',
        backgroundColor: '#FFFCF6',
        padding: { x: 2, y: 1 },
        resolution: Math.max(2, Math.ceil(window.devicePixelRatio * ZOOM)),
      })
      .setOrigin(0.5, 1);
    const container = this.phaser.add.container(position.x, position.y, [label]);
    container.setDepth(position.y);
    const actor: Actor = { container, target: position };
    void this.attachAvatar(actor, avatar);
    return actor;
  }

  private async attachAvatar(actor: Actor, avatar: AvatarConfig): Promise<void> {
    const { container } = actor;
    const sheet = await composeAvatar(avatar.parts, {
      approvedAssetIds: new Set(this.options.approvedAssetIds),
      loadLayer: loadImage,
      createCanvas: () => document.createElement('canvas'),
    });
    if (!sheet || !container.active) return;
    const key = `avatar-${(this.avatarCounter += 1)}`;
    const texture = this.phaser.textures.addCanvas(key, sheet);
    if (!texture) return;
    texture.add('front-idle', 0, 0, 0, FRAME_WIDTH, FRAME_HEIGHT);
    const sprite = this.phaser.add.image(0, 0, key, 'front-idle').setOrigin(0.5, AVATAR_ORIGIN_Y);
    container.addAt(sprite, 0);
    const ground = shadowGround(GARDEN_MAP, container);
    if (this.hasTexture(`shadow-${ground}`)) {
      actor.ground = ground;
      actor.shadow = this.phaser.add
        .image(0, 0, `shadow-${ground}`)
        .setOrigin(0.5, AVATAR_ORIGIN_Y);
      container.addAt(actor.shadow, 0);
    }
  }

  /** Swap the mask when the avatar crosses between grass and path. */
  private updateShadow(actor: Actor): void {
    if (!actor.shadow) return;
    const ground = shadowGround(GARDEN_MAP, actor.container);
    if (ground === actor.ground) return;
    actor.ground = ground;
    actor.shadow.setTexture(`shadow-${ground}`);
  }

  private onTap(worldX: number, worldY: number): void {
    if (!this.tapped) {
      this.tapped = true;
      this.options.onFirstTap();
    }
    const from = tileOf({
      x: Math.round(this.self.container.x),
      y: Math.round(this.self.container.y),
    });
    const to = tileOf({ x: Math.floor(worldX), y: Math.floor(worldY) });
    this.path = findPath(GARDEN_MAP, from, to).slice(1);
  }

  tick(time: number, delta: number): void {
    this.walkSelf(delta);
    this.sender.update({ x: this.self.container.x, y: this.self.container.y }, time);
    for (const actor of this.others.values()) this.walkRemote(actor, delta);
  }

  private walkSelf(delta: number): void {
    let budget = (WALK_PX_PER_SECOND * delta) / 1000;
    const c = this.self.container;
    while (budget > 0 && this.path.length > 0) {
      const next = tileCenter(this.path[0] as Tile);
      const dx = next.x - c.x;
      const dy = next.y - c.y;
      const distance = Math.hypot(dx, dy);
      if (distance <= budget) {
        c.setPosition(next.x, next.y);
        this.path.shift();
        budget -= distance;
      } else {
        c.setPosition(c.x + (dx / distance) * budget, c.y + (dy / distance) * budget);
        budget = 0;
      }
    }
    c.setDepth(c.y);
    this.updateShadow(this.self);
  }

  private walkRemote(actor: Actor, delta: number): void {
    const c = actor.container;
    const dx = actor.target.x - c.x;
    const dy = actor.target.y - c.y;
    const distance = Math.hypot(dx, dy);
    if (distance === 0) return;
    const step = (REMOTE_PX_PER_SECOND * delta) / 1000;
    if (distance > SNAP_DISTANCE || distance <= step) c.setPosition(actor.target.x, actor.target.y);
    else c.setPosition(c.x + (dx / distance) * step, c.y + (dy / distance) * step);
    c.setDepth(c.y);
    this.updateShadow(actor);
  }

  showGuests(guests: readonly RemoteGuest[]): void {
    for (const actor of this.others.values()) actor.container.destroy();
    this.others.clear();
    for (const guest of guests) this.addGuest(guest);
  }

  addGuest(guest: RemoteGuest): void {
    this.removeGuest(guest.guestId);
    this.others.set(guest.guestId, this.makeActor(guest.nickname, guest.avatar, guest.position));
  }

  moveGuest(guestId: string, position: Position): void {
    const actor = this.others.get(guestId);
    if (actor) actor.target = position;
  }

  removeGuest(guestId: string): void {
    this.others.get(guestId)?.container.destroy();
    this.others.delete(guestId);
  }

  resetSelf(): void {
    this.path = [];
    this.self.container.setPosition(GARDEN_MAP.entryPosition.x, GARDEN_MAP.entryPosition.y);
    this.updateShadow(this.self);
  }

  destroy(): void {
    this.phaser.game.destroy(true);
  }
}
