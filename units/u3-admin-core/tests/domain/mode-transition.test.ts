import { describe, expect, it } from 'vitest';
import type { Mode } from '@contracts/common';
import {
  decideModeChange,
  decidePhotoUploads,
  decideUndo,
  memoryOpensAt,
  type ModeSettings,
} from '../../domain/mode-transition';

const WEDDING = '2027-02-27';
const NOW = new Date('2027-02-27T05:00:00.000Z');
const at = (ms: number) => new Date(NOW.getTime() + ms);
const ADMIN = 'admin-1';

const settings = (over: Partial<ModeSettings> = {}): ModeSettings => ({
  mode: 'normal',
  photoUploadsOpen: false,
  modeChangedAt: new Date('2027-01-01T00:00:00.000Z'),
  modeChangedBy: null,
  undoableUntil: null,
  undoSnapshot: null,
  festivalEndedAt: null,
  ...over,
});

function changed(decision: ReturnType<typeof decideModeChange>): ModeSettings {
  if (decision.kind !== 'changed') throw new Error(`expected changed, got ${decision.kind}`);
  return decision.next;
}

describe('mode transitions (BR2.1-BR2.3)', () => {
  it('normal -> festival opens a 1-minute undo and keeps festivalEndedAt', () => {
    const ended = new Date('2027-02-26T00:00:00.000Z');
    const next = changed(
      decideModeChange(settings({ festivalEndedAt: ended }), 'festival', NOW, ADMIN, WEDDING),
    );
    expect(next).toMatchObject({
      mode: 'festival',
      modeChangedAt: NOW,
      modeChangedBy: ADMIN,
      undoableUntil: at(60_000),
      undoSnapshot: { mode: 'normal', festivalEndedAt: ended.toISOString() },
      festivalEndedAt: ended,
    });
  });

  it('festival -> normal sets festivalEndedAt now and opens undo', () => {
    const next = changed(
      decideModeChange(settings({ mode: 'festival' }), 'normal', NOW, ADMIN, WEDDING),
    );
    expect(next).toMatchObject({
      mode: 'normal',
      festivalEndedAt: NOW,
      undoableUntil: at(60_000),
      undoSnapshot: { mode: 'festival', festivalEndedAt: null },
    });
  });

  it('normal -> memory: refused at 2027-02-27T14:59:59Z, allowed at 15:00:00Z (no Festival)', () => {
    expect(memoryOpensAt(WEDDING)?.toISOString()).toBe('2027-02-27T15:00:00.000Z');
    const before = decideModeChange(
      settings(),
      'memory',
      new Date('2027-02-27T14:59:59.000Z'),
      ADMIN,
      WEDDING,
    );
    expect(before).toEqual({ kind: 'rejected', code: 'MODE_TRANSITION_NOT_ALLOWED' });
    const next = changed(
      decideModeChange(settings(), 'memory', new Date('2027-02-27T15:00:00.000Z'), ADMIN, WEDDING),
    );
    expect(next).toMatchObject({ mode: 'memory', undoableUntil: null, undoSnapshot: null });
  });

  it('normal -> memory is allowed any time once a Festival ended, and closes an open undo', () => {
    const current = settings({
      festivalEndedAt: at(-30_000),
      undoableUntil: at(30_000),
      undoSnapshot: { mode: 'festival', festivalEndedAt: null },
    });
    const next = changed(decideModeChange(current, 'memory', NOW, ADMIN, WEDDING));
    expect(next).toMatchObject({ mode: 'memory', undoableUntil: null, undoSnapshot: null });
  });

  it('festival -> memory and every way out of memory are refused', () => {
    const cases: Array<[Mode, Mode]> = [
      ['festival', 'memory'],
      ['memory', 'normal'],
      ['memory', 'festival'],
    ];
    for (const [from, to] of cases) {
      expect(
        decideModeChange(
          settings({ mode: from, festivalEndedAt: at(-1) }),
          to,
          NOW,
          ADMIN,
          WEDDING,
        ),
      ).toEqual({
        kind: 'rejected',
        code: 'MODE_TRANSITION_NOT_ALLOWED',
      });
    }
  });

  it('the same mode changes nothing', () => {
    for (const mode of ['normal', 'festival', 'memory'] as const) {
      expect(decideModeChange(settings({ mode }), mode, NOW, ADMIN, WEDDING)).toEqual({
        kind: 'unchanged',
      });
    }
  });

  it('undo works at 59 s and at 60 s, and is closed at 61 s', () => {
    const started = changed(decideModeChange(settings(), 'festival', NOW, ADMIN, WEDDING));
    for (const ms of [59_000, 60_000]) {
      const undone = changed(decideUndo(started, at(ms), 'admin-2'));
      expect(undone).toMatchObject({
        mode: 'normal',
        modeChangedAt: at(ms),
        modeChangedBy: 'admin-2',
        undoableUntil: null,
        undoSnapshot: null,
        festivalEndedAt: null,
      });
    }
    expect(decideUndo(started, at(61_000), ADMIN)).toEqual({
      kind: 'rejected',
      code: 'UNDO_WINDOW_CLOSED',
    });
  });

  it('undoing a Festival end brings back festival and the previous festivalEndedAt; undo cannot be undone', () => {
    const earlier = new Date('2027-02-27T03:00:00.000Z');
    const ended = changed(
      decideModeChange(
        settings({ mode: 'festival', festivalEndedAt: earlier }),
        'normal',
        NOW,
        ADMIN,
        WEDDING,
      ),
    );
    const undone = changed(decideUndo(ended, at(10_000), ADMIN));
    expect(undone).toMatchObject({ mode: 'festival', festivalEndedAt: earlier });
    expect(decideUndo(undone, at(11_000), ADMIN)).toEqual({
      kind: 'rejected',
      code: 'UNDO_WINDOW_CLOSED',
    });
  });

  it('ending the Festival 59 s and 60 s after the start cancels the start; 61 s ends it (BR2.3)', () => {
    const earlier = new Date('2027-02-27T03:00:00.000Z');
    const started = changed(
      decideModeChange(settings({ festivalEndedAt: earlier }), 'festival', NOW, ADMIN, WEDDING),
    );
    for (const ms of [59_000, 60_000]) {
      const decision = decideModeChange(started, 'normal', at(ms), 'admin-2', WEDDING);
      expect(decision).toMatchObject({ kind: 'changed', cancelledStart: true });
      expect(changed(decision)).toMatchObject({
        mode: 'normal',
        // Back to what it was before the start: no new end time.
        festivalEndedAt: earlier,
        modeChangedAt: at(ms),
        modeChangedBy: 'admin-2',
        undoableUntil: null,
        undoSnapshot: null,
      });
    }
    const late = decideModeChange(started, 'normal', at(61_000), 'admin-2', WEDDING);
    expect(late).not.toHaveProperty('cancelledStart');
    expect(changed(late)).toMatchObject({
      mode: 'normal',
      festivalEndedAt: at(61_000),
      undoableUntil: at(121_000),
      undoSnapshot: { mode: 'festival', festivalEndedAt: earlier.toISOString() },
    });
  });

  it('a start cancel leaves no Festival end, so Memory Garden stays closed, and it cannot be undone', () => {
    const started = changed(decideModeChange(settings(), 'festival', NOW, ADMIN, WEDDING));
    const cancelled = changed(decideModeChange(started, 'normal', at(30_000), ADMIN, WEDDING));
    expect(cancelled.festivalEndedAt).toBeNull();
    expect(decideModeChange(cancelled, 'memory', at(31_000), ADMIN, WEDDING)).toEqual({
      kind: 'rejected',
      code: 'MODE_TRANSITION_NOT_ALLOWED',
    });
    expect(decideUndo(cancelled, at(31_000), ADMIN)).toEqual({
      kind: 'rejected',
      code: 'UNDO_WINDOW_CLOSED',
    });
  });

  it('starting again within a minute of an end is a start, and keeps the earlier end time', () => {
    const ended = changed(
      decideModeChange(settings({ mode: 'festival' }), 'normal', NOW, ADMIN, WEDDING),
    );
    const restarted = decideModeChange(ended, 'festival', at(20_000), ADMIN, WEDDING);
    expect(restarted).not.toHaveProperty('cancelledStart');
    expect(changed(restarted)).toMatchObject({
      mode: 'festival',
      festivalEndedAt: NOW,
      undoableUntil: at(80_000),
      undoSnapshot: { mode: 'normal', festivalEndedAt: NOW.toISOString() },
    });
  });

  it('undo with no window is closed', () => {
    expect(decideUndo(settings(), NOW, ADMIN)).toEqual({
      kind: 'rejected',
      code: 'UNDO_WINDOW_CLOSED',
    });
  });
});

describe('photo upload switch (BR3.1)', () => {
  it('switches in any mode and leaves mode fields alone', () => {
    const current = settings({ mode: 'memory' });
    const next = decidePhotoUploads(current, true);
    expect(next).toEqual({ kind: 'changed', next: { ...current, photoUploadsOpen: true } });
  });

  it('the same value changes nothing', () => {
    expect(decidePhotoUploads(settings(), false)).toEqual({ kind: 'unchanged' });
  });
});
