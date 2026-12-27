/**
 * How the guest screen calls U4's guest API (/api/flowers). JSON in and out, the
 * guest cookie travels by itself (same origin), and nothing here throws: a network
 * failure or an answer that is not the Result shape is `NETWORK` (retryable).
 */
import type { FlowerStyle } from '@contracts/flower-style';
import type { Result } from '@contracts/common';
import type { VisibleFlower } from '@contracts/garden-records-read';

export interface GuestFlowers {
  readonly flowers: VisibleFlower[];
  readonly myFlowerId: string | null;
  readonly writable: boolean;
}

export interface PlantAnswer {
  readonly flower: VisibleFlower;
  readonly alreadyPlanted: boolean;
}

export interface FlowersApi {
  list(): Promise<Result<GuestFlowers>>;
  plant(input: {
    spotId: string;
    message?: string;
    flowerStyle?: FlowerStyle;
  }): Promise<Result<PlantAnswer>>;
  writeMessage(text: string): Promise<Result<{ messageId: string; text: string }>>;
}

const NETWORK: Result<never> = {
  ok: false,
  error: { code: 'NETWORK', retryable: true, message: 'network failure' },
};

function isResult(value: unknown): value is Result<unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as { ok?: unknown; error?: { code?: unknown } };
  return v.ok === true || (v.ok === false && typeof v.error?.code === 'string');
}

export function createFlowersApi(
  fetchImpl: typeof fetch = (...args) => fetch(...args),
): FlowersApi {
  async function request<T>(
    method: 'GET' | 'POST',
    path: string,
    body?: unknown,
  ): Promise<Result<T>> {
    try {
      const response = await fetchImpl(path, {
        method,
        credentials: 'same-origin',
        headers: method === 'POST' ? { 'content-type': 'application/json' } : {},
        ...(method === 'POST' ? { body: JSON.stringify(body ?? {}) } : {}),
      });
      const json: unknown = await response.json().catch(() => null);
      return isResult(json) ? (json as Result<T>) : NETWORK;
    } catch {
      return NETWORK;
    }
  }
  return {
    list: () => request<GuestFlowers>('GET', '/api/flowers'),
    plant: (input) => request<PlantAnswer>('POST', '/api/flowers', input),
    writeMessage: (text) =>
      request<{ messageId: string; text: string }>('POST', '/api/flowers/mine/message', { text }),
  };
}
