// BR5.3 signing window (plan Step 10).
import { describe, expect, it } from 'vitest';
import { signingWindow } from '../../domain/signing-window';

const at = (iso: string) => new Date(iso);

describe('signingWindow', () => {
  it('signs at the start of the current 10-minute window and expires 15 minutes later', () => {
    const w = signingWindow(at('2027-01-05T03:07:30.000Z'));
    expect(w.signingDate.toISOString()).toBe('2027-01-05T03:00:00.000Z');
    expect(w.expiresAt.toISOString()).toBe('2027-01-05T03:15:00.000Z');
    expect(w.expiresInSeconds).toBe(900);
  });

  it('switches window exactly at the boundary (9:59.999 vs 10:00)', () => {
    expect(signingWindow(at('2027-01-05T03:09:59.999Z')).signingDate.toISOString()).toBe(
      '2027-01-05T03:00:00.000Z',
    );
    expect(signingWindow(at('2027-01-05T03:10:00.000Z')).signingDate.toISOString()).toBe(
      '2027-01-05T03:10:00.000Z',
    );
  });

  it('two reads in one window give the same signing time', () => {
    const a = signingWindow(at('2027-01-05T03:01:00Z'));
    const b = signingWindow(at('2027-01-05T03:08:00Z'));
    expect(a.signingDate.getTime()).toBe(b.signingDate.getTime());
  });

  it('a URL handed out always has more than 5 minutes left and is never signed in the future', () => {
    const start = at('2027-01-05T03:00:00Z').getTime();
    for (let offset = 0; offset < 20 * 60_000; offset += 7_919) {
      const now = new Date(start + offset);
      const w = signingWindow(now);
      expect(w.expiresAt.getTime() - now.getTime()).toBeGreaterThan(5 * 60_000);
      expect(w.signingDate.getTime()).toBeLessThanOrEqual(now.getTime());
    }
  });
});
