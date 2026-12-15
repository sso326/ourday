/**
 * Size after shrinking to a long edge (BR3.2): the aspect ratio is kept, a picture
 * already within the limit keeps its size (never enlarged). Used by the guest screen
 * before sending and by tests; the server lets sharp do the same with
 * `fit: 'inside', withoutEnlargement: true` and stores the size sharp reports.
 */
export interface Size {
  readonly width: number;
  readonly height: number;
}

export function fitInside(size: Size, longEdge: number): Size {
  const { width, height } = size;
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const long = Math.max(width, height);
  if (long <= longEdge) return { width, height };
  const scale = longEdge / long;
  return width >= height
    ? { width: longEdge, height: Math.max(1, Math.round(height * scale)) }
    : { width: Math.max(1, Math.round(width * scale)), height: longEdge };
}
