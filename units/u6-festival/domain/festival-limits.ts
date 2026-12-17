/**
 * U6 numbers in one place (rules.md BR1.3 to BR1.5, BR2.2, BR3.7, BR4.2, BR4.3, BR4.7,
 * infrastructure-specification "준비 상태"). The server and the screens read them from here.
 */

/** At most this many items in one round of the frame ([Q3] B: 36 x 8 s = 288 s < 5 min). */
export const MAX_ROUND_ITEMS = 36;
/** How long one item stays on the frame. */
export const ITEM_MS = 8_000;
/** The frame list is read again at most this often (BR1.4). */
export const MIN_READ_INTERVAL_MS = 30_000;
/** A paused round older than this is dropped on resume and the list is read again (BR1.4). */
export const RESUME_RELOAD_AFTER_MS = 4 * 60_000;
/** A photo whose URL closes sooner than this is skipped at its turn (BR1.4). */
export const PHOTO_MIN_REMAINING_MS = ITEM_MS;
/** With nothing to show, the list is read again after this (BR1.8). */
export const EMPTY_RETRY_MS = MIN_READ_INTERVAL_MS;
/** The welcome folds away after this (BR2.2, frontend-components assumption). */
export const WELCOME_MS = 5_000;
/** The bloom scene: three stages over about two seconds (BR2.2). */
export const BLOOM_STEP_MS = 700;

/** Hold a mode button this long (BR4.2). */
export const HOLD_MS = 2_000;
/** Then this long to cancel (BR4.3). */
export const COUNTDOWN_MS = 5_000;
/** The "hold for two seconds" note shows this long (frontend-components assumption). */
export const EARLY_RELEASE_NOTE_MS = 3_000;
/** The mode tab reads its state again this often while it is visible (BR4.7). */
export const MODE_TAB_REFRESH_MS = 10_000;

/** The venue screen says it is alive this often (BR3.7). */
export const HEARTBEAT_MS = 30_000;
/** A heartbeat younger than this means "큰 화면 연결됨" (BR3.7). */
export const VENUE_CONNECTED_MS = 60_000;
/** While the venue frame is not playing, the venue reads its state again this often (BR3.5). */
export const VENUE_IDLE_SYNC_MS = MIN_READ_INTERVAL_MS;

/** Readiness: the approved asset list is read again this many times, this far apart. */
export const READINESS_RETRIES = 3;
export const READINESS_RETRY_WAIT_MS = 1_000;

/** The pictures production needs before the Festival may start (BR5.1, [Q4] C). */
export const REQUIRED_FESTIVAL_ASSETS = ['FES-001', 'FES-002', 'FES-003'] as const;
