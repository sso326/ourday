import { describe, expect, it } from 'vitest';
import {
  buildAvatarAvailability,
  parseAssetCatalog,
  type AssetCatalog,
} from '../../domain/avatar-catalog';
import { AVATAR_PRESETS } from '../../domain/avatar-options';
import { validateAvatar } from '../../domain/avatar-validation';
import { loadLockedCatalog, loadRealCatalog, loadTestCatalog } from '../support/test-catalog';

const preset1 = AVATAR_PRESETS[0]!;

function catalogWithout(id: string): AssetCatalog {
  const base = loadTestCatalog();
  return { assets: base.assets.map((a) => (a.id === id ? { ...a, status: 'planned' } : a)) };
}

describe('BR3.3 avatar availability from the catalog', () => {
  it('is locked while no CHR asset is approved', () => {
    const availability = buildAvatarAvailability(loadLockedCatalog());
    expect(availability.locked).toBe(true);
    expect(availability.presets).toEqual([]);
    expect(Object.values(availability.options).every((list) => list.length === 0)).toBe(true);
  });

  it('opens all four presets with the real catalog (CHR-001..006 approved)', () => {
    const availability = buildAvatarAvailability(loadRealCatalog());
    expect(availability.locked).toBe(false);
    expect(availability.presets.map((p) => p.id)).toEqual([
      'preset-1',
      'preset-2',
      'preset-3',
      'preset-4',
    ]);
    expect(availability.options.accessory.map((o) => o.id)).toEqual([
      'acc-glasses',
      'acc-scarf',
      'acc-corsage',
      'none',
    ]);
  });

  it('opens all four presets when every CHR asset is approved', () => {
    const availability = buildAvatarAvailability(loadTestCatalog());
    expect(availability.locked).toBe(false);
    expect(availability.presets.map((p) => p.id)).toEqual([
      'preset-1',
      'preset-2',
      'preset-3',
      'preset-4',
    ]);
    expect(availability.options.accessory.map((o) => o.id)).toContain('none');
  });

  it('drops only presets that need an unapproved part (accessories here)', () => {
    const availability = buildAvatarAvailability(catalogWithout('CHR-006'));
    expect(availability.presets.map((p) => p.id)).toEqual(['preset-1']);
    expect(availability.options.accessory.map((o) => o.id)).toEqual(['none']);
  });

  it('stays locked when a base asset (face) is not approved', () => {
    expect(buildAvatarAvailability(catalogWithout('CHR-003')).locked).toBe(true);
  });

  it('rejects a malformed catalog or duplicate ids', () => {
    expect(parseAssetCatalog({ assets: [{ id: 'X' }] }).ok).toBe(false);
    const dup = {
      assets: [
        { id: 'A', path: 'a', status: 'approved' },
        { id: 'A', path: 'b', status: 'approved' },
      ],
    };
    expect(parseAssetCatalog(dup)).toMatchObject({ ok: false, error: { code: 'INVALID_CATALOG' } });
  });
});

describe('BR3.1-BR3.2 validateAvatar', () => {
  const open = buildAvatarAvailability(loadTestCatalog());

  it('accepts an approved preset with approved parts unchanged', () => {
    const r = validateAvatar({ presetId: 'preset-1', parts: { ...preset1.parts } }, open);
    expect(r).toEqual({
      ok: true,
      value: { avatar: { presetId: 'preset-1', parts: preset1.parts }, adjustedSlots: [] },
    });
  });

  it('refuses an unknown preset with INVALID_AVATAR', () => {
    const r = validateAvatar({ presetId: 'preset-9', parts: { ...preset1.parts } }, open);
    expect(r).toMatchObject({ ok: false, error: { code: 'INVALID_AVATAR' } });
  });

  it('replaces an unapproved part with the preset value and reports the slot', () => {
    const r = validateAvatar(
      {
        presetId: 'preset-1',
        parts: { ...preset1.parts, outfitColor: 'outfit-white', accessory: 'acc-crown' },
      },
      open,
    );
    expect(r.ok && r.value.adjustedSlots).toEqual(['outfitColor', 'accessory']);
    expect(r.ok && r.value.avatar.parts.outfitColor).toBe('outfit-forest');
  });

  it('refuses a config with a missing slot or a non-text value', () => {
    const { accessory: _accessory, ...missing } = preset1.parts;
    expect(validateAvatar({ presetId: 'preset-1', parts: missing }, open)).toMatchObject({
      ok: false,
      error: { code: 'INVALID_AVATAR' },
    });
    expect(
      validateAvatar({ presetId: 'preset-1', parts: { ...preset1.parts, skinTone: 3 } }, open),
    ).toMatchObject({
      ok: false,
    });
    expect(validateAvatar('preset-1', open)).toMatchObject({
      ok: false,
      error: { code: 'INVALID_AVATAR' },
    });
  });

  it('ignores unknown slots', () => {
    const r = validateAvatar(
      { presetId: 'preset-1', parts: { ...preset1.parts, wings: 'gold' } },
      open,
    );
    expect(r.ok && r.value.avatar.parts).not.toHaveProperty('wings');
    expect(r.ok && r.value.adjustedSlots).toEqual([]);
  });

  it('returns AVATARS_UNAVAILABLE while locked', () => {
    const locked = buildAvatarAvailability(loadLockedCatalog());
    expect(
      validateAvatar({ presetId: 'preset-1', parts: { ...preset1.parts } }, locked),
    ).toMatchObject({
      ok: false,
      error: { code: 'AVATARS_UNAVAILABLE' },
    });
  });
});
