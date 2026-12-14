/**
 * Which recovery code view "내 정보" shows (BR3.6, W4 step 6). Pure.
 * The raw code lives only in the browser that received it; the server tells
 * only the number (credentialId) of the guest's live code.
 */

/** StoredRecoveryCode (entities.md): kept in the browser's storage only. */
export interface StoredRecoveryCode {
  readonly guestId: string;
  readonly credentialId: string;
  readonly code: string;
  readonly savedAt: string;
}

/** The server's answer to "지금 코드 번호 보기"; ok false when the request failed. */
export type CurrentCodeNumber =
  { readonly ok: true; readonly credentialId: string | null } | { readonly ok: false };

export type StoredCodeView =
  /** Same guest, same number: show the code. */
  | { readonly kind: 'visible'; readonly code: string }
  /** Nothing stored for this guest on this device. */
  | { readonly kind: 'missing' }
  /** A newer code was made elsewhere, or the server has no live code: this one no longer works. */
  | { readonly kind: 'stale' }
  /** The server could not be asked: show the stored code with a warning. */
  | { readonly kind: 'unverified'; readonly code: string };

export function chooseStoredCodeView(
  stored: StoredRecoveryCode | null,
  guestId: string,
  current: CurrentCodeNumber,
): StoredCodeView {
  if (!stored || stored.guestId !== guestId) return { kind: 'missing' };
  if (!current.ok) return { kind: 'unverified', code: stored.code };
  if (current.credentialId !== null && current.credentialId === stored.credentialId)
    return { kind: 'visible', code: stored.code };
  return { kind: 'stale' };
}

/** BR3.7: a new code needs a confirmation only when the guest has a live code. */
export function needsReplaceConfirmation(current: CurrentCodeNumber): boolean {
  return !current.ok || current.credentialId !== null;
}
