/**
 * In-memory garden presence (functional-spec W2-W5, BR5.1-BR5.11, BR6.1, BR6.2).
 * Transport-agnostic: garden-socket.ts feeds it connections; unit tests feed fakes.
 *
 * - One active session per guest; a new one closes the old with OPENED_ELSEWHERE.
 * - Positions live only here and are dropped on leave (BR5.11).
 * - Every outgoing message gets the next server sequence number (BR5.8).
 * - U2 BR6.1 ([Q5] A): at most `maxGuests` different guests at once. A new guest
 *   beyond that gets sessionClosed(GARDEN_FULL) and is closed; a guest already
 *   inside (another tab or device) and venue screens are not counted. The check
 *   and the seat are taken in one synchronous step, so two guests racing for the
 *   last seat cannot both get in (one process, one machine: U2 infrastructure).
 */
import { err, internalError, ok, type Result } from '@contracts/common';
import {
  buildServerMessage,
  bubbleTextSchema,
  BUBBLE_COOLDOWN_MS,
  isPublishableMessageType,
  payloadSchemas,
  ROLE_CAN_SEND,
  type ChannelRole,
  type Position,
  type ServerMessageType,
  type SessionClosedReason,
} from '@contracts/garden-realtime';
import { roomMap, roomPortal, type GardenRoom } from '@contracts/garden-rooms';
import type { GardenState } from '@contracts/garden-state';
import type { GuestProfile } from '@contracts/guest-identity';
import type { PresenceSnapshot } from '@contracts/presence-read';
import type { GardenMap } from '../../domain/garden-map';
import {
  checkMove,
  DEFAULT_MOVE_GUARD_CONFIG,
  initialMoverState,
  type MoveGuardConfig,
  type MoverState,
} from '../../domain/move-guard';
import type { Clock } from '../clock';
import type { ServerLogger } from '../logger';

/** Close codes (application range 4000-4999). */
export const CLOSE_CODES = {
  NOT_AUTHORIZED: 4001,
  OPENED_ELSEWHERE: 4002,
  CREDENTIAL_REVOKED: 4003,
  GARDEN_FULL: 4004,
  SILENT_TIMEOUT: 4008,
  /** Server-side failure while authorizing; the browser may simply retry. */
  TRY_AGAIN: 4011,
} as const satisfies Record<SessionClosedReason | 'SILENT_TIMEOUT' | 'TRY_AGAIN', number>;

/** BR5.9: the guest app sends a heartbeat every 10 s; 25 s of silence closes the connection. */
export const HEARTBEAT_INTERVAL_MS = 10_000;
export const SILENCE_LIMIT_MS = 25_000;
/** U2 BR6.4: default garden limit (MAX_GUESTS). */
export const DEFAULT_MAX_GUESTS = 50;

export interface HubConnection {
  send(text: string): void;
  close(code: number, reason: string): void;
}

type SessionState = 'authorizing' | 'active' | 'closed';

export interface Session {
  readonly id: number;
  readonly room: GardenRoom;
  readonly returning: boolean;
  readonly connection: HubConnection;
  festival?: boolean;
  state: SessionState;
  role: ChannelRole | null;
  guestId: string | null;
  lastHeardMs: number;
  /** Revocation epoch when authorization started (see revoke race below). */
  readonly authEpoch: number;
}

interface GuestPresence {
  profile: GuestProfile;
  position: Position;
  mover: MoverState;
  session: Session;
  lastBubbleAt?: number;
}

export interface PresenceHubDeps {
  readonly clock: Clock;
  readonly map: GardenMap;
  readonly logger: ServerLogger;
  readonly moveGuard?: MoveGuardConfig;
  /** U2 BR6.1: most different guests at once (default 50). */
  readonly maxGuests?: number;
}

export interface ActivateInput {
  readonly role: ChannelRole;
  readonly profile: GuestProfile | null;
  readonly gardenState: GardenState | null;
}

export class PresenceHub {
  // Transient cue, bounded by server time even if a client sleeps or disconnects.
  private finaleUntil = 0;
  private readonly sessions = new Set<Session>();
  private readonly guests = new Map<string, GuestPresence>();
  private seq = 0;
  private nextSessionId = 1;
  /**
   * Revoke race guard: an authorization that started before a revoke for that
   * guest (or before a revoke-all) must not activate, even if the database read
   * happened just before the revoke was written.
   */
  private revokeEpoch = 0;
  private allRevokedEpoch = 0;
  private readonly guestRevokedEpoch = new Map<string, number>();
  private readonly moveGuard: MoveGuardConfig;
  private readonly maxGuests: number;

  constructor(private readonly deps: PresenceHubDeps) {
    this.moveGuard = deps.moveGuard ?? DEFAULT_MOVE_GUARD_CONFIG;
    this.maxGuests = deps.maxGuests ?? DEFAULT_MAX_GUESTS;
  }

  /** A transport connection opened: it is authorizing and receives nothing yet (BR5.1). */
  open(connection: HubConnection, room: GardenRoom = 'garden', returning = false): Session {
    const session: Session = {
      id: this.nextSessionId++,
      room,
      returning,
      connection,
      state: 'authorizing',
      role: null,
      guestId: null,
      lastHeardMs: this.deps.clock.monotonicMs(),
      authEpoch: this.revokeEpoch,
    };
    this.sessions.add(session);
    return session;
  }

  /** Any frame from the browser counts as a sign of life (BR5.9). */
  heard(session: Session): void {
    session.lastHeardMs = this.deps.clock.monotonicMs();
  }

  /** Authorization failed: one sessionClosed(NOT_AUTHORIZED), then close (C3 subscription rule). */
  reject(session: Session): void {
    if (session.state !== 'authorizing') return;
    this.send(session, 'sessionClosed', { reason: 'NOT_AUTHORIZED' });
    this.end(session, CLOSE_CODES.NOT_AUTHORIZED, 'NOT_AUTHORIZED');
  }

  /** Authorization could not be decided (server failure): close without a message body. */
  abort(session: Session): void {
    if (session.state !== 'authorizing') return;
    this.end(session, CLOSE_CODES.TRY_AGAIN, 'TRY_AGAIN');
  }

  /** Authorization passed: make the session active and tell the others (BR5.2, BR5.3). */
  activate(session: Session, input: ActivateInput): void {
    if (session.state !== 'authorizing') return; // closed while authorizing
    if (input.role === 'guest') {
      const profile = input.profile;
      if (!profile || this.revokedSince(profile.guestId, session.authEpoch)) {
        this.reject(session);
        return;
      }
      // U2 BR6.1: check and take the seat in this same synchronous step.
      if (!this.guests.has(profile.guestId) && this.guests.size >= this.maxGuests) {
        this.deps.logger.info(
          { event: 'presence.garden_full', guestId: profile.guestId, count: this.guests.size },
          'garden full',
        );
        this.send(session, 'sessionClosed', { reason: 'GARDEN_FULL' });
        this.end(session, CLOSE_CODES.GARDEN_FULL, 'GARDEN_FULL');
        return;
      }
      session.role = 'guest';
      session.guestId = profile.guestId;
      session.state = 'active';
      this.placeGuest(session, profile);
    } else {
      session.role = input.role;
      session.state = 'active';
    }
    session.festival = input.gardenState?.mode === 'festival';
    const snapshot = this.snapshot(session.room);
    this.send(session, 'sessionReady', {
      self: { role: session.role, guestId: session.guestId },
      snapshot,
      gardenState: input.gardenState,
    });
    const remainingMs = Math.ceil(this.finaleUntil - this.deps.clock.monotonicMs());
    if (remainingMs > 0 && session.room === 'garden' && input.gardenState?.mode === 'normal')
      this.send(session, 'weddingFinale', {remainingMs});
  }

  private placeGuest(session: Session, profile: GuestProfile): void {
    const entry = session.returning && session.room === 'garden' ? roomPortal('garden') : this.mapFor(session.room).entryPosition;
    const now = this.deps.clock.monotonicMs();
    const previous = this.guests.get(profile.guestId);
    this.guests.set(profile.guestId, {
      profile,
      position: entry,
      mover: initialMoverState(entry, now),
      session,
    });
    if (previous) {
      // BR5.3: close the older tab, one avatar stays, others see it move back to the arch.
      this.send(previous.session, 'sessionClosed', { reason: 'OPENED_ELSEWHERE' });
      this.end(previous.session, CLOSE_CODES.OPENED_ELSEWHERE, 'OPENED_ELSEWHERE');
      if (previous.session.room === session.room) {
        this.broadcast('presenceMoved', { guestId: profile.guestId, position: entry }, session, session.room);
        return;
      }
      // Replacing a tab in a different room removes the old avatar locally.
      this.broadcast('presenceLeft', { guestId: profile.guestId }, null, previous.session.room);
    }
    this.broadcast(
      'presenceJoined',
      {
        guestId: profile.guestId,
        nickname: profile.nickname,
        avatar: profile.avatar,
        position: entry,
      },
      session,
      session.room,
    );
  }

  /** A saved look changes the avatar in place; it does not reset the guest's room or position. */
  updateAvatar(profile: GuestProfile): void {
    const presence = this.guests.get(profile.guestId);
    if (!presence) return;
    presence.profile = profile;
    this.broadcast('presenceAvatarChanged', { guestId: profile.guestId, avatar: profile.avatar }, null, presence.session.room);
  }

  /** A presenceMove from the browser (W3). Anything that fails a check is silently dropped. */
  move(session: Session, position: unknown): void {
    if (
      session.state !== 'active' ||
      !session.role ||
      !ROLE_CAN_SEND[session.role].includes('presenceMove')
    ) {
      return;
    }
    const presence = session.guestId ? this.guests.get(session.guestId) : undefined;
    if (!presence || presence.session !== session) return;
    const check = checkMove(
      presence.mover,
      position,
      this.deps.clock.monotonicMs(),
      this.mapFor(session.room),
      this.moveGuard,
    );
    if (!check.accepted) return;
    presence.mover = check.state;
    presence.position = check.position;
    this.broadcast(
      'presenceMoved',
      { guestId: presence.profile.guestId, position: check.position },
      session,
      session.room,
    );
  }

  /** Only the exact festival heart can reach a venue. No free text or persistence. */
  speak(session: Session, text: unknown): void {
    if (session.state !== 'active' || session.role !== 'guest' || !session.guestId) return;
    const presence = this.guests.get(session.guestId);
    if (!presence || presence.session !== session) return;
    const parsed = bubbleTextSchema.safeParse(text);
    if (!parsed.success) return;
    const now = this.deps.clock.monotonicMs();
    if (presence.lastBubbleAt !== undefined && now - presence.lastBubbleAt < BUBBLE_COOLDOWN_MS)
      return;
    presence.lastBubbleAt = now;
    const packet = this.encode('presenceBubble', { guestId: session.guestId, text: parsed.data });
    if (!packet) return;
    for (const recipient of this.sessions) {
      const venueHeart = recipient.role === 'venue' && (recipient.festival || now < this.finaleUntil) && session.room === 'garden' && parsed.data === '💗';
      if (recipient.state === 'active' && (recipient.role === 'guest' || venueHeart) && recipient.room === session.room)
        this.write(recipient, packet);
    }
  }

  /** The transport closed (tab closed, network gone). */
  closed(session: Session): void {
    if (session.state === 'closed') {
      this.sessions.delete(session);
      return;
    }
    session.state = 'closed';
    this.sessions.delete(session);
    this.leave(session);
  }

  /** BR5.9: close connections silent for more than 25 s. Called by a timer, or by tests. */
  sweep(): number {
    const now = this.deps.clock.monotonicMs();
    let swept = 0;
    for (const session of [...this.sessions]) {
      if (session.state === 'closed') continue;
      if (now - session.lastHeardMs > SILENCE_LIMIT_MS) {
        this.end(session, CLOSE_CODES.SILENT_TIMEOUT, 'SILENT_TIMEOUT');
        swept += 1;
      }
    }
    if (swept > 0)
      this.deps.logger.info({ event: 'presence.swept', count: swept }, 'closed silent connections');
    return swept;
  }

  /** C3 disconnectGuest (BR6.1). */
  disconnectGuest(guestId: string, reason: 'CREDENTIAL_REVOKED'): Result<{ closed: number }> {
    this.revokeEpoch += 1;
    this.guestRevokedEpoch.set(guestId, this.revokeEpoch);
    let closed = 0;
    for (const session of [...this.sessions]) {
      if (session.state === 'active' && session.guestId === guestId) {
        this.send(session, 'sessionClosed', { reason });
        this.end(session, CLOSE_CODES[reason], reason);
        closed += 1;
      }
    }
    return ok({ closed });
  }

  /** BR6.2: every guest connection; venue connections stay. */
  disconnectAllGuests(reason: 'CREDENTIAL_REVOKED'): Result<{ closed: number }> {
    this.revokeEpoch += 1;
    this.allRevokedEpoch = this.revokeEpoch;
    let closed = 0;
    for (const session of [...this.sessions]) {
      if (session.state === 'active' && session.role === 'guest') {
        this.send(session, 'sessionClosed', { reason });
        this.end(session, CLOSE_CODES[reason], reason);
        closed += 1;
      }
    }
    return ok({ closed });
  }

  /**
   * C3 publish: a server message from the Unit that owns the data (U3 gardenStateChanged,
   * U4 flower and message events) to every active connection. Presence messages and
   * sessionClosed stay with this hub. Returns how many connections it was written to.
   */
  publish(type: string, payload: unknown): Result<{ sent: number }> {
    try {
      if (!isPublishableMessageType(type)) {
        return err('NOT_PUBLISHABLE', `message type ${String(type)} cannot be published`);
      }
      const parsed = payloadSchemas[type].safeParse(payload);
      if (!parsed.success) return err('INVALID_MESSAGE', `invalid ${type} payload`);
      if (type === 'weddingFinale' && 'remainingMs' in parsed.data) {
        const now = this.deps.clock.monotonicMs();
        if (now < this.finaleUntil) return err('MODE_TRANSITION_NOT_ALLOWED','Finale already playing');
        this.finaleUntil = now + parsed.data.remainingMs;
        return ok({sent:this.broadcast(type,parsed.data,null,'garden')});
      }
      if (type === 'gardenStateChanged' && 'mode' in parsed.data) {
        if(parsed.data.mode !== 'normal') this.finaleUntil=0;
        for (const session of this.sessions) session.festival = parsed.data.mode === 'festival';
      }
      return ok({ sent: this.broadcast(type, parsed.data, null) });
    } catch {
      return internalError('publish');
    }
  }

  /** C10 (BR5.10): one entry per guest; venue connections are not counted. */
  getPresenceSnapshot(): Result<PresenceSnapshot> {
    return ok(this.snapshot());
  }

  /** Closes every connection (server shutdown). */
  closeAll(): void {
    for (const session of [...this.sessions]) this.end(session, 1001, 'SERVER_SHUTDOWN');
  }

  private mapFor(room: GardenRoom): GardenMap {
    return room === 'garden' ? this.deps.map : roomMap(room);
  }

  private snapshot(room?: GardenRoom): PresenceSnapshot {
    const guests = [...this.guests.values()].filter((g) => !room || g.session.room === room).map((g) => ({
      guestId: g.profile.guestId,
      nickname: g.profile.nickname,
      avatar: g.profile.avatar,
      position: g.position,
    }));
    return { count: guests.length, guests };
  }

  private revokedSince(guestId: string, authEpoch: number): boolean {
    return (
      this.allRevokedEpoch > authEpoch || (this.guestRevokedEpoch.get(guestId) ?? 0) > authEpoch
    );
  }

  /** Closes a session we decided to close, and removes its avatar if it was the current one. */
  private end(session: Session, code: number, reason: string): void {
    if (session.state === 'closed') return;
    const wasActive = session.state === 'active';
    session.state = 'closed';
    this.sessions.delete(session);
    try {
      session.connection.close(code, reason);
    } catch (error) {
      this.deps.logger.warn(
        { event: 'presence.close_failed', code },
        String(error instanceof Error ? error.name : error),
      );
    }
    if (wasActive) this.leave(session);
  }

  /** BR5.9, BR5.11: drop the avatar and tell the others, unless a newer tab took over. */
  private leave(session: Session): void {
    if (session.role !== 'guest' || !session.guestId) return;
    const presence = this.guests.get(session.guestId);
    if (!presence || presence.session !== session) return;
    this.guests.delete(session.guestId);
    this.broadcast('presenceLeft', { guestId: session.guestId }, null, session.room);
  }

  /** Writes to every active session except `except`; returns how many were written to. */
  private broadcast(type: ServerMessageType, payload: unknown, except: Session | null, room?: GardenRoom): number {
    const text = this.encode(type, payload);
    if (text === null) return 0;
    let sent = 0;
    for (const session of this.sessions) {
      if (session === except || session.state !== 'active' || (room && session.room !== room)) continue;
      this.write(session, text);
      sent += 1;
    }
    return sent;
  }

  private send(session: Session, type: ServerMessageType | 'sessionReady', payload: unknown): void {
    const text = type === 'sessionReady' ? this.encodeReady(payload) : this.encode(type, payload);
    if (text !== null) this.write(session, text);
  }

  private encode(type: ServerMessageType, payload: unknown): string | null {
    const built = buildServerMessage(
      type,
      payload,
      this.seq++,
      this.deps.clock.now().toISOString(),
    );
    if (!built.ok) {
      this.deps.logger.error(
        { event: 'presence.invalid_message', type },
        'dropped an invalid outgoing message',
      );
      return null;
    }
    return JSON.stringify(built.value);
  }

  /** U1-internal frame (not a C3 message): snapshot and garden state for the new connection. */
  private encodeReady(payload: unknown): string {
    return JSON.stringify({
      type: 'sessionReady',
      seq: this.seq++,
      sentAt: this.deps.clock.now().toISOString(),
      payload,
    });
  }

  private write(session: Session, text: string): void {
    try {
      session.connection.send(text);
    } catch {
      // A broken socket is cleaned up by its close event or by the sweep.
    }
  }
}
