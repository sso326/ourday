// Server start reads (BR1.5, BR1.6, infrastructure-specification "메모리 목록과 데이터베이스를
// 맞추는 규칙"): a read waits at most 2 s, a failed read is tried again after 1 s, then
// 2 s, and after three failures the flower feature is off. A stored spot that is not
// on the map is still a start failure. The repository is a fake and the timers are
// instant, so nothing here really waits.
import { describe, expect, it } from 'vitest';
import { err, internalError, ok, type Result } from '@contracts/common';
import { computeFlowerSpots } from '../../domain/flower-spots';
import type { FlowerRecord, FlowerRepository } from '../../server/records/flower-repository';
import {
  READ_TIMEOUT,
  START_READ_TIMEOUT_MS,
  START_RETRY_WAITS_MS,
  startFlowerStore,
  type StartTimers,
} from '../../server/records/flower-start';
import { createCapturingLogger } from '../support/capturing-logger';

const SPOTS = (() => {
  const r = computeFlowerSpots();
  if (!r.ok) throw new Error('spots');
  return r.value;
})();
const noGuests = {
  getGuest: async () => err<never>('NOT_FOUND', 'no guest'),
};

const flowerRow = (spotId: string): FlowerRecord => ({
  flowerId: `f-${spotId}`,
  guestId: `g-${spotId}`,
  spotId,
  plantedAt: new Date('2027-01-05T03:00:00.000Z'),
  message: null,
});

type Read = () => Promise<Result<FlowerRecord[]>>;
const fails: Read = async () => internalError('flowers.load');
const succeeds =
  (rows: FlowerRecord[] = []): Read =>
  async () =>
    ok(rows);
const never: Read = () => new Promise(() => undefined);

/** A repository whose loadAll answers the given reads in turn; nothing else is used at start. */
function fakeRepo(reads: Read[]): FlowerRepository & { loads: number } {
  const unused = async () => internalError('test: not used at start');
  const repo = {
    loads: 0,
    loadAll: () => {
      const read = reads[repo.loads] ?? fails;
      repo.loads += 1;
      return read();
    },
    insertFlower: unused,
    insertMessage: unused,
    updateMessageText: unused,
    hideMessage: unused,
    showMessage: unused,
    deleteByGuest: unused,
    deleteAll: unused,
  };
  return repo;
}

/** Instant timers that record what was asked. Deadlines never pass unless `expire` says so. */
function fakeTimers(expire: (read: number) => boolean = () => false) {
  const waits: number[] = [];
  const deadlines: number[] = [];
  const timers: StartTimers = {
    wait: async (ms) => void waits.push(ms),
    readDeadline: (ms) => {
      deadlines.push(ms);
      return expire(deadlines.length) ? Promise.resolve() : new Promise(() => undefined);
    },
  };
  return { timers, waits, deadlines };
}

function start(repo: FlowerRepository, timers: StartTimers) {
  const logger = createCapturingLogger();
  const run = startFlowerStore({ repo, spots: SPOTS, guests: noGuests, logger, timers });
  return { logger, run };
}

describe('flower start reads (BR1.6)', () => {
  it('reads three times at most: 2 s per read, 1 s then 2 s between, 9 s in the worst case', () => {
    expect(START_READ_TIMEOUT_MS).toBe(2_000);
    expect(START_RETRY_WAITS_MS).toEqual([1_000, 2_000]);
    const worst =
      START_READ_TIMEOUT_MS * (START_RETRY_WAITS_MS.length + 1) +
      START_RETRY_WAITS_MS.reduce((a, b) => a + b, 0);
    expect(worst).toBe(9_000);
    expect(worst).toBeLessThan(10_000); // fly.toml health-check grace period
  });

  it('starts as usual when the first read works, with no retry and no wait', async () => {
    const repo = fakeRepo([succeeds([flowerRow('t17-10')])]);
    const t = fakeTimers();
    const { logger, run } = start(repo, t.timers);
    const started = await run;
    expect(started.ok && started.value.kind).toBe('on');
    expect(started.ok && started.value.kind === 'on' && started.value.store.size).toBe(1);
    expect(t.waits).toEqual([]);
    expect(t.deadlines).toEqual([2_000]);
    expect(logger.events()).toEqual(['flowers.loaded']);
  });

  it('starts as usual after one failed read, waiting 1 s', async () => {
    const repo = fakeRepo([fails, succeeds()]);
    const t = fakeTimers();
    const { logger, run } = start(repo, t.timers);
    const started = await run;
    expect(started.ok && started.value.kind).toBe('on');
    expect(t.waits).toEqual([1_000]);
    expect(logger.lines.find((l) => l.obj.event === 'flowers.load_retry')).toMatchObject({
      level: 'warn',
      obj: { event: 'flowers.load_retry', attempt: 2, code: 'INTERNAL' },
    });
    expect(logger.events()).not.toContain('flowers.disabled');
  });

  it('starts as usual after two failed reads, waiting 1 s then 2 s', async () => {
    const repo = fakeRepo([fails, fails, succeeds([flowerRow('t16-10')])]);
    const t = fakeTimers();
    const { logger, run } = start(repo, t.timers);
    const started = await run;
    expect(started.ok && started.value.kind).toBe('on');
    expect(repo.loads).toBe(3);
    expect(t.waits).toEqual([1_000, 2_000]);
    expect(t.deadlines).toEqual([2_000, 2_000, 2_000]);
    expect(logger.events()).toEqual(['flowers.load_retry', 'flowers.load_retry', 'flowers.loaded']);
    expect(
      logger.lines.filter((l) => l.obj.event === 'flowers.load_retry').map((l) => l.obj.attempt),
    ).toEqual([2, 3]);
  });

  it('turns the flower feature off after three failed reads and logs flowers.disabled as an error', async () => {
    const repo = fakeRepo([fails, fails, fails, succeeds()]);
    const t = fakeTimers();
    const { logger, run } = start(repo, t.timers);
    expect(await run).toEqual({ ok: true, value: { kind: 'off', attempts: 3, code: 'INTERNAL' } });
    expect(repo.loads).toBe(3); // never a fourth read
    expect(t.waits).toEqual([1_000, 2_000]);
    const disabled = logger.lines.find((l) => l.obj.event === 'flowers.disabled');
    expect(disabled).toEqual({
      level: 'error',
      obj: { event: 'flowers.disabled', attempts: 3, code: 'INTERNAL' },
      msg: undefined,
    });
    expect(logger.events()).not.toContain('flowers.loaded');
  });

  it('counts a read that runs past 2 s as failed (TIMEOUT) and reads again', async () => {
    const repo = fakeRepo([never, succeeds()]);
    const t = fakeTimers((read) => read === 1);
    const { logger, run } = start(repo, t.timers);
    const started = await run;
    expect(started.ok && started.value.kind).toBe('on');
    expect(t.deadlines[0]).toBe(START_READ_TIMEOUT_MS);
    expect(logger.lines.find((l) => l.obj.event === 'flowers.load_retry')?.obj).toEqual({
      event: 'flowers.load_retry',
      attempt: 2,
      code: READ_TIMEOUT,
    });
  });

  it('turns off with TIMEOUT when every read hangs, on real timers too', async () => {
    const logger = createCapturingLogger();
    const repo = fakeRepo([never, never, never]);
    const started = await startFlowerStore({
      repo,
      spots: SPOTS,
      guests: noGuests,
      logger,
      readTimeoutMs: 5,
      retryWaitsMs: [1, 1],
    });
    expect(started).toEqual({ ok: true, value: { kind: 'off', attempts: 3, code: 'TIMEOUT' } });
  });

  it('still fails the start, without reading again, when a stored spot is not on the map (BR1.5)', async () => {
    const repo = fakeRepo([succeeds([flowerRow('t33-15')]), succeeds()]);
    const t = fakeTimers();
    const { logger, run } = start(repo, t.timers);
    expect(await run).toMatchObject({ ok: false, error: { code: 'SPOT_MISMATCH' } });
    expect(repo.loads).toBe(1);
    expect(t.waits).toEqual([]);
    expect(logger.events()).toEqual(['flowers.spot_mismatch']);
  });
});
