// FlowerLayer and the catch-up rule: flowers drawn with the kind of their spot (BR1.2),
// the off-screen list read by screen readers (G4, BR3.5), realtime changes (W7), and a
// catch-up that replaces the list whole so a deleted guest's flower goes away (BR5.1, [Q2] B).
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { computeFlowerSpots, FLOWER_FRAME } from '../../domain/flower-spots';
import { createFakeFlowersApi, fail, flowerAt, ok } from './fake-api';
import { renderGuestPieces, serverMessage } from './guest-harness';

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

const items = () =>
  within(screen.getByTestId('planted-flower-list'))
    .queryAllByTestId('planted-flower-item')
    .map((li) => li.textContent);

describe('FlowerLayer (G4)', () => {
  it('draws each flower with the INT-001 frame of its spot kind, and my flower with the ring and "내 꽃"', async () => {
    const flowers = [0, 1, 2].map((i) =>
      flowerAt(spot(i).spotId, { flowerId: `f-${i}`, nickname: `하객${i}` }),
    );
    const harness = await renderGuestPieces({
      api: createFakeFlowersApi({ flowers, myFlowerId: 'f-1' }),
    });
    for (const i of [0, 1, 2]) {
      expect(harness.host.sprites.get(`flower:f-${i}`)).toEqual({
        tile: spot(i).tile,
        asset: 'INT-001',
        frame: FLOWER_FRAME[spot(i).kind],
      });
    }
    expect(harness.host.marks.get('mine:ring')).toEqual({ tile: spot(1).tile, kind: 'ring' });
    expect(harness.host.labels.get('mine:label')).toEqual({ tile: spot(1).tile, text: '내 꽃' });
  });

  it('lists every flower off screen as "{이름}의 꽃, {메시지 또는 메시지 없음}", mine first marked', async () => {
    const flowers = [
      flowerAt(spot(0).spotId, {
        flowerId: 'f-0',
        nickname: '민지',
        message: { messageId: 'm', text: '<i>안녕</i>' },
      }),
      flowerAt(spot(1).spotId, { flowerId: 'f-1', nickname: '준호' }),
    ];
    await renderGuestPieces({ api: createFakeFlowersApi({ flowers, myFlowerId: 'f-1' }) });
    expect(items()).toEqual(['민지의 꽃, <i>안녕</i>', '내 꽃, 준호의 꽃, 메시지 없음']);
    expect(screen.getByTestId('planted-flower-list').querySelector('i')).toBeNull();
  });

  it('applies realtime flowerPlanted, messageUpdated and messageHidden to the drawing and the list (W7)', async () => {
    const harness = await renderGuestPieces();
    harness.push(
      serverMessage('flowerPlanted', {
        flowerId: 'f-new',
        spotId: spot(4).spotId,
        tileX: spot(4).tile.x,
        tileY: spot(4).tile.y,
        guestId: 'guest-other',
        nickname: '서연',
        message: { messageId: 'm-new', text: '처음 말' },
      }),
    );
    expect(harness.host.sprites.get('flower:f-new')?.tile).toEqual(spot(4).tile);
    expect(items()).toEqual(['서연의 꽃, 처음 말']);
    harness.push(
      serverMessage('messageUpdated', { messageId: 'm-new', flowerId: 'f-new', text: '고친 말' }),
    );
    expect(items()).toEqual(['서연의 꽃, 고친 말']);
    harness.push(serverMessage('messageHidden', { messageId: 'm-new', flowerId: 'f-new' }));
    expect(items()).toEqual(['서연의 꽃, 메시지 없음']);
  });

  it("replaces the flowers whole on catch-up: a deleted guest's flower and its open card go away (AC8.2.1)", async () => {
    const api = createFakeFlowersApi({
      flowers: [
        flowerAt(spot(0).spotId, { flowerId: 'f-deleted', nickname: '지운 하객' }),
        flowerAt(spot(1).spotId, { flowerId: 'f-kept', nickname: '남은 하객' }),
      ],
    });
    const harness = await renderGuestPieces({ api });
    harness.tap(spot(0).tile.x, spot(0).tile.y);
    expect(await screen.findByTestId('flower-card')).toBeTruthy();
    api.list = () =>
      ok({
        flowers: [flowerAt(spot(1).spotId, { flowerId: 'f-kept', nickname: '남은 하객' })],
        myFlowerId: null,
        writable: true,
      });
    await harness.catchUp();
    expect(harness.host.sprites.has('flower:f-deleted')).toBe(false);
    expect(harness.host.sprites.has('flower:f-kept')).toBe(true);
    expect(items()).toEqual(['남은 하객의 꽃, 메시지 없음']);
    await waitFor(() => expect(screen.queryByTestId('flower-card')).toBeNull());
  });

  it('shows the garden without flowers when the read fails, and reads again on the next catch-up (W1 6)', async () => {
    const api = createFakeFlowersApi();
    api.list = () => fail('INTERNAL', true);
    const harness = await renderGuestPieces({ api });
    expect(harness.host.sprites.size).toBe(0);
    expect(harness.store.getState().loadState).toBe('failed');
    api.list = () =>
      ok({
        flowers: [flowerAt(spot(2).spotId, { flowerId: 'f-2' })],
        myFlowerId: null,
        writable: true,
      });
    await harness.catchUp();
    expect(harness.host.sprites.has('flower:f-2')).toBe(true);
    expect(api.calls.filter((c) => c.name === 'list')).toHaveLength(2);
  });

  it('draws nothing and registers nothing when INT-001 is not approved (BR7.1)', async () => {
    const { createFakeSlots, APPROVED_ASSETS } = await import('./fake-slots');
    const { registerU4GuestPieces } = await import('../../client/register-guest-pieces');
    const { 'INT-001': _flower, ...withoutFlower } = APPROVED_ASSETS;
    const slots = createFakeSlots({ approved: withoutFlower });
    expect(registerU4GuestPieces(slots, { api: createFakeFlowersApi().api })).toEqual({
      ok: true,
      value: null,
    });
    expect(slots.sheets).toEqual([]);
    expect(slots.subscriptions).toEqual([]);
  });
});
