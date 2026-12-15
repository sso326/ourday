// C1 shared contract, recovery kind (BR3.1~BR3.3). Written before the U1 change
// and run against the real composed U1 code, never a fake.
import { createHash } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { RECOVERY_CODE_PATTERN } from '../support/fixtures';
import { registerGuest, startTestServer, type TestGuest, type TestServer } from '../support/test-server';

describe('C1 issueCredential / verifyCredential for recovery codes', () => {
  let server: TestServer;
  let guest: TestGuest;
  let counter = 0;

  beforeAll(async () => {
    server = await startTestServer();
  });
  afterAll(async () => {
    await server.close();
  });
  beforeEach(async () => {
    counter += 1;
    guest = await registerGuest(server, `계약${counter}`);
  });

  const identity = () => server.composed.u1.identity;

  it('BR3.1 issues 8 characters from the 32-letter alphabet (no 0, O, 1, I)', async () => {
    for (let i = 0; i < 5; i += 1) {
      const issued = await identity().issueCredential(guest.guestId, 'recovery');
      if (!issued.ok) throw new Error(issued.error.code);
      expect(issued.value.secret).toMatch(RECOVERY_CODE_PATTERN);
      expect(issued.value.expiresAt).toBe('2028-02-27T15:00:00.000Z');
    }
  });

  it('verifyCredential finds the guest with the code that was issued', async () => {
    const issued = await identity().issueCredential(guest.guestId, 'recovery');
    if (!issued.ok) throw new Error(issued.error.code);
    expect(await identity().verifyCredential('recovery', issued.value.secret)).toEqual({
      ok: true,
      value: { guestId: guest.guestId },
    });
  });

  it('BR3.3 a second issue makes the first code fail and leaves one live code', async () => {
    const first = await identity().issueCredential(guest.guestId, 'recovery');
    const second = await identity().issueCredential(guest.guestId, 'recovery');
    if (!first.ok || !second.ok) throw new Error('issue failed');
    expect((await identity().verifyCredential('recovery', first.value.secret)).ok).toBe(false);
    expect(await identity().verifyCredential('recovery', second.value.secret)).toMatchObject({
      ok: true,
      value: { guestId: guest.guestId },
    });
    const live = await server.db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM guest_credential
        WHERE guest_id = $1 AND kind = 'recovery' AND revoked_at IS NULL`,
      [guest.guestId],
    );
    expect(live.rows[0]?.n).toBe(1);
  });

  it('BR3.3 a new recovery code leaves the browser credential alone', async () => {
    await identity().issueCredential(guest.guestId, 'recovery');
    await identity().issueCredential(guest.guestId, 'recovery');
    const fromCookie = await identity().getGuestFromRequest({ headers: { cookie: guest.cookie } });
    expect(fromCookie).toMatchObject({ ok: true, value: { guestId: guest.guestId } });
  });

  it('BR3.2 stores a keyed hash, not the plain SHA-256 of the code', async () => {
    const issued = await identity().issueCredential(guest.guestId, 'recovery');
    if (!issued.ok) throw new Error(issued.error.code);
    const stored = await server.db.query<{ secret_hash: string }>(
      `SELECT secret_hash FROM guest_credential
        WHERE guest_id = $1 AND kind = 'recovery' AND revoked_at IS NULL`,
      [guest.guestId],
    );
    const plain = createHash('sha256').update(issued.value.secret, 'utf8').digest('hex');
    expect(stored.rows[0]?.secret_hash).toBeDefined();
    expect(stored.rows[0]?.secret_hash).not.toBe(plain);
    expect(stored.rows[0]?.secret_hash).not.toContain(issued.value.secret);
  });

  it('the browser kind is unchanged: 43-character secret, verified as browser only', async () => {
    const issued = await identity().issueCredential(guest.guestId, 'browser');
    if (!issued.ok) throw new Error(issued.error.code);
    expect(issued.value.secret).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await identity().verifyCredential('browser', issued.value.secret)).toMatchObject({
      ok: true,
      value: { guestId: guest.guestId },
    });
    expect((await identity().verifyCredential('recovery', issued.value.secret)).ok).toBe(false);
  });

  it('an un-normalised code (lower case, hyphen) fails when passed straight to verifyCredential', async () => {
    const issued = await identity().issueCredential(guest.guestId, 'recovery');
    if (!issued.ok) throw new Error(issued.error.code);
    const code = issued.value.secret;
    const messy = `${code.slice(0, 4)}-${code.slice(4)}`.toLowerCase();
    expect(await identity().verifyCredential('recovery', messy)).toMatchObject({
      ok: false,
      error: { code: 'INVALID_CREDENTIAL' },
    });
    expect(await identity().verifyCredential('recovery', '')).toMatchObject({
      ok: false,
      error: { code: 'INVALID_CREDENTIAL' },
    });
  });
});
