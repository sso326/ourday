// Readiness at server start (BR5.1, project.md Mandated): one read and three retries one
// second apart, the server starts even when every try fails, and only production is blocked.
import { describe, expect, it } from 'vitest';
import { approvedIdsOf, loadFestivalReadiness } from '../../server/readiness-loader';
import { catalogWithout, flakyCatalog, readsCatalog } from '../support/asset-list';
import { createCapturingLogger } from '../support/capturing-logger';
import { DEVELOPMENT_ENV, PREVIEW_ENV, PRODUCTION_ENV } from '../support/env';
import { recordingWait } from '../support/manual-clock';

const load = (readCatalog: () => Promise<unknown>, env = PRODUCTION_ENV) => {
  const logger = createCapturingLogger();
  const waits = recordingWait();
  return {
    logger,
    waits,
    run: () => loadFestivalReadiness({ env, readCatalog, logger, wait: waits.wait }),
  };
};

describe('loadFestivalReadiness', () => {
  it('reads once and allows production when FES-001 to FES-003 are approved', async () => {
    const t = load(readsCatalog());
    const r = await t.run();
    expect(r).toMatchObject({ environment: 'production', startAllowed: true, missingAssets: [] });
    expect(t.waits.waits).toEqual([]);
    expect(t.logger.find('festival.readiness')[0]?.obj).toMatchObject({
      environment: 'production',
      missingAssets: [],
      catalogReadFailed: false,
    });
  });

  it('retries after a failed read, one second apart, and uses the list once it reads', async () => {
    const reader = flakyCatalog(2);
    const t = load(reader);
    const r = await t.run();
    expect(reader.calls).toBe(3);
    expect(t.waits.waits).toEqual([1_000, 1_000]);
    expect(r.catalogReadFailed).toBe(false);
  });

  it('gives up after one read and three retries: catalogReadFailed, production blocked', async () => {
    const reader = flakyCatalog(Infinity);
    const t = load(reader);
    const r = await t.run();
    expect(reader.calls).toBe(4);
    expect(t.waits.waits).toEqual([1_000, 1_000, 1_000]);
    expect(r).toMatchObject({ catalogReadFailed: true, startAllowed: false });
    expect(t.logger.find('festival.readiness')[0]?.level).toBe('warn');
  });

  it('a failed read does not block preview or development', async () => {
    expect((await load(flakyCatalog(Infinity), PREVIEW_ENV).run()).startAllowed).toBe(true);
    expect((await load(flakyCatalog(Infinity), DEVELOPMENT_ENV).run()).startAllowed).toBe(true);
  });

  it('names the FES picture that is not approved', async () => {
    const r = await load(readsCatalog(catalogWithout('FES-002'))).run();
    expect(r).toMatchObject({ startAllowed: false, missingAssets: ['FES-002'] });
  });

  it('a list with the wrong shape counts as unreadable', async () => {
    expect(approvedIdsOf({ nope: true })).toBeNull();
    expect(approvedIdsOf(null)).toBeNull();
    const t = load(readsCatalog({ assets: 'x' }));
    expect((await t.run()).catalogReadFailed).toBe(true);
  });

  it('never logs the error message (ids and codes only)', async () => {
    const t = load(flakyCatalog(Infinity));
    await t.run();
    expect(t.logger.text()).not.toContain('test read failure');
    expect(t.logger.find('festival.readiness_retry')[0]?.obj).toMatchObject({ errorCode: 'EIO' });
  });
});
