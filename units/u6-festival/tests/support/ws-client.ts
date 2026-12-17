import WebSocket from 'ws';
import { TEST_ORIGIN, type TestServer } from './test-server';

export interface ReceivedMessage {
  type: string;
  seq?: number;
  sentAt?: string;
  payload?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface GardenTestClient {
  readonly messages: ReceivedMessage[];
  readonly closed: Promise<{ code: number; reason: string }>;
  waitFor(predicate: (m: ReceivedMessage) => boolean, timeoutMs?: number): Promise<ReceivedMessage>;
  /** Waits `ms` and returns the messages that arrived matching the predicate. */
  collect(predicate: (m: ReceivedMessage) => boolean, ms?: number): Promise<ReceivedMessage[]>;
  send(message: Record<string, unknown>): void;
  close(): Promise<void>;
}

/**
 * A `ws` client for the garden channel (C3), as a guest's browser (`/ws/garden`) or the
 * venue screen (`/admin/ws/garden`) would hold it. The message listener is attached before
 * the socket opens so nothing is missed.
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
    // Connection errors surface through `closed`.
  });
  const closed = new Promise<{ code: number; reason: string }>((resolve) => {
    socket.on('close', (code, reason) => resolve({ code, reason: reason.toString() }));
  });

  return {
    messages,
    closed,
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
    async collect(predicate, ms = 300) {
      const start = messages.length;
      await new Promise((resolve) => setTimeout(resolve, ms));
      return messages.slice(start).filter(predicate);
    },
    send(message) {
      socket.send(JSON.stringify(message));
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

/** A venue screen connection on /admin/ws/garden with the admin cookie, once ready. */
export async function connectVenue(
  server: Pick<TestServer, 'venueWsUrl'>,
  cookie: string,
): Promise<GardenTestClient> {
  const client = connectSocket(server.venueWsUrl, { cookie });
  await client.waitFor(isType('sessionReady'));
  return client;
}
