/**
 * Builds one avatar texture from its layer sheets (garden-avatar.md §6, approved O-4):
 * the layers are stacked once, bottom to top, into a single 192 x 144 sheet
 * (columns idle0, idle1, walk0-3; rows front, back, right; frames 32 x 48).
 * If any layer or base asset is not approved in the catalog, nothing is drawn (BR3.3).
 */
import type { AvatarSlot } from '@contracts/guest-identity';
import { AVATAR_BASE_ASSET_IDS, avatarLayers } from '../../domain/avatar-options';
import { pixelAssetRevision } from '../asset-files';

export const FRAME_WIDTH = 32;
export const FRAME_HEIGHT = 48;
export const SHEET_COLUMNS = 6;
export const SHEET_ROWS = 3;
export const SHEET_WIDTH = FRAME_WIDTH * SHEET_COLUMNS;
export const SHEET_HEIGHT = FRAME_HEIGHT * SHEET_ROWS;

export interface CanvasLike {
  width: number;
  height: number;
  getContext(
    kind: '2d',
  ): Pick<CanvasRenderingContext2D, 'drawImage' | 'imageSmoothingEnabled'> | null;
}

export type LoadLayer = (url: string) => Promise<CanvasImageSource>;

export interface ComposeOptions<C extends CanvasLike> {
  readonly approvedAssetIds: ReadonlySet<string>;
  readonly loadLayer: LoadLayer;
  readonly createCanvas: () => C;
}

/** True when every asset this avatar needs is approved. */
export function canCompose(
  parts: Readonly<Record<AvatarSlot, string>>,
  approved: ReadonlySet<string>,
): boolean {
  if (!AVATAR_BASE_ASSET_IDS.every((id) => approved.has(id))) return false;
  return avatarLayers(parts).every((layer) => approved.has(layer.assetId));
}

/** The composed sheet, or null when an asset is not approved or a layer cannot be drawn. */
export async function composeAvatar<C extends CanvasLike>(
  parts: Readonly<Record<AvatarSlot, string>>,
  options: ComposeOptions<C>,
): Promise<C | null> {
  if (!canCompose(parts, options.approvedAssetIds)) return null;
  const layers = avatarLayers(parts);
  let images: CanvasImageSource[];
  try {
    images = await Promise.all(layers.map((layer) => options.loadLayer(`/${layer.path}`)));
  } catch {
    return null;
  }
  const canvas = options.createCanvas();
  canvas.width = SHEET_WIDTH;
  canvas.height = SHEET_HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.imageSmoothingEnabled = false;
  for (const image of images) context.drawImage(image, 0, 0);
  return canvas;
}

/** Browser image loader (same origin, approved paths only). */
export const loadImage: LoadLayer = (url) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`layer failed to load: ${url}`));
    image.src = pixelAssetRevision(url);
  });
