/**
 * Guest flower actions (W1, W2, W4). The caller (flower-routes) has already
 * checked the guest with C1 and the origin; the guest profile comes in here.
 *
 * Plant (W2): mode -> already planted (answer that flower, no publish) -> 360 full
 * -> spot -> message clean-up and write limit -> save flower and message in one
 * transaction -> memory -> flowerPlanted. Runs under the guest key.
 *
 * Write my message (W4): mode -> my flower -> clean-up -> under the flower key:
 * write limit, hidden check, conditional save, write record -> messageUpdated
 * only when the row changed. Runs under the guest key, then the flower key.
 *
 * A failed publish never undoes a saved write: the answer is still success and
 * `flowers.broadcast_failed` is logged (BR2.7, BR3.6). Message text and nicknames
 * never reach the log.
 */
import { err, internalError, ok, type Result } from '@contracts/common';
import type { GardenChannelApi } from '@contracts/garden-realtime';
import type { FlowerStyle } from '@contracts/flower-style';
import type { VisibleFlower } from '@contracts/garden-records-read';
import type { GardenStateReader } from '@contracts/garden-state';
import type { GuestProfile } from '@contracts/guest-identity';
import { cleanMessage } from '../../domain/message-text';
import { canWrite, recordWrite } from '../../domain/write-limit';
import type { Clock } from '../clock';
import type { ServerLogger } from '../logger';
import { ALREADY_PLANTED, SPOT_TAKEN, type FlowerRepository } from './flower-repository';
import type { FlowerStore } from './flower-store';
import { flowerKey, guestKey, type KeyedQueue } from './keyed-queue';
import { publishSafely } from './publish';

export const FLOWER_ERRORS = {
  MODE_CLOSED: 'MODE_CLOSED',
  FLOWERS_FULL: 'FLOWERS_FULL',
  SPOT_NOT_FOUND: 'SPOT_NOT_FOUND',
  SPOT_TAKEN: 'SPOT_TAKEN',
  NO_FLOWER: 'NO_FLOWER',
  MESSAGE_HIDDEN: 'MESSAGE_HIDDEN',
  TOO_MANY_WRITES: 'TOO_MANY_WRITES',
} as const;

export interface PlantInput {
  readonly flowerStyle?: FlowerStyle | undefined;
  readonly spotId: string;
  /** Missing or '' plants without a message (BR2.6). */
  readonly message?: string | undefined;
}

export interface PlantAnswer {
  readonly flower: VisibleFlower;
  readonly alreadyPlanted: boolean;
}

export interface GuestFlowers {
  readonly flowers: VisibleFlower[];
  readonly myFlowerId: string | null;
  /** False in Memory Garden, or when the mode cannot be read. */
  readonly writable: boolean;
}

/** The venue screen's read (U6 follow-up): the same visible list, nobody's own flower. */
export interface VenueFlowers {
  readonly flowers: VisibleFlower[];
}

export interface FlowerService {
  listForGuest(guestId: string): Promise<Result<GuestFlowers>>;
  /** For the venue screen, after C6 requireAdmin: the same list, hidden texts already null. */
  listForVenue(): Promise<Result<VenueFlowers>>;
  plant(guest: GuestProfile, input: PlantInput): Promise<Result<PlantAnswer>>;
  writeMessage(
    guest: GuestProfile,
    text: string,
  ): Promise<Result<{ messageId: string; text: string }>>;
}

export interface FlowerServiceDeps {
  readonly store: FlowerStore;
  readonly repo: FlowerRepository;
  readonly gardenState: GardenStateReader;
  readonly channel: Pick<GardenChannelApi, 'publish'>;
  readonly queue: KeyedQueue;
  readonly clock: Clock;
  readonly logger: ServerLogger;
  readonly newId: () => string;
}

export function createFlowerService(deps: FlowerServiceDeps): FlowerService {
  const { store, repo, queue, clock, logger } = deps;

  const reject = <T>(code: string, message: string, retryable = false): Result<T> => {
    logger.info({ event: 'messages.rejected', code });
    return err(code, message, retryable);
  };

  /** null when writes are open; otherwise the error to answer. */
  async function modeCheck(): Promise<Result<never> | null> {
    const state = await deps.gardenState.getGardenState();
    if (!state.ok) return internalError('flowers.mode');
    if (state.value.mode === 'memory')
      return err(FLOWER_ERRORS.MODE_CLOSED, 'the garden takes no new flowers or messages now');
    return null;
  }

  async function plantNow(guest: GuestProfile, input: PlantInput): Promise<Result<PlantAnswer>> {
    const closed = await modeCheck();
    if (closed) return closed;

    const existing = store.flowerOfGuest(guest.guestId);
    if (existing) return ok({ flower: await store.toVisible(existing), alreadyPlanted: true });

    if (store.isFull()) {
      logger.info({ event: 'flowers.full', guestId: guest.guestId });
      return err(FLOWER_ERRORS.FLOWERS_FULL, 'every flower spot is taken');
    }
    const spot = store.spot(input.spotId);
    if (!spot) return err(FLOWER_ERRORS.SPOT_NOT_FOUND, 'no such flower spot');
    if (store.isSpotTaken(spot.spotId)) {
      logger.info({ event: 'flowers.spot_taken', spotId: spot.spotId, guestId: guest.guestId });
      return err(FLOWER_ERRORS.SPOT_TAKEN, 'someone planted on this spot first');
    }

    let text: string | null = null;
    const nowMs = clock.monotonicMs();
    if (input.message !== undefined && input.message !== '') {
      const cleaned = cleanMessage(input.message);
      if (!cleaned.ok) return reject(cleaned.error.code, cleaned.error.message);
      if (!canWrite(store.writeTimes(guest.guestId), nowMs))
        return reject(
          FLOWER_ERRORS.TOO_MANY_WRITES,
          'too many message writes, try again soon',
          true,
        );
      text = cleaned.value;
    }

    const saved = await repo.insertFlower({
      flowerId: deps.newId(),
      guestId: guest.guestId,
      spotId: spot.spotId,
      ...(input.flowerStyle ? { flowerStyle: input.flowerStyle } : {}),
      plantedAt: clock.now(),
      message: text === null ? null : { messageId: deps.newId(), text },
    });
    if (!saved.ok) {
      if (saved.error.code === SPOT_TAKEN) {
        logger.info({ event: 'flowers.spot_taken', spotId: spot.spotId, guestId: guest.guestId });
        return err(FLOWER_ERRORS.SPOT_TAKEN, saved.error.message);
      }
      // ALREADY_PLANTED cannot pass the memory check on one machine; treat it as a store fault.
      if (saved.error.code === ALREADY_PLANTED) {
        logger.error({ event: 'flowers.store_failed', operation: 'plant.out_of_sync' });
        return internalError('flowers.plant');
      }
      return saved;
    }

    store.rememberNickname(guest.guestId, guest.nickname);
    store.add(saved.value);
    if (text !== null)
      store.setWriteTimes(guest.guestId, recordWrite(store.writeTimes(guest.guestId), nowMs));
    const flower = await store.toVisible(saved.value);
    logger.info({
      event: 'flowers.planted',
      flowerId: flower.flowerId,
      spotId: flower.spotId,
      guestId: guest.guestId,
      hasMessage: text !== null,
    });
    publishSafely(deps.channel, logger, flower.flowerId, 'flowerPlanted', {
      flowerId: flower.flowerId,
      spotId: flower.spotId,
      ...(flower.flowerStyle ? { flowerStyle: flower.flowerStyle } : {}),
      tileX: flower.tileX,
      tileY: flower.tileY,
      guestId: guest.guestId,
      nickname: guest.nickname,
      message: flower.message,
    });
    return ok({ flower, alreadyPlanted: false });
  }

  async function writeOnFlower(
    guest: GuestProfile,
    flowerId: string,
    text: string,
  ): Promise<Result<{ messageId: string; text: string }>> {
    const flower = store.get(flowerId);
    if (!flower || flower.guestId !== guest.guestId)
      return err(FLOWER_ERRORS.NO_FLOWER, 'plant a flower first');
    const nowMs = clock.monotonicMs();
    if (!canWrite(store.writeTimes(guest.guestId), nowMs))
      return reject(FLOWER_ERRORS.TOO_MANY_WRITES, 'too many message writes, try again soon', true);
    const current = flower.message;
    if (current?.hidden)
      return reject(FLOWER_ERRORS.MESSAGE_HIDDEN, 'this message cannot be edited now');
    // The same text changes no row: nothing is saved, counted or sent (BR3.6).
    if (current && current.text === text) return ok({ messageId: current.messageId, text });

    const at = clock.now();
    let saved;
    if (current === null) {
      const inserted = await repo.insertMessage({
        messageId: deps.newId(),
        flowerId,
        text,
        at,
      });
      if (!inserted.ok)
        return inserted.error.code === 'MESSAGE_EXISTS'
          ? internalError('flowers.message')
          : inserted;
      saved = inserted.value;
    } else {
      const updated = await repo.updateMessageText(current.messageId, text, at);
      if (!updated.ok) return updated;
      if (updated.value.changed === 0)
        return reject(FLOWER_ERRORS.MESSAGE_HIDDEN, 'this message cannot be edited now');
      saved = { ...current, text, updatedAt: at };
    }

    store.setMessage(flowerId, saved);
    store.setWriteTimes(guest.guestId, recordWrite(store.writeTimes(guest.guestId), nowMs));
    publishSafely(deps.channel, logger, flowerId, 'messageUpdated', {
      messageId: saved.messageId,
      flowerId,
      text,
    });
    return ok({ messageId: saved.messageId, text });
  }

  async function writeNow(
    guest: GuestProfile,
    raw: string,
  ): Promise<Result<{ messageId: string; text: string }>> {
    const closed = await modeCheck();
    if (closed) return closed;
    const flower = store.flowerOfGuest(guest.guestId);
    if (!flower) return err(FLOWER_ERRORS.NO_FLOWER, 'plant a flower first');
    const cleaned = cleanMessage(raw);
    if (!cleaned.ok) return reject(cleaned.error.code, cleaned.error.message);
    return queue.run(flowerKey(flower.flowerId), () =>
      writeOnFlower(guest, flower.flowerId, cleaned.value),
    );
  }

  const safely = async <T>(context: string, run: () => Promise<Result<T>>): Promise<Result<T>> => {
    try {
      return await run();
    } catch (error) {
      logger.error({
        event: 'flowers.store_failed',
        operation: context,
        errorName: error instanceof Error ? error.name : typeof error,
      });
      return internalError(`flowers.${context}`);
    }
  };

  return {
    listForGuest: (guestId) =>
      safely('list', async () => {
        const state = await deps.gardenState.getGardenState();
        const mine = store.flowerOfGuest(guestId);
        return ok({
          flowers: await store.visibleFlowers(),
          myFlowerId: mine?.flowerId ?? null,
          writable: state.ok && state.value.mode !== 'memory',
        });
      }),
    listForVenue: () =>
      safely('venue_list', async () => ok({ flowers: await store.visibleFlowers() })),
    plant: (guest, input) =>
      safely('plant', () => queue.run(guestKey(guest.guestId), () => plantNow(guest, input))),
    writeMessage: (guest, text) =>
      safely('message', () => queue.run(guestKey(guest.guestId), () => writeNow(guest, text))),
  };
}
