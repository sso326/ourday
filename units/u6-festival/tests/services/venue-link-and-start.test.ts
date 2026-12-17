// The venue link (BR3.7) and the start service (BR5.1, BR5.3).
import { describe, expect, it } from 'vitest';
import { err, ok } from '@contracts/common';
import type { GardenState } from '@contracts/garden-state';
import { festivalReadiness } from '../../domain/readiness';
import { createStartService } from '../../server/start-service';
import { createVenueLink } from '../../server/venue-link';
import { createCapturingLogger } from '../support/capturing-logger';
import { ManualClock } from '../support/manual-clock';

describe('createVenueLink', () => {
  const setup = () => {
    const clock = new ManualClock();
    const logger = createCapturingLogger();
    return { clock, logger, link: createVenueLink({ clock, logger }) };
  };

  it('is not connected before any heartbeat, and logs nothing for that', () => {
    const { link, logger } = setup();
    expect(link.state()).toEqual({ connected: false, lastSeenAt: null });
    expect(logger.find('festival.venue_link')).toEqual([]);
  });

  it('is connected for 60 s after a heartbeat, not at 60 s', () => {
    const { link, clock } = setup();
    link.heartbeat('admin-1');
    clock.advance(59_999);
    expect(link.state()).toEqual({ connected: true, lastSeenAt: '2027-02-27T03:00:00.000Z' });
    clock.advance(1);
    expect(link.state().connected).toBe(false);
    expect(link.state().lastSeenAt).toBe('2027-02-27T03:00:00.000Z');
  });

  it('logs festival.venue_link only when the state changes', () => {
    const { link, clock, logger } = setup();
    link.heartbeat('admin-1');
    clock.advance(30_000);
    link.heartbeat('admin-1');
    link.state();
    expect(logger.find('festival.venue_link')).toHaveLength(1);
    clock.advance(60_000);
    link.state();
    link.state();
    expect(logger.find('festival.venue_link').map((l) => l.obj.connected)).toEqual([true, false]);
    link.heartbeat('admin-2');
    expect(logger.find('festival.venue_link')).toHaveLength(3);
  });
});

describe('createStartService', () => {
  const state = { mode: 'festival' } as GardenState;

  const setup = (
    readiness = festivalReadiness('production', new Set(['FES-001', 'FES-002', 'FES-003'])),
    answer = ok(state),
  ) => {
    const logger = createCapturingLogger();
    const calls: Array<[string, string]> = [];
    const service = createStartService({
      readiness: () => readiness,
      gardenState: {
        changeMode: async (adminId, to) => {
          calls.push([adminId, to]);
          return answer;
        },
      },
      logger,
    });
    return { service, logger, calls };
  };

  it('calls C2 changeMode(adminId, festival) and hands back its answer', async () => {
    const { service, calls, logger } = setup();
    expect(await service.start('admin-1')).toEqual(ok(state));
    expect(calls).toEqual([['admin-1', 'festival']]);
    expect(logger.find('festival.start')[0]?.obj).toMatchObject({
      adminId: 'admin-1',
      result: 'ok',
      environment: 'production',
    });
  });

  it('does not call C2 when production is not ready', async () => {
    const { service, calls, logger } = setup(festivalReadiness('production', new Set(['FES-001'])));
    const result = await service.start('admin-1');
    expect(result).toMatchObject({
      ok: false,
      error: { code: 'FESTIVAL_NOT_READY', retryable: false },
    });
    expect(calls).toEqual([]);
    expect(logger.find('festival.start')[0]?.obj).toMatchObject({
      result: 'FESTIVAL_NOT_READY',
      missingAssets: ['FES-002', 'FES-003'],
    });
  });

  it('starts in preview even with nothing approved', async () => {
    const { service, calls } = setup(festivalReadiness('preview', null));
    expect((await service.start('admin-1')).ok).toBe(true);
    expect(calls).toHaveLength(1);
  });

  it('hands back U3 refusals and logs their code', async () => {
    const { service, logger } = setup(
      undefined,
      err('MODE_TRANSITION_NOT_ALLOWED', 'memory is final'),
    );
    expect(await service.start('admin-1')).toMatchObject({
      ok: false,
      error: { code: 'MODE_TRANSITION_NOT_ALLOWED' },
    });
    expect(logger.find('festival.start')[0]?.obj).toMatchObject({
      result: 'MODE_TRANSITION_NOT_ALLOWED',
    });
  });
});
