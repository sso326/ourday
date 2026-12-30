/**
 * GardenViewport in Phaser 3 (G4). Draws the map from the approved GAR-001..007
 * sheets only, at an integer zoom, with pixel-art sampling. Avatars use the
 * composed texture (client/avatar/compose.ts) and draw nothing while their assets
 * are unapproved; name plates are plain text objects, never HTML (BR2.6).
 * Ground shadows are a separate CHR-007 mask under each avatar, swapped by the
 * ground under its feet and drawn only once CHR-007 is approved (DESIGN.md F10).
 * Tall sprites (GAR-008 plum tree, GAR-004 trees, GAR-007 arch) are placed by the same
 * rule as the shared map's coveredTiles (shared/contracts/garden-map.ts).
 * C4 garden layers (U4 flowers, U6 Festival) draw through LayerHost (layer-host.ts) on the
 * Phaser canvas below, and see taps before the avatar walks.
 * The venue variant (view-variant.ts, U6 BR3.3) has no own avatar, a fixed camera on the
 * whole garden at the largest whole-number zoom (again on every resize), and ignores taps.
 * The guest variant's camera follows view-variant.ts GuestCamera: it follows the own avatar,
 * and C4 showWholeGarden (U7 BR2.2) shows the whole garden at a fitted zoom (again on every
 * resize) until it is turned off or the layer that asked goes away.
 */
import * as Phaser from 'phaser';
import {
  BUBBLE_DURATION_MS,
  TILE_SIZE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type Position,
} from '@contracts/garden-realtime';
import type { GardenMarkKind } from '@contracts/guest-app-slots';
import type { AvatarConfig } from '@contracts/guest-identity';
import { tileCenter, tileOf, type Tile, type GardenMap } from '../../domain/garden-map';
import { roomMap, roomPortal, otherRoom, ROOM_LABELS, MEMORY_GALLERY_POINT, MEMORY_LETTERS_POINT, GARDEN_FOUNTAIN_POINT, MEMORY_PHOTO_POINT, type GardenRoom } from '@contracts/garden-rooms';
import { GardenAmbience } from './garden-ambience';
import { WISH_DURATION_MS, WISH_WATER_Y, fountainDrops, wishFrame } from './wish-celebration';
import { gardenMoodAt, type GardenMood } from './garden-atmosphere';
import { findPath } from '../../domain/pathfinding';
import { composeAvatar, FRAME_HEIGHT, FRAME_WIDTH, loadImage, SHEET_COLUMNS, SHEET_ROWS } from '../avatar/compose';
import { avatarFrame, facingFor, walkingPose, coupleDanceFrame, type Facing } from '../avatar/motion';
import { FLOWER_STYLES } from '@contracts/flower-style';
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
import {
  LayerHost,
  layerSheetSource,
  reportLayerRefusal,
  type FrameSize,
  type LayerCanvas,
  type LayerDrawing,
  type LayerHostHandle,
  type LayerSheet,
} from './layer-host';
import { createMoveSender } from './move-sender';
import { GARDEN_REACTIONS } from './reaction-art';
import { approvedAssetUrl, pixelAssetRevision } from '../asset-files';
import type { RemoteGuest } from './remote-guests';
import {
  cameraFor,
  GUEST_ZOOM,
  GuestCamera,
  VARIANT_BEHAVIOUR,
  type CameraDriver,
  type GardenVariant,
} from './view-variant';
import type { AvatarAnchor, GardenViewport, GardenViewportOptions, TapInterceptor } from './viewport';
import { guestRenderScale, observeGardenSize, renderSize } from './render-size';

/** Slightly under the server's 128 px/s so moves are never "too fast" (BR5.7). */
const WALK_PX_PER_SECOND = 112;
const REMOTE_PX_PER_SECOND = 128;
const SNAP_DISTANCE = 96;
/** Pixel scene sign roles correspond to the palette documented in DESIGN.md. */
const GARDEN_PLATES = {
  sign: { fill: 0xf5efdf, line: 0x6e795a, trim: 0xa8b99a, ink: '#344d36' },
  own: { fill: 0x405b43, line: 0x2d4232, trim: 0xadc29a, ink: '#fff5dd' },
  guest: { fill: 0xdde8cc, line: 0x657d5d, trim: 0xf4edd2, ink: '#324b36' },
  flower: { fill: 0xf4dfdb, line: 0xa27677, trim: 0xffeddb, ink: '#69494c' },
  bubble: { fill: 0xf9e6dd, line: 0x956a6e, ink: '#654950' },
} as const;

const NAME_FONT =
  '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';

interface Actor {
  container: Phaser.GameObjects.Container;
  target: Position;
  avatarKey?: string;
  avatarSprite?: Phaser.GameObjects.Image;
  facing: Facing;
  moving: boolean;
  motionSince: number;
  walkedDistance: number;
  namePlate: Phaser.GameObjects.Container;
  avatarRevision?: number;
  avatarSignature?: string;
  /** Set once the avatar is drawn and CHR-007 is approved. */
  shadow?: Phaser.GameObjects.Image;
  ground?: ShadowGround;
  bubble?: Phaser.GameObjects.Container;
  bubbleTimer?: Phaser.Time.TimerEvent;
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
  album: 'GAR-011',
  letters: 'GAR-012',
  fountain: 'GAR-013',
  gate: 'GAR-014',
  planter: 'GAR-015',
  lantern: 'GAR-016',
  backdrop: 'GAR-017',
  photoTable: 'GAR-018',
  memoryBench: 'GAR-019',
  bride: 'CHR-008',
  groom: 'CHR-009',
  shadows: 'CHR-007',
} as const;

/** Same origin as the avatar sprite, so the 32 x 48 mask lines up with the frame. */
const AVATAR_ORIGIN_Y = 0.875;

/** Layer marks sit on the ground: above grass (0) and flower clumps (1), under sprites. */
const LAYER_MARK_DEPTH = 1.5;
/** Layer name plates are above everything in the world. */
const LAYER_LABEL_DEPTH = WORLD_HEIGHT + 10;
const PAPER = 0xfffcf6;
const FOREST_DEEP = 0x3e5440;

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
    return asset && approved.has(id) ? pixelAssetRevision(`/${asset.path}`) : undefined;
  };
  const sender = createMoveSender(options.onMove);

  const guest = options.variant !== 'venue';
  const density = guest ? guestRenderScale(window.devicePixelRatio) : 1;
  const initial = renderSize(container.clientWidth || 390, container.clientHeight || 600, density)!;
  let scene!: GardenScene;
  let stopObserving = () => {};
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
        image('album', SHEETS.album);
        image('letters', SHEETS.letters);
        image('fountain', SHEETS.fountain);
        image('gate', SHEETS.gate);
        image('planter', SHEETS.planter);
        image('lantern', SHEETS.lantern);
        image('backdrop', SHEETS.backdrop);
        image('photoTable', SHEETS.photoTable);
        if (options.room === 'memory-walk') image('memoryBench', SHEETS.memoryBench);
        if (options.room === 'memory-walk') {
          for (const key of ['bride', 'groom'] as const) {
            const url = urlOf(SHEETS[key]);
            if (url) this.load.spritesheet(key, url, { frameWidth: FRAME_WIDTH, frameHeight: FRAME_HEIGHT });
          }
          const dance = urlOf('CHR-011');
          if (dance) this.load.spritesheet('coupleDance', dance, { frameWidth: 96, frameHeight: 56 });
        }
        if (options.variant !== 'venue' && approved.has('GAR-010')) {
          const url = approvedAssetUrl(options.assets, 'GAR-010', 'plum-petals-falling.png');
          if (url) this.load.spritesheet('ambientPetal', url, { frameWidth: 16, frameHeight: 16 });
        }
        for (const [, file] of GARDEN_REACTIONS) {
          const url = approvedAssetUrl(options.assets, 'INT-006', file);
          if (url && approved.has('INT-006')) this.load.image(file, url);
        }
        // CHR-007 is a folder entry: one mask file per ground.
        const shadows = urlOf(SHEETS.shadows);
        if (shadows)
          for (const [ground, file] of Object.entries(SHADOW_FILES))
            this.load.image(`shadow-${ground}`, `${shadows}${file}`);
      }
      create() {
        scene = new GardenScene(this, options, sender, density);
        if (guest) {
          stopObserving = observeGardenSize(container, density, () => this.scale.gameSize,
            ({ width, height }) => this.scale.resize(width, height));
        }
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
        // Guest: exact device-pixel backing buffer; reciprocal CSS scale keeps the
        // game layout and input in CSS pixels. Venue retains its existing RESIZE mode.
        mode: guest ? Phaser.Scale.NONE : Phaser.Scale.RESIZE,
        autoRound: true,
        zoom: 1 / density,
        width: initial.width,
        height: initial.height,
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
    showBubble: (guestId, text) => scene.showBubble(guestId, text),
    updateAvatar: (guestId, avatar) => scene.updateAvatar(guestId, avatar),
    wish: () => scene.wish(),
    setMood: (mood, enabled) => scene.setMood(mood, enabled),
    resetSelf: () => scene.resetSelf(),
    walkTo: (position) => scene.walkTo(position),
    stopWalk: () => scene.stopWalk(),
    destroy: () => { stopObserving(); scene.destroy(); },
    layers: {
      createHost: () => scene.createLayerHost(),
      setTapInterceptor: (intercept) => scene.setTapInterceptor(intercept),
    },
  };
}

/** Sheets layers ask for are loaded on demand: loading, loaded, or failed to load. */
type LayerSheetState = 'loading' | 'loaded' | 'failed';

class GardenScene {
  private gathering: Position | null = null;
  private readonly others = new Map<string, Actor>();
  /** The own avatar; null on the venue screen. */
  private readonly self: Actor | null;
  private readonly variant: GardenVariant;
  private readonly room: GardenRoom;
  private readonly map: GardenMap;
  /** The venue camera's zoom; the guest camera keeps its own (guestCamera.zoom()). */
  private zoom: number;
  /** The guest variant's camera rules; null on the venue screen. */
  private readonly guestCamera: GuestCamera | null;
  private path: Tile[] = [];
  private tapped = false;
  private avatarCounter = 0;
  private interceptor: TapInterceptor | null = null;
  private readonly hosts = new Set<LayerHost>();
  /** By sheet texture key. */
  private readonly layerSheets = new Map<string, LayerSheetState>();
  private readonly canvas: LayerCanvas;
  private readonly approvedIds: ReadonlySet<string>;
  private readonly lampHeads: Position[] = [];
  private readonly ambience: GardenAmbience | null;
  private readonly breezyFlowers = new Map<Phaser.GameObjects.Image, number>();
  private lastBreeze = -Infinity;
  private fountainWater?: Phaser.GameObjects.Graphics;
  private waterTick = -Infinity;
  private wishEffect: Phaser.GameObjects.Graphics | null = null;
  private wishTween: Phaser.Tweens.Tween | null = null;
  private wishCameraFocused = false;
  private portalGlow: { graphics: Phaser.GameObjects.Graphics; x: number; y: number; halfWidth: number } | null = null;
  private coupleDance: Phaser.GameObjects.Sprite | null = null;
  private coupleNear = false;
  private danceStarted = -Infinity;
  private lastDecor = -Infinity;
  private lastAnchorKey = '';
  private lastAnchorUpdate = -Infinity;
  private breezeEnabled = true;
  private readonly reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');

  constructor(
    private readonly phaser: Phaser.Scene,
    private readonly options: GardenViewportOptions,
    private readonly sender: ReturnType<typeof createMoveSender>,
    private readonly density: number,
  ) {
    this.approvedIds = new Set(options.approvedAssetIds);
    this.variant = options.variant ?? 'guest';
    this.room = options.room ?? 'garden';
    this.map = roomMap(this.room);
    const behaviour = VARIANT_BEHAVIOUR[this.variant];
    const plan = cameraFor(this.variant, this.cssScreen());
    this.zoom = plan.zoom;
    this.canvas = this.createCanvas();
    this.drawMap();
    if (this.variant === 'guest') this.drawRoomSigns();
    this.ambience = this.variant === 'guest' ? new GardenAmbience(phaser, this.room, this.lampHeads, options.mood ?? gardenMoodAt(new Date())) : null;
    this.setMood(options.mood ?? gardenMoodAt(new Date()), options.ambientEnabled ?? true);
    this.self =
      behaviour.drawsSelf && options.self
        ? this.makeActor(options.self.nickname, options.self.avatar, options.initialPosition ?? this.map.entryPosition, true)
        : null;
    const camera = phaser.cameras.main;
    camera.setZoom(this.zoom * this.density);
    camera.setRoundPixels(true);
    if (plan.followSelf && this.self) {
      this.guestCamera = new GuestCamera(this.createCameraDriver(this.self));
      this.guestCamera.start();
      // A phone turning or a window resizing: the whole-garden view fits again.
      phaser.scale.on(Phaser.Scale.Events.RESIZE, () => this.guestCamera?.resized());
    } else {
      this.guestCamera = null;
      this.fixCamera();
      // The big screen may change size (window, full screen): fit the whole garden again.
      phaser.scale.on(Phaser.Scale.Events.RESIZE, () => this.fixCamera());
    }
    if (behaviour.walksOnTap && this.self) {
      phaser.input.on('pointerup', (pointer: Phaser.Input.Pointer) =>
        this.onTap(pointer.worldX, pointer.worldY),
      );
    }
  }

  private cssScreen() {
    const { width, height } = this.phaser.scale.gameSize;
    return { width: width / this.density, height: height / this.density };
  }

  /** Venue camera: the whole garden at the largest whole-number zoom, centred. */
  private fixCamera(): void {
    const plan = cameraFor(this.variant, this.cssScreen());
    this.zoom = plan.zoom;
    const camera = this.phaser.cameras.main;
    camera.setZoom(plan.zoom * this.density);
    const centre = plan.centre ?? { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 };
    camera.centerOn(centre.x, centre.y);
  }

  /** The Phaser side of the guest camera rules (GuestCamera in view-variant.ts). */
  private createCameraDriver(self: Actor): CameraDriver {
    const camera = this.phaser.cameras.main;
    return {
      followSelf: (zoom) => {
        camera.resetFX(); // Walking away cancels any unfinished landmark pan.
        camera.setZoom(zoom * this.density);
        camera.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
        camera.startFollow(self.container, true);
      },
      holdOn: (centre, zoom) => {
        camera.stopFollow();
        camera.resetFX(); // an unfinished focus pan must not move it off the centre
        // Bounds would pin a zoomed-out view to the top-left corner instead of centring it.
        camera.removeBounds();
        camera.setZoom(zoom * this.density);
        camera.centerOn(centre.x, centre.y);
      },
      recenterFocus: (point, zoom) => {
        camera.stopFollow();
        camera.resetFX();
        camera.setZoom(zoom * this.density);
        camera.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
        camera.centerOn(point.x, point.y);
      },
      moveTo: (point, zoom) => {
        camera.stopFollow();
        // From the whole-garden view: back to the play zoom and the garden's edges first.
        camera.setZoom(zoom * this.density);
        camera.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
        if (prefersReducedMotion()) camera.centerOn(point.x, point.y);
        else camera.pan(point.x, point.y, 300, 'Sine.easeInOut', true);
      },
      screen: () => this.cssScreen(),
    };
  }

  /** The canvas side of C4 showWholeGarden; nothing on the venue screen. */
  private showWholeGarden(on: boolean): void {
    this.guestCamera?.showWholeGarden(on);
  }

  private textResolution(): number {
    // Name plates drawn in the whole-garden view stay sharp at zoom 2 afterwards.
    const zoom = this.guestCamera ? Math.max(GUEST_ZOOM, this.guestCamera.zoom()) : this.zoom;
    return Math.max(2, Math.ceil(this.density * zoom));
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

    this.map.rows.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;
        if (isPathTile(this.map, x, y)) {
          if (this.hasTexture('path'))
            add
              .image(px, py, 'path', pathFrame(this.map, x, y))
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
            .image(px, py, 'fence', fenceFrame(this.map, x, y))
            .setOrigin(0)
            .setDepth(py + TILE_SIZE);
        }
        if (ch === ',' && this.hasTexture('flowers')) {
          add
            .image(px, py, 'flowers', tileHash(x, y) % 3)
            .setOrigin(0)
            .setDepth(1);
        }
        // Ornament props replace existing blocked footprints instead of taking flower plots.
        const walk = this.room === 'memory-walk';
        if (ch === '#' && !walk && y === this.map.height - 1 && (x === 14 || x === 20) && this.hasTexture('lantern')) {
          add.image(px + TILE_SIZE / 2, py + 12, 'lantern').setOrigin(0.5, 1).setDepth(1.1);
          this.lampHeads.push({ x: px + TILE_SIZE / 2, y: py + 12 - 45 });
        }
        if (ch === 'b' && walk && (y === 14 || y === 3) && this.hasTexture('lantern')) {
          add.image(px + TILE_SIZE / 2, py + TILE_SIZE, 'lantern').setOrigin(0.5, 1).setDepth(1.1);
          this.lampHeads.push({ x: px + TILE_SIZE / 2, y: py + TILE_SIZE - 45 });
        } else if (ch === 'b' && (walk || y === 2 || y === 15) && this.hasTexture('planter')) {
          add.image(px + TILE_SIZE / 2, py + TILE_SIZE, 'planter').setOrigin(0.5, 1).setDepth(py + TILE_SIZE);
        } else if (ch === 'b' && nature) {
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
        if (ch === 'M' && walk && this.hasTexture('backdrop')) {
          add.image(px + TILE_SIZE / 2, py + TILE_SIZE, 'backdrop').setOrigin(0.5, 1).setDepth(py + TILE_SIZE);
        } else if (ch === 'M' && this.hasTexture('plum')) {
          // The couple's plum tree (GAR-008): a 3 x 3 sprite whose bottom-centre tile is the trunk.
          add
            .image(px - TILE_SIZE, py - 2 * TILE_SIZE, 'plum')
            .setOrigin(0)
            .setDepth(py + TILE_SIZE);
        }
        if (ch === 'B' && row[x - 1] !== 'B' && walk && x < this.map.width / 2 && this.hasTexture('photoTable')) {
          add.image(px, py + TILE_SIZE, 'photoTable').setOrigin(0, 1).setDepth(py + TILE_SIZE);
        } else if (ch === 'B' && row[x - 1] !== 'B' && walk && this.hasTexture('memoryBench')) {
          add.image(px, py + TILE_SIZE, 'memoryBench').setOrigin(0, 1).setDepth(py + TILE_SIZE);
        } else if (ch === 'B' && row[x - 1] !== 'B' && this.hasTexture('bench')) {
          add
            .image(px, py, 'bench')
            .setOrigin(0)
            .setDepth(py + TILE_SIZE);
        }
        if (ch === 'P' && row[x + 2] === 'P' && walk && this.hasTexture('gate')) {
          add.image(px, py + TILE_SIZE, 'gate').setOrigin(0, 1).setDepth(py + TILE_SIZE);
        } else if (ch === 'P' && row[x + 2] === 'P' && this.hasTexture('arch')) {
          // The 3 x 3 arch sits on its two pillars and the opening between them.
          add
            .image(px, py - 2 * TILE_SIZE, 'arch')
            .setOrigin(0)
            .setDepth(py + TILE_SIZE);
        }
      });
    });
  }

  /** Dynamic pixel-style framed labels: ivory and sage signs, sage name badges and rose flower tags. */
  private plate(x: number, y: number, text: string, kind: 'sign' | 'own' | 'guest' | 'flower'): Phaser.GameObjects.Container {
    const sign = kind === 'sign';
    const theme = GARDEN_PLATES[kind];
    const label = this.phaser.add.text(0, -3, text, {
      fontFamily: NAME_FONT, fontSize: sign ? '10px' : '8px',
      fontStyle: sign ? 'bold' : 'normal', color: theme.ink, resolution: this.textResolution(),
    }).setOrigin(0.5, 1);
    const w = Math.ceil(label.width) + (sign ? 18 : 10);
    const h = Math.ceil(label.height) + 7;
    const g = this.phaser.add.graphics();
    g.fillStyle(0x3e5440, 0.22).fillRoundedRect(-w / 2 + 1, -h + 2, w, h, 4);
    g.fillStyle(theme.line).fillRoundedRect(-w / 2, -h, w, h, 4);
    g.fillStyle(theme.fill).fillRoundedRect(-w / 2 + 1, -h + 1, w - 2, h - 2, 3);
    g.fillStyle(theme.trim).fillRect(-w / 2 + 4, -h + 2, w - 8, 1);
    if (sign) {
      g.fillStyle(0xa8b99a).fillRect(-w / 2 + 4, -h / 2, 2, 2).fillRect(w / 2 - 6, -h / 2, 2, 2);
    }
    return this.phaser.add.container(x, y, [g, label]);
  }

  private drawRoomSigns(): void {
    const { x, y } = roomPortal(this.room);
    if (this.room === 'garden') {
      const entry = this.map.entryPosition;
      this.plate(entry.x, entry.y - 65, ROOM_LABELS.garden, 'sign').setDepth(LAYER_LABEL_DEPTH);
      if (this.hasTexture('gate')) this.phaser.add.image(x, y + 12, 'gate').setOrigin(0.5, 1).setDepth(y + 12);
      const fountain = GARDEN_FOUNTAIN_POINT;
      if (this.hasTexture('fountain')) {
        this.phaser.add.image(fountain.x, fountain.y - 8, 'fountain').setOrigin(0.5, 1).setDepth(fountain.y - 8);
        this.fountainWater = this.phaser.add.graphics().setPosition(fountain.x,fountain.y - 68).setDepth(fountain.y - 7);
      }
      this.plate(fountain.x, fountain.y - 72, '소원 분수', 'sign').setDepth(LAYER_LABEL_DEPTH);
    }
    const signY = y - (this.room === 'garden' ? 84 : 80);
    const sign = this.plate(x, signY, ROOM_LABELS[otherRoom(this.room)], 'sign').setDepth(LAYER_LABEL_DEPTH);
    this.portalGlow = {
      graphics: this.phaser.add.graphics().setDepth(LAYER_LABEL_DEPTH + 1),
      x, y: signY - 9, halfWidth: sign.getBounds().width / 2 + 5,
    };
    if (this.room === 'memory-walk') {
      if (this.options.onPhotoZone && this.hasTexture('backdrop') && this.hasTexture('bride') && this.hasTexture('groom')) {
        const backdrop = tileCenter(this.map.plumTrunk);
        const bottom = backdrop.y + TILE_SIZE / 2;
        // A single anchored group sheet keeps the dancing hands joined. A
        // missing optional sheet degrades to the original posed couple.
        if (this.hasTexture('coupleDance')) {
          this.coupleDance = this.phaser.add.sprite(backdrop.x, bottom - 3, 'coupleDance', 0)
            .setOrigin(0.5, 50 / 56).setDepth(bottom + 1);
        } else {
          this.phaser.add.sprite(backdrop.x - 24, bottom - 3, 'bride', 0).setOrigin(0.5, 0.875).setDepth(bottom + 1);
          this.phaser.add.sprite(backdrop.x + 24, bottom - 3, 'groom', 0).setOrigin(0.5, 0.875).setDepth(bottom + 1);
        }
        this.plate(backdrop.x, bottom - 96, '진용 · 소정 포토존', 'sign').setDepth(LAYER_LABEL_DEPTH);
      }
      const props = [
        { key: 'album', point: MEMORY_GALLERY_POINT, label: '추억 앨범', height: 64 },
        { key: 'letters', point: MEMORY_LETTERS_POINT, label: '축하 우체통', height: 56 },
      ];
      for (const prop of props) {
        const { x: px, y: py } = prop.point;
        if (this.hasTexture(prop.key)) this.phaser.add.image(px, py - 8, prop.key).setOrigin(0.5, 1).setDepth(py - 8);
        this.plate(px, py - prop.height - 12, prop.label, 'sign').setDepth(LAYER_LABEL_DEPTH);
      }
    }
  }

  private clearWish(): void {
    this.wishTween?.remove();
    this.wishTween = null;
    this.wishEffect?.destroy();
    this.wishEffect = null;
  }

  wish(): void {
    if (this.room !== 'garden' || this.wishEffect || !this.options.onFountain) return;
    const { x, y } = GARDEN_FOUNTAIN_POINT;
    // Frame the fountain and the rising hearts together, even on short landscape screens.
    this.guestCamera?.focus({ x, y: y - 43 });
    this.wishCameraFocused = true;
    const effect = this.phaser.add.graphics().setDepth(LAYER_LABEL_DEPTH + 1).setPosition(x, y - WISH_WATER_Y);
    this.wishEffect = effect;
    const reduced = prefersReducedMotion();
    const draw = (progress: number) => {
      const frame = wishFrame(progress, reduced);
      effect.clear();
      // Soft rose-gold ripples on the water, with a bright inner reflection.
      for (const { width, alpha } of frame.ripples) {
        effect.lineStyle(2, 0xe9b88a, alpha).strokeEllipse(0, 2, width, width * .28);
        effect.lineStyle(1, 0xfff2c9, alpha).strokeEllipse(0, 2, width - 8, (width - 8) * .28);
      }
      for (const spark of frame.sparks) {
        const { x, y, size, alpha } = spark;
        effect.fillStyle(0xf0c995, alpha).fillRect(x - size, y - size * 3, size * 2, size * 6)
          .fillRect(x - size * 3, y - size, size * 6, size * 2);
        effect.fillStyle(0xfff9dc, alpha).fillRect(x - size, y - size, size * 2, size * 2);
      }
      for (const heart of frame.hearts) {
        const { x, y, size: u, alpha } = heart;
        // Stepped pixel edges, warm outline and cream highlight.
        effect.fillStyle(0xa96775, alpha)
          .fillRect(x - 4 * u, y - 2 * u, 8 * u, 4 * u)
          .fillRect(x - 3 * u, y - 3 * u, 2 * u, u)
          .fillRect(x + u, y - 3 * u, 2 * u, u)
          .fillRect(x - 3 * u, y + 2 * u, 6 * u, u)
          .fillRect(x - 2 * u, y + 3 * u, 4 * u, u)
          .fillRect(x - u, y + 4 * u, 2 * u, u);
        effect.fillStyle(0xe6a2b3, alpha)
          .fillRect(x - 3 * u, y - 2 * u, 2 * u, 3 * u)
          .fillRect(x + u, y - 2 * u, 2 * u, 3 * u)
          .fillRect(x - 3 * u, y - u, 6 * u, 2 * u)
          .fillRect(x - 2 * u, y + u, 4 * u, 2 * u)
          .fillRect(x - u, y + 3 * u, 2 * u, u);
        effect.fillStyle(0xffe7d0, alpha).fillRect(x - 3 * u, y - 2 * u, u, u);
      }
    };
    draw(0);
    this.wishTween = this.phaser.tweens.addCounter({
      from: 0, to: 1, duration: WISH_DURATION_MS,
      onUpdate: (tween) => { draw(tween.getValue() ?? 0); },
      onComplete: () => {
        this.wishTween = null;
        this.clearWish();
        // Return gently to the guest, unless they already started walking elsewhere.
        if (this.wishCameraFocused && this.self) {
          this.guestCamera?.focus({ x: this.self.container.x, y: this.self.container.y });
        }
        this.wishCameraFocused = false;
      },
    });
    this.options.onWish?.();
  }

  stopWalk(): void { this.path = []; }

  walkTo(position: Position): void {
    if (!this.self) return;
    this.path = findPath(this.map, tileOf(this.self.container), tileOf(position)).slice(1);
  }

  private makeActor(nickname: string, avatar: AvatarConfig, position: Position, own = false): Actor {
    const label = this.plate(0, -FRAME_HEIGHT + 6, nickname, own ? 'own' : 'guest');
    const container = this.phaser.add.container(position.x, position.y, [label]);
    container.setDepth(position.y);
    const actor: Actor = { container, target: position, facing: 'front', moving: false, motionSince: 0, walkedDistance: 0, namePlate: label };
    void this.attachAvatar(actor, avatar);
    return actor;
  }

  showBubble(guestId: string, text: string): void {
    const actor = this.options.self?.guestId === guestId ? this.self : this.others.get(guestId);
    if (!actor) return;
    actor.bubbleTimer?.remove(false);
    actor.bubble?.destroy();
    const sticker = GARDEN_REACTIONS.find(([emoji]) => emoji === text)?.[1];
    const label = sticker && this.hasTexture(sticker)
      ? this.phaser.add.image(0, -8, sticker).setDisplaySize(24, 24).setOrigin(0.5, 1)
      : this.phaser.add.text(0, -8, text, {
        fontFamily: NAME_FONT,
        fontSize: '10px',
        color: GARDEN_PLATES.bubble.ink,
        align: 'center',
        wordWrap: { width: 104, useAdvancedWrap: true },
        resolution: this.textResolution(),
      })
      .setOrigin(0.5, 1);
    const width = Math.max(30, label.displayWidth + 12);
    const height = label.displayHeight + 10;
    const frame = this.phaser.add.graphics();
    const left = -Math.ceil(width / 2);
    const top = -Math.ceil(height) - 4;
    // Two-pixel clipped corners and a stepped tail keep the world-space speech label crisp.
    frame.fillStyle(GARDEN_PLATES.bubble.line).fillRect(left + 2, top, width - 4, height)
      .fillRect(left, top + 2, width, height - 4).fillRect(-4, -5, 8, 3)
      .fillRect(-3, -2, 6, 2).fillRect(-1, 0, 2, 2);
    frame.fillStyle(GARDEN_PLATES.bubble.fill).fillRect(left + 2, top + 1, width - 4, height - 2)
      .fillRect(left + 1, top + 2, width - 2, height - 4)
      .fillRect(-3, -5, 6, 3).fillRect(-2, -2, 4, 2);
    frame.fillStyle(0xfff5e4).fillRect(left + 3, top + 2, width - 6, 1);
    const bubble = this.phaser.add.container(0, -FRAME_HEIGHT - 8, [frame, label]);
    actor.container.add(bubble);
    actor.bubble = bubble;
    actor.bubbleTimer = this.phaser.time.delayedCall(BUBBLE_DURATION_MS, () => {
      if (bubble.active) bubble.destroy();
      delete actor.bubble;
      delete actor.bubbleTimer;
    });
  }

  updateAvatar(guestId: string, avatar: AvatarConfig): void {
    const actor = this.options.self?.guestId === guestId ? this.self : this.others.get(guestId);
    if (actor) void this.attachAvatar(actor, avatar);
  }

  private async attachAvatar(actor: Actor, avatar: AvatarConfig): Promise<void> {
    const signature = JSON.stringify(avatar);
    if (actor.avatarSignature === signature) return;
    actor.avatarSignature = signature;
    const revision = (actor.avatarRevision ?? 0) + 1;
    actor.avatarRevision = revision;
    const { container } = actor;
    const sheet = await composeAvatar(avatar.parts, {
      approvedAssetIds: new Set(this.options.approvedAssetIds),
      loadLayer: loadImage,
      createCanvas: () => document.createElement('canvas'),
    });
    if (!container.active || actor.avatarRevision !== revision) return;
    if (!sheet) { delete actor.avatarSignature; return; }
    const key = `avatar-${(this.avatarCounter += 1)}`;
    const texture = this.phaser.textures.addCanvas(key, sheet);
    if (!texture) return;
    for (let row = 0; row < SHEET_ROWS; row += 1)
      for (let col = 0; col < SHEET_COLUMNS; col += 1)
        texture.add(`pose-${row}-${col}`, 0, col * FRAME_WIDTH, row * FRAME_HEIGHT, FRAME_WIDTH, FRAME_HEIGHT);
    const pose = avatarFrame(actor.facing, false, 0, true);
    const sprite = this.phaser.add.image(0, 0, key, pose.name).setFlipX(pose.flipX).setOrigin(0.5, AVATAR_ORIGIN_Y);
    actor.avatarSprite?.destroy();
    if (actor.avatarKey) this.phaser.textures.remove(actor.avatarKey);
    actor.avatarKey = key;
    actor.avatarSprite = sprite;
    container.addAt(sprite, actor.shadow ? 1 : 0);
    const ground = shadowGround(this.map, container);
    if (!actor.shadow && this.hasTexture(`shadow-${ground}`)) {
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
    const ground = shadowGround(this.map, actor.container);
    if (ground === actor.ground) return;
    actor.ground = ground;
    actor.shadow.setTexture(`shadow-${ground}`);
  }

  private onTap(worldX: number, worldY: number): void {
    const self = this.self;
    if (!self) return; // only wired up when there is an own avatar
    if (!this.tapped) {
      this.tapped = true;
      this.options.onFirstTap();
    }
    const portal = roomPortal(this.room);
    if (this.options.onPortal && Math.abs(worldX - portal.x) <= 48 &&
      worldY >= portal.y - 105 && worldY <= portal.y + 12) {
      this.options.onPortal();
      return;
    }
    if (this.room === 'memory-walk') {
      const tapped = (p: Position, halfWidth: number, height: number) =>
        Math.abs(worldX - p.x) <= halfWidth && worldY >= p.y - height - 23 && worldY <= p.y;
      // The wedding portraits remain a distinct central photo zone.
      const backdrop = tileCenter(this.map.plumTrunk);
      if (this.options.onPhotoZone && Math.abs(worldX - backdrop.x) <= 48 &&
          worldY >= backdrop.y - 100 && worldY <= backdrop.y + TILE_SIZE / 2) {
        this.path = []; this.options.onPhotoZone(); return;
      }
      if (this.options.onGallery && tapped(MEMORY_GALLERY_POINT, 40, 64)) {
        this.path = []; this.options.onGallery(); return;
      }
      if (this.options.onLetters && tapped(MEMORY_LETTERS_POINT, 30, 56)) {
        this.path = []; this.options.onLetters(); return;
      }
    }
    const fountain = GARDEN_FOUNTAIN_POINT;
    if (this.room === 'garden' && this.options.onFountain && Math.abs(worldX - fountain.x) <= 40 &&
        worldY >= fountain.y - 83 && worldY <= fountain.y) {
      this.path = []; this.options.onFountain(); return;
    }
    this.options.onManualWalk?.();
    const from = tileOf({
      x: Math.round(self.container.x),
      y: Math.round(self.container.y),
    });
    const to = tileOf({ x: Math.floor(worldX), y: Math.floor(worldY) });
    // C4 garden layers see the tap first; a layer may keep the avatar where it is.
    const layerTap = this.interceptor?.(to);
    if (layerTap?.handled && !layerTap.walk) return;
    this.path = findPath(this.map, from, to).slice(1);
  }

  setTapInterceptor(intercept: TapInterceptor | null): void {
    this.interceptor = intercept;
  }

  createLayerHost(): LayerHostHandle {
    const host = new LayerHost(this.canvas, this.map);
    this.hosts.add(host);
    return host;
  }

  /** The Phaser side of every layer host (layer-host.ts). */
  private createCanvas(): LayerCanvas {
    const world = this.phaser;
    let previousStep = { x: 0, y: 0 };
    let entrance = -1;
    let dancing = false;
    const drawn = (object: Phaser.GameObjects.GameObject): LayerDrawing => ({
      destroy: () => object.destroy(),
    });
    return {
      sheet: (asset, frame, file) => this.layerSheet(asset, frame, file),
      hasFrame: (key, frame) => world.textures.get(key).has(String(frame)),
      image: (key, frame, x, y, depth) => {
        const sprite = world.add.image(x, y, key, frame).setOrigin(0).setDepth(depth);
        if (key.startsWith('layer-CHR-011-')) {
          if (this.variant === 'venue' && frame) this.gathering = { x: x + 48, y: y + 56 };
          dancing = frame !== 0;
          if (frame === 1 && entrance < 0 && !this.reduceMotion?.matches) {
            entrance = 0;
            previousStep = {x:0, y:84};
          }
          // Slide between the authored steps. A still portrait never starts a tween.
          const dx = [0, 0, -5, -10, -5, 5, 10, 5, -4, 4][frame] ?? 0;
          const dy = entrance >= 0 && entrance < 5 && frame
            ? [67,50,33,16,0][entrance++]!
            : [0, 0, -2, 0, -2, -2, 0, -2, -3, -3][frame] ?? 0;
          if (frame && (dx || dy || previousStep.x || previousStep.y)) {
            sprite.setPosition(x + previousStep.x, y + previousStep.y);
            world.tweens.add({ targets: sprite, x: x + dx, y: y + dy, duration: previousStep.y > 10 ? 285 : 290, ease: 'Sine.easeInOut' });
          }
          previousStep = {x:dx, y:dy};
          return { destroy: () => { world.tweens.killTweensOf(sprite); sprite.destroy();
            this.gathering = null;
            dancing=false;
            queueMicrotask(() => { if(!dancing){entrance=-1;previousStep={x:0,y:0}} }); } };
        }
        if (this.variant === 'guest' && key === 'layer-INT-007' && frame < FLOWER_STYLES.length) {
          this.breezyFlowers.set(sprite, frame);
          return { destroy: () => { this.breezyFlowers.delete(sprite); sprite.destroy(); } };
        }
        return drawn(sprite);
      },
      mark: (tile, kind) => drawn(this.drawMark(tile, kind)),
      label: (tile, text) => drawn(this.drawLabel(tile, text)),
      focusTile: (tile) => this.focusTile(tile),
      stopAndGetGuestTile: () => {
        if (!this.self) return null;
        this.options.onManualWalk?.();
        this.path = [];
        return tileOf({
          x: Math.floor(this.self.container.x),
          y: Math.floor(this.self.container.y),
        });
      },
      wholeGarden: (on) => this.showWholeGarden(on),
      forget: (host) => this.hosts.delete(host),
    };
  }

  /**
   * The texture key of an approved sheet cut into `frame`-sized frames for layers, loading
   * it on first use. 32 x 32 sheets keep the key `layer-<id>`; other frame sizes get their
   * own key, so one asset is loaded once per frame size; a `file` of a folder entry gets its
   * own key too (layerSheetSource). null when the catalog did not approve the asset (FR13.1),
   * the file is not one the catalog lists (logged), or it failed to load.
   */
  private layerSheet(assetId: string, frame: FrameSize, file?: string): LayerSheet | null {
    const source = layerSheetSource(this.options.assets, this.approvedIds, assetId, frame, file);
    if (!source.ok) {
      reportLayerRefusal(source.error);
      return null;
    }
    const { key, url } = source.value;
    if (this.hasTexture(key)) return { key, loaded: true };
    const state = this.layerSheets.get(key);
    if (state === 'failed') return null;
    if (!state) this.loadLayerSheet(assetId, key, url, frame);
    return { key, loaded: false };
  }

  private loadLayerSheet(assetId: string, key: string, url: string, frame: FrameSize): void {
    this.layerSheets.set(key, 'loading');
    const load = this.phaser.load;
    load.spritesheet(key, url, { frameWidth: frame.width, frameHeight: frame.height });
    load.once(`filecomplete-spritesheet-${key}`, () => {
      this.layerSheets.set(key, 'loaded');
      for (const host of this.hosts) host.drawWaiting(key);
    });
    const onError = (file: Phaser.Loader.File) => {
      if (file.key !== key) return;
      load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, onError);
      this.layerSheets.set(key, 'failed');
      console.error(`[garden] could not load ${assetId} for a garden layer`);
    };
    load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, onError);
    load.start();
  }

  private drawMark(tile: Tile, kind: GardenMarkKind): Phaser.GameObjects.Graphics {
    const { x, y } = tileCenter(tile);
    const g = this.phaser.add.graphics().setDepth(LAYER_MARK_DEPTH);
    if (kind === 'ring') {
      // Dashed Paper ring: 12 dashes around the tile centre.
      g.lineStyle(2, PAPER, 1);
      for (let i = 0; i < 12; i += 1) {
        const start = (i * Math.PI) / 6;
        g.beginPath();
        g.arc(x, y, 13, start, start + Math.PI / 12);
        g.strokePath();
      }
    } else {
      g.fillStyle(PAPER, 1).fillCircle(x, y, 7);
      g.lineStyle(2, FOREST_DEEP, 1);
      g.lineBetween(x - 4, y, x + 4, y);
      g.lineBetween(x, y - 4, x, y + 4);
    }
    return g;
  }

  private drawLabel(tile: Tile, text: string): Phaser.GameObjects.Container {
    const { x } = tileCenter(tile);
    return this.plate(x, tile.y * TILE_SIZE - 2, text, 'flower').setDepth(LAYER_LABEL_DEPTH);
  }

  /**
   * Camera to the tile at zoom 2, also from the whole-garden view; when the avatar next
   * walks, the camera goes back to what it showed before. The venue camera stays fixed.
   */
  focusTile(tile: Tile): void {
    this.guestCamera?.focus(tileCenter(tile));
  }

  setMood(mood: GardenMood, enabled: boolean): void {
    this.breezeEnabled = enabled;
    this.ambience?.setMood(mood, enabled);
  }

  tick(time: number, delta: number): void {
    this.ambience?.update(time);
    const reduced = this.reduceMotion?.matches === true || document.hidden;
    if (time - this.lastBreeze >= 220) {
      this.lastBreeze = time;
      const view = this.phaser.cameras.main.worldView;
      const still = reduced || !this.breezeEnabled;
      for (const [sprite, base] of this.breezyFlowers) {
        if (!still && !view.contains(sprite.x + 16, sprite.y + 16)) continue;
        const phase = still ? 0 : [0, 1, 0, 2][(Math.floor(time / 660) + Math.floor(sprite.x / TILE_SIZE)) % 4]!;
        const frame = base + phase * FLOWER_STYLES.length;
        if (sprite.texture.has(String(frame)) && String(sprite.frame.name) !== String(frame)) sprite.setFrame(frame);
      }
    }
    if (this.self) {
      const { x, y } = this.self.container;
      this.walkSelf(this.self, delta);
      this.updatePose(this.self, this.self.container.x - x, this.self.container.y - y, time, reduced);
      this.sender.update({ x: this.self.container.x, y: this.self.container.y }, time);
      this.updateAvatarAnchor(time);
    }
    this.updateDecor(time, reduced);
    let seat = 0;
    for (const actor of this.others.values()) {
      const { x, y } = actor.container;
      actor.namePlate.setVisible(!this.gathering);
      if (this.gathering) {
        const i = seat++;
        const column = Math.floor(i / 2) % 5;
        const row = Math.floor(i / 10);
        const tx = this.gathering.x + (i % 2 ? 1 : -1) * (62 + column * 30);
        const ty = this.gathering.y - 18 + row * 33 - column * 6;
        const amount = reduced ? 1 : Math.min(1, delta * 0.004 + 1 / Math.max(1, Math.hypot(tx-x,ty-y)));
        actor.container.setPosition(x+(tx-x)*amount, y+(ty-y)*amount).setDepth(ty);
        if (amount === 1) actor.facing = 'front';
        this.updatePose(actor,actor.container.x-x,actor.container.y-y,time,reduced);
        continue;
      }
      this.walkRemote(actor, delta);
      this.updatePose(actor, actor.container.x - x, actor.container.y - y, time, reduced);
    }
  }

  private updatePose(actor: Actor, dx: number, dy: number, time: number, reduced: boolean): void {
    const moving = Math.abs(dx) + Math.abs(dy) >= 0.001;
    const facing = facingFor(dx, dy, actor.facing);
    if (moving !== actor.moving || facing !== actor.facing) actor.motionSince = time;
    actor.moving = moving;
    actor.facing = facing;
    if (moving) actor.walkedDistance = (actor.walkedDistance + Math.hypot(dx, dy)) % 28;
    const pose = moving
      ? walkingPose(facing, actor.walkedDistance, reduced)
      : { ...avatarFrame(facing, false, time - actor.motionSince, reduced), offsetY: 0 };
    const sprite = actor.avatarSprite;
    if (sprite && sprite.frame.name !== pose.name) sprite.setFrame(pose.name);
    if (sprite && sprite.flipX !== pose.flipX) sprite.setFlipX(pose.flipX);
    if (sprite && sprite.y !== pose.offsetY) sprite.setY(pose.offsetY);
  }

  private updateAvatarAnchor(time: number): void {
    if (!this.self || !this.options.onAvatarAnchor || time - this.lastAnchorUpdate < 70) return;
    this.lastAnchorUpdate = time;
    const camera = this.phaser.cameras.main;
    const zoom = camera.zoom / this.density;
    const { width, height } = this.cssScreen();
    const x = Math.round((this.self.container.x - camera.worldView.x) * zoom);
    const y = Math.round((this.self.container.y - 52 - camera.worldView.y) * zoom);
    const nameWidth = Math.round(this.self.namePlate.getBounds().width * zoom);
    const anchor: AvatarAnchor | null = x >= 24 && x <= width - 24 && y >= 22 && y <= height - 22
      ? { x, y, width: Math.max(60, Math.min(width - 16, nameWidth + 48)) } : null;
    const key = anchor ? `${anchor.x}:${anchor.y}:${anchor.width}` : 'hidden';
    if (key !== this.lastAnchorKey) {
      this.lastAnchorKey = key;
      this.options.onAvatarAnchor(anchor);
    }
  }

  private updateDecor(time: number, reduced: boolean): void {
    const water = this.fountainWater;
    if (water && !document.hidden && time - this.waterTick >= 65) {
      this.waterTick = time;
      water.clear();
      for (const drop of fountainDrops(time, reduced)) {
        water.fillStyle(0x7dbbc3, drop.alpha).fillRect(drop.x-1, drop.y, 3, 4);
        water.fillStyle(0xe6ffff, drop.alpha).fillRect(drop.x, drop.y, 2, 3);
      }
      for (const side of [-1,1]) {
        const t = (time / 1120 + (side > 0 ? .4 : 0)) % 1;
        water.lineStyle(1, 0xf2ffff, Math.sin(t*Math.PI)*.95)
          .strokeEllipse(20*side, 38, reduced ? 10 : 5 + 12*t, 4);
      }
    }
    if (time - this.lastDecor < 70) return;
    this.lastDecor = time;
    if (this.portalGlow) {
      const { graphics, x, y, halfWidth } = this.portalGlow;
      graphics.clear();
      for (const [side, phase] of [[-1, 0], [1, 1.7]] as const) {
        const alpha = reduced ? .72 : .34 + .48 * (.5 + .5 * Math.sin(time / 600 + phase));
        const sx = Math.round(x + side * halfWidth), sy = y + side * 2;
        graphics.fillStyle(0xe7b96d, alpha)
          .fillRect(sx - 1, sy - 4, 2, 8).fillRect(sx - 4, sy - 1, 8, 2);
        graphics.fillStyle(0xfff5d9, alpha).fillRect(sx - 1, sy - 1, 2, 2);
      }
    }
    if (this.coupleDance && this.self) {
      const point = MEMORY_PHOTO_POINT;
      const near = Math.hypot(this.self.container.x - point.x, this.self.container.y - point.y) <= TILE_SIZE * 3.5;
      if (near && !this.coupleNear) this.danceStarted = time;
      this.coupleNear = near;
      const frame = coupleDanceFrame(near, time - this.danceStarted, reduced);
      const center = tileCenter(this.map.plumTrunk);
      const angle = (time - this.danceStarted) * Math.PI / 1200;
      const sway = near && !reduced ? Math.sin(angle) : 0;
      this.coupleDance.setPosition(center.x + Math.round(sway * 10),
        center.y + TILE_SIZE / 2 - 3 - Math.round(3 * Math.abs(sway)));
      if (String(this.coupleDance.frame.name) !== String(frame)) this.coupleDance.setFrame(frame);
    }
  }

  private walkSelf(self: Actor, delta: number): void {
    let budget = (WALK_PX_PER_SECOND * delta) / 1000;
    const c = self.container;
    // A focused tile gives way on the next step (GuestCamera).
    if (this.path.length > 0) {
      this.wishCameraFocused = false;
      this.guestCamera?.selfWalking();
    }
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
    this.updateShadow(self);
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
    for (const actor of this.others.values()) {
      actor.bubbleTimer?.remove(false);
      actor.container.destroy();
      if (actor.avatarKey) this.phaser.textures.remove(actor.avatarKey);
    }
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
    const actor = this.others.get(guestId);
    actor?.bubbleTimer?.remove(false);
    actor?.container.destroy();
    if (actor?.avatarKey) this.phaser.textures.remove(actor.avatarKey);
    this.others.delete(guestId);
  }

  resetSelf(): void {
    this.path = [];
    if (!this.self) return;
    const position = this.options.initialPosition ?? this.map.entryPosition;
    this.self.container.setPosition(position.x, position.y);
    this.updateShadow(this.self);
  }

  destroy(): void {
    this.clearWish();
    for (const host of [...this.hosts]) host.dispose();
    this.interceptor = null;
    this.phaser.game.destroy(true);
  }
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}
