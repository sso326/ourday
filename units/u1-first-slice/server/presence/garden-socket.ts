/**
 * The garden channel WebSocket route (`/ws/garden`, functional-spec W2).
 * Order: origin check, then authorizers; nothing but sessionClosed is sent before
 * authorization passes. Incoming frames are checked against C3 and dropped if
 * they do not match. The cookie travels with the upgrade request; secrets are
 * never read from the URL (BR4.8).
 */
import type { FastifyInstance } from 'fastify';
import type { RawData, WebSocket } from 'ws';
import { clientMoveMessageSchema } from '@contracts/garden-realtime';
import type { GardenStateReader } from '@contracts/garden-state';
import { errorFields, type ServerLogger } from '../logger';
import type { AuthorizerRegistry } from './authorizers';
import type { PresenceHub } from './presence-hub';

export const GARDEN_SOCKET_PATH = '/ws/garden';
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
): { type: 'move'; position: unknown } | { type: 'heartbeat' } | null {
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
  return move.success ? { type: 'move', position: move.data.payload } : null;
}

export function registerGardenSocket(app: FastifyInstance, deps: GardenSocketDeps): void {
  app.get(GARDEN_SOCKET_PATH, { websocket: true }, (socket: WebSocket, request) => {
    const session = deps.hub.open({
      send: (text) => {
        if (socket.readyState === socket.OPEN) socket.send(text);
      },
      close: (code, reason) => socket.close(code, reason),
    });

    // Listeners are attached synchronously so no frame is lost while authorizing.
    socket.on('message', (data: RawData) => {
      deps.hub.heard(session);
      const frame = parseFrame(data);
      if (frame?.type === 'move') deps.hub.move(session, frame.position);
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
        const authorization = await deps.authorizers.authorize({ headers: request.headers });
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
