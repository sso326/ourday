// BR5.1, BR5.2: the environment table and the readiness to start.
import { describe, expect, it } from 'vitest';
import { environmentOf, festivalReadiness } from '../../domain/readiness';

const ALL = new Set(['FES-001', 'FES-002', 'FES-003', 'GAR-008']);

describe('environmentOf (BR5.2)', () => {
  it('ourday-preview is preview', () => {
    expect(environmentOf({ FLY_APP_NAME: 'ourday-preview', NODE_ENV: 'production' })).toBe(
      'preview',
    );
  });

  it('any other app name is production, a renamed app too', () => {
    expect(environmentOf({ FLY_APP_NAME: 'ourday-prod' })).toBe('production');
    expect(environmentOf({ FLY_APP_NAME: 'ourday-preview-2', NODE_ENV: 'test' })).toBe(
      'production',
    );
  });

  it('with no app name: development unless NODE_ENV is production', () => {
    expect(environmentOf({})).toBe('development');
    expect(environmentOf({ NODE_ENV: 'test' })).toBe('development');
    expect(environmentOf({ NODE_ENV: 'development' })).toBe('development');
    expect(environmentOf({ NODE_ENV: 'production' })).toBe('production');
    expect(environmentOf({ FLY_APP_NAME: '  ', NODE_ENV: 'production' })).toBe('production');
  });
});

describe('festivalReadiness (BR5.1)', () => {
  it('production with FES-001 to FES-003 approved may start', () => {
    expect(festivalReadiness('production', ALL)).toEqual({
      environment: 'production',
      requiredAssets: ['FES-001', 'FES-002', 'FES-003'],
      missingAssets: [],
      startAllowed: true,
      catalogReadFailed: false,
    });
  });

  it('production with one FES missing is blocked and names it', () => {
    const r = festivalReadiness('production', new Set(['FES-001', 'FES-003']));
    expect(r.startAllowed).toBe(false);
    expect(r.missingAssets).toEqual(['FES-002']);
  });

  it('production whose list could not be read is blocked with every FES missing', () => {
    const r = festivalReadiness('production', null);
    expect(r).toMatchObject({ startAllowed: false, catalogReadFailed: true });
    expect(r.missingAssets).toEqual(['FES-001', 'FES-002', 'FES-003']);
  });

  it('preview and development may always start, even with nothing approved or no list', () => {
    expect(festivalReadiness('preview', new Set()).startAllowed).toBe(true);
    expect(festivalReadiness('development', null).startAllowed).toBe(true);
    expect(festivalReadiness('preview', new Set()).missingAssets).toHaveLength(3);
  });
});
