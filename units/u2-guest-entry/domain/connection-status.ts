/**
 * ConnectionStatus (entities.md, S2, BR7.1~BR7.3). Pure: times are milliseconds
 * from whatever clock the caller uses.
 *
 * connected -> reconnecting at a drop (one attempt at once), then an attempt every
 * 10 s; 30 s after the drop -> disconnected (G6), still trying every 10 s.
 */

export const RECONNECT_INTERVAL_MS = 10_000;
export const DISCONNECTED_AFTER_MS = 30_000;

export type ConnectionState = 'connected' | 'reconnecting' | 'disconnected';

export interface ConnectionStatus {
  readonly state: ConnectionState;
  /** When the connection dropped; null while connected. */
  readonly disconnectedSince: number | null;
  /** When the next attempt is due; null while connected. */
  readonly nextAttemptAt: number | null;
}

export const CONNECTED: ConnectionStatus = {
  state: 'connected',
  disconnectedSince: null,
  nextAttemptAt: null,
};

/** reconnecting before 30 s from the drop, disconnected from 30 s on. */
export function stateAt(disconnectedSince: number, now: number): ConnectionState {
  return now - disconnectedSince >= DISCONNECTED_AFTER_MS ? 'disconnected' : 'reconnecting';
}

/**
 * BR7.1, BR7.2: a drop. From connected, an attempt is due at once. A drop while
 * already reconnecting is a failed attempt: the time of the drop and the next
 * attempt stay as they are.
 */
export function dropped(status: ConnectionStatus, now: number): ConnectionStatus {
  if (status.state === 'connected' || status.disconnectedSince === null) {
    return { state: 'reconnecting', disconnectedSince: now, nextAttemptAt: now };
  }
  return { ...status, state: stateAt(status.disconnectedSince, now) };
}

/** An attempt starts now: the next one is due 10 s later (BR7.2). */
export function attemptStarted(status: ConnectionStatus, now: number): ConnectionStatus {
  if (status.state === 'connected' || status.disconnectedSince === null) return status;
  return {
    state: stateAt(status.disconnectedSince, now),
    disconnectedSince: status.disconnectedSince,
    nextAttemptAt: now + RECONNECT_INTERVAL_MS,
  };
}

/** BR7.2 network back / screen visible, BR7.3 "지금 다시 연결하기": an attempt is due now. */
export function attemptNow(status: ConnectionStatus, now: number): ConnectionStatus {
  if (status.state === 'connected') return status;
  return { ...status, nextAttemptAt: now };
}

/** Moves reconnecting to disconnected once 30 s have passed. */
export function tick(status: ConnectionStatus, now: number): ConnectionStatus {
  if (status.state === 'connected' || status.disconnectedSince === null) return status;
  const state = stateAt(status.disconnectedSince, now);
  return state === status.state ? status : { ...status, state };
}

export function isAttemptDue(status: ConnectionStatus, now: number): boolean {
  return status.state !== 'connected' && status.nextAttemptAt !== null && now >= status.nextAttemptAt;
}

/**
 * When something next changes (an attempt or the 30 s mark), or null while connected.
 * The caller sets one timer for this moment.
 */
export function nextWakeAt(status: ConnectionStatus): number | null {
  if (status.state === 'connected' || status.disconnectedSince === null) return null;
  const times = [status.nextAttemptAt ?? Number.POSITIVE_INFINITY];
  if (status.state === 'reconnecting') times.push(status.disconnectedSince + DISCONNECTED_AFTER_MS);
  const next = Math.min(...times);
  return Number.isFinite(next) ? next : null;
}

/** BR7.4: connected again. */
export function reconnected(): ConnectionStatus {
  return CONNECTED;
}
