import { describe, expect, it } from 'vitest';
import {
  createComparisonGate,
  createDummyHash,
  DEFAULT_HASH_PARAMS,
  hashPassword,
  MAX_CONCURRENT_COMPARISONS,
  parseStoredHash,
  verifyPassword,
  type ScryptParams,
} from '../../server/access/password';

const FAST: ScryptParams = { N: 1024, r: 8, p: 1, keyLength: 32 };
const PASSWORD = 'throwaway-test-password';

describe('password hashing (BR1.1)', () => {
  it('stores the cost with the hash and a 16-byte salt', async () => {
    const stored = await hashPassword(PASSWORD, FAST);
    const parts = stored.split('$');
    expect(parts.slice(0, 4)).toEqual(['scrypt', '1024', '8', '1']);
    expect(parseStoredHash(stored)?.salt).toHaveLength(16);
    expect(stored).not.toContain(PASSWORD);
  });

  it('verifies the right password and refuses a wrong one', async () => {
    const stored = await hashPassword(PASSWORD, FAST);
    expect(await verifyPassword(stored, PASSWORD)).toBe(true);
    expect(await verifyPassword(stored, `${PASSWORD}x`)).toBe(false);
  });

  it('salts every hash differently', async () => {
    expect(await hashPassword(PASSWORD, FAST)).not.toBe(await hashPassword(PASSWORD, FAST));
  });

  it('treats the same Korean password typed in another Unicode form as equal', async () => {
    const stored = await hashPassword('결혼식비밀번호입니다', FAST);
    expect(await verifyPassword(stored, '결혼식비밀번호입니다'.normalize('NFD'))).toBe(true);
  });

  it('answers false for a malformed or over-costly stored value instead of throwing', async () => {
    for (const bad of [
      '',
      'plain',
      'scrypt$1000$8$1$abc$def',
      `scrypt$${2 ** 24}$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAA`,
    ]) {
      expect(await verifyPassword(bad, PASSWORD)).toBe(false);
    }
  });

  it('makes a dummy hash with the same cost that matches nothing typed', async () => {
    const dummy = await createDummyHash(FAST);
    expect(parseStoredHash(dummy)?.params).toEqual(FAST);
    expect(await verifyPassword(dummy, '')).toBe(false);
  });

  it('works with the production cost', async () => {
    const stored = await hashPassword(PASSWORD);
    expect(parseStoredHash(stored)?.params).toEqual(DEFAULT_HASH_PARAMS);
    expect(await verifyPassword(stored, PASSWORD)).toBe(true);
  });
});

describe('comparison gate (BR1.1: two slow comparisons at once)', () => {
  function held() {
    let release: (value: boolean) => void = () => undefined;
    const promise = new Promise<boolean>((resolve) => {
      release = resolve;
    });
    return { task: () => promise, release };
  }

  it('runs two at once and turns the third away without running it', async () => {
    expect(MAX_CONCURRENT_COMPARISONS).toBe(2);
    const gate = createComparisonGate();
    const a = held();
    const b = held();
    const first = gate.tryRun(a.task);
    const second = gate.tryRun(b.task);
    expect(gate.running()).toBe(2);
    let thirdRan = false;
    expect(
      await gate.tryRun(async () => {
        thirdRan = true;
        return true;
      }),
    ).toEqual({ ran: false });
    expect(thirdRan).toBe(false);
    a.release(true);
    b.release(false);
    expect(await first).toEqual({ ran: true, value: true });
    expect(await second).toEqual({ ran: true, value: false });
    expect(gate.running()).toBe(0);
  });

  it('frees the slot when a task fails, so the next one runs', async () => {
    const gate = createComparisonGate(1);
    await expect(gate.tryRun(() => Promise.reject(new Error('scrypt failed')))).rejects.toThrow(
      'scrypt failed',
    );
    expect(gate.running()).toBe(0);
    expect(await gate.tryRun(async () => 'ran')).toEqual({ ran: true, value: 'ran' });
  });

  it('refuses a limit below one', () => {
    expect(() => createComparisonGate(0)).toThrow();
  });
});
