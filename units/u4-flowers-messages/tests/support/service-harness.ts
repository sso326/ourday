/**
 * U4 services on a PGlite database with stand-ins for the contracts they call
 * (C1 getGuest, C2 reader, C3 publish), built from the contracts only
 * (unit-test-instructions "흉내 내기 지침"). Used by tests/services.
 */
import { randomUUID } from 'node:crypto';
import { err, ok, type Mode, type Result } from '@contracts/common';
import type {
  GardenChannelApi,
  GardenPayload,
  PublishableMessageType,
} from '@contracts/garden-realtime';
import type { GardenState } from '@contracts/garden-state';
import type { GuestProfile } from '@contracts/guest-identity';
import { computeFlowerSpots } from '../../domain/flower-spots';
import { createDeletionStep } from '../../server/records/deletion-step';
import {
  createFlowerRepository,
  type FlowerRepository,
} from '../../server/records/flower-repository';
import { createFlowerService, type FlowerService } from '../../server/records/flower-service';
import { loadFlowerStore, type FlowerStore } from '../../server/records/flower-store';
import { createKeyedQueue } from '../../server/records/keyed-queue';
import {
  createModerationService,
  type ModerationService,
} from '../../server/records/moderation-service';
import { createRecordsReader } from '../../server/records/records-read';
import type { Database } from '../../server/db/queryable';
import { createCapturingLogger, type CapturingLogger } from './capturing-logger';
import { ManualClock } from './manual-clock';

export interface Published {
  readonly type: PublishableMessageType;
  readonly payload: unknown;
}

export interface FakeChannel extends Pick<GardenChannelApi, 'publish'> {
  readonly sent: Published[];
  /** When set, publish answers this error instead of sending. */
  failWith: string | null;
}

export function createFakeChannel(): FakeChannel {
  const channel: FakeChannel = {
    sent: [],
    failWith: null,
    publish<T extends PublishableMessageType>(
      type: T,
      payload: GardenPayload<T>,
    ): Result<{ sent: number }> {
      if (channel.failWith) return err(channel.failWith, 'test publish failure');
      channel.sent.push({ type, payload });
      return ok({ sent: 1 });
    },
  };
  return channel;
}

export const guestProfile = (guestId: string, nickname: string): GuestProfile =>
  ({
    guestId,
    nickname,
    avatar: { presetId: 'preset-1', parts: {} },
    createdAt: '2027-01-05T03:00:00.000Z',
  }) as unknown as GuestProfile;

export interface Harness {
  readonly db: Database;
  readonly repo: FlowerRepository;
  readonly store: FlowerStore;
  readonly flowers: FlowerService;
  readonly moderation: ModerationService;
  readonly reader: ReturnType<typeof createRecordsReader>;
  readonly deletion: ReturnType<typeof createDeletionStep>;
  readonly channel: FakeChannel;
  readonly clock: ManualClock;
  readonly logger: CapturingLogger;
  /** The garden mode C2 answers; null makes C2 answer INTERNAL. */
  mode: Mode | null;
  readonly nicknames: Map<string, string>;
}

export async function createHarness(db: Database): Promise<Harness> {
  const spots = computeFlowerSpots();
  if (!spots.ok) throw new Error(spots.error.message);
  const logger = createCapturingLogger();
  const clock = new ManualClock();
  const channel = createFakeChannel();
  const nicknames = new Map<string, string>();
  const repo = createFlowerRepository({ db, logger });
  const loaded = await loadFlowerStore({
    repo,
    spots: spots.value,
    logger,
    guests: {
      getGuest: async (guestId) => {
        const nickname = nicknames.get(guestId);
        return nickname === undefined
          ? err('NOT_FOUND', 'no guest')
          : ok(guestProfile(guestId, nickname));
      },
    },
  });
  if (!loaded.ok) throw new Error(`store: ${loaded.error.code}`);
  const store = loaded.value;
  const queue = createKeyedQueue();
  // Read lazily, so a test can change harness.mode at any time.
  const gardenState = {
    getGardenState: async (): Promise<Result<GardenState>> =>
      harness.mode === null
        ? err('INTERNAL', 'test: state unreadable', true)
        : ok({ mode: harness.mode } as unknown as GardenState),
  };
  const harness: Harness = {
    db,
    repo,
    store,
    channel,
    clock,
    logger,
    mode: 'normal',
    nicknames,
    reader: createRecordsReader(store),
    deletion: createDeletionStep({ store, repo, queue }),
    flowers: createFlowerService({
      store,
      repo,
      gardenState,
      channel,
      queue,
      clock,
      logger,
      newId: randomUUID,
    }),
    moderation: createModerationService({ store, repo, channel, queue, clock, logger }),
  };
  return harness;
}

/** Registers a guest the C1 stand-in knows. */
export function guest(h: Harness, guestId: string, nickname: string): GuestProfile {
  h.nicknames.set(guestId, nickname);
  return guestProfile(guestId, nickname);
}
