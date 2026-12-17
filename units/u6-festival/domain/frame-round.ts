/**
 * The celebration frame's data and one round of it (entities.md FrameItem, FramePool,
 * FrameCycle, FrameRound; functional-spec W3; rules.md BR1.3, BR1.4, BR1.10).
 *
 * build_round, as written in the functional spec:
 * - take the messages and the (still valid) photos not yet shown in this cycle, each
 *   shuffled; when both are used up, the cycle starts again with everything;
 * - put a message, then a photo, in turn; when the unseen photos run out while messages
 *   are left, photos are shuffled again and repeated from the start, never the same photo
 *   twice in a row when there are two or more; when the messages run out, the remaining
 *   unseen photos follow alone;
 * - stop at MAX_ROUND_ITEMS or when nothing is left, and mark what went in as shown.
 * A photo whose URL closes before the round could end is left out. The shuffle uses the
 * random function it is given, so each screen shuffles on its own (BR1.10) and tests fix it.
 */
import type { Mode } from '@contracts/common';
import { ITEM_MS, MAX_ROUND_ITEMS } from './festival-limits';

export interface FrameMessage {
  readonly messageId: string;
  readonly nickname: string;
  /** 1 to 60 characters, shown as text only (BR1.9). */
  readonly text: string;
}

export interface FramePhoto {
  readonly photoId: string;
  readonly nickname: string;
  /** A short-lived signed URL (C9). */
  readonly url: string;
  readonly urlExpiresAt: string;
}

export type FrameItem =
  ({ readonly kind: 'message' } & FrameMessage) | ({ readonly kind: 'photo' } & FramePhoto);

/** One answer of the frame read (FramePool). */
export interface FramePool {
  readonly mode: Mode;
  /** Venue answer only (BR7.3). */
  readonly festivalEndedAt?: string | null;
  readonly messages: readonly FrameMessage[];
  readonly photos: readonly FramePhoto[];
  readonly photosUnavailable: boolean;
  readonly readAt: string;
}

/** What this screen has shown in the current cycle (FrameCycle). */
export interface FrameCycle {
  readonly shownMessageIds: ReadonlySet<string>;
  readonly shownPhotoIds: ReadonlySet<string>;
}

export const emptyCycle = (): FrameCycle => ({
  shownMessageIds: new Set(),
  shownPhotoIds: new Set(),
});

export const itemId = (item: FrameItem): string =>
  item.kind === 'message' ? item.messageId : item.photoId;

/** Fisher-Yates with the given random function in [0, 1). Returns a new array. */
export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.floor(random() * (i + 1)));
    const a = copy[i] as T;
    copy[i] = copy[j] as T;
    copy[j] = a;
  }
  return copy;
}

export interface RoundOptions {
  readonly random: () => number;
  /** Screen clock, ms. */
  readonly nowMs: number;
  readonly maxItems?: number;
  readonly itemMs?: number;
}

export interface BuiltRound {
  readonly items: readonly FrameItem[];
  readonly cycle: FrameCycle;
}

/** One round from the pool and this screen's cycle (BR1.3, BR1.4). Pure. */
export function buildRound(
  pool: Pick<FramePool, 'messages' | 'photos'>,
  cycle: FrameCycle,
  options: RoundOptions,
): BuiltRound {
  const max = options.maxItems ?? MAX_ROUND_ITEMS;
  const roundEndMs = options.nowMs + max * (options.itemMs ?? ITEM_MS);
  const validPhotos = pool.photos.filter((p) => Date.parse(p.urlExpiresAt) >= roundEndMs);
  const asMessage = (m: FrameMessage): FrameItem => ({ kind: 'message', ...m });
  const asPhoto = (p: FramePhoto): FrameItem => ({ kind: 'photo', ...p });

  let shownMessages = new Set(cycle.shownMessageIds);
  let shownPhotos = new Set(cycle.shownPhotoIds);
  let messages = shuffle(
    pool.messages.filter((m) => !shownMessages.has(m.messageId)),
    options.random,
  );
  let photos = shuffle(
    validPhotos.filter((p) => !shownPhotos.has(p.photoId)),
    options.random,
  );
  if (messages.length === 0 && photos.length === 0) {
    shownMessages = new Set();
    shownPhotos = new Set();
    messages = shuffle(pool.messages, options.random);
    photos = shuffle(validPhotos, options.random);
  }
  const refill = shuffle(validPhotos, options.random);
  let refillAt = 0;
  let lastPhotoId: string | null = null;
  const nextRefill = (): FramePhoto | null => {
    if (refill.length === 0) return null;
    let candidate = refill[refillAt % refill.length] as FramePhoto;
    refillAt += 1;
    if (refill.length > 1 && candidate.photoId === lastPhotoId) {
      candidate = refill[refillAt % refill.length] as FramePhoto;
      refillAt += 1;
    }
    return candidate;
  };

  const items: FrameItem[] = [];
  while (items.length < max && (messages.length > 0 || photos.length > 0)) {
    const nextMessage = messages.shift();
    if (nextMessage) items.push(asMessage(nextMessage));
    if (items.length >= max) break;
    const nextPhoto = photos.shift();
    if (nextPhoto) {
      items.push(asPhoto(nextPhoto));
      lastPhotoId = nextPhoto.photoId;
    } else if (messages.length > 0) {
      const again = nextRefill();
      if (again) {
        items.push(asPhoto(again));
        lastPhotoId = again.photoId;
      }
    }
  }
  for (const item of items) {
    if (item.kind === 'message') shownMessages.add(item.messageId);
    else shownPhotos.add(item.photoId);
  }
  return { items, cycle: { shownMessageIds: shownMessages, shownPhotoIds: shownPhotos } };
}

/** The pool without one message (a messageHidden arrived, BR1.6). */
export function withoutMessage<P extends Pick<FramePool, 'messages'>>(
  pool: P,
  messageId: string,
): P {
  return { ...pool, messages: pool.messages.filter((m) => m.messageId !== messageId) };
}
