/**
 * MessageField (G9): a multi-line field with the count always shown ("14 / 60").
 * It counts like the server (BR3.1, the same domain code): a grapheme cluster is
 * one, a line break is one. Input past 60 does not go in and "60자까지 적을 수
 * 있어요" shows; pasted long text is cut at 60. The count is a guide: the server
 * decides. A server error shows under the field and is tied to it for screen readers.
 */
import { useId, useState, type ChangeEvent } from 'react';
import {
  countVisibleCharacters,
  MESSAGE_MAX_LENGTH,
  normalizeForCount,
} from '../domain/message-text';
import { COPY } from './copy';

/** Visible characters the way the server counts them after clean-up. */
export function countForField(text: string): number {
  return countVisibleCharacters(normalizeForCount(text).replace(/\t/g, ' '));
}

const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' });

/** The longest start of `text` that still counts 60 or less. */
export function cutToLimit(text: string, limit: number = MESSAGE_MAX_LENGTH): string {
  if (countForField(text) <= limit) return text;
  let kept = '';
  for (const { segment } of segmenter.segment(text)) {
    if (countForField(kept + segment) > limit) break;
    kept += segment;
  }
  return kept;
}

export interface MessageFieldProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly label: string;
  /** A server error for the field, or null. */
  readonly error: string | null;
  readonly disabled?: boolean;
  readonly autoFocus?: boolean;
}

export function MessageField({
  value,
  onChange,
  label,
  error,
  disabled,
  autoFocus,
}: MessageFieldProps) {
  const id = useId();
  const [overLimit, setOverLimit] = useState(false);
  const count = countForField(value);
  const hint = overLimit ? COPY.errors.MESSAGE_TOO_LONG : error;

  function handleChange(event: ChangeEvent<HTMLTextAreaElement>) {
    const next = event.target.value;
    const cut = cutToLimit(next);
    setOverLimit(cut !== next);
    onChange(cut);
  }

  return (
    <div className="od-field u4-message-field">
      <label htmlFor={`${id}-input`} className="od-field-label">
        {label}
      </label>
      <textarea
        id={`${id}-input`}
        className="od-input u4-message-input"
        rows={3}
        value={value}
        onChange={handleChange}
        disabled={disabled}
        autoFocus={autoFocus}
        aria-describedby={`${id}-count${hint ? ` ${id}-hint` : ''}`}
        aria-invalid={hint ? true : undefined}
        data-testid="message-field-input"
      />
      <div className="u4-message-meta">
        {hint ? (
          <span
            id={`${id}-hint`}
            className="od-field-hint u4-field-error"
            role="alert"
            data-testid="message-field-error"
          >
            {hint}
          </span>
        ) : (
          <span />
        )}
        <span id={`${id}-count`} className="u4-count" data-testid="message-field-count">
          {count} / {MESSAGE_MAX_LENGTH}
        </span>
      </div>
    </div>
  );
}
