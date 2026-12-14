import { describe, expect, it } from 'vitest';
import {
  chooseStoredCodeView,
  needsReplaceConfirmation,
  type StoredRecoveryCode,
} from '../../domain/stored-code';

const STORED: StoredRecoveryCode = {
  guestId: 'guest-1',
  credentialId: 'cred-1',
  code: 'ABCD2345',
  savedAt: '2027-01-05T03:00:00.000Z',
};

describe('which recovery code "내 정보" shows (BR3.6)', () => {
  it('visible: same guest and the server names the same code number', () => {
    expect(chooseStoredCodeView(STORED, 'guest-1', { ok: true, credentialId: 'cred-1' })).toEqual({
      kind: 'visible',
      code: 'ABCD2345',
    });
  });

  it('missing: nothing stored on this device', () => {
    expect(chooseStoredCodeView(null, 'guest-1', { ok: true, credentialId: 'cred-1' })).toEqual({
      kind: 'missing',
    });
  });

  it('missing: the stored code belongs to another guest (BR4.5)', () => {
    expect(chooseStoredCodeView(STORED, 'guest-2', { ok: true, credentialId: 'cred-1' })).toEqual({
      kind: 'missing',
    });
  });

  it('stale: a newer code was made elsewhere, or there is no live code', () => {
    expect(chooseStoredCodeView(STORED, 'guest-1', { ok: true, credentialId: 'cred-2' })).toEqual({
      kind: 'stale',
    });
    expect(chooseStoredCodeView(STORED, 'guest-1', { ok: true, credentialId: null })).toEqual({
      kind: 'stale',
    });
  });

  it('unverified: the request failed, the stored code shows with a warning', () => {
    expect(chooseStoredCodeView(STORED, 'guest-1', { ok: false })).toEqual({
      kind: 'unverified',
      code: 'ABCD2345',
    });
    expect(chooseStoredCodeView(STORED, 'guest-2', { ok: false })).toEqual({ kind: 'missing' });
  });

  it('BR3.7 asks before replacing only when a live code exists (or it is unknown)', () => {
    expect(needsReplaceConfirmation({ ok: true, credentialId: 'cred-1' })).toBe(true);
    expect(needsReplaceConfirmation({ ok: true, credentialId: null })).toBe(false);
    expect(needsReplaceConfirmation({ ok: false })).toBe(true);
  });
});
