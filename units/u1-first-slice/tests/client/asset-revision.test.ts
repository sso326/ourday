import { describe, expect, it } from 'vitest';
import { approvedAssetUrl, pixelAssetRevision } from '../../client/asset-files';

describe('pixel cache revision', () => {
  it('busts the old 12-frame flower sheet cache in both CSS and layer URLs', () => {
    const path = 'assets/pixel/interactions/flowers/guest-flower-selection.png';
    expect(approvedAssetUrl([{ id: 'INT-007', path }], 'INT-007')).toBe(`/${path}?v=20261228-2`);
  });
  it('revises improved hair, outfits and walk scenery but not immutable or unrelated assets', () => {
    for (const path of ['/assets/pixel/characters/hair/short-black-front.png', '/assets/pixel/characters/outfits/dress-rose.png', '/assets/pixel/garden/memory-walk/album-stand.png'])
      expect(pixelAssetRevision(path)).toBe(path + '?v=20261228-2');
    expect(pixelAssetRevision('/assets/pixel/garden/memory-walk/walk-gate.png')).toBe('/assets/pixel/garden/memory-walk/walk-gate.png?v=20261229-1');
    expect(pixelAssetRevision('/assets/pixel/characters/base/body-skin-1.png')).toBe('/assets/pixel/characters/base/body-skin-1.png');
  });
});
