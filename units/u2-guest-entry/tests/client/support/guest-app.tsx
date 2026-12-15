/**
 * Client test support: starts the real composed guest app (apps/web/client/main.tsx,
 * U1 with the U2 pieces) in jsdom, with fake sockets, a fake viewport, a fake
 * recovery API and fake storage. Nothing here talks to a network.
 */
import { act } from '@testing-library/react';
import { vi } from 'vitest';
// eslint-disable-next-line no-restricted-imports -- test-only: run the real apps/web guest composition (plan Step 4)
import { startGuestApp, type GuestAppSeams } from '../../../../../apps/web/client/main';
import type { RecoveryApi } from '../../../client/myinfo/recovery-api';

export const WEDDING_INFO = {
  weddingDate: '2027-02-27',
  venueName: '테스트 예식장',
  invitationUrl: 'https://invitation.test/ourday',
  retentionUntil: '2028-02-27',
  deletionContact: '테스트 연락 창구 test@example.test',
};

export const GARDEN_STATE = {
  mode: 'normal' as const,
  photoUploadsOpen: false,
  modeChangedAt: null,
  undoableUntil: null,
  festivalEndedAt: null,
  weddingInfo: WEDDING_INFO,
};

const PARTS = {
  skinTone: 'skin-1',
  hairStyle: 'hair-short',
  hairColor: 'hair-dark-brown',
  outfit: 'outfit-suit',
  outfitColor: 'outfit-forest',
  accessory: 'none',
};

export const MINJI = {
  guestId: 'guest-minji',
  nickname: '민지',
  avatar: { presetId: 'preset-1', parts: PARTS },
  createdAt: '2027-01-05T03:00:00.000Z',
};

export interface TestBoot {
  guest: typeof MINJI | null;
  gardenState: typeof GARDEN_STATE | null;
}

function bootJson(boot: TestBoot): unknown {
  return {
    guest: boot.guest,
    gardenState: boot.gardenState,
    avatars: {
      locked: false,
      presets: [{ id: 'preset-1', labelKo: '모습 1', parts: PARTS }],
      options: {
        skinTone: [],
        hairStyle: [],
        hairColor: [],
        outfit: [],
        outfitColor: [],
        accessory: [],
      },
      approvedAssetIds: [],
    },
    assets: [],
  };
}

/** Same shape as U1's SocketLike: a socket the test opens, feeds and drops by hand. */
export class FakeSocket {
  readyState = 0;
  sent: string[] = [];
  closedWith: number | undefined;
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: ((event: unknown) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  send(data: string) {
    this.sent.push(data);
  }
  close(code?: number) {
    this.closedWith = code;
    this.readyState = 3;
  }
  open() {
    this.readyState = 1;
    this.onopen?.({});
  }
  receive(payload: unknown) {
    this.onmessage?.({ data: JSON.stringify(payload) });
  }
  drop() {
    this.readyState = 3;
    this.onclose?.({});
  }
}

export const readyFrame = (seq = 1, guests: unknown[] = []) => ({
  type: 'sessionReady',
  seq,
  sentAt: '2027-01-05T03:00:00.000Z',
  payload: {
    self: { role: 'guest', guestId: MINJI.guestId },
    snapshot: { count: guests.length, guests },
    gardenState: null,
  },
});

export const closedFrame = (reason: string) => ({
  type: 'sessionClosed',
  seq: 0,
  sentAt: '2027-01-05T03:00:00.000Z',
  payload: { reason },
});

/** In-memory Storage; `failing` makes every write throw (full or blocked storage). */
export function memoryStorage(failing = false): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => {
      data.delete(key);
    },
    setItem: (key, value) => {
      if (failing) throw new Error('QuotaExceededError');
      data.set(key, value);
    },
  };
}

export function fakeRecoveryApi(overrides: Partial<RecoveryApi> = {}): RecoveryApi {
  return {
    issue: vi.fn(async () => ({ ok: true as const, code: 'ABCD2345', credentialId: 'cred-1' })),
    current: vi.fn(async () => ({ ok: true as const, credentialId: null })),
    resume: vi.fn(async () => ({ ok: false as const, error: 'INVALID_CODE' })),
    ...overrides,
  };
}

export interface StartedApp {
  readonly container: HTMLElement;
  readonly sockets: FakeSocket[];
  readonly reload: ReturnType<typeof vi.fn>;
  readonly api: RecoveryApi;
  readonly storage: Storage;
  socket(): FakeSocket;
  viewFail(): void;
  unmount(): void;
}

export interface StartOptions {
  readonly boot: TestBoot;
  readonly api?: RecoveryApi;
  readonly storage?: Storage;
  /** The viewport factory rejects (the game script did not load). */
  readonly viewportFails?: boolean;
}

/** Starts the composed guest app. Call inside a test; unmount() in afterEach. */
export function startApp(options: StartOptions): StartedApp {
  document.head.innerHTML = '';
  document.body.innerHTML = '';
  const script = document.createElement('script');
  script.id = 'ourday-boot';
  script.type = 'application/json';
  script.textContent = JSON.stringify(bootJson(options.boot));
  document.head.appendChild(script);
  const container = document.createElement('div');
  container.id = 'test-root';
  document.body.appendChild(container);

  const sockets: FakeSocket[] = [];
  const reload = vi.fn();
  const api = options.api ?? fakeRecoveryApi();
  const storage = options.storage ?? memoryStorage();
  let rejectView: ((error: Error) => void) | null = null;
  const view = {
    showGuests: () => undefined,
    addGuest: () => undefined,
    moveGuest: () => undefined,
    removeGuest: () => undefined,
    resetSelf: () => undefined,
    destroy: () => undefined,
  };
  const seams: GuestAppSeams = {
    u1: {
      passingMs: 0,
      reload,
      viewportFactory: () =>
        options.viewportFails
          ? new Promise((_resolve, reject) => {
              rejectView = reject;
            })
          : Promise.resolve(view),
      connectionOptions: {
        url: 'ws://127.0.0.1/ws/garden',
        createSocket: () => {
          const s = new FakeSocket();
          sockets.push(s);
          return s;
        },
        setInterval: () => 1,
        clearInterval: () => undefined,
      },
    },
    u2: { api, localStorage: storage, sessionStorage: memoryStorage(), reload },
  };
  let unmount: () => void = () => undefined;
  act(() => {
    unmount = startGuestApp(container, seams);
  });
  return {
    container,
    sockets,
    reload,
    api,
    storage,
    socket: () => {
      const last = sockets[sockets.length - 1];
      if (!last) throw new Error('no socket yet');
      return last;
    },
    viewFail: () => rejectView?.(new Error('script failed')),
    unmount: () => act(() => unmount()),
  };
}

/** Lets pending promises and the given fake-timer time run inside act(). */
export async function advance(ms = 0): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}
