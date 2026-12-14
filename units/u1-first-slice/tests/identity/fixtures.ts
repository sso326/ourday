import { ok } from '@contracts/common';
import type { GardenStateReader } from '@contracts/garden-state';
import { buildAvatarAvailability } from '../../domain/avatar-catalog';
import { AVATAR_PRESETS } from '../../domain/avatar-options';
import { silentLogger } from '../../server/logger';
import {
  createRegistrationService,
  type RegistrationRequest,
} from '../../server/identity/registration-service';
import { ManualClock } from '../support/manual-clock';
import { loadLockedCatalog, loadRealCatalog, loadTestCatalog } from '../support/test-catalog';
import { createTestDatabase, type TestDatabase } from '../support/test-db';

export const IP_SECRET = 'test-only-ip-secret';
/** Test-only HMAC key for recovery codes (U2 BR3.2, 32+ bytes). Not a real secret. */
export const RECOVERY_SECRET = 'test-only-recovery-hash-secret-u1-0123456789';
export const TEST_ORIGIN = 'https://garden.test';

export const gardenState: GardenStateReader = {
  getGardenState: async () =>
    ok({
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
    }),
};

export interface IdentityFixture {
  db: TestDatabase;
  clock: ManualClock;
  service: ReturnType<typeof createRegistrationService>;
}

export async function identityFixture(
  catalog: 'with-avatars' | 'real' | 'locked' = 'with-avatars',
): Promise<IdentityFixture> {
  const db = await createTestDatabase();
  const clock = new ManualClock();
  const availability = buildAvatarAvailability(
    catalog === 'real'
      ? loadRealCatalog()
      : catalog === 'locked'
        ? loadLockedCatalog()
        : loadTestCatalog(),
  );
  const service = createRegistrationService({
    db,
    clock,
    gardenState,
    isAllowedOrigin: (origin) => origin === TEST_ORIGIN,
    clientIpHashSecret: IP_SECRET,
    availability: () => availability,
    logger: silentLogger,
  });
  return { db, clock, service };
}

let counter = 0;
export function key(): string {
  counter += 1;
  return `registration-key-${counter}-abcdefghijklmnop`;
}

export function request(
  nickname: unknown,
  extra: {
    registrationKey?: string;
    origin?: string | undefined;
    clientIp?: string;
    presetId?: string;
  } = {},
): RegistrationRequest {
  const preset = AVATAR_PRESETS.find((p) => p.id === (extra.presetId ?? 'preset-1'));
  return {
    origin: 'origin' in extra ? extra.origin : TEST_ORIGIN,
    clientIp: extra.clientIp ?? '203.0.113.7',
    body: {
      nickname,
      avatar: { presetId: extra.presetId ?? 'preset-1', parts: { ...(preset?.parts ?? {}) } },
      registrationKey: extra.registrationKey ?? key(),
    },
  };
}
