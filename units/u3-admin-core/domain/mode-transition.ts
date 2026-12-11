/**
 * Garden mode and photo-upload switch rules (BR2.1-BR2.4, BR3.1). Pure: the
 * service locks the settings row, calls these, and saves what they return.
 *
 *   normal   -> festival  Festival start, 1-minute undo
 *   festival -> normal    Festival end, festivalEndedAt = now, 1-minute undo;
 *                         but within a minute of the start (now <= undoableUntil
 *                         and undoSnapshot.mode normal) it is a start cancel:
 *                         back to the snapshot, undo closed, no new festivalEndedAt
 *   normal   -> memory    only after a Festival ended or from the day after the
 *                         wedding (Korea time); no undo, and no way out
 *   same mode            nothing changes, success
 *
 * The start cancel keeps a mistaken start + end from opening Memory Garden
 * (BR2.2), U3 gate decision 2026-12-11.
 */
import type { AdminId, Mode } from '@contracts/common';

export const UNDO_WINDOW_MS = 60 * 1000;
const KOREA_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** What undo goes back to. U3-internal; never part of C2. */
export interface UndoSnapshot {
  readonly mode: Mode;
  readonly festivalEndedAt: string | null;
}

export interface ModeSettings {
  readonly mode: Mode;
  readonly photoUploadsOpen: boolean;
  readonly modeChangedAt: Date;
  readonly modeChangedBy: AdminId | null;
  readonly undoableUntil: Date | null;
  readonly undoSnapshot: UndoSnapshot | null;
  readonly festivalEndedAt: Date | null;
}

export type ModeDecision =
  | { readonly kind: 'unchanged' }
  | {
      readonly kind: 'changed';
      readonly next: ModeSettings;
      /** A Festival end inside the start's undo minute, handled as a start cancel (BR2.3). */
      readonly cancelledStart?: true;
    }
  | {
      readonly kind: 'rejected';
      readonly code: 'MODE_TRANSITION_NOT_ALLOWED' | 'UNDO_WINDOW_CLOSED';
    };

/**
 * The instant Memory Garden opens without a finished Festival: 00:00 Korea time
 * on the day after the wedding ("2027-02-27" -> 2027-02-27T15:00:00Z).
 * Null when the date is not a real YYYY-MM-DD date.
 */
export function memoryOpensAt(weddingDate: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(weddingDate);
  if (!match) return null;
  const midnightUtc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (new Date(midnightUtc).toISOString().slice(0, 10) !== weddingDate) return null;
  return new Date(midnightUtc + DAY_MS - KOREA_OFFSET_MS);
}

function withUndo(
  current: ModeSettings,
  now: Date,
): Pick<ModeSettings, 'undoableUntil' | 'undoSnapshot'> {
  return {
    undoableUntil: new Date(now.getTime() + UNDO_WINDOW_MS),
    undoSnapshot: {
      mode: current.mode,
      festivalEndedAt: current.festivalEndedAt?.toISOString() ?? null,
    },
  };
}

/** True while now <= undoableUntil and there is a snapshot to go back to. */
function undoWindowOpen(current: ModeSettings, now: Date): boolean {
  return (
    current.undoableUntil !== null &&
    current.undoSnapshot !== null &&
    now.getTime() <= current.undoableUntil.getTime()
  );
}

/** Back to the snapshot; the undo window closes (an undo is never undone). */
function restoreSnapshot(
  current: ModeSettings,
  snapshot: UndoSnapshot,
  now: Date,
  adminId: AdminId,
): ModeSettings {
  return {
    ...current,
    mode: snapshot.mode,
    festivalEndedAt: snapshot.festivalEndedAt === null ? null : new Date(snapshot.festivalEndedAt),
    modeChangedAt: now,
    modeChangedBy: adminId,
    undoableUntil: null,
    undoSnapshot: null,
  };
}

/** BR2.1-BR2.3 change decision. */
export function decideModeChange(
  current: ModeSettings,
  to: Mode,
  now: Date,
  adminId: AdminId,
  weddingDate: string,
): ModeDecision {
  if (current.mode === to) return { kind: 'unchanged' };
  const changed = { ...current, mode: to, modeChangedAt: now, modeChangedBy: adminId };

  if (current.mode === 'normal' && to === 'festival') {
    return { kind: 'changed', next: { ...changed, ...withUndo(current, now) } };
  }
  if (current.mode === 'festival' && to === 'normal') {
    // BR2.3: ending within a minute of the start cancels the start instead.
    if (undoWindowOpen(current, now) && current.undoSnapshot?.mode === 'normal') {
      return {
        kind: 'changed',
        next: restoreSnapshot(current, current.undoSnapshot, now, adminId),
        cancelledStart: true,
      };
    }
    return {
      kind: 'changed',
      next: { ...changed, festivalEndedAt: now, ...withUndo(current, now) },
    };
  }
  if (current.mode === 'normal' && to === 'memory') {
    const opensAt = memoryOpensAt(weddingDate);
    const festivalDone = current.festivalEndedAt !== null;
    const dayAfter = opensAt !== null && now.getTime() >= opensAt.getTime();
    if (!festivalDone && !dayAfter)
      return { kind: 'rejected', code: 'MODE_TRANSITION_NOT_ALLOWED' };
    return { kind: 'changed', next: { ...changed, undoableUntil: null, undoSnapshot: null } };
  }
  // festival -> memory, and anything out of memory.
  return { kind: 'rejected', code: 'MODE_TRANSITION_NOT_ALLOWED' };
}

/** BR2.3 undo: only while now <= undoableUntil; goes back to the snapshot and closes the window. */
export function decideUndo(current: ModeSettings, now: Date, adminId: AdminId): ModeDecision {
  if (!undoWindowOpen(current, now) || current.undoSnapshot === null) {
    return { kind: 'rejected', code: 'UNDO_WINDOW_CLOSED' };
  }
  return { kind: 'changed', next: restoreSnapshot(current, current.undoSnapshot, now, adminId) };
}

/** BR3.1: any mode; the same value changes nothing. */
export function decidePhotoUploads(current: ModeSettings, open: boolean): ModeDecision {
  if (current.photoUploadsOpen === open) return { kind: 'unchanged' };
  return { kind: 'changed', next: { ...current, photoUploadsOpen: open } };
}
