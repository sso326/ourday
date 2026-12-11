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
  isOpen(): boolean;
  send(message: unknown): void;
  sendRaw(text: string): void;
  waitFor(predicate: (m: ReceivedMessage) => boolean, timeoutMs?: number): Promise<ReceivedMessage>;
  /** Waits `ms` and returns the messages that arrived matching the predicate. */
  collect(predicate: (m: ReceivedMessage) => boolean, ms?: number): Promise<ReceivedMessage[]>;
  close(): Promise<void>;
}

export interface ConnectOptions {
  cookie?: string | null;
  /** null sends no Origin header. Defaults to TEST_ORIGIN. */
  origin?: string | null;
  headers?: Record<string, string>;
  /** Path and query to connect to, defaults to /ws/garden. */
  path?: string;
}

/**
 * A `ws` client for the garden channel. The message listener is attached before
 * the socket opens so nothing the server sends is missed.
 */
export function connectGarden(server: TestServer, options: ConnectOptions = {}): GardenTestClient {
  const headers: Record<string, string> = { ...options.headers };
  if (options.cookie) headers.cookie = options.cookie;
  if (options.origin !== null) headers.origin = options.origin ?? TEST_ORIGIN;
  const url = options.path ? server.wsUrl.replace('/ws/garden', options.path) : server.wsUrl;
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
  const opened = new Promise<void>((resolve) => {
    socket.on('open', () => resolve());
    socket.on('close', () => resolve());
  });

  return {
    messages,
    closed,
    isOpen: () => socket.readyState === WebSocket.OPEN,
    send(message) {
      void opened.then(() => {
        if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
      });
    },
    sendRaw(text) {
      void opened.then(() => {
        if (socket.readyState === WebSocket.OPEN) socket.send(text);
      });
    },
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
