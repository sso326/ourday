import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SHADOW_FILES } from '../../client/garden/map-tiles';
import { copyApprovedAssets, isShippableAssetPath } from '../../server/assets/approved-asset-files';
import { loadRealCatalog, REPO_ROOT } from '../support/test-catalog';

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

  it.each([
    '../secret.png',
    '/etc/passwd',
    'assets/../package.json',
    'assets\\pixel\\arch.png',
    'src/app.ts',
  ])('refuses the build for an approved path outside assets/: %s', async (path) => {
    const result = await copyApprovedAssets(
      { assets: [entry('BAD-1', path, 'approved')] },
      source,
      out,
    );
    expect(result).toMatchObject({ ok: false, error: { code: 'ASSET_PATH_REJECTED' } });
    expect(existsSync(out)).toBe(false);
  });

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
    const dup = {
      assets: [
        entry('A', 'assets/pixel/arch.png', 'approved'),
        entry('A', 'assets/pixel/arch.png', 'approved'),
      ],
    };
    expect(await copyApprovedAssets(dup, source, out)).toMatchObject({
      ok: false,
      error: { code: 'INVALID_CATALOG' },
    });
  });

  it('every approved path in the real catalog is shippable', () => {
    const approved = loadRealCatalog().assets.filter((a) => a.status === 'approved');
    expect(approved.length).toBeGreaterThan(0);
    for (const asset of approved) {
      const paths = asset.files ? asset.files.map((f) => asset.path + f) : [asset.path];
      for (const path of paths) expect(isShippableAssetPath(path)).toBe(true);
    }
  });

  it('every draft or approved file in the real catalog exists in the repository', () => {
    const listed = loadRealCatalog().assets.filter(
      (a) => a.status === 'approved' || a.status === 'draft',
    );
    for (const asset of listed) {
      const paths = asset.files ? asset.files.map((f) => asset.path + f) : [asset.path];
      for (const path of paths)
        expect(existsSync(join(REPO_ROOT, path)), `${asset.id} ${path}`).toBe(true);
    }
  });
});

describe('approved asset copy, multi-file entries (Batch 02 layer sheets)', () => {
  beforeEach(async () => {
    const hair = join(source, 'assets', 'pixel', 'hair');
    await mkdir(hair, { recursive: true });
    await writeFile(join(hair, 'short-black-front.png'), 'front');
    await writeFile(join(hair, 'short-black-back.png'), 'back');
    await writeFile(join(hair, 'unlisted.png'), 'unlisted');
  });

  const multi = (files: string[], path = 'assets/pixel/hair/', status = 'approved') => ({
    id: 'CHR-002',
    path,
    files,
    status,
  });

  it('copies exactly the listed files of an approved folder entry, once per id', async () => {
    const result = await copyApprovedAssets(
      { assets: [multi(['short-black-front.png', 'short-black-back.png'])] },
      source,
      out,
    );
    expect(result).toEqual({ ok: true, value: { copied: ['CHR-002'], skipped: [] } });
    const hair = join(out, 'assets', 'pixel', 'hair');
    expect(readFileSync(join(hair, 'short-black-front.png'), 'utf8')).toBe('front');
    expect(readFileSync(join(hair, 'short-black-back.png'), 'utf8')).toBe('back');
    expect(existsSync(join(hair, 'unlisted.png'))).toBe(false);
  });

  it('skips a draft folder entry without touching its files', async () => {
    const result = await copyApprovedAssets(
      { assets: [multi(['short-black-front.png'], 'assets/pixel/hair/', 'draft')] },
      source,
      out,
    );
    expect(result).toEqual({ ok: true, value: { copied: [], skipped: ['CHR-002'] } });
    expect(existsSync(out)).toBe(false);
  });

  it('refuses an approved folder path that lists no files', async () => {
    const result = await copyApprovedAssets(
      { assets: [entry('CHR-002', 'assets/pixel/hair/', 'approved')] },
      source,
      out,
    );
    expect(result).toMatchObject({ ok: false, error: { code: 'ASSET_PATH_REJECTED' } });
    expect(existsSync(out)).toBe(false);
  });

  it('refuses files on a path that is not a folder', async () => {
    const result = await copyApprovedAssets(
      { assets: [multi(['short-black-front.png'], 'assets/pixel/hair')] },
      source,
      out,
    );
    expect(result).toMatchObject({ ok: false, error: { code: 'ASSET_PATH_REJECTED' } });
  });

  it.each(['../../../package.json', 'sub/short-black-front.png', '..', 'a\\b.png'])(
    'refuses a listed file that leaves its folder: %s',
    async (name) => {
      const result = await copyApprovedAssets({ assets: [multi([name])] }, source, out);
      expect(result).toMatchObject({ ok: false, error: { code: 'ASSET_PATH_REJECTED' } });
      expect(existsSync(out)).toBe(false);
    },
  );

  it('fails loudly when a listed file is missing', async () => {
    const result = await copyApprovedAssets({ assets: [multi(['missing.png'])] }, source, out);
    expect(result).toMatchObject({ ok: false, error: { code: 'ASSET_FILE_MISSING' } });
  });

  it('rejects an empty files list as a malformed catalog', async () => {
    const result = await copyApprovedAssets({ assets: [multi([])] }, source, out);
    expect(result).toMatchObject({ ok: false, error: { code: 'INVALID_CATALOG' } });
  });
});

describe('garden renderer file names match the catalog', () => {
  it('loads exactly the shadow masks the CHR-007 entry lists', () => {
    const entry = loadRealCatalog().assets.find((a) => a.id === 'CHR-007');
    expect(entry?.path).toBe('assets/pixel/characters/shadows/');
    expect([...(entry?.files ?? [])].sort()).toEqual(Object.values(SHADOW_FILES).sort());
  });
});
