// The guest sheet's upload part (functional-spec state diagram, plan Step 10).
import { describe, expect, it } from 'vitest';
import {
  canPick,
  classifyUploadError,
  initialUploadPanel,
  nextUploadPanel,
  type UploadPanelEvent,
  type UploadPanelState,
} from '../../domain/upload-panel';

const run = (state: UploadPanelState, ...events: UploadPanelEvent[]) =>
  events.reduce(nextUploadPanel, state);
const PASS = { ok: true, kind: 'jpeg' } as const;
const consent: UploadPanelEvent = { type: 'consent', given: true };
const pick: UploadPanelEvent = { type: 'picked', check: PASS, uploadKey: 'key-1-abcdefghijkl' };

describe('upload panel transitions', () => {
  it('starts Closed or Ready from the switch', () => {
    expect(initialUploadPanel(false)).toEqual({ kind: 'closed' });
    expect(initialUploadPanel(true)).toEqual({ kind: 'ready' });
  });

  it('Ready -> Consented -> Ready on consent and unconsent; only Consented can pick', () => {
    const ready = initialUploadPanel(true);
    expect(canPick(ready)).toBe(false);
    const consented = run(ready, consent);
    expect(consented).toEqual({ kind: 'consented', notice: null });
    expect(canPick(consented)).toBe(true);
    expect(run(consented, { type: 'consent', given: false })).toEqual({ kind: 'ready' });
    // Picking before consent does nothing.
    expect(run(ready, pick)).toEqual(ready);
  });

  it('a failed original check stays Consented with the reason', () => {
    const s = run(initialUploadPanel(true), consent, {
      type: 'picked',
      check: { ok: false, reason: 'TOO_LARGE' },
      uploadKey: 'k',
    });
    expect(s).toEqual({ kind: 'consented', notice: 'TOO_LARGE' });
  });

  it('passing goes Uploading (preparing, then sending with progress) and Done, then Ready with consent cleared', () => {
    let s = run(initialUploadPanel(true), consent, pick);
    expect(s).toMatchObject({
      kind: 'uploading',
      phase: 'preparing',
      uploadKey: 'key-1-abcdefghijkl',
    });
    expect(canPick(s)).toBe(false);
    s = run(s, { type: 'sending' }, { type: 'progress', percent: 42.4 });
    expect(s).toMatchObject({ phase: 'sending', progress: 42 });
    s = run(s, { type: 'answered', outcome: { kind: 'saved' } });
    expect(s).toEqual({ kind: 'done' });
    expect(run(s, { type: 'doneShown' })).toEqual({ kind: 'ready' });
  });

  it('a browser that cannot read the HEIC goes back to Consented with UNREADABLE', () => {
    expect(run(initialUploadPanel(true), consent, pick, { type: 'unreadable' })).toEqual({
      kind: 'consented',
      notice: 'UNREADABLE',
    });
  });

  it('a retryable failure goes Failed and "다시 시도" resends the same uploadKey', () => {
    const failed = run(initialUploadPanel(true), consent, pick, {
      type: 'answered',
      outcome: { kind: 'retry', code: 'NETWORK' },
    });
    expect(failed).toEqual({ kind: 'failed', uploadKey: 'key-1-abcdefghijkl', code: 'NETWORK' });
    expect(run(failed, { type: 'retry' })).toMatchObject({
      kind: 'uploading',
      uploadKey: 'key-1-abcdefghijkl',
    });
  });

  it('a non-retryable refusal goes back to Consented with the reason', () => {
    const s = run(initialUploadPanel(true), consent, pick, {
      type: 'answered',
      outcome: { kind: 'notice', notice: 'RATE_LIMITED' },
    });
    expect(s).toEqual({ kind: 'consented', notice: 'RATE_LIMITED' });
  });

  it('the switch turning off closes from any state; turning on goes back to Ready', () => {
    const states: UploadPanelState[] = [
      { kind: 'ready' },
      { kind: 'consented', notice: null },
      { kind: 'uploading', uploadKey: 'k', phase: 'sending', progress: 3 },
      { kind: 'failed', uploadKey: 'k', code: 'NETWORK' },
      { kind: 'done' },
    ];
    for (const s of states)
      expect(run(s, { type: 'switch', open: false })).toEqual({ kind: 'closed' });
    expect(run({ kind: 'closed' }, { type: 'switch', open: true })).toEqual({ kind: 'ready' });
    expect(run({ kind: 'consented', notice: null }, { type: 'switch', open: true })).toEqual({
      kind: 'consented',
      notice: null,
    });
  });

  it('UPLOADS_CLOSED during upload goes Closed; closing the sheet clears consent', () => {
    expect(
      run(initialUploadPanel(true), consent, pick, {
        type: 'answered',
        outcome: { kind: 'closed' },
      }),
    ).toEqual({ kind: 'closed' });
    expect(run(initialUploadPanel(true), consent, { type: 'sheetClosed' })).toEqual({
      kind: 'ready',
    });
  });
});

describe('classifyUploadError', () => {
  it.each([
    ['NETWORK', false, { kind: 'retry', code: 'NETWORK' }],
    ['UPLOAD_BUSY', true, { kind: 'retry', code: 'UPLOAD_BUSY' }],
    ['STORAGE_UNAVAILABLE', true, { kind: 'retry', code: 'STORAGE_UNAVAILABLE' }],
    ['INTERNAL', false, { kind: 'retry', code: 'INTERNAL' }],
    ['RATE_LIMITED', true, { kind: 'notice', notice: 'RATE_LIMITED' }],
    ['TOO_LARGE', false, { kind: 'notice', notice: 'TOO_LARGE' }],
    ['INVALID_FORMAT', false, { kind: 'notice', notice: 'INVALID_FORMAT' }],
    ['UPLOADS_CLOSED', false, { kind: 'closed' }],
    ['MODE_CLOSED', false, { kind: 'modeClosed' }],
    ['CONSENT_REQUIRED', false, { kind: 'notice', notice: 'REFUSED' }],
  ] as const)('%s', (code, retryable, expected) => {
    expect(classifyUploadError(code, retryable)).toEqual(expected);
  });
});
