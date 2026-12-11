/**
 * Wedding info from server configuration (BR3.3, entities.md WeddingInfo).
 * Read once at start. The two dates are fixed in code; three values come from
 * environment variables. An error names the variable and the expected shape,
 * never the value.
 */
import { err, ok, type Result } from '@contracts/common';
import type { WeddingInfo } from '@contracts/garden-state';

export const WEDDING_DATE = '2027-02-27';
/** Retention end (FR10.3). */
export const RETENTION_UNTIL = '2028-02-27';
export const VENUE_NAME_MAX = 60;
export const DELETION_CONTACT_MAX = 100;

export type WeddingInfoEnv = Readonly<Record<string, string | undefined>>;

const length = (value: string) => [...value].length;

function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname.length > 0;
  } catch {
    return false;
  }
}

/** INVALID_CONFIG names the variable only. */
export function readWeddingInfo(env: WeddingInfoEnv): Result<WeddingInfo> {
  const venueName = env.WEDDING_VENUE_NAME?.trim() ?? '';
  const invitationUrl = env.INVITATION_URL?.trim() ?? '';
  const deletionContact = env.DELETION_CONTACT?.trim() ?? '';

  if (length(venueName) > VENUE_NAME_MAX) {
    return err('INVALID_CONFIG', `WEDDING_VENUE_NAME must be at most ${VENUE_NAME_MAX} characters`);
  }
  if (invitationUrl !== '' && !isHttpsUrl(invitationUrl)) {
    return err('INVALID_CONFIG', 'INVITATION_URL must be empty or an https:// address');
  }
  if (length(deletionContact) > DELETION_CONTACT_MAX) {
    return err(
      'INVALID_CONFIG',
      `DELETION_CONTACT must be at most ${DELETION_CONTACT_MAX} characters`,
    );
  }
  return ok({
    weddingDate: WEDDING_DATE,
    venueName,
    invitationUrl,
    retentionUntil: RETENTION_UNTIL,
    deletionContact,
  });
}
