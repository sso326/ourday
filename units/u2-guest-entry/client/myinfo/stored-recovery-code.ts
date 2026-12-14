/**
 * StoredRecoveryCode in the browser (BR3.6, [Q1] A): one value per guest, only in
 * the browser that received the code. A storage failure is silent: "내 정보" then
 * shows "이 기기에는 코드가 없어요".
 *
 * The pending code (W5 step 6) bridges the page reload after a successful resume:
 * it lives in session storage only until the reloaded page has the code number.
 */
import { z } from 'zod';
import type { StoredRecoveryCode } from '../../domain/stored-code';

export const STORED_CODES_KEY = 'ourday_recovery_codes';
export const PENDING_CODE_KEY = 'ourday_pending_recovery_code';

const storedSchema = z.object({
  guestId: z.string().min(1),
  credentialId: z.string().min(1),
  code: z.string().min(1),
  savedAt: z.string(),
});
const storedMapSchema = z.record(z.string(), storedSchema);

function readAll(storage: Storage | null): Record<string, StoredRecoveryCode> {
  try {
    const text = storage?.getItem(STORED_CODES_KEY);
    if (!text) return {};
    const parsed = storedMapSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

/** The stored code of this guest, or null. */
export function readStoredCode(storage: Storage | null, guestId: string): StoredRecoveryCode | null {
  const value = readAll(storage)[guestId];
  return value && value.guestId === guestId ? value : null;
}

/** Saves (or replaces) the guest's stored code. Returns false when storage refused it. */
export function saveStoredCode(storage: Storage | null, value: StoredRecoveryCode): boolean {
  if (!storage) return false;
  try {
    const all = readAll(storage);
    all[value.guestId] = value;
    storage.setItem(STORED_CODES_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

export function savePendingCode(storage: Storage | null, code: string): void {
  try {
    storage?.setItem(PENDING_CODE_KEY, code);
  } catch {
    // The resume still worked; the code just is not kept on this device.
  }
}

/** Reads and removes the pending code. */
export function takePendingCode(storage: Storage | null): string | null {
  try {
    const code = storage?.getItem(PENDING_CODE_KEY) ?? null;
    storage?.removeItem(PENDING_CODE_KEY);
    return code;
  } catch {
    return null;
  }
}
