/**
 * Test-only art slot tables (unit-test-instructions "그림 자리표"): the empty table keeps the
 * fallbacks tested now that the real table is filled with the approved Batch 04 ids, and a
 * table filled with one long-approved id (GAR-008) shows that a filled slot is drawn. The
 * real festival-art-slots.ts is never changed by a test.
 */
import type { FestivalArtSlots } from '../../client/festival-art-slots';

export const EMPTY_ART: FestivalArtSlots = {
  bloomStages: [null, null, null],
  fallingPetals: null,
  pathPetals: null,
  bride: null,
  groom: null,
  welcome: null,
  messageMobile: null,
  messageLandscape: null,
  photoFrames: [],
};

const PLUM_STAND_IN = { asset: 'GAR-008', frame: 0, size: { width: 96, height: 96 } } as const;

/** Only the full bloom is "approved" (a stand-in): no bloom scene, the full bloom at once. */
export const FULL_ONLY_ART: FestivalArtSlots = {
  ...EMPTY_ART,
  bloomStages: [null, null, PLUM_STAND_IN],
};

/** Every bloom stage filled with the stand-in, so the scene plays bud, half, full. */
export const STAGES_ART: FestivalArtSlots = {
  ...EMPTY_ART,
  bloomStages: [
    { ...PLUM_STAND_IN, frame: 0 },
    { ...PLUM_STAND_IN, frame: 1 },
    { ...PLUM_STAND_IN, frame: 2 },
  ],
};
