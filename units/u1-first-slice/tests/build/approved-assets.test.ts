import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { copyApprovedAssets, isShippableAssetPath } from '../../server/assets/approved-asset-files';
import { loadRealCatalog } from '../support/test-catalog';

let root: string;
let source: string;
let out: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'ourday-assets-'));
  source = join(root, 'src');
  out = join(root, 'out');
  await mkdir(join(source, 'assets', 'pixel'), { recursive: true });
  await writeFile(join(source, 'assets', 'pixel', 'arch.png'), 'arch');
  await writeFile(join(source, 'assets', 'pixel', 'draft.png'), 'draft');
  await writeFile(join(source, 'assets', 'pixel', 'unlisted.png'), 'unlisted');
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const entry = (id: string, path: string, status: string) => ({ id, path, status });

describe('approved asset copy (FR13.1)', () => {
  it('copies only approved entries and skips the rest', async () => {
    const result = await copyApprovedAssets(
      {
        assets: [
          entry('GAR-007', 'assets/pixel/arch.png', 'approved'),
          entry('CHR-001', 'assets/pixel/draft.png', 'planned'),
        ],
      },
      source,
      out,
    );
    expect(result).toEqual({ ok: true, value: { copied: ['GAR-007'], skipped: ['CHR-001'] } });
    expect(readFileSync(join(out, 'assets', 'pixel', 'arch.png'), 'utf8')).toBe('arch');
    expect(existsSync(join(out, 'assets', 'pixel', 'draft.png'))).toBe(false);
    expect(existsSync(join(out, 'assets', 'pixel', 'unlisted.png'))).toBe(false);
  });

  it.each(['../secret.png', '/etc/passwd', 'assets/../package.json', 'assets\\pixel\\arch.png', 'src/app.ts'])(
    'refuses the build for an approved path outside assets/: %s',
    async (path) => {
      const result = await copyApprovedAssets({ assets: [entry('BAD-1', path, 'approved')] }, source, out);
      expect(result).toMatchObject({ ok: false, error: { code: 'ASSET_PATH_REJECTED' } });
      expect(existsSync(out)).toBe(false);
    },
  );

  it('fails loudly when an approved file is missing', async () => {
    const result = await copyApprovedAssets(
      { assets: [entry('GAR-001', 'assets/pixel/missing.png', 'approved')] },
      source,
      out,
    );
    expect(result).toMatchObject({ ok: false, error: { code: 'ASSET_FILE_MISSING' } });
  });

  it('rejects a malformed or duplicated catalog', async () => {
    expect(await copyApprovedAssets({ items: [] }, source, out)).toMatchObject({ ok: false });
    const dup = { assets: [entry('A', 'assets/pixel/arch.png', 'approved'), entry('A', 'assets/pixel/arch.png', 'approved')] };
    expect(await copyApprovedAssets(dup, source, out)).toMatchObject({ ok: false, error: { code: 'INVALID_CATALOG' } });
  });

  it('every approved path in the real catalog is shippable', () => {
    const approved = loadRealCatalog().assets.filter((a) => a.status === 'approved');
    expect(approved.length).toBeGreaterThan(0);
    for (const asset of approved) expect(isShippableAssetPath(asset.path)).toBe(true);
  });
});
