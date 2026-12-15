// BR3.5 / AC4.4.2 / AC4.4.3: the card and the admin row keep line breaks and wrap long
// text without spaces; reduced motion turns the grow animation off (mockups G9).
// Read from the CSS files because jsdom does not load imported stylesheets.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) =>
  readFileSync(new URL(`../../client/${path}`, import.meta.url), 'utf8');
const ruleOf = (css: string, selector: string) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');
  return new RegExp(`${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
};

describe('U4 message styles', () => {
  const flowers = read('flowers.css');
  const admin = read('admin/messages-tab.css');

  it('keeps line breaks and wraps without spaces on the flower card', () => {
    const rule = ruleOf(flowers, '.u4-card-message');
    expect(rule).toMatch(/white-space:\s*pre-wrap/);
    expect(rule).toMatch(/overflow-wrap:\s*anywhere/);
  });

  it('keeps line breaks and wraps without spaces in an opened admin row', () => {
    const rule = ruleOf(admin, '.u4-admin-text--full');
    expect(rule).toMatch(/white-space:\s*pre-wrap/);
    expect(rule).toMatch(/overflow-wrap:\s*anywhere/);
  });

  it('shows a closed admin row on one line', () => {
    const rule = ruleOf(admin, '.u4-admin-text');
    expect(rule).toMatch(/white-space:\s*nowrap/);
    expect(rule).toMatch(/text-overflow:\s*ellipsis/);
  });

  it('turns the grow animation off under reduced motion', () => {
    const reduced =
      /@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*)\}\s*$/.exec(flowers)?.[1] ?? '';
    expect(reduced).toContain('.u4-flower-picture');
    expect(reduced).toMatch(/animation:\s*none/);
    expect(ruleOf(flowers, '.u4-flower-picture')).toMatch(/animation:\s*u4-grow 0\.4s/);
  });
});
