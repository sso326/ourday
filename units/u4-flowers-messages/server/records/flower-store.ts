/**
 * The in-memory flower list (infrastructure design): read once at start, changed
 * only after the database write succeeded, read by every guest read, C8 and the
 * admin list without waking the database.
 *
 * Also kept here, in memory only:
 * - message write times per guest (BR3.3; not stored, infrastructure design),
 * - nicknames read through C1 getGuest (U4 stores no nickname, entities.md); a
 *   guest's entry goes with their flower on deletion.
 *
 * loadFlowerStore reads once: a Result error when the database cannot be read, or
 * SPOT_MISMATCH when a stored spot is not among the 360 spots (BR1.5). The server
 * start goes through flower-start.ts, which reads again on failure and turns the
 * flower feature off instead of stopping (BR1.6); SPOT_MISMATCH still stops it.
 */
import { err, ok, type Result } from '@contracts/common';
import type { GuestIdentityApi } from '@contracts/guest-identity';
import type { VisibleFlower } from '@contracts/garden-records-read';
import {
  indexSpots,
  spotCandidates,
  unknownSpotIds,
  type FlowerSpot,
} from '../../domain/flower-spots';
import { GARDEN_MAP } from '@contracts/garden-map';
import type { ServerLogger } from '../logger';
import type { FlowerRecord, FlowerRepository, MessageRecord } from './flower-repository';

export interface FlowerStore {
  readonly spots: readonly FlowerSpot[];
  spot(spotId: string): FlowerSpot | undefined;
  readonly size: number;
  isFull(): boolean;
  isSpotTaken(spotId: string): boolean;
  get(flowerId: string): FlowerRecord | undefined;
  flowerOfGuest(guestId: string): FlowerRecord | undefined;
  flowerOfMessage(messageId: string): FlowerRecord | undefined;
  all(): FlowerRecord[];
  add(flower: FlowerRecord): void;
  setMessage(flowerId: string, message: MessageRecord): void;
  /** Removes the guest's flower, message, write times and nickname. */
  removeGuest(guestId: string): void;
  clear(): void;
  writeTimes(guestId: string): readonly number[];
  setWriteTimes(guestId: string, times: number[]): void;
  rememberNickname(guestId: string, nickname: string): void;
  /** Cached nickname, else C1 getGuest. '' when the guest is not found or cannot be read. */
  nicknameOf(guestId: string): Promise<string>;
  /** The flower as guests see it: a hidden message is null (BR4.4). */
  toVisible(flower: FlowerRecord): Promise<VisibleFlower>;
  visibleFlowers(): Promise<VisibleFlower[]>;
}

export interface FlowerStoreDeps {
  readonly repo: FlowerRepository;
  readonly spots: readonly FlowerSpot[];
  readonly guests: Pick<GuestIdentityApi, 'getGuest'>;
  readonly logger: ServerLogger;
}

export const SPOT_MISMATCH = 'SPOT_MISMATCH';

export async function loadFlowerStore(deps: FlowerStoreDeps): Promise<Result<FlowerStore>> {
  const loaded = await deps.repo.loadAll();
  if (!loaded.ok) return loaded;
  return storeFromRows(deps, loaded.value);
}

/**
 * Builds the in-memory list from rows already read: checks every stored spot
 * (BR1.5, SPOT_MISMATCH and `flowers.spot_mismatch`) and logs `flowers.loaded`.
 */
export function storeFromRows(
  deps: FlowerStoreDeps,
  rows: readonly FlowerRecord[],
): Result<FlowerStore> {
  const unknown = unknownSpotIds(
    deps.spots,
    rows.map((f) => f.spotId),
  );
  if (unknown.length > 0) {
    deps.logger.error({
      event: 'flowers.spot_mismatch',
      spotIds: unknown.slice(0, 20),
      count: unknown.length,
    });
    return err(SPOT_MISMATCH, `${unknown.length} stored flower spots are not on the map`);
  }
  const store = createFlowerStore(deps, rows);
  const messages = rows.filter((f) => f.message !== null);
  deps.logger.info({
    event: 'flowers.loaded',
    flowers: rows.length,
    messages: messages.length,
    hiddenMessages: messages.filter((f) => f.message?.hidden).length,
    spots: deps.spots.length,
    candidates: spotCandidates(GARDEN_MAP).length,
  });
  return ok(store);
}

function createFlowerStore(deps: FlowerStoreDeps, initial: readonly FlowerRecord[]): FlowerStore {
  const spotById = indexSpots(deps.spots);
  const flowers = new Map<string, FlowerRecord>();
  const byGuest = new Map<string, string>();
  const bySpot = new Map<string, string>();
  const byMessage = new Map<string, string>();
  const writes = new Map<string, number[]>();
  const nicknames = new Map<string, string>();

  const index = (flower: FlowerRecord) => {
    flowers.set(flower.flowerId, flower);
    byGuest.set(flower.guestId, flower.flowerId);
    bySpot.set(flower.spotId, flower.flowerId);
    if (flower.message) byMessage.set(flower.message.messageId, flower.flowerId);
  };
  initial.forEach(index);

  const flowerVia = (map: Map<string, string>, key: string) => {
    const id = map.get(key);
    return id === undefined ? undefined : flowers.get(id);
  };

  async function nicknameOf(guestId: string): Promise<string> {
    const cached = nicknames.get(guestId);
    if (cached !== undefined) return cached;
    const guest = await deps.guests.getGuest(guestId);
    if (guest.ok) {
      nicknames.set(guestId, guest.value.nickname);
      return guest.value.nickname;
    }
    // A guest that is gone stays '' until their flower is deleted; a failed read retries next time.
    if (guest.error.code === 'NOT_FOUND') nicknames.set(guestId, '');
    return '';
  }

  async function toVisible(flower: FlowerRecord): Promise<VisibleFlower> {
    const spot = spotById.get(flower.spotId);
    const message = flower.message;
    return {
      flowerId: flower.flowerId,
      spotId: flower.spotId,
      ...(flower.flowerStyle ? { flowerStyle: flower.flowerStyle } : {}),
      tileX: spot?.tile.x ?? 0,
      tileY: spot?.tile.y ?? 0,
      nickname: await nicknameOf(flower.guestId),
      plantedAt: flower.plantedAt.toISOString(),
      message:
        message === null || message.hidden
          ? null
          : { messageId: message.messageId, text: message.text },
    };
  }

  const store: FlowerStore = {
    spots: deps.spots,
    spot: (spotId) => spotById.get(spotId),
    get size() {
      return flowers.size;
    },
    isFull: () => flowers.size >= deps.spots.length,
    isSpotTaken: (spotId) => bySpot.has(spotId),
    get: (flowerId) => flowers.get(flowerId),
    flowerOfGuest: (guestId) => flowerVia(byGuest, guestId),
    flowerOfMessage: (messageId) => flowerVia(byMessage, messageId),
    all: () => [...flowers.values()],
    add: index,
    setMessage(flowerId, message) {
      const flower = flowers.get(flowerId);
      if (!flower) return;
      flowers.set(flowerId, { ...flower, message });
      byMessage.set(message.messageId, flowerId);
    },
    removeGuest(guestId) {
      const flower = flowerVia(byGuest, guestId);
      if (flower) {
        flowers.delete(flower.flowerId);
        bySpot.delete(flower.spotId);
        if (flower.message) byMessage.delete(flower.message.messageId);
      }
      byGuest.delete(guestId);
      writes.delete(guestId);
      nicknames.delete(guestId);
    },
    clear() {
      flowers.clear();
      byGuest.clear();
      bySpot.clear();
      byMessage.clear();
      writes.clear();
      nicknames.clear();
    },
    writeTimes: (guestId) => writes.get(guestId) ?? [],
    setWriteTimes: (guestId, times) => void writes.set(guestId, times),
    rememberNickname: (guestId, nickname) => void nicknames.set(guestId, nickname),
    nicknameOf,
    toVisible,
    visibleFlowers: () => Promise.all(store.all().map(toVisible)),
  };
  return store;
}
