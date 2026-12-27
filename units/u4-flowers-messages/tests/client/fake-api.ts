/**
 * A stand-in for U4's flowers-api.ts in screen tests (unit-test-instructions
 * "흉내 내기 지침"): answers come from the test, every call is recorded, and an
 * answer can be held back to see the "심는 중" state.
 */
import type { Result } from '@contracts/common';
import type { VisibleFlower } from '@contracts/garden-records-read';
import type { FlowersApi, GuestFlowers, PlantAnswer } from '../../client/flowers-api';

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = (code: string, retryable = false): Result<never> => ({
  ok: false,
  error: { code, retryable, message: `test ${code}` },
});

export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

export const flowerAt = (spotId: string, overrides: Partial<VisibleFlower> = {}): VisibleFlower => {
  const [x, y] = spotId.slice(1).split('-').map(Number);
  return {
    flowerId: `flower-${spotId}`,
    spotId,
    tileX: x ?? 0,
    tileY: y ?? 0,
    nickname: '하객',
    plantedAt: '2027-01-05T03:00:00.000Z',
    message: null,
    ...overrides,
  };
};

type Answer<T> = Result<T> | Promise<Result<T>>;

export interface FakeFlowersApi {
  readonly api: FlowersApi;
  readonly calls: Array<{ name: string; input?: unknown }>;
  list: () => Answer<GuestFlowers>;
  plant: (input: Parameters<FlowersApi['plant']>[0]) => Answer<PlantAnswer>;
  writeMessage: (text: string) => Answer<{ messageId: string; text: string }>;
}

export function createFakeFlowersApi(initial: Partial<GuestFlowers> = {}): FakeFlowersApi {
  const fake: FakeFlowersApi = {
    calls: [],
    list: () => ok({ flowers: [], myFlowerId: null, writable: true, ...initial }),
    plant: (input) =>
      ok({
        flower: flowerAt(input.spotId, {
          flowerId: 'flower-mine',
          nickname: '나',
          ...(input.flowerStyle ? { flowerStyle: input.flowerStyle } : {}),
          message: input.message ? { messageId: 'message-mine', text: input.message } : null,
        }),
        alreadyPlanted: false,
      }),
    writeMessage: (text) => ok({ messageId: 'message-mine', text }),
    api: {
      list: async () => {
        fake.calls.push({ name: 'list' });
        return fake.list();
      },
      plant: async (input) => {
        fake.calls.push({ name: 'plant', input });
        return fake.plant(input);
      },
      writeMessage: async (text) => {
        fake.calls.push({ name: 'writeMessage', input: text });
        return fake.writeMessage(text);
      },
    },
  };
  return fake;
}
