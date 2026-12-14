/**
 * Fixed fake values for U2 tests. None of these is a real secret or real guest data.
 * The two HMAC keys are at least 32 bytes, like the server requires.
 */

/** Test-only HMAC key for recovery codes and lock cookies (BR3.2, BR5.1). */
export const TEST_RECOVERY_HASH_SECRET = 'test-only-recovery-hash-secret-0123456789abcdef';
/** Test-only HMAC key for client addresses (U1 BR4.4). */
export const TEST_IP_HASH_SECRET = 'test-only-client-ip-hash-secret-0123456789';

/** The only origin the test server accepts. */
export const TEST_ORIGIN = 'https://garden.test';
/** An origin that is not allowed. */
export const OTHER_ORIGIN = 'https://elsewhere.test';

/** Wedding info variables (U3 BR3.3) with made-up values. */
export const TEST_WEDDING_ENV: Readonly<Record<string, string>> = {
  WEDDING_VENUE_NAME: '테스트 예식장',
  INVITATION_URL: 'https://invitation.test/ourday',
  DELETION_CONTACT: '테스트 연락 창구 test@example.test',
};

/**
 * Test-only asset catalog: pretends the guest avatar batch is approved so tests can
 * register guests through U1's real API. No image files are read.
 */
export const TEST_CATALOG = {
  assets: [
    { id: 'GAR-007', path: 'assets/pixel/garden/landmarks/wedding-arch.png', status: 'approved' },
    { id: 'CHR-001', path: 'assets/pixel/characters/base/', status: 'approved' },
    { id: 'CHR-002', path: 'assets/pixel/characters/hair/', status: 'approved' },
    { id: 'CHR-003', path: 'assets/pixel/characters/faces/', status: 'approved' },
    { id: 'CHR-004', path: 'assets/pixel/characters/outfits/', status: 'approved' },
    { id: 'CHR-005', path: 'assets/pixel/characters/animations/', status: 'approved' },
    { id: 'CHR-006', path: 'assets/pixel/characters/accessories/', status: 'approved' },
  ],
};

/** BR3.1 alphabet: no 0, O, 1, I. */
export const RECOVERY_CODE_PATTERN = /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/;
