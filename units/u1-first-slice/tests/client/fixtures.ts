import { buildAvatarAvailability } from '../../domain/avatar-catalog';
import type { Boot } from '../../client/boot';
import type { GuestProfile } from '@contracts/guest-identity';
import type { GardenState } from '@contracts/garden-state';

const approved = (id: string) => ({ id, path: `assets/test/${id}.png`, status: 'approved' });

/** Test-only catalog: every CHR asset approved, no image files involved. */
export const OPEN_AVATARS = buildAvatarAvailability({
  assets: ['GAR-007', 'CHR-001', 'CHR-002', 'CHR-003', 'CHR-004', 'CHR-005', 'CHR-006'].map(
    approved,
  ),
});

/** Today's real situation: only garden assets approved, avatars locked (BR3.3). */
export const LOCKED_AVATARS = buildAvatarAvailability({
  assets: ['GAR-001', 'GAR-007']
    .map(approved)
    .concat([{ id: 'CHR-001', path: 'x', status: 'planned' }]),
});

export const GARDEN_STATE: GardenState = {
  mode: 'normal',
  photoUploadsOpen: false,
  modeChangedAt: null,
  undoableUntil: null,
  festivalEndedAt: null,
  weddingInfo: {
    weddingDate: '2027-02-27',
    venueName: '',
    invitationUrl: '',
    retentionUntil: '2028-02-27',
    deletionContact: '',
  },
};

export function bootWith(overrides: Partial<Boot> = {}): Boot {
  return {
    guest: null,
    gardenState: GARDEN_STATE,
    avatars: OPEN_AVATARS,
    assets: [{ id: 'GAR-007', path: 'assets/pixel/garden/landmarks/wedding-arch.png' }],
    ...overrides,
  };
}

export const MINJI: GuestProfile = {
  guestId: 'guest-minji',
  nickname: '민지',
  avatar: {
    presetId: 'preset-1',
    parts: {
      skinTone: 'skin-1',
      hairStyle: 'hair-short',
      hairColor: 'hair-dark-brown',
      outfit: 'outfit-suit',
      outfitColor: 'outfit-forest',
      accessory: 'none',
    },
  },
  createdAt: '2027-01-05T03:00:00.000Z',
};

export const HANGUL = /[가-힣]/;
