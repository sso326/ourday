/**
 * The photo store tests use instead of Tigris (unit-test-instructions "흉내 내기 기준"):
 * U5's memory store, whose failure switches (put, delete, sign, list) and put gate
 * stand in for a failing or slow Tigris. Helpers here only read it.
 */
import {
  createMemoryPhotoStorage,
  type MemoryPhotoStorage,
} from '../../server/storage/memory-storage';

export { createMemoryPhotoStorage, type MemoryPhotoStorage };

/** Every stored object key, sorted. */
export function storedKeys(storage: MemoryPhotoStorage): string[] {
  return [...storage.objects.keys()].sort();
}

/** Keys of one photo's two files. */
export const filesOf = (photoId: string) => [
  `photos/${photoId}/display.jpg`,
  `photos/${photoId}/thumb.jpg`,
];

/** Holds every put until release() is called (to keep processing slots taken). */
export function holdPuts(storage: MemoryPhotoStorage): {
  readonly waiting: () => number;
  release(): void;
} {
  let waiting = 0;
  let open!: () => void;
  const gate = new Promise<void>((resolve) => (open = resolve));
  storage.beforePut = async () => {
    waiting += 1;
    await gate;
  };
  return {
    waiting: () => waiting,
    release() {
      storage.beforePut = null;
      open();
    },
  };
}
