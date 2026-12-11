import { describe, expect, it } from 'vitest';
import { readWeddingInfo } from '../../domain/wedding-info';

describe('wedding info from configuration (BR3.3)', () => {
  it('fixes the two dates in code and trims the three variables', () => {
    expect(
      readWeddingInfo({
        WEDDING_VENUE_NAME: ' 정원 웨딩홀 ',
        INVITATION_URL: 'https://invite.example/our-day',
        DELETION_CONTACT: '신랑에게 문자',
      }),
    ).toEqual({
      ok: true,
      value: {
        weddingDate: '2027-02-27',
        venueName: '정원 웨딩홀',
        invitationUrl: 'https://invite.example/our-day',
        retentionUntil: '2028-02-27',
        deletionContact: '신랑에게 문자',
      },
    });
  });

  it('allows every variable to be empty or missing', () => {
    const result = readWeddingInfo({});
    expect(result).toMatchObject({
      ok: true,
      value: { venueName: '', invitationUrl: '', deletionContact: '' },
    });
  });

  it('accepts 60 and 100 characters, refuses 61 and 101', () => {
    expect(
      readWeddingInfo({ WEDDING_VENUE_NAME: '가'.repeat(60), DELETION_CONTACT: '나'.repeat(100) })
        .ok,
    ).toBe(true);
    expect(readWeddingInfo({ WEDDING_VENUE_NAME: '가'.repeat(61) })).toMatchObject({
      ok: false,
      error: { code: 'INVALID_CONFIG' },
    });
    expect(readWeddingInfo({ DELETION_CONTACT: '나'.repeat(101) })).toMatchObject({ ok: false });
  });

  it('accepts only an https invitation address', () => {
    for (const bad of ['http://invite.example', 'invite.example', 'javascript:alert(1)']) {
      expect(readWeddingInfo({ INVITATION_URL: bad }).ok).toBe(false);
    }
  });

  it('names the variable but never echoes the value', () => {
    const secretLooking = 'http://user:pass@invite.example/very-private';
    const result = readWeddingInfo({ INVITATION_URL: secretLooking });
    if (result.ok) throw new Error('expected an error');
    expect(result.error.message).toContain('INVITATION_URL');
    expect(result.error.message).not.toContain('very-private');
  });
});
