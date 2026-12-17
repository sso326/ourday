/**
 * What U4 answers while the flower feature is off (BR1.6, functional-spec W9): the
 * flower list could not be read at start, so there is no list to answer from.
 *
 * - Guest and admin actions answer FLOWERS_UNAVAILABLE (retryable). The routes still
 *   run C1 / C6 and the origin check first, exactly as when the feature is on, so an
 *   unchecked caller never learns more than before.
 * - C8 (and so the C5 column, which reads C8) answers INTERNAL (retryable), as the
 *   contract says for any failure: U6 and U3 show that space empty.
 * - Nothing is published and nothing is read from the database here. It stays off
 *   until the server starts again; it never turns itself back on.
 * (The C7 step keeps working from the database: deletion-step.ts without a store.)
 */
import { err, internalError, type Result } from '@contracts/common';
import type { GardenRecordsReader } from '@contracts/garden-records-read';
import type { FlowerService } from './flower-service';
import type { ModerationService } from './moderation-service';

export const FLOWERS_UNAVAILABLE = 'FLOWERS_UNAVAILABLE';

const unavailable = <T>(): Promise<Result<T>> =>
  Promise.resolve(err<T>(FLOWERS_UNAVAILABLE, 'the flower list could not be read at start', true));

export const unavailableFlowerService: FlowerService = {
  listForGuest: () => unavailable(),
  listForVenue: () => unavailable(),
  plant: () => unavailable(),
  writeMessage: () => unavailable(),
};

export const unavailableModerationService: ModerationService = {
  list: () => unavailable(),
  hide: () => unavailable(),
  show: () => unavailable(),
};

export const unavailableRecordsReader: GardenRecordsReader = {
  listVisibleFlowers: () => Promise.resolve(internalError('flowers.listVisibleFlowers')),
  countRecordsByGuest: () => Promise.resolve(internalError('flowers.countRecordsByGuest')),
  countFlowers: () => Promise.resolve(internalError('flowers.countFlowers')),
};
