/**
 * Small helpers that keep the login screen free of DOM-library types, so a
 * node test can render it to static markup (US8.1 AC8.1.2). In the browser they
 * act on real elements.
 */

/** The `.value` of an input event target, or '' when there is none. */
export function fieldValue(target: unknown): string {
  const value = (target as { value?: unknown } | null)?.value;
  return typeof value === 'string' ? value : '';
}

/** Moves focus to an element when it can take it. */
export function focusElement(element: unknown): void {
  const focus = (element as { focus?: unknown } | null)?.focus;
  if (typeof focus === 'function') focus.call(element);
}
