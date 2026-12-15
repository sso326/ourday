/**
 * C8 GardenRecordsReader (owner U4), served from the in-memory list.
 * - listVisibleFlowers: hidden message text never leaves; the message is null (BR4.4).
 * - countRecordsByGuest: flower + message per guest, hidden ones included (BR5.2).
 * - countFlowers: planted against FLOWER_SPOT_COUNT (BR5.3).
 * Never throws: an unexpected failure is INTERNAL (retryable).
 */
import { guard, ok } from '@contracts/common';
import { FLOWER_SPOT_COUNT, type GardenRecordsReader } from '@contracts/garden-records-read';
import type { FlowerStore } from './flower-store';

export function createRecordsReader(store: FlowerStore): GardenRecordsReader {
  return {
    listVisibleFlowers: () =>
      guard('flowers.listVisibleFlowers', async () => ok(await store.visibleFlowers())),
    countRecordsByGuest: (guestIds) =>
      guard('flowers.countRecordsByGuest', async () => {
        const counts: Record<string, number> = {};
        for (const guestId of guestIds) {
          const flower = store.flowerOfGuest(guestId);
          counts[guestId] = flower ? 1 + (flower.message ? 1 : 0) : 0;
        }
        return ok(counts);
      }),
    countFlowers: () =>
      guard('flowers.countFlowers', async () =>
        ok({ planted: store.size, spots: FLOWER_SPOT_COUNT }),
      ),
  };
}
