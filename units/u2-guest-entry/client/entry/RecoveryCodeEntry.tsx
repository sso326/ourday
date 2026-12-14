/**
 * G3 "코드로 이어 하기" (W5, W6; BR4.1~BR4.5, BR5.1~BR5.5).
 * - The field shows upper case with a hyphen after four characters.
 * - A code that is not 8 valid characters is stopped here with "8자리 코드를 넣어
 *   주세요" and never sent (so it does not count towards the lock).
 * - INVALID_CODE keeps the typed code in the field (AC2.5.4).
 * - LOCKED disables the field and button and counts the time down every second;
 *   "새 이름으로 들어가기" and the wedding info stay usable (BR5.5).
 * - Success keeps the code for the reloaded page and reopens the garden (W5 step 6).
 */
import { useEffect, useState } from 'react';
import type { GardenState } from '@contracts/garden-state';
import { formatTypedCode, normalizeRecoveryCode } from '../../domain/recovery-code';
import { COPY } from '../copy';
import { savePendingCode } from '../myinfo/stored-recovery-code';
import { SheetFrame } from '../ui/SheetFrame';
import type { U2ClientDeps } from '../u2-context';

type EntryError = 'format' | 'invalid' | 'problem' | 'wrongSite' | null;

const ERROR_TEXT: Record<Exclude<EntryError, null>, string> = {
  format: COPY.recoveryFormat,
  invalid: COPY.recoveryInvalid,
  problem: COPY.recoveryProblem,
  wrongSite: COPY.recoveryWrongSite,
};

export interface RecoveryCodeEntryOptions {
  /** Clock for the lock countdown (tests use fake timers). */
  readonly now?: () => number;
}

export function createRecoveryCodeEntry(deps: U2ClientDeps, options: RecoveryCodeEntryOptions = {}) {
  const now = options.now ?? (() => Date.now());

  function RecoverySheet({
    onClose,
    lockedUntil,
    setLockedUntil,
  }: {
    readonly onClose: () => void;
    /** Kept by the opener, so closing and reopening the sheet keeps the countdown. */
    readonly lockedUntil: number | null;
    readonly setLockedUntil: (value: number | null) => void;
  }) {
    const [value, setValue] = useState('');
    const [error, setError] = useState<EntryError>(null);
    const [submitting, setSubmitting] = useState(false);
    const [clock, setClock] = useState(now());

    useEffect(() => {
      if (lockedUntil === null) return;
      const timer = setInterval(() => setClock(now()), 1000);
      return () => clearInterval(timer);
    }, [lockedUntil]);

    const remaining = lockedUntil === null ? 0 : Math.max(0, Math.ceil((lockedUntil - clock) / 1000));
    const locked = lockedUntil !== null && remaining > 0;

    useEffect(() => {
      // BR5.4: when the time is up, the field and button open again.
      if (lockedUntil !== null && remaining === 0) setLockedUntil(null);
    }, [lockedUntil, remaining]);

    async function submit() {
      if (locked || submitting) return;
      const code = normalizeRecoveryCode(value);
      if (code === null) {
        setError('format');
        return;
      }
      setSubmitting(true);
      setError(null);
      const result = await deps.api.resume(code);
      setSubmitting(false);
      if (result.ok) {
        savePendingCode(deps.sessionStorage, code);
        deps.reload();
        return;
      }
      if (result.error === 'LOCKED') {
        const seconds = result.retryAfterSeconds ?? 600;
        const start = now();
        setClock(start);
        setLockedUntil(start + seconds * 1000);
        return;
      }
      if (result.error === 'INVALID_CODE') setError('invalid');
      else if (result.error === 'FORBIDDEN_ORIGIN') setError('wrongSite');
      else setError('problem');
    }

    return (
      <SheetFrame title={COPY.recoveryTitle} onClose={onClose} testId="recovery-sheet">
        <p className="od-field-hint">{COPY.recoveryIntro}</p>
        <label className="od-field" htmlFor="od-recovery-code">
          <span className="od-field-label">{COPY.recoveryLabel}</span>
          <input
            id="od-recovery-code"
            className="od-input"
            data-testid="recovery-code-input"
            value={value}
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            inputMode="text"
            maxLength={64}
            aria-describedby="od-recovery-hint"
            aria-invalid={error === 'format' || error === 'invalid'}
            disabled={locked}
            onChange={(event) => {
              setValue(formatTypedCode(event.target.value));
              if (error === 'format') setError(null);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void submit();
            }}
          />
          <span id="od-recovery-hint" className="od-field-hint">
            {COPY.recoveryHint}
          </span>
        </label>
        {error && !locked && (
          <p className="od-entry-error" role="alert" data-testid="recovery-error">
            {ERROR_TEXT[error]}
          </p>
        )}
        {locked && (
          <div className="od-entry-error" role="status" data-testid="recovery-locked">
            <p>{COPY.recoveryLocked}</p>
            <p data-testid="recovery-locked-remaining">{COPY.recoveryRemaining(remaining)}</p>
          </div>
        )}
        <button
          type="button"
          className="od-primary-button"
          data-testid="recovery-code-submit"
          disabled={locked || submitting}
          aria-busy={submitting}
          onClick={() => void submit()}
        >
          {submitting ? COPY.recoverySubmitting : COPY.recoverySubmit}
        </button>
        <button
          type="button"
          className="od-link-button"
          data-testid="recovery-new-name"
          onClick={onClose}
        >
          {COPY.recoveryNewName}
        </button>
      </SheetFrame>
    );
  }

  return function RecoveryCodeEntry(_props: { readonly gardenState: GardenState | null }) {
    const [open, setOpen] = useState(false);
    const [lockedUntil, setLockedUntil] = useState<number | null>(null);
    return (
      <>
        <button
          type="button"
          className="od-link-button"
          data-testid="recovery-entry-open"
          onClick={() => setOpen(true)}
        >
          {COPY.recoveryOpen}
        </button>
        {open && (
          <RecoverySheet
            onClose={() => setOpen(false)}
            lockedUntil={lockedUntil}
            setLockedUntil={setLockedUntil}
          />
        )}
      </>
    );
  };
}
