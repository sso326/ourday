/**
 * U5's services wired by hand for service tests: real repository on PGlite, real sharp
 * processor, memory photo store, and stand-ins for C1 getGuest and C2 built from the
 * contracts only (unit-test-instructions "흉내 내기 기준").
 */
import { err, ok, type Result } from '@contracts/common';
import type { GardenState } from '@contracts/garden-state';
import type { GuestProfile } from '@contracts/guest-identity';
import { createUploadLimit, type UploadLimit } from '../../domain/upload-limit';
import { createPhotoProcessor } from '../../server/image/photo-processor';
import { createDeletionStep } from '../../server/records/deletion-step';
import { createKeyedQueue } from '../../server/records/keyed-queue';
import { createPhotoReads } from '../../server/records/photo-reads';
import { createPhotoRepository } from '../../server/records/photo-repository';
import { createPhotosRead } from '../../server/records/photos-read';
import { createProcessingSlots, type ProcessingSlots } from '../../server/records/processing-slots';
import { createReviewService } from '../../server/records/review-service';
import { createUploadService, type UploadRequest } from '../../server/records/upload-service';
import { withStoreLogging } from '../../server/storage/photo-storage';
import { createCapturingLogger, type CapturingLogger } from './capturing-logger';
import { ManualClock, ManualTimers } from './manual-clock';
import { createTestDatabase, type TestDatabase } from './test-db';
import { createMemoryPhotoStorage, type MemoryPhotoStorage } from './test-storage';

export const GARDEN: GardenState = {
  mode: 'normal',
  photoUploadsOpen: true,
  modeChangedAt: '2027-01-01T00:00:00.000Z',
  undoableUntil: null,
} as unknown as GardenState;

export interface FakeGuests {
  readonly known: Map<string, string>;
  getGuest(guestId: string): Promise<Result<GuestProfile>>;
  /** Make getGuest fail with INTERNAL for every guest. */
  broken: boolean;
}

export function createFakeGuests(names: Record<string, string> = {}): FakeGuests {
  const fake: FakeGuests = {
    known: new Map(Object.entries(names)),
    broken: false,
    async getGuest(guestId) {
      if (fake.broken) return err('INTERNAL', 'test', true);
      const nickname = fake.known.get(guestId);
      if (nickname === undefined) return err('NOT_FOUND', 'no guest');
      return ok({
        guestId,
        nickname,
        createdAt: '2027-01-01T00:00:00.000Z',
      } as unknown as GuestProfile);
    },
  };
  return fake;
}

export interface Harness {
  readonly db: TestDatabase;
  readonly clock: ManualClock;
  readonly timers: ManualTimers;
  readonly logger: CapturingLogger;
  readonly storage: MemoryPhotoStorage;
  readonly guests: FakeGuests;
  garden: GardenState;
  readonly toggles: Array<{ adminId: string; open: boolean }>;
  readonly limit: UploadLimit;
  readonly slots: ProcessingSlots;
  readonly upload: ReturnType<typeof createUploadService>;
  readonly reads: ReturnType<typeof createPhotoReads>;
  readonly review: ReturnType<typeof createReviewService>;
  readonly photosRead: ReturnType<typeof createPhotosRead>;
  readonly deletion: ReturnType<typeof createDeletionStep>;
  /** How many times readFile was called. */
  fileReads: number;
  request(guestId: string, bytes: Uint8Array, overrides?: Partial<UploadRequest>): UploadRequest;
  close(): Promise<void>;
}

let keyCounter = 0;
export const uploadKey = () => `test-upload-key-${(keyCounter += 1).toString().padStart(6, '0')}`;

export async function createHarness(
  names: Record<string, string> = { g1: '민지', g2: '준호' },
): Promise<Harness> {
  const db = await createTestDatabase();
  const clock = new ManualClock();
  const timers = new ManualTimers(clock);
  const logger = createCapturingLogger();
  const storage = createMemoryPhotoStorage();
  const logged = withStoreLogging(storage, logger);
  const guests = createFakeGuests(names);
  const repo = createPhotoRepository({ db, logger });
  const limit = createUploadLimit();
  const slots = createProcessingSlots({
    monotonicMs: () => clock.monotonicMs(),
    schedule: timers.schedule,
  });
  const queue = createKeyedQueue();
  const reads = createPhotoReads({ repo, storage: logged, guests, clock });
  let n = 0;
  const harness: Harness = {
    db,
    clock,
    timers,
    logger,
    storage,
    guests,
    garden: GARDEN,
    toggles: [],
    limit,
    slots,
    fileReads: 0,
    upload: createUploadService({
      repo,
      storage: logged,
      processor: createPhotoProcessor(),
      guests,
      gardenState: { getGardenState: async () => ok(harness.garden) },
      limit,
      slots,
      queue,
      clock,
      logger,
      newId: () => `photo-${(n += 1)}`,
      // The 60-second read deadline runs on the same hand-driven timers.
      schedule: timers.schedule,
    }),
    reads,
    review: createReviewService({
      repo,
      gardenWriter: {
        setPhotoUploadsOpen: async (adminId, open) => {
          harness.toggles.push({ adminId, open });
          harness.garden = { ...harness.garden, photoUploadsOpen: open };
          return ok(harness.garden);
        },
      },
      clock,
      logger,
    }),
    photosRead: createPhotosRead({ reads, repo }),
    deletion: createDeletionStep({ storage: logged, repo, queue, limit }),
    request(guestId, bytes, overrides = {}) {
      return {
        guestId,
        uploadKey: uploadKey(),
        consent: true,
        readFile: async () => {
          harness.fileReads += 1;
          return ok(bytes);
        },
        receivedBytes: () => bytes.byteLength,
        ...overrides,
      };
    },
    close: () => db.close(),
  };
  return harness;
}

/** Waits until `check` is true, letting promises run (no wall-clock sleeping beyond ticks). */
export async function until(check: () => boolean, tries = 500): Promise<void> {
  for (let i = 0; i < tries; i += 1) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 2));
  }
  throw new Error('condition not reached');
}
