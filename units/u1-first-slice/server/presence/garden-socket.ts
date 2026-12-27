/**
 * The garden channel WebSocket routes (functional-spec W2):
 * - `/ws/garden` for guests: only the guest check (C1) runs there;
 * - `/admin/ws/garden` for the venue screen: only the venue check another Unit registered
 *   through C3 registerChannelAuthorizer runs there (U6 functional design [Q6] A,
 *   "공유 계약과 다른 폴더에 필요한 변경" 2, U6 BR3.2). The admin cookie (Path=/admin) reaches it.
 * Order on both: origin check, then the path's authorizers; nothing but sessionClosed is sent
 * before authorization passes. Incoming frames are checked against C3 and dropped if they do
 * not match (and a venue connection may send nothing, ROLE_CAN_SEND). The cookie travels with
 * the upgrade request; secrets are never read from the URL (BR4.8).
 */
import type { FastifyInstance } from 'fastify';
import type { RawData, WebSocket } from 'ws';
import {
  clientMoveMessageSchema,
  clientSpeakMessageSchema,
  type ChannelRole,
} from '@contracts/garden-realtime';
import { MEMORY_WALK_SOCKET_PATH, GARDEN_RETURN_SOCKET_PATH, type GardenRoom } from '@contracts/garden-rooms';
import type { GardenStateReader } from '@contracts/garden-state';
import { errorFields, type ServerLogger } from '../logger';
import type { AuthorizerRegistry } from './authorizers';
import type { PresenceHub } from './presence-hub';

export const GARDEN_SOCKET_PATH = '/ws/garden';
export const VENUE_SOCKET_PATH = '/admin/ws/garden';

export interface GardenSocketRoute {
  readonly path: string;
  /** The only roles whose authorizers run on this path. */
  readonly roles: readonly ChannelRole[];
  readonly room?: GardenRoom;
  readonly returning?: boolean;
}

export const GARDEN_SOCKET_ROUTES: readonly GardenSocketRoute[] = [
  { path: GARDEN_SOCKET_PATH, roles: ['guest'] },
  { path: MEMORY_WALK_SOCKET_PATH, roles: ['guest'], room: 'memory-walk' },
  { path: GARDEN_RETURN_SOCKET_PATH, roles: ['guest'], room: 'garden', returning: true },
  { path: VENUE_SOCKET_PATH, roles: ['venue'] },
];

/** Largest frame the browser ever needs to send (a move is ~60 bytes). */
export const MAX_FRAME_BYTES = 1024;

export interface GardenSocketDeps {
  readonly hub: PresenceHub;
  readonly authorizers: AuthorizerRegistry;
  readonly gardenState: GardenStateReader;
  readonly isAllowedOrigin: (origin: string | undefined) => boolean;
  readonly logger: ServerLogger;
}

function toBuffer(data: RawData): Buffer {
  if (Array.isArray(data)) return Buffer.concat(data);
  return Buffer.isBuffer(data) ? data : Buffer.from(data);
}

/** Parses one frame. Returns the move position, 'heartbeat', or null for anything else. */
export function parseFrame(
  data: RawData,
):
  | { type: 'move'; position: unknown }
  | { type: 'heartbeat' }
  | { type: 'speak'; text: string }
  | null {
  const bytes = toBuffer(data);
  if (bytes.length > MAX_FRAME_BYTES) return null;
  let json: unknown;
  try {
    json = JSON.parse(bytes.toString('utf8'));
  } catch {
    return null;
  }
  if (
    typeof json === 'object' &&
    json !== null &&
    (json as { type?: unknown }).type === 'heartbeat'
  ) {
    return { type: 'heartbeat' };
  }
  const move = clientMoveMessageSchema.safeParse(json);
  if (move.success) return { type: 'move', position: move.data.payload };
  const speak = clientSpeakMessageSchema.safeParse(json);
  return speak.success ? { type: 'speak', text: speak.data.payload.text } : null;
}

export function registerGardenSocket(app: FastifyInstance, deps: GardenSocketDeps): void {
  for (const route of GARDEN_SOCKET_ROUTES) registerRoute(app, deps, route);
}

function registerRoute(app: FastifyInstance, deps: GardenSocketDeps, route: GardenSocketRoute) {
  app.get(route.path, { websocket: true }, (socket: WebSocket, request) => {
    const session = deps.hub.open({
      send: (text) => {
        if (socket.readyState === socket.OPEN) socket.send(text);
      },
      close: (code, reason) => socket.close(code, reason),
    }, route.room, route.returning);

    // Listeners are attached synchronously so no frame is lost while authorizing.
    socket.on('message', (data: RawData) => {
      deps.hub.heard(session);
      const frame = parseFrame(data);
      if (frame?.type === 'move') deps.hub.move(session, frame.position);
      if (frame?.type === 'speak') deps.hub.speak(session, frame.text);
    });
    socket.on('close', () => deps.hub.closed(session));
    socket.on('error', (error) => {
      deps.logger.warn({ event: 'garden_socket.error', ...errorFields(error) }, 'socket error');
    });

    const origin = typeof request.headers.origin === 'string' ? request.headers.origin : undefined;
    if (!deps.isAllowedOrigin(origin)) {
      deps.hub.reject(session);
      return;
    }

    void (async () => {
      try {
        const authorization = await deps.authorizers.authorize(
          { headers: request.headers },
          route.roles,
        );
        if (!authorization.ok) {
          if (authorization.error.retryable) deps.hub.abort(session);
          else deps.hub.reject(session);
          return;
        }
        const state = await deps.gardenState.getGardenState();
        deps.hub.activate(session, {
          role: authorization.value.grant.role,
          profile: authorization.value.profile,
          gardenState: state.ok ? state.value : null,
        });
      } catch (error) {
        deps.logger.error(
          { event: 'garden_socket.authorize_failed', ...errorFields(error) },
          'authorize failed',
        );
        deps.hub.abort(session);
      }
    })();
  });
}
