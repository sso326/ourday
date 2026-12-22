// U4 in Memory Garden, read only (U7 functional design BR2.2, BR2.3, [Q2] A; U7 code
// generation plan Step 2 and 5): a guest who planted a flower sees "내 꽃 보기", which goes to
// the flower and opens its card; a guest without one sees no flower button; the button shows
// up once the flower list arrives; the card offers no way to change the message.
// Written before the implementation.
import { act, cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import type { GardenState } from '@contracts/garden-state';
import type { Result } from '@contracts/common';
import { computeFlowerSpots } from '../../domain/flower-spots';
import type { GuestFlowers } from '../../client/flowers-api';
import { createFakeFlowersApi, deferred, flowerAt, ok } from './fake-api';
import { GARDEN_STATE, renderGuestPieces } from './guest-harness';

afterEach(cleanup);

const MEMORY: GardenState = { ...GARDEN_STATE, mode: 'memory' };

function firstSpot() {
  const spots = computeFlowerSpots();
  const first = spots.ok ? spots.value[0] : undefined;
  if (!first) throw new Error('no flower spots');
  return first;
}
const SPOT = firstSpot();
const MY_FLOWER = flowerAt(SPOT.spotId, {
  flowerId: 'flower-mine',
  nickname: '민지',
  message: { messageId: 'message-mine', text: '오래오래 행복하세요' },
});

/** The flower list as the server answers it in Memory Garden (writable false). */
const memoryList = (mine: boolean): GuestFlowers => ({
  flowers: [MY_FLOWER],
  myFlowerId: mine ? MY_FLOWER.flowerId : null,
  writable: false,
});

describe('U4 flower button and card in Memory Garden', () => {
  it('shows "내 꽃 보기" to a guest with a flower; pressing it goes to the flower and opens its card', async () => {
    const harness = await renderGuestPieces({
      api: createFakeFlowersApi(memoryList(true)),
      gardenState: MEMORY,
    });
    const button = await screen.findByTestId('dock-button');
    expect(button.textContent).toBe('내 꽃 보기');
    expect(button.getAttribute('aria-disabled')).toBeNull();

    await userEvent.click(button);
    expect(harness.slots.openedSheet).toEqual({
      id: 'flower-card',
      params: { flowerId: 'flower-mine' },
    });
    expect(harness.host.focused).toEqual([{ x: MY_FLOWER.tileX, y: MY_FLOWER.tileY }]);
    expect(screen.getByTestId('flower-card-name').textContent).toBe('민지');
  });

  it('shows no flower button to a guest without a flower', async () => {
    await renderGuestPieces({
      api: createFakeFlowersApi(memoryList(false)),
      gardenState: MEMORY,
    });
    await act(async () => undefined);
    expect(screen.queryByTestId('dock-button')).toBeNull();
  });

  it('has no button before the flower list arrives, and shows "내 꽃 보기" once it does', async () => {
    const api = createFakeFlowersApi();
    const answer = deferred<Result<GuestFlowers>>();
    api.list = () => answer.promise;
    await renderGuestPieces({ api, gardenState: MEMORY });
    expect(screen.queryByTestId('dock-button')).toBeNull();

    await act(async () => answer.resolve(ok(memoryList(true))));
    expect(screen.getByTestId('dock-button').textContent).toBe('내 꽃 보기');
  });

  it('the card of my flower has no "메시지 고치기" in Memory Garden, even before the list says so', async () => {
    // The list still says writable (read before the switch); the garden state is memory.
    await renderGuestPieces({
      api: createFakeFlowersApi({ ...memoryList(true), writable: true }),
      gardenState: MEMORY,
    });
    await userEvent.click(await screen.findByTestId('dock-button'));
    expect(await screen.findByTestId('flower-card')).toBeTruthy();
    expect(screen.getByTestId('flower-card-message').textContent).toBe('오래오래 행복하세요');
    expect(screen.queryByTestId('flower-card-edit')).toBeNull();
    expect(screen.getByTestId('flower-card-close')).toBeTruthy();
  });

  it('keeps the normal garden as before: "꽃 심기" for a guest without a flower', async () => {
    await renderGuestPieces({ api: createFakeFlowersApi({ flowers: [], myFlowerId: null }) });
    expect((await screen.findByTestId('dock-button')).textContent).toBe('꽃 심기');
  });

  it('visibleWhen: always outside Memory Garden; in Memory Garden only with my flower', async () => {
    const harness = await renderGuestPieces({
      api: createFakeFlowersApi(memoryList(false)),
      gardenState: MEMORY,
    });
    await act(async () => undefined);
    const button = harness.slots.dockButtons[0];
    expect(button?.visibleWhen(GARDEN_STATE)).toBe(true);
    expect(button?.visibleWhen({ ...GARDEN_STATE, mode: 'festival' })).toBe(true);
    expect(button?.visibleWhen(MEMORY)).toBe(false);
    harness.api.list = () => ok(memoryList(true));
    await harness.catchUp();
    expect(button?.visibleWhen(MEMORY)).toBe(true);
  });
});
