/**
 * Device copy of the wedding info (BR2.1): saved when the page carries it, read
 * by G8 and the wedding info sheet when the page has none. Storage failures are
 * silent: the piece then shows only what the page carries.
 */
import { weddingInfoSchema, type WeddingInfo } from '@contracts/garden-state';
import { browserStorage } from '../u2-context';

export const WEDDING_INFO_KEY = 'ourday_wedding_info';

export function saveWeddingInfo(
  info: WeddingInfo,
  storage: Storage | null = browserStorage('localStorage'),
): void {
  try {
    storage?.setItem(WEDDING_INFO_KEY, JSON.stringify(info));
  } catch {
    // Full or blocked storage: the page copy is still shown.
  }
}

export function loadWeddingInfo(
  storage: Storage | null = browserStorage('localStorage'),
): WeddingInfo | null {
  try {
    const text = storage?.getItem(WEDDING_INFO_KEY);
    if (!text) return null;
    const parsed = weddingInfoSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
