import WebSocket from 'ws';
import { TEST_ORIGIN, type TestServer } from './test-server';

export interface ReceivedMessage {
  type: string;
  payload?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface GardenTestClient {
  readonly messages: ReceivedMessage[];
  readonly closed: Promise<{ code: number; reason: string }>;
  /** The HTTP status when the server refused the upgrade (for example 410), else null. */
  readonly refusedWith: Promise<number | null>;
  waitFor(predicate: (m: ReceivedMessage) => boolean, timeoutMs?: number): Promise<ReceivedMessage>;
  close(): Promise<void>;
}

/**
 * A `ws` client for the guest garden channel (C3, `/ws/garden`) as a guest's browser holds
 * it. The message listener is attached before the socket opens so nothing is missed; a
 * refused upgrade resolves `refusedWith` with the HTTP status.
 */
export function connectSocket(
  url: string,
  options: { cookie?: string | null; origin?: string | null } = {},
): GardenTestClient {
  const headers: Record<string, string> = {};
  if (options.cookie) headers.cookie = options.cookie;
  if (options.origin !== null) headers.origin = options.origin ?? TEST_ORIGIN;
  const socket = new WebSocket(url, { headers });
  const messages: ReceivedMessage[] = [];
  const waiters: Array<{
    predicate: (m: ReceivedMessage) => boolean;
    resolve: (m: ReceivedMessage) => void;
  }> = [];

  let refused: (status: number | null) => void = () => undefined;
  const refusedWith = new Promise<number | null>((resolve) => (refused = resolve));
  socket.on('unexpected-response', (_request, response) => {
    refused(response.statusCode ?? 0);
    response.resume();
    socket.terminate();
  });
  socket.on('open', () => refused(null));
  socket.on('message', (data) => {
    let parsed: ReceivedMessage;
    try {
      parsed = JSON.parse(String(data)) as ReceivedMessage;
    } catch {
      parsed = { type: '__unparseable__', raw: String(data) };
    }
    messages.push(parsed);
    for (const waiter of [...waiters]) {
      if (waiter.predicate(parsed)) {
        waiters.splice(waiters.indexOf(waiter), 1);
        waiter.resolve(parsed);
      }
    }
  });
  socket.on('error', () => {
    // Connection errors surface through `closed` and `refusedWith`.
  });
  const closed = new Promise<{ code: number; reason: string }>((resolve) => {
    socket.on('close', (code, reason) => resolve({ code, reason: reason.toString() }));
  });

  return {
    messages,
    closed,
    refusedWith,
    waitFor(predicate, timeoutMs = 3_000) {
      const existing = messages.find(predicate);
      if (existing) return Promise.resolve(existing);
      return new Promise((resolve, reject) => {
        const waiter = { predicate, resolve };
        waiters.push(waiter);
        setTimeout(() => {
          const index = waiters.indexOf(waiter);
          if (index >= 0) {
            waiters.splice(index, 1);
            reject(new Error(`timed out waiting for message; got ${JSON.stringify(messages)}`));
          }
        }, timeoutMs);
      });
    },
    async close() {
      if (socket.readyState === WebSocket.CLOSED) return;
      socket.close(1000, 'test done');
      await closed;
    },
  };
}

export const isType =
  (type: string) =>
  (m: ReceivedMessage): boolean =>
    m.type === type;

export const isMode =
  (mode: string) =>
  (m: ReceivedMessage): boolean =>
    m.type === 'gardenStateChanged' && m.payload?.mode === mode;

/** A guest connection on /ws/garden, once the server says the session is ready. */
export async function connectGuest(
  server: Pick<TestServer, 'wsUrl'>,
  cookie: string,
): Promise<GardenTestClient> {
  const client = connectSocket(server.wsUrl, { cookie });
  await client.waitFor(isType('sessionReady'));
  return client;
}
