/**
 * The dock labels stay whole on a phone. `left: 50%` lets the dock lay out in half the screen
 * only, so with three buttons (Memory Garden) every label broke into single characters.
 * jsdom does no layout, so this checks the two CSS rules that prevent it.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../../client/styles.css', import.meta.url), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
);

/** The declarations of every rule with exactly this selector, joined. */
function declarationsOf(selector: string): string {
  return [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
    .filter((rule) => (rule[1] ?? '').split(',').some((s) => s.trim() === selector))
    .map((rule) => rule[2] ?? '')
    .join('\n');
}

describe('action dock on a phone', () => {
  it('takes the width of its buttons, up to the screen, not half of the screen', () => {
    const dock = declarationsOf('.od-action-dock');
    expect(dock).toMatch(/[^-]width:\s*max-content/);
    expect(dock).toMatch(/max-width:\s*calc\(100% - \d+px\)/);
  });

  it('breaks a label between words only, and keeps the icon at its size', () => {
    expect(declarationsOf('.od-dock-button')).toMatch(/word-break:\s*keep-all/);
    expect(declarationsOf('.od-dock-icon')).toMatch(/flex-shrink:\s*0/);
  });
});
