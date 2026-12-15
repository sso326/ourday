/**
 * Message clean-up and length check (BR3.1). Pure: the server decides; the guest
 * screen uses the same code for its counter, which is only a guide (browsers may
 * count grapheme clusters differently, so the server's answer wins).
 *
 * Order: \r\n and \r -> \n, NFC, trim spaces and line breaks at both ends,
 * empty -> MESSAGE_BLANK, control characters other than \n and tab ->
 * MESSAGE_INVALID, tab -> one space, more than 60 visible characters (grapheme
 * clusters, line breaks included) -> MESSAGE_TOO_LONG.
 * Text that looks like HTML is kept as it is; screens show it as text (BR3.5).
 */
import { err, ok, type Result } from '@contracts/common';

export const MESSAGE_MAX_LENGTH = 60;

export const MESSAGE_ERRORS = {
  MESSAGE_BLANK: 'MESSAGE_BLANK',
  MESSAGE_INVALID: 'MESSAGE_INVALID',
  MESSAGE_TOO_LONG: 'MESSAGE_TOO_LONG',
} as const;
export type MessageErrorCode = (typeof MESSAGE_ERRORS)[keyof typeof MESSAGE_ERRORS];

// C0 and C1 control characters other than \n (U+000A) and tab (U+0009).
// eslint-disable-next-line no-control-regex -- matching control characters is the point
const FORBIDDEN_CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/u;

const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' });

/** Visible characters: grapheme clusters, a line break counts as one. */
export function countVisibleCharacters(text: string): number {
  let count = 0;
  for (const _segment of segmenter.segment(text)) count += 1;
  return count;
}

/** Line breaks unified and NFC, without the trim: what the screen counter shows. */
export function normalizeForCount(text: string): string {
  return text.replace(/\r\n?/g, '\n').normalize('NFC').trim();
}

/** The cleaned text, or MESSAGE_BLANK / MESSAGE_INVALID / MESSAGE_TOO_LONG. */
export function cleanMessage(raw: string): Result<string> {
  const trimmed = normalizeForCount(raw);
  if (trimmed.length === 0) return err(MESSAGE_ERRORS.MESSAGE_BLANK, 'the message is blank');
  if (FORBIDDEN_CONTROL.test(trimmed)) {
    return err(MESSAGE_ERRORS.MESSAGE_INVALID, 'the message has a character that cannot be used');
  }
  const text = trimmed.replace(/\t/g, ' ');
  if (countVisibleCharacters(text) > MESSAGE_MAX_LENGTH) {
    return err(
      MESSAGE_ERRORS.MESSAGE_TOO_LONG,
      `the message is over ${MESSAGE_MAX_LENGTH} characters`,
    );
  }
  return ok(text);
}
