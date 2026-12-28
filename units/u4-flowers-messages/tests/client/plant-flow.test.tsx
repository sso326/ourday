// G4 dock button and G9 planting: the button names and states (BR7.1), choosing a
// spot among the 24 offered (BR1.4), the always-visible count and the blocked 61st
// character (BR3.1), "심는 중", and the failure paths of functional-spec W2 7.
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { computeFlowerSpots } from '../../domain/flower-spots';
import {
  createFakeFlowersApi,
  deferred,
  fail,
  flowerAt,
  ok,
  type FakeFlowersApi,
} from './fake-api';
import { GARDEN_STATE, renderGuestPieces, serverMessage, type GuestHarness } from './guest-harness';
import { errorText } from '../../client/copy';
import type { GuestFlowers, PlantAnswer } from '../../client/flowers-api';
import type { Result } from '@contracts/common';

afterEach(cleanup);

const SPOTS = (() => {
  const computed = computeFlowerSpots();
  if (!computed.ok) throw new Error('no flower spots');
  return computed.value;
})();
const spot = (index: number) => {
  const found = SPOTS[index];
  if (!found) throw new Error(`no spot ${index}`);
  return found;
};

const dock = () => screen.getByTestId('dock-button');

async function chooseFirstSpot(harness: GuestHarness) {
  await userEvent.click(dock());
  const first = spot(0);
  expect(harness.tap(first.tile.x, first.tile.y)).toEqual({ handled: true, walk: false });
  return first;
}

describe('flower dock button (BR7.1)', () => {
  it('says "꽃 심기" to a guest without a flower and "내 꽃 보기" once they have one', async () => {
    await renderGuestPieces();
    expect(dock().textContent).toBe('꽃 심기');
    expect(dock().getAttribute('aria-disabled')).toBeNull();
    cleanup();
    const mine = flowerAt(spot(3).spotId, { flowerId: 'flower-mine' });
    const harness = await renderGuestPieces({
      api: createFakeFlowersApi({ flowers: [mine], myFlowerId: 'flower-mine' }),
    });
    expect(dock().textContent).toBe('내 꽃 보기');
    await userEvent.click(dock());
    expect(harness.slots.openedSheet).toEqual({
      id: 'flower-card',
      params: { flowerId: 'flower-mine' },
    });
    expect(harness.host.focused).toEqual([spot(3).tile]);
  });

  it('cannot be pressed while disconnected and says why', async () => {
    const harness = await renderGuestPieces({ connected: false });
    expect(dock().getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByTestId('dock-note').textContent).toBe('연결되면 심을 수 있어요');
    await userEvent.click(dock());
    expect(screen.queryByTestId('flower-choose-banner')).toBeNull();
    harness.slots.setSession({ guestId: 'guest-me', connected: true });
    await waitFor(() => expect(dock().getAttribute('aria-disabled')).toBeNull());
    expect(screen.queryByTestId('dock-note')).toBeNull();
  });

  it('cannot be pressed before the flower list arrives, and is freed once it does (BR7.1)', async () => {
    const api = createFakeFlowersApi();
    const pending = deferred<Result<GuestFlowers>>();
    api.list = () => pending.promise;
    await renderGuestPieces({ api });
    expect(dock().textContent).toBe('꽃 심기');
    expect(dock().getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByTestId('dock-note').textContent).toBe('꽃을 불러오면 심을 수 있어요');
    await userEvent.click(dock());
    expect(screen.queryByTestId('flower-choose-banner')).toBeNull();
    await act(async () => {
      pending.resolve(ok({ flowers: [], myFlowerId: null, writable: true }));
    });
    await waitFor(() => expect(dock().getAttribute('aria-disabled')).toBeNull());
    expect(screen.queryByTestId('dock-note')).toBeNull();
  });

  it('shows the garden without flowers while the flowers are off (W9), says so before "disconnected", and recovers on a catch-up', async () => {
    const api = createFakeFlowersApi();
    api.list = () => fail('FLOWERS_UNAVAILABLE', true);
    const harness = await renderGuestPieces({ api, connected: false });
    expect(harness.store.getState().loadState).toBe('failed');
    expect(harness.host.sprites.size).toBe(0);
    expect(dock().getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByTestId('dock-note').textContent).toBe('꽃을 불러오면 심을 수 있어요');
    expect(errorText('FLOWERS_UNAVAILABLE')).toBe(
      '지금은 꽃을 불러올 수 없어요. 잠시 뒤 다시 해 주세요',
    );

    harness.slots.setSession({ guestId: 'guest-me', connected: true });
    await waitFor(() => expect(harness.store.getState().connected).toBe(true));
    expect(screen.getByTestId('dock-note').textContent).toBe('꽃을 불러오면 심을 수 있어요');
    await userEvent.click(dock());
    expect(screen.queryByTestId('flower-choose-banner')).toBeNull();

    // The server started again with the flowers on: the next catch-up brings them back.
    api.list = () => ok({ flowers: [flowerAt(spot(5).spotId)], myFlowerId: null, writable: true });
    await harness.catchUp();
    await waitFor(() => expect(dock().getAttribute('aria-disabled')).toBeNull());
    expect(harness.host.sprites.size).toBe(1);
  });

  it('says "정원이 꽃으로 가득 찼어요" and cannot be pressed when all 360 spots have flowers (AC4.2.3)', async () => {
    const flowers = SPOTS.map((s, i) => flowerAt(s.spotId, { flowerId: `flower-${i}` }));
    await renderGuestPieces({ api: createFakeFlowersApi({ flowers }) });
    expect(dock().textContent).toBe('정원이 꽃으로 가득 찼어요');
    expect(dock().getAttribute('aria-disabled')).toBe('true');
  });

  it('goes away in Memory Garden and closes an open plant sheet (W7 gardenStateChanged)', async () => {
    const harness = await renderGuestPieces();
    await chooseFirstSpot(harness);
    expect(await screen.findByTestId('plant-flower-sheet')).toBeTruthy();
    harness.push(
      serverMessage('gardenStateChanged', {
        mode: 'memory',
        photoUploadsOpen: false,
        modeChangedAt: '2027-02-28T00:00:00.000Z',
        undoableUntil: null,
      }),
    );
    harness.rerender({ ...GARDEN_STATE, mode: 'memory' });
    await waitFor(() => expect(screen.queryByTestId('plant-flower-sheet')).toBeNull());
    expect(screen.queryByTestId('dock-button')).toBeNull();
  });
});

describe('choosing a spot and planting (G9)', () => {
  it('opens the closest offered empty spot without using the canvas', async () => {
    const harness = await renderGuestPieces();
    await userEvent.click(dock());
    const nearest = harness.store.offeredSpots()[0];
    expect(nearest).toBeDefined();
    await userEvent.click(screen.getByTestId('flower-recommended-spot'));
    expect(harness.slots.openedSheet).toEqual({ id: 'flower-plant', params: { spotId: nearest?.spotId } });
  });

  it('marks only nearby empty spots, keeps the camera on the guest, and opens a marked spot', async () => {
    const taken = flowerAt(spot(0).spotId, { flowerId: 'flower-other' });
    const harness = await renderGuestPieces({ api: createFakeFlowersApi({ flowers: [taken] }) });
    await userEvent.click(dock());
    expect(screen.getByTestId('flower-choose-banner').textContent).toContain(
      '꽃 심을 자리를 골라 주세요',
    );
    const ringed = [...harness.host.marks.entries()].filter(([key]) =>
      key.startsWith('spot-ring:'),
    );
    expect(ringed.length).toBeGreaterThan(0);
    expect(ringed.length).toBeLessThanOrEqual(24);
    for (const [, mark] of ringed) {
      expect(
        Math.hypot(mark.tile.x - harness.host.guestTile.x, mark.tile.y - harness.host.guestTile.y),
      ).toBeLessThanOrEqual(3);
    }
    expect(harness.host.marks.has(`spot-ring:${spot(0).spotId}`)).toBe(false); // taken
    expect(harness.host.marks.get(`spot-plus:${spot(1).spotId}`)?.kind).toBe('plus');
    expect(harness.host.focused).toEqual([harness.host.guestTile]);
    // A spot that is not offered goes on to U1's walking.
    expect(harness.tap(spot(30).tile.x, spot(30).tile.y)).toEqual({ handled: false, walk: true });
    expect(screen.queryByTestId('flower-choose-banner')).toBeNull();
    await userEvent.click(dock());
    expect(harness.tap(spot(1).tile.x, spot(1).tile.y)).toEqual({ handled: true, walk: false });
    expect(harness.slots.openedSheet).toEqual({
      id: 'flower-plant',
      params: { spotId: spot(1).spotId },
    });
    expect(await screen.findByTestId('plant-flower-sheet')).toBeTruthy();
    expect(screen.getByTestId('message-field-count').textContent).toBe('0 / 60');
  });

  it('uses the current avatar tile each time and offers nothing when nearby spots are occupied', async () => {
    const harness = await renderGuestPieces();
    harness.host.guestTile = spot(250).tile;
    await userEvent.click(dock());
    expect(harness.host.marks.has(`spot-ring:${spot(250).spotId}`)).toBe(true);
    expect(harness.host.marks.has(`spot-ring:${spot(0).spotId}`)).toBe(false);
    await userEvent.click(screen.getByTestId('flower-choose-cancel'));
    const origin = spot(250).tile;
    const nearby = SPOTS.filter((s) => Math.hypot(s.tile.x - origin.x, s.tile.y - origin.y) <= 3);
    harness.api.list = () =>
      ok({
        flowers: nearby.map((s, i) => flowerAt(s.spotId, { flowerId: `nearby-${i}` })),
        myFlowerId: null,
        writable: true,
      });
    await harness.catchUp();
    await userEvent.click(dock());
    expect(screen.getByTestId('flower-notice').textContent).toContain('주변에 빈자리가 없어요');
    expect(screen.queryByTestId('flower-choose-banner')).toBeNull();
  });

  it('cancelling the choice removes the marks', async () => {
    const harness = await renderGuestPieces();
    await userEvent.click(dock());
    await userEvent.click(screen.getByTestId('flower-choose-cancel'));
    expect(screen.queryByTestId('flower-choose-banner')).toBeNull();
    expect([...harness.host.marks.keys()].filter((k) => k.startsWith('spot-'))).toEqual([]);
  });

  it('always shows the count and lets no 61st character in (AC4.3.2, BR3.1)', async () => {
    const harness = await renderGuestPieces();
    await chooseFirstSpot(harness);
    const field = (await screen.findByTestId('message-field-input')) as HTMLTextAreaElement;
    await userEvent.click(field);
    await userEvent.paste('가'.repeat(59) + '👨‍👩‍👧');
    expect(screen.getByTestId('message-field-count').textContent).toBe('60 / 60');
    expect(screen.queryByTestId('message-field-error')).toBeNull();
    await userEvent.type(field, '나');
    expect(field.value).toBe('가'.repeat(59) + '👨‍👩‍👧');
    expect(screen.getByTestId('message-field-count').textContent).toBe('60 / 60');
    expect(screen.getByTestId('message-field-error').textContent).toBe('60자까지 적을 수 있어요');
  });

  it('says "심는 중" while sending, then shows my flower, "꽃을 심었어요" and "내 꽃 보기"', async () => {
    const api = createFakeFlowersApi();
    const pending = deferred<Result<PlantAnswer>>();
    api.plant = () => pending.promise;
    const harness = await renderGuestPieces({ api });
    const chosen = await chooseFirstSpot(harness);
    await userEvent.type(await screen.findByTestId('message-field-input'), '축하해요');
    await userEvent.click(screen.getByTestId('plant-flower-submit'));
    const submit = screen.getByTestId('plant-flower-submit');
    expect(submit.textContent).toBe('심는 중');
    expect(submit.getAttribute('aria-disabled')).toBe('true');
    await userEvent.click(submit); // a second press sends nothing
    expect(api.calls.filter((c) => c.name === 'plant')).toEqual([
      { name: 'plant', input: { spotId: chosen.spotId, message: '축하해요' } },
    ]);
    const flower = flowerAt(chosen.spotId, {
      flowerId: 'flower-mine',
      message: { messageId: 'm-1', text: '축하해요' },
    });
    pending.resolve(ok({ flower, alreadyPlanted: false }));
    await waitFor(() => expect(screen.queryByTestId('plant-flower-sheet')).toBeNull());
    expect(screen.getByTestId('flower-notice').textContent).toBe('꽃을 심었어요');
    expect(dock().textContent).toBe('내 꽃 보기');
    expect(harness.host.sprites.get('flower:flower-mine')).toMatchObject({ asset: 'INT-001' });
    expect(harness.host.labels.get('mine:label')?.text).toBe('내 꽃');
  });

  it('on SPOT_TAKEN closes the sheet, goes back to the marks with the notice, and keeps the message (AC4.2.2)', async () => {
    const api: FakeFlowersApi = createFakeFlowersApi();
    api.plant = () => fail('SPOT_TAKEN');
    const harness = await renderGuestPieces({ api });
    await chooseFirstSpot(harness);
    await userEvent.type(await screen.findByTestId('message-field-input'), '남길 말');
    await userEvent.click(screen.getByTestId('plant-flower-submit'));
    await waitFor(() => expect(screen.queryByTestId('plant-flower-sheet')).toBeNull());
    expect(screen.getByTestId('flower-choose-banner')).toBeTruthy();
    expect(screen.getByTestId('flower-notice').textContent).toBe(
      '다른 분이 먼저 심었어요. 다른 자리를 골라 주세요',
    );
    harness.tap(spot(2).tile.x, spot(2).tile.y);
    const field = (await screen.findByTestId('message-field-input')) as HTMLTextAreaElement;
    expect(field.value).toBe('남길 말');
  });

  it('keeps the sheet, the spot and the text open with the words under the field on a message error', async () => {
    const api = createFakeFlowersApi();
    api.plant = () => fail('TOO_MANY_WRITES', true);
    const harness = await renderGuestPieces({ api });
    await chooseFirstSpot(harness);
    await userEvent.type(await screen.findByTestId('message-field-input'), '여러 번');
    await userEvent.click(screen.getByTestId('plant-flower-submit'));
    expect((await screen.findByTestId('message-field-error')).textContent).toBe(
      '잠시 뒤 다시 해 주세요',
    );
    expect(screen.getByTestId('plant-flower-sheet')).toBeTruthy();
    expect((screen.getByTestId('message-field-input') as HTMLTextAreaElement).value).toBe(
      '여러 번',
    );
    expect(screen.getByTestId('plant-flower-submit').textContent).toBe('심기');
  });

  it('opens my flower card without a notice when the answer is alreadyPlanted (AC4.1.3)', async () => {
    const api = createFakeFlowersApi();
    const earlier = flowerAt(spot(5).spotId, { flowerId: 'flower-earlier' });
    api.plant = () => ok({ flower: earlier, alreadyPlanted: true });
    const harness = await renderGuestPieces({ api });
    await chooseFirstSpot(harness);
    await userEvent.click(await screen.findByTestId('plant-flower-submit'));
    await waitFor(() =>
      expect(harness.slots.openedSheet).toEqual({
        id: 'flower-card',
        params: { flowerId: 'flower-earlier' },
      }),
    );
    expect(await screen.findByTestId('flower-card')).toBeTruthy();
    expect(screen.queryByTestId('flower-notice')).toBeNull();
    expect(harness.host.focused.at(-1)).toEqual(spot(5).tile);
  });

  it('treats a flowerPlanted on the spot of my open sheet like SPOT_TAKEN (W7)', async () => {
    const harness = await renderGuestPieces();
    const chosen = await chooseFirstSpot(harness);
    expect(await screen.findByTestId('plant-flower-sheet')).toBeTruthy();
    harness.push(
      serverMessage('flowerPlanted', {
        flowerId: 'flower-other',
        spotId: chosen.spotId,
        tileX: chosen.tile.x,
        tileY: chosen.tile.y,
        guestId: 'guest-other',
        nickname: '준호',
        message: null,
      }),
    );
    await waitFor(() => expect(screen.queryByTestId('plant-flower-sheet')).toBeNull());
    expect(screen.getByTestId('flower-choose-banner')).toBeTruthy();
    expect(harness.host.sprites.has('flower:flower-other')).toBe(true);
    expect(harness.host.marks.has(`spot-ring:${chosen.spotId}`)).toBe(false);
  });
});

describe('flower choice', () => {
  it('offers three existing styles before the new asset is approved', async () => {
    const harness = await renderGuestPieces();
    await chooseFirstSpot(harness);
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('radio', { name: '분홍 튤립' })).toBeTruthy();
  });
  it('offers eighteen approved styles and sends the selected choice', async () => {
    const harness = await renderGuestPieces({
      approved: { 'INT-001': '/flowers.png', 'INT-007': '/flower-selection.png' },
    });
    const first = await chooseFirstSpot(harness);
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    await userEvent.click(screen.getByRole('button', { name: '다른 꽃 보기 (18종)' }));
    expect(screen.getAllByRole('radio')).toHaveLength(18);
    await userEvent.click(screen.getByRole('radio', { name: '분홍 수국' }));
    await userEvent.click(screen.getByTestId('plant-flower-submit'));
    await waitFor(() =>
      expect(harness.api.calls).toContainEqual({
        name: 'plant',
        input: { spotId: first.spotId, flowerStyle: 'hydrangea-pink' },
      }),
    );
    await waitFor(() =>
      expect(harness.host.sprites.get('flower:flower-mine')).toMatchObject({
        asset: 'INT-007',
        frame: 17,
      }),
    );
  });
});
