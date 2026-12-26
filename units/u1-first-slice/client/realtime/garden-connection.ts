/**
 * The browser side of the garden channel (W2, W4, W5).
 * - Connects to /ws/garden on the same host; the cookie rides along, nothing in the URL.
 *   The venue screen connects to /admin/ws/garden instead (`path`), where the admin cookie
 *   (Path=/admin) rides along (U6 functional design [Q6] A, BR3.2).
 * - Sends a heartbeat every 10 s (BR5.9).
 * - Validates every incoming message (C3 schemas; sessionReady is U1-internal).
 * Reconnecting after a drop is U2's job (statusChip slot).
 */
import { z } from 'zod';
import {
  SESSION_CLOSED_REASONS,
  serverMessageSchema,
  type Position,
  type ServerMessage,
  type SessionClosedReason,
} from '@contracts/garden-realtime';
import { gardenStateSchema, type GardenState } from '@contracts/garden-state';
import { presenceSnapshotSchema, type PresenceSnapshot } from '@contracts/presence-read';

export const GARDEN_SOCKET_PATH = '/ws/garden';
/** The venue screen's path; only the venue check runs there (server garden-socket.ts). */
export const VENUE_SOCKET_PATH = '/admin/ws/garden';
export const HEARTBEAT_MS = 10_000;

const readySchema = z.object({
  type: z.literal('sessionReady'),
  seq: z.number().int().min(0),
  sentAt: z.iso.datetime(),
  payload: z.object({
    self: z.object({ role: z.enum(['guest', 'venue']), guestId: z.string().nullable() }),
    snapshot: presenceSnapshotSchema,
    gardenState: gardenStateSchema.nullable(),
  }),
});

export type ConnectionEvent =
  | { type: 'ready'; seq: number; snapshot: PresenceSnapshot; gardenState: GardenState | null }
  | { type: 'message'; message: ServerMessage }
  | { type: 'closed'; reason: SessionClosedReason }
  | { type: 'dropped' };

export interface SocketLike {
  readonly readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  onopen: ((event: unknown) => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: ((event: unknown) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

export interface ConnectionOptions {
  readonly createSocket?: (url: string) => SocketLike;
  /** Full address; when left out it is built from the page location and `path`. */
  readonly url?: string;
  /** Path on the same host when `url` is left out (default /ws/garden). */
  readonly path?: string;
  readonly setInterval?: (fn: () => void, ms: number) => unknown;
  readonly clearInterval?: (handle: unknown) => void;
}

export interface GardenConnection {
  sendMove(position: Position): void;
  sendBubble(text: string): void;
  close(): void;
}

const OPEN = 1;

export function gardenSocketUrl(
  location: Pick<Location, 'protocol' | 'host'>,
  path: string = GARDEN_SOCKET_PATH,
): string {
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${path}`;
}

/** Parses one server frame; null for anything that does not match the contract. */
export function parseServerFrame(data: unknown): ConnectionEvent | null {
  if (typeof data !== 'string') return null;
  let json: unknown;
  try {
    json = JSON.parse(data);
  } catch {
    return null;
  }
  const ready = readySchema.safeParse(json);
  if (ready.success) {
    return {
      type: 'ready',
      seq: ready.data.seq,
      snapshot: ready.data.payload.snapshot,
      gardenState: ready.data.payload.gardenState,
    };
  }
  const message = serverMessageSchema.safeParse(json);
  return message.success ? { type: 'message', message: message.data } : null;
}

export function connectGarden(
  onEvent: (event: ConnectionEvent) => void,
  options: ConnectionOptions = {},
): GardenConnection {
  const url = options.url ?? gardenSocketUrl(window.location, options.path);
  const socket = options.createSocket
    ? options.createSocket(url)
    : (new WebSocket(url) as unknown as SocketLike);
  const every = options.setInterval ?? ((fn, ms) => window.setInterval(fn, ms));
  const stop = options.clearInterval ?? ((handle) => window.clearInterval(handle as number));
  let closedReason: SessionClosedReason | null = null;
  let finished = false;
  let heartbeat: unknown = null;

  const send = (payload: unknown) => {
    if (socket.readyState === OPEN) socket.send(JSON.stringify(payload));
  };

  socket.onopen = () => {
    heartbeat = every(() => send({ type: 'heartbeat' }), HEARTBEAT_MS);
  };
  socket.onmessage = (event) => {
    const parsed = parseServerFrame(event.data);
    if (!parsed) return;
    if (parsed.type === 'message' && parsed.message.type === 'sessionClosed') {
      const reason = parsed.message.payload.reason;
      if ((SESSION_CLOSED_REASONS as readonly string[]).includes(reason)) closedReason = reason;
      return;
    }
    onEvent(parsed);
  };
  socket.onclose = () => {
    if (heartbeat !== null) stop(heartbeat);
    if (finished) return;
    finished = true;
    onEvent(closedReason ? { type: 'closed', reason: closedReason } : { type: 'dropped' });
  };
  socket.onerror = () => {
    // The close event follows; nothing to do here.
  };

  return {
    sendMove: (position) => send({ type: 'presenceMove', payload: position }),
    sendBubble: (text) => send({ type: 'presenceSpeak', payload: { text } }),
    close() {
      finished = true;
      if (heartbeat !== null) stop(heartbeat);
      socket.close(1000, 'leaving');
    },
  };
}
