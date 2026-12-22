// rules.md BR4.6: which requests still answer after the retention end.
import { describe, expect, it } from 'vitest';
import { classifyRetentionRequest, normalizePath, pathPrefix } from '../../domain/retention-paths';

describe('classifyRetentionRequest', () => {
  it.each([
    ['GET', '/garden', 'farewell'],
    ['HEAD', '/garden', 'farewell'],
    ['GET', '/garden/', 'farewell'],
    ['GET', '/garden?from=invite', 'farewell'],
    ['GET', '//garden', 'farewell'],
    ['POST', '/garden', 'gone'],
    ['GET', '/admin', 'pass'],
    ['GET', '/admin/', 'pass'],
    ['POST', '/admin/api/retention/delete-all', 'pass'],
    ['GET', '/admin/ws/garden', 'pass'],
    ['GET', '/assets/pixel/x.png', 'pass'],
    ['GET', '/healthz', 'pass'],
    ['POST', '/api/guests', 'gone'],
    ['POST', '/api/recovery', 'gone'],
    ['GET', '/api/recovery-code', 'gone'],
    ['GET', '/api/flowers', 'gone'],
    ['GET', '/api/photos', 'gone'],
    ['GET', '/api/festival/frame', 'gone'],
    ['GET', '/ws/garden', 'gone'],
    ['GET', '/', 'gone'],
    ['GET', '/administrator', 'gone'],
    ['GET', '/assets', 'gone'],
    ['GET', '/gardens', 'gone'],
  ])('%s %s is %s', (method, url, expected) => {
    expect(classifyRetentionRequest(method, url)).toBe(expected);
  });
});

describe('normalizePath and pathPrefix', () => {
  it('drops the query, folds slashes and the trailing slash', () => {
    expect(normalizePath('/api//flowers/?x=1#y')).toBe('/api/flowers');
    expect(normalizePath('')).toBe('/');
  });

  it('keeps two plain segments and hides ids and the query', () => {
    expect(pathPrefix('/api/flowers/mine/message')).toBe('/api/flowers');
    expect(pathPrefix('/api/photos?nickname=수아')).toBe('/api/photos');
    expect(pathPrefix('/api/0b6f7e1c-1111-4c2d-9e3f-123456789abc')).toBe('/api/*');
    expect(pathPrefix('/garden')).toBe('/garden');
  });
});
