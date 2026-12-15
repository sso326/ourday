/**
 * C4 contract change for U5 (U5 functional design [Q4] C, BR7.1): a dock button may be
 * registered without an icon, and every dock button, label-only included, keeps a
 * 44px touch target. How the shell draws such a button is checked in the browser test
 * tests/client/c4-icon-optional.test.tsx.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { ActionDockButtonRegistration, AssetId } from '@contracts/guest-app-slots';

const STYLES_PATH = new URL('../../client/styles.css', import.meta.url);

/** .od-dock-button itself or one of its states (`[aria-disabled]`, `:hover`), not .od-dock-note. */
const DOCK_BUTTON_SELECTOR = /^\.od-dock-button(?:$|[[:])/;

/** min-height values (px) of every CSS rule that styles the dock button or one of its states. */
function dockButtonMinHeights(css: string): number[] {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const heights: number[] = [];
  for (const match of withoutComments.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const selectors = (match[1] ?? '').split(',').map((s) => s.trim());
    if (!selectors.some((s) => DOCK_BUTTON_SELECTOR.test(s))) continue;
    const height = /min-height:\s*(\d+)px/.exec(match[2] ?? '');
    if (height) heights.push(Number(height[1]));
  }
  return heights;
}

describe('C4 ActionDockButtonRegistration.icon is optional', () => {
  it('accepts a registration without an icon (U5 "사진" button)', () => {
    const photos: ActionDockButtonRegistration = {
      id: 'photos',
      order: 2,
      label: '사진',
      opensSheet: 'photos-sheet',
      visibleWhen: (state) => state.mode !== 'memory',
    };
    expect(photos.icon).toBeUndefined();
    expectTypeOf<ActionDockButtonRegistration['icon']>().toEqualTypeOf<AssetId | undefined>();
  });

  it('still accepts the icon and icon frame U4 passes today', () => {
    const flower: ActionDockButtonRegistration = {
      id: 'flower',
      order: 1,
      label: '꽃 심기',
      icon: 'INT-001',
      iconFrame: { index: 0, size: 32 },
      opensSheet: 'flower-plant',
      visibleWhen: () => true,
    };
    expect(flower.icon).toBe('INT-001');
  });

  it('keeps a touch target of at least 44px for every dock button, label-only included', () => {
    const heights = dockButtonMinHeights(readFileSync(STYLES_PATH, 'utf8'));
    expect(heights.length).toBeGreaterThan(0);
    for (const px of heights) expect(px).toBeGreaterThanOrEqual(44);
  });

  it('reads min-height from the dock button and its states only, so a shrinking state is caught', () => {
    const css = `
      /* a, comment */ .od-dock-button { min-height: 44px; }
      .od-pill-button, .od-dock-button { min-height: 48px; }
      .od-dock-button-note { min-height: 10px; }
      .od-dock-icon { min-height: 8px; }
      .od-dock-button[aria-disabled='true'] { min-height: 12px; }`;
    expect(dockButtonMinHeights(css)).toEqual([44, 48, 12]);
  });
});
