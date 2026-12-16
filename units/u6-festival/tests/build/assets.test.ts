// Only approved assets (project.md Forbidden, team.md Code Style, BR2.5): every id in the
// Festival picture slots is approved in assets/asset-catalog.json, every file named for a
// folder entry is one of the files the catalog lists, and no U6 code names an asset id
// outside the slot table.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { artAssetIds, FESTIVAL_ART } from '../../client/festival-art-slots';

const repoRoot = fileURLToPath(new URL('../../../../', import.meta.url));
const unitRoot = fileURLToPath(new URL('../../', import.meta.url));

interface CatalogEntry {
  id: string;
  status: string;
  path: string;
  files?: string[];
}
const catalog = (
  JSON.parse(readFileSync(join(repoRoot, 'assets/asset-catalog.json'), 'utf8')) as {
    assets: CatalogEntry[];
  }
).assets;
const byId = new Map(catalog.map((a) => [a.id, a]));

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(tsx?|css)$/.test(name) ? [path] : [];
  });
}

/** The slot table, and the readiness list of the pictures production needs (not drawn). */
const MAY_NAME_IDS = new Set(['client/festival-art-slots.ts', 'domain/festival-limits.ts']);

describe('U6 assets', () => {
  it('every slot id is approved in the catalog', () => {
    const ids = artAssetIds(FESTIVAL_ART);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.filter((id) => byId.get(id)?.status !== 'approved')).toEqual([]);
  });

  it('every file named for a folder entry is listed by the catalog; single-file entries name none', () => {
    const named = [
      FESTIVAL_ART.fallingPetals,
      FESTIVAL_ART.pathPetals,
      FESTIVAL_ART.welcome,
      FESTIVAL_ART.messageMobile,
      FESTIVAL_ART.messageLandscape,
      ...FESTIVAL_ART.photoFrames,
    ].filter((slot) => slot !== null);
    for (const slot of named) {
      const entry = byId.get(slot.asset);
      if (entry?.path.endsWith('/')) expect(entry.files ?? []).toContain(slot.file);
      else expect(slot.file).toBeUndefined();
    }
  });

  it('no U6 code outside the slot table names an asset id in a string', () => {
    const ids = new Set(catalog.map((a) => a.id));
    const offending: string[] = [];
    for (const dir of ['client', 'domain', 'server']) {
      for (const file of sourceFiles(join(unitRoot, dir))) {
        const key = relative(unitRoot, file).split('\\').join('/');
        if (MAY_NAME_IDS.has(key)) continue;
        const text = readFileSync(file, 'utf8');
        for (const match of text.matchAll(/['"`]([A-Z]{2,4}-\d{3})['"`]/g)) {
          if (match[1] && ids.has(match[1])) offending.push(`${key}: ${match[1]}`);
        }
      }
    }
    expect(offending).toEqual([]);
  });
});
