// functional-spec.md U7 API; rules.md BR4.2 to BR4.5, BR5.1: the two admin routes on U7's
// own app with recording contract stand-ins.
import { afterEach, describe, expect, it } from 'vitest';
import { err, ok, type Result } from '@contracts/common';
import type { GardenState } from '@contracts/garden-state';
import { BEFORE_CLOSE, CLOSES_AT } from '../support/manual-clock';
import { ADMIN_COOKIE, GARDEN_STATE, startHarness, type Harness } from '../support/module-harness';
import { OTHER_ORIGIN, TEST_ORIGIN } from '../support/test-server';

let harness: Harness | null = null;
afterEach(async () => {
  await harness?.close();
  harness = null;
});

interface Answer {
  status: number;
  body: {
    ok: boolean;
    value?: Record<string, unknown>;
    error?: { code: string; retryable: boolean };
  };
  headers: Headers;
}

async function send(
  h: Harness,
  method: 'GET' | 'POST',
  path: string,
  options: { origin?: string | null; body?: string; cookie?: string | null } = {},
): Promise<Answer> {
  const headers: Record<string, string> = {};
  const cookie = options.cookie === undefined ? ADMIN_COOKIE : options.cookie;
  if (cookie) headers.cookie = cookie;
  const origin = options.origin === undefined ? TEST_ORIGIN : options.origin;
  if (origin) headers.origin = origin;
  if (method === 'POST') headers['content-type'] = 'application/json';
  const response = await fetch(`${h.baseUrl}${path}`, {
    method,
    headers,
    ...(method === 'POST' ? { body: options.body ?? '{}' } : {}),
  });
  return {
    status: response.status,
    body: (await response.json()) as Answer['body'],
    headers: response.headers,
  };
}

const status = (h: Harness) => send(h, 'GET', '/admin/api/retention');
const deleteAll = (h: Harness, options = {}) =>
  send(h, 'POST', '/admin/api/retention/delete-all', options);

describe('GET /admin/api/retention', () => {
  it('answers the status with dates, counts and no-store, and no guest id or nickname', async () => {
    harness = await startHarness({ clockStart: BEFORE_CLOSE });
    const answer = await status(harness);
    expect(answer.status).toBe(200);
    expect(answer.headers.get('cache-control')).toBe('no-store');
    expect(answer.body.value).toMatchObject({
      phase: 'before',
      closesAt: CLOSES_AT,
      requestedOn: '2028-02-28',
      dueOn: '2028-03-06',
      today: '2028-02-27',
      counts: { guests: 3, flowers: 2, photos: 3 },
    });
    const text = JSON.stringify(answer.body);
    expect(text).not.toContain('g1');
    expect(text).not.toContain('하객');
  });

  it('is INTERNAL (retryable) when the C7 status read fails', async () => {
    harness = await startHarness({
      latestAllDeletion: async () => err('INTERNAL', 'records down', true),
    });
    const answer = await status(harness);
    expect(answer.status).toBe(500);
    expect(answer.body.error).toMatchObject({ code: 'INTERNAL', retryable: true });
  });

  it('is INTERNAL (retryable) while the window cannot be read', async () => {
    const down: Result<GardenState> = err('INTERNAL', 'down', true);
    harness = await startHarness({ gardenStates: [down] });
    const answer = await status(harness);
    expect(answer.status).toBe(500);
    expect(answer.body.error).toMatchObject({ code: 'INTERNAL', retryable: true });
  });
});

describe('POST /admin/api/retention/delete-all', () => {
  it('before closesAt: 409 RETENTION_NOT_REACHED, refused is logged, C7 is not called', async () => {
    harness = await startHarness({ clockStart: BEFORE_CLOSE });
    const answer = await deleteAll(harness);
    expect(answer.status).toBe(409);
    expect(answer.body.error?.code).toBe('RETENTION_NOT_REACHED');
    expect(harness.calls.runGuestDeletion).toEqual([]);
    expect(harness.logger.find('retention.delete_all.refused')[0]?.obj).toMatchObject({
      adminId: 'admin-1',
      closesAt: CLOSES_AT,
    });
  });

  it('at closesAt: 202 with the running status, then done', async () => {
    harness = await startHarness({ clockStart: CLOSES_AT });
    const answer = await deleteAll(harness);
    expect(answer.status).toBe(202);
    expect(answer.body.value?.phase).toBe('running');
    expect(answer.body.value?.counts).toBeNull();
    await harness.module.deleteAll.settled();
    const after = await status(harness);
    expect(after.body.value).toMatchObject({ phase: 'done', deletionId: 'del-1', warning: false });
  });

  it.each([
    ['no Origin', { origin: null }],
    ['another origin', { origin: OTHER_ORIGIN }],
    ['the null origin', { origin: 'null' }],
  ])('refuses %s with FORBIDDEN_ORIGIN and does not call C7', async (_name, options) => {
    harness = await startHarness({ clockStart: CLOSES_AT });
    const answer = await deleteAll(harness, options);
    expect(answer.status).toBe(403);
    expect(answer.body.error?.code).toBe('FORBIDDEN_ORIGIN');
    expect(harness.calls.runGuestDeletion).toEqual([]);
  });

  it('refuses a body with INVALID_INPUT, and an unparsable or too big one too', async () => {
    harness = await startHarness({ clockStart: CLOSES_AT });
    expect((await deleteAll(harness, { body: '{"scope":"one"}' })).body.error?.code).toBe(
      'INVALID_INPUT',
    );
    expect((await deleteAll(harness, { body: '{oops' })).status).toBe(400);
    const big = await deleteAll(harness, { body: JSON.stringify({ x: 'a'.repeat(400) }) });
    expect(big.status).toBe(413);
    expect(harness.calls.runGuestDeletion).toEqual([]);
  });

  it('two POSTs at once start one run', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let runs = 0;
    harness = await startHarness({
      clockStart: CLOSES_AT,
      runGuestDeletion: async () => {
        runs += 1;
        await gate;
        return ok({ deletionId: 'del-1', stepsDone: [] });
      },
      latestAllDeletion: async () => ok(null),
    });
    const [a, b] = await Promise.all([deleteAll(harness), deleteAll(harness)]);
    expect([a.status, b.status]).toEqual([202, 202]);
    expect([a.body.value?.phase, b.body.value?.phase]).toEqual(['running', 'running']);
    release();
    await harness.module.deleteAll.settled();
    expect(runs).toBe(1);
  });

  it('is INTERNAL (retryable) while the window cannot be read, and C7 is not called', async () => {
    harness = await startHarness({
      clockStart: CLOSES_AT,
      gardenStates: [err('INTERNAL', 'x', true)],
    });
    const answer = await deleteAll(harness);
    expect(answer.status).toBe(500);
    expect(harness.calls.runGuestDeletion).toEqual([]);
  });

  it('reads the window again after 30 seconds and then works', async () => {
    harness = await startHarness({
      clockStart: CLOSES_AT,
      gardenStates: [
        err('INTERNAL', 'x', true),
        err('INTERNAL', 'x', true),
        err('INTERNAL', 'x', true),
        err('INTERNAL', 'x', true),
        ok(GARDEN_STATE),
      ],
    });
    expect(harness.waits).toEqual([1000, 1000, 1000]);
    expect((await deleteAll(harness)).status).toBe(500);
    harness.clock.advance(30_000);
    expect((await deleteAll(harness)).status).toBe(202);
    await harness.module.deleteAll.settled();
  });
});
