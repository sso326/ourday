/**
 * Whether the venue screen is alive (rules.md BR3.7; monitoring-design.md): the last
 * heartbeat time is kept in memory only (a restart forgets it; the screen says it again
 * within 30 s). Younger than 60 s means connected. `festival.venue_link` is logged only
 * when the state changes, never on every heartbeat.
 */
import { VENUE_CONNECTED_MS } from '../domain/festival-limits';
import type { Clock } from './clock';
import type { ServerLogger } from './logger';

export interface VenueLinkState {
  readonly connected: boolean;
  /** null when no heartbeat came since the server started. */
  readonly lastSeenAt: string | null;
}

export interface VenueLink {
  heartbeat(adminId: string): void;
  state(): VenueLinkState;
}

export function createVenueLink(deps: { clock: Clock; logger: ServerLogger }): VenueLink {
  let lastSeenMono: number | null = null;
  let lastSeenAt: string | null = null;
  let loggedConnected: boolean | null = null;

  const current = (): VenueLinkState => ({
    connected:
      lastSeenMono !== null && deps.clock.monotonicMs() - lastSeenMono < VENUE_CONNECTED_MS,
    lastSeenAt,
  });

  const logIfChanged = (state: VenueLinkState, adminId?: string) => {
    if (loggedConnected === state.connected) return;
    if (loggedConnected === null && !state.connected) return;
    loggedConnected = state.connected;
    deps.logger.info(
      {
        event: 'festival.venue_link',
        connected: state.connected,
        lastSeenAt: state.lastSeenAt,
        ...(adminId === undefined ? {} : { adminId }),
      },
      'venue link changed',
    );
  };

  return {
    heartbeat(adminId) {
      lastSeenMono = deps.clock.monotonicMs();
      lastSeenAt = deps.clock.now().toISOString();
      logIfChanged(current(), adminId);
    },
    state() {
      const state = current();
      logIfChanged(state);
      return state;
    },
  };
}
