// The U4 flower layer on the venue screen (U6 code generation plan Step 26, decided by both
// 2026-12-17): the venue page hands U1's venue garden one more layer and one more
// subscription. It reads the flowers from the admin path, draws one sprite per flower,
// takes no taps (no card, no planting, no ring or plate), follows the realtime messages and
// reads again on catch-up. Without INT-001 approved it gives nothing.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Result } from '@contracts/common';
import type { ServerMessage } from '@contracts/garden-realtime';
import {
  createU4VenuePieces,
  createVenueFlowersApi,
  VENUE_FLOWERS_URL,
  type VenueFlowers,
  type VenueFlowersApi,
} from '../../client/venue-pieces';
import { FLOWER_ASSET } from '../../client/FlowerLayer';
import { fail, flowerAt, ok } from './fake-api';
import { createFakeLayerHost } from './fake-slots';
import { GARDEN_STATE } from './guest-harness';

afterEach(cleanup);

const ASSETS = [{ id: 'INT-001', path: 'assets/pixel/interactions/flowers/guest-flowers.png' }];

function fakeApi(...answers: Array<Result<VenueFlowers>>) {
  const calls: number[] = [];
  const api: VenueFlowersApi = {
    list: async () => {
      calls.push(calls.length);
      return answers[Math.min(calls.length - 1, answers.length - 1)] ?? fail('NETWORK', true);
    },
  };
  return { api, calls };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const planted = (spotId: string, flowerId: string): ServerMessage =>
  ({
    type: 'flowerPlanted',
    seq: 1,
    sentAt: '2027-02-27T03:00:00.000Z',
    payload: {
      flowerId,
      spotId,
      tileX: Number(spotId.slice(1).split('-')[0]),
      tileY: Number(spotId.split('-')[1]),
      guestId: 'g-9',
      nickname: '수아',
      message: null,
    },
  }) as ServerMessage;

describe('createU4VenuePieces', () => {
  it('gives one layer and one subscription when INT-001 is approved, nothing otherwise', () => {
    const pieces = createU4VenuePieces({ assets: ASSETS, api: fakeApi(ok({ flowers: [] })).api });
    expect(pieces.layers.map((l) => l.id)).toEqual(['flowers-venue']);
    expect(pieces.subscriptions.map((s) => s.id)).toEqual(['flowers-venue']);
    expect(pieces.subscriptions[0]?.types).toEqual([
      'flowerPlanted',
      'messageUpdated',
      'messageHidden',
      'messageShown',
    ]);
    expect(createU4VenuePieces({ assets: [], api: fakeApi(ok({ flowers: [] })).api })).toEqual({
      layers: [],
      subscriptions: [],
    });
  });

  it('reads the flowers when the garden is ready and draws one sprite each, with no marks or plates', async () => {
    const { api, calls } = fakeApi(
      ok({
        flowers: [
          flowerAt('t17-10', { message: { messageId: 'm1', text: '축하해요' } }),
          flowerAt('t16-10'),
        ],
      }),
    );
    const [layer] = createU4VenuePieces({ assets: ASSETS, api }).layers;
    const host = createFakeLayerHost((id) => id === FLOWER_ASSET);
    layer?.attach(host);
    await settle();
    expect(calls).toHaveLength(1);
    expect([...host.sprites.values()].map((s) => [s.asset, s.tile])).toEqual([
      ['INT-001', { x: 17, y: 10 }],
      ['INT-001', { x: 16, y: 10 }],
    ]);
    expect(host.marks.size).toBe(0);
    expect(host.labels.size).toBe(0);
  });

  it('takes no taps: a flower opens nothing and nothing walks', async () => {
    const { api } = fakeApi(ok({ flowers: [flowerAt('t17-10')] }));
    const [layer] = createU4VenuePieces({ assets: ASSETS, api }).layers;
    const tap = layer?.attach(createFakeLayerHost(() => true));
    await settle();
    expect(tap?.({ x: 17, y: 10 })).toEqual({ handled: false, walk: false });
    expect(tap?.({ x: 3, y: 3 })).toEqual({ handled: false, walk: false });
  });

  it('follows new flowers and hidden messages, and reads again on catch-up', async () => {
    const { api, calls } = fakeApi(
      ok({ flowers: [flowerAt('t17-10', { message: { messageId: 'm1', text: '글' } })] }),
      ok({ flowers: [] }),
    );
    const pieces = createU4VenuePieces({ assets: ASSETS, api });
    const host = createFakeLayerHost(() => true);
    pieces.layers[0]?.attach(host);
    await settle();
    const subscription = pieces.subscriptions[0];
    subscription?.onMessage(planted('t15-10', 'f-new'));
    expect(host.sprites.has('flower:f-new')).toBe(true);

    const Overlay = pieces.layers[0]?.overlay;
    if (!Overlay) throw new Error('no overlay');
    render(<Overlay gardenState={{ ...GARDEN_STATE, mode: 'festival' }} />);
    expect(screen.getAllByTestId('planted-flower-item').map((li) => li.textContent)).toContain(
      '하객의 꽃, 글',
    );
    subscription?.onMessage({
      type: 'messageHidden',
      seq: 2,
      sentAt: '2027-02-27T03:00:01.000Z',
      payload: { flowerId: 'flower-t17-10', messageId: 'm1' },
    } as ServerMessage);
    await act(settle);
    expect(screen.getAllByTestId('planted-flower-item').map((li) => li.textContent)).toEqual([
      '하객의 꽃, 메시지 없음',
      '수아의 꽃, 메시지 없음',
    ]);
    expect(screen.queryByTestId('flower-choose-banner')).toBeNull();

    subscription?.onCatchUp();
    await settle();
    expect(calls).toHaveLength(2);
    expect(host.sprites.size).toBe(0);
  });

  it('a failed read draws nothing and keeps the garden', async () => {
    const { api } = fakeApi(fail('NOT_ADMIN'));
    const [layer] = createU4VenuePieces({ assets: ASSETS, api }).layers;
    const host = createFakeLayerHost(() => true);
    expect(() => layer?.attach(host)).not.toThrow();
    await settle();
    expect(host.sprites.size).toBe(0);
  });
});

describe('createVenueFlowersApi', () => {
  it('reads /admin/api/flowers with the cookie and never throws', async () => {
    const fetchImpl = vi.fn(
      async () => new Response(JSON.stringify({ ok: true, value: { flowers: [] } })),
    );
    const api = createVenueFlowersApi(fetchImpl as unknown as typeof fetch);
    expect(await api.list()).toEqual({ ok: true, value: { flowers: [] } });
    expect(VENUE_FLOWERS_URL).toBe('/admin/api/flowers');
    expect(fetchImpl).toHaveBeenCalledWith('/admin/api/flowers', {
      method: 'GET',
      credentials: 'same-origin',
    });

    const broken = createVenueFlowersApi((async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch);
    expect(await broken.list()).toMatchObject({ ok: false, error: { code: 'NETWORK' } });
    const notResult = createVenueFlowersApi(
      (async () => new Response('<html>')) as unknown as typeof fetch,
    );
    expect(await notResult.list()).toMatchObject({ ok: false, error: { code: 'NETWORK' } });
  });
});
