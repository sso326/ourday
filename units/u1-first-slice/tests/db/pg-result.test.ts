import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { toQueryResult } from '../../server/db/database';

function result(rows: Record<string, unknown>[], rowCount: number | null): pg.QueryResult {
  return { rows, rowCount, command: 'SELECT', oid: 0, fields: [] };
}

describe('toQueryResult (pg adapter)', () => {
  it('passes a single statement result through', () => {
    expect(toQueryResult(result([{ version: '0001' }], 1))).toEqual({
      rows: [{ version: '0001' }],
      rowCount: 1,
    });
  });

  // A migration file runs several statements in one query; pg then resolves to an
  // array of results. Reading `.rows` off the array threw and failed the first
  // preview deploy's release_command (2026-12-15).
  it('uses the last result when pg returns one result per statement', () => {
    const multi = [result([], null), result([], null), result([{ n: 2 }], 1)];
    expect(toQueryResult(multi)).toEqual({ rows: [{ n: 2 }], rowCount: 1 });
  });

  it('returns an empty result for an empty statement list', () => {
    expect(toQueryResult([])).toEqual({ rows: [], rowCount: 0 });
  });

  it('counts rows when pg gives no rowCount', () => {
    expect(toQueryResult(result([{ a: 1 }, { a: 2 }], null))).toEqual({
      rows: [{ a: 1 }, { a: 2 }],
      rowCount: 2,
    });
  });
});
