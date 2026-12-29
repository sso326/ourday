import { useState } from 'react';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { roomPortal, MEMORY_GALLERY_POINT, MEMORY_LETTERS_POINT, GARDEN_FOUNTAIN_POINT, MEMORY_PHOTO_POINT } from '@contracts/garden-rooms';
import { GARDEN_MAP } from '@contracts/garden-map';
import { GardenScreen } from '../../client/garden/GardenScreen';
import type { GardenViewport, GardenViewportFactory } from '../../client/garden/viewport';
import type { SocketLike } from '../../client/realtime/garden-connection';
import { createSlotRegistry } from '../../client/shell/slots';
import { readVisitStamps } from '../../client/garden/memory-stamps';
import { bootWith, MINJI, OPEN_AVATARS, GARDEN_STATE } from './fixtures';

afterEach(cleanup);

class FakeSocket implements SocketLike {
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

function fakeViewport() {
  const calls: string[] = [];
  const view: GardenViewport = {
    showGuests: (guests) => calls.push(`show:${guests.map((g) => g.nickname).join(',')}`),
    addGuest: (g) => calls.push(`add:${g.nickname}`),
    moveGuest: (id, p) => calls.push(`move:${id}:${p.x},${p.y}`),
    removeGuest: (id) => calls.push(`remove:${id}`),
    resetSelf: () => calls.push('reset'),
    updateAvatar: (id, avatar) => calls.push(`avatar:${id}:${avatar.parts.skinTone}`),
    wish: () => options?.onWish?.(),
    walkTo: (p) => calls.push(`walk:${p.x},${p.y}`),
    destroy: () => calls.push('destroy'),
  };
  let options: Parameters<GardenViewportFactory>[1] | undefined;
  const factory: GardenViewportFactory = async (_el, o) => {
    options = o;
    return view;
  };
  return { calls, factory, tap: () => options?.onFirstTap(), move: (p: { x: number; y: number }) => options?.onMove(p), arrival: () => options?.initialPosition, anchor: (a: {x:number;y:number;width:number} | null) => options?.onAvatarAnchor?.(a) };
}

const AT = '2027-01-05T03:00:00.000Z';
const JUNHO = {
  guestId: 'guest-junho',
  nickname: '준호',
  avatar: MINJI.avatar,
  position: { x: 560, y: 528 },
};
const ready = (seq: number, guests: unknown[] = []) => ({
  type: 'sessionReady',
  seq,
  sentAt: '2027-01-05T03:00:00.000Z',
  payload: {
    self: { role: 'guest', guestId: MINJI.guestId },
    snapshot: { count: guests.length, guests },
    gardenState: null,
  },
});
const closed = (reason: string) => ({
  type: 'sessionClosed',
  seq: 0,
  sentAt: '2027-01-05T03:00:00.000Z',
  payload: { reason },
});

function setup(firstVisit = true, photo = false) {
  const sockets: FakeSocket[] = [];
  const urls: string[] = [];
  const reload = vi.fn();
  const slots = createSlotRegistry();
  const viewport = fakeViewport();
  function Harness() {
    const [gardenState, setGardenState] = useState(GARDEN_STATE);
    return <GardenScreen
      boot={bootWith({ guest: MINJI, ...(photo ? {
        assets: ['GAR-017', 'GAR-015', 'CHR-008', 'CHR-009'].map(id => ({ id, path: `assets/${id}.png` })),
        avatars: { ...OPEN_AVATARS, approvedAssetIds: [...OPEN_AVATARS.approvedAssetIds, 'GAR-017', 'GAR-015', 'CHR-008', 'CHR-009'] },
      } : {}) })}
      self={MINJI}
      firstVisit={firstVisit}
      adjustedSlots={[]}
      slots={slots}
      onGardenState={update => setGardenState(current => update(current) ?? current)}
      gardenState={gardenState}
      viewportFactory={viewport.factory}
      connectionOptions={{
        createSocket: (url) => {
          urls.push(url);
          const s = new FakeSocket();
          sockets.push(s);
          return s;
        },
        setInterval: () => 1,
        clearInterval: () => undefined,
      }}
      reload={reload}
    />;
  }
  render(<Harness />);
  return {
    sockets,
    urls,
    reload,
    slots,
    viewport,
    socket: () => sockets[sockets.length - 1] as FakeSocket,
  };
}

describe('GardenScreen (G4)', () => {
  it('anchors the reaction control to my name and sends a greeting without a dock button', async () => {
    const { socket, viewport } = setup();
    await waitFor(() => expect(socket()).toBeDefined());
    act(() => { socket().open(); socket().receive(ready(1)); });
    expect(screen.queryByRole('button', { name: '말풍선' })).toBeNull();
    act(() => viewport.anchor({x:195,y:380,width:102}));
    const trigger = await screen.findByRole('button', { name: '말풍선' });
    expect(trigger.style.left).toBe('195px');
    expect(trigger.style.top).toBe('380px');
    await waitFor(() => expect((trigger as HTMLButtonElement).disabled).toBe(false));
    await userEvent.click(trigger);
    await userEvent.click(screen.getByRole('button', { name: '결혼 축하해요!' }));
    expect(socket().sent.map(message => JSON.parse(message))).toContainEqual({
      type: 'presenceSpeak', payload: { text: '결혼 축하해요!' },
    });
    act(() => viewport.anchor(null));
    expect(screen.queryByRole('button', { name: '말풍선' })).toBeNull();
  });

  it('travels through the arch to the second map and back with one guest session', async () => {
    const { socket, urls, slots, viewport } = setup();
    slots.registerSheet({ id: 'photos', title: '사진', component: () => null });
    slots.registerSheet({ id: 'flower-browse', title: '꽃과 축하 메시지', component: () => null });
    await waitFor(() => expect(socket()).toBeDefined());
    act(() => { socket().open(); socket().receive(ready(1)); });
    expect(viewport.arrival()).toEqual(GARDEN_MAP.entryPosition);
    expect(screen.queryByRole('button', { name: '소원 분수' })).toBeNull();
    const fountain = await screen.findByRole('button', { name: '지도에서 소원 분수 이동' });
    await waitFor(() => expect((fountain as HTMLButtonElement).disabled).toBe(false));
    await userEvent.click(fountain);
    expect(viewport.calls).toContain(`walk:${GARDEN_FOUNTAIN_POINT.x},${GARDEN_FOUNTAIN_POINT.y}`);
    act(() => viewport.move({ x: GARDEN_FOUNTAIN_POINT.x - 64, y: GARDEN_FOUNTAIN_POINT.y }));
    expect(screen.queryByText('두 사람의 행복을 응원해요 ♡')).toBeNull();
    act(() => viewport.move({ x: GARDEN_FOUNTAIN_POINT.x - 32, y: GARDEN_FOUNTAIN_POINT.y }));
    expect(screen.getByText('두 사람의 행복을 응원해요 ♡')).toBeTruthy();
    expect(readVisitStamps(MINJI.guestId).has('fountain')).toBe(true);

    expect(screen.queryByRole('button', { name: /직접 이동하기/ })).toBeNull();
    const go = await screen.findByRole('button', { name: '추억 산책로 입장' });
    await waitFor(() => expect((go as HTMLButtonElement).disabled).toBe(false));
    await userEvent.click(go);
    expect(viewport.calls).toContain(`walk:${roomPortal('garden').x},${roomPortal('garden').y}`);
    expect(urls.at(-1)).toMatch(/\/ws\/garden$/);
    act(() => viewport.move(roomPortal('garden')));
    await waitFor(() => expect(urls.at(-1)).toMatch(/\/ws\/garden\/memory-walk$/));
    expect(slots.getSnapshot().room).toBe('memory-walk');
    act(() => { socket().open(); socket().receive(ready(2)); });
    const album = await screen.findByRole('button', { name: '추억 앨범' });
    await waitFor(() => expect((album as HTMLButtonElement).disabled).toBe(false));
    await userEvent.click(album);
    act(() => viewport.move(MEMORY_GALLERY_POINT));
    expect(slots.getSnapshot().openSheet).toMatchObject({ id: 'photos', params: { albumView: true } });
    expect(readVisitStamps(MINJI.guestId).has('album')).toBe(true);
    slots.closeSheet();
    await userEvent.click(await screen.findByRole('button', { name: '축하 우체통' }));
    act(() => viewport.move(MEMORY_LETTERS_POINT));
    expect(slots.getSnapshot().openSheet).toMatchObject({ id: 'flower-browse', params: { messagesOnly: true } });
    slots.closeSheet();
    expect(screen.queryByRole('button', { name: '지도에서 소원 분수 이동' })).toBeNull();
    act(() => viewport.move(roomPortal('memory-walk')));
    const back = await screen.findByRole('button', { name: '웨딩정원으로 돌아가기' });
    await waitFor(() => expect((back as HTMLButtonElement).disabled).toBe(false));
    await userEvent.click(back);
    await waitFor(() => expect(urls.at(-1)).toMatch(/\/ws\/garden\/from-memory-walk$/));
    expect(slots.getSnapshot().room).toBe('garden');
    expect(viewport.arrival()).toEqual(roomPortal('garden'));
  });

  it('announces Festival in the memory walk and returns via the existing portal', async () => {
    const { socket, slots, viewport, urls } = setup(false);
    await waitFor(() => expect(socket()).toBeDefined());
    act(() => { socket().open(); socket().receive(ready(1)); });
    const go = await screen.findByRole('button', { name: '추억 산책로 입장' });
    await waitFor(() => expect((go as HTMLButtonElement).disabled).toBe(false));
    await userEvent.click(go);
    act(() => viewport.move(roomPortal('garden')));
    await waitFor(() => expect(slots.getSnapshot().room).toBe('memory-walk'));
    act(() => { socket().open(); socket().receive(ready(2)); });
    act(() => viewport.move(MEMORY_GALLERY_POINT));
    const mode = (mode: 'normal' | 'festival', seq: number) => ({
      type: 'gardenStateChanged', seq, sentAt: AT, payload: {
        mode, modeChangedAt: AT, undoableUntil: null, photoUploadsOpen: false,
      },
    });
    act(() => socket().receive(mode('festival', 3)));
    const join = await screen.findByRole('button', { name: '축제에 함께하기' });
    await waitFor(() => expect((join as HTMLButtonElement).disabled).toBe(false));
    act(() => socket().receive(mode('normal', 4)));
    expect(screen.queryByRole('button', { name: '축제에 함께하기' })).toBeNull();
    act(() => socket().receive(mode('festival', 5)));
    await userEvent.click(await screen.findByRole('button', { name: '축제에 함께하기' }));
    expect(viewport.calls).toContain(`walk:${roomPortal('memory-walk').x},${roomPortal('memory-walk').y}`);
    expect(slots.getSnapshot().room).toBe('memory-walk');
    act(() => viewport.move(roomPortal('memory-walk')));
    await waitFor(() => expect(urls.at(-1)).toMatch(/\/ws\/garden\/from-memory-walk$/));
    expect(screen.queryByRole('button', { name: '축제에 함께하기' })).toBeNull();
  });

  it('leaves the couple visible on arrival and opens a local souvenir only after an explicit camera action', async () => {
    const { socket, slots, viewport } = setup(false, true);
    await waitFor(() => expect(socket()).toBeDefined());
    act(() => { socket().open(); socket().receive(ready(1)); });
    expect(screen.queryByRole('button', { name: '포토존' })).toBeNull();
    const go = await screen.findByRole('button', { name: '추억 산책로 입장' });
    await waitFor(() => expect((go as HTMLButtonElement).disabled).toBe(false));
    await userEvent.click(go);
    act(() => viewport.move(roomPortal('garden')));
    await waitFor(() => expect(slots.getSnapshot().room).toBe('memory-walk'));
    act(() => { socket().open(); socket().receive(ready(2)); });
    const photo = await screen.findByRole('button', { name: '포토존' });
    await waitFor(() => expect((photo as HTMLButtonElement).disabled).toBe(false));
    await userEvent.click(photo);
    expect(viewport.calls).toContain(`walk:${MEMORY_PHOTO_POINT.x},${MEMORY_PHOTO_POINT.y}`);
    expect(screen.queryByRole('button', { name: '기념사진 찍기' })).toBeNull();
    act(() => viewport.move(MEMORY_PHOTO_POINT));
    const take = await screen.findByRole('button', { name: '기념사진 찍기' });
    expect(screen.queryByTestId('souvenir-sheet')).toBeNull();
    await userEvent.click(take);
    expect(await screen.findByTestId('souvenir-sheet')).toBeTruthy();
    expect(slots.getSnapshot().openSheet).toBeNull();
    await userEvent.click(screen.getByTestId('souvenir-sheet-close'));
    expect(screen.queryByTestId('souvenir-sheet')).toBeNull();
    expect(screen.getByRole('button', { name: '기념사진 찍기' })).toBeTruthy();
    act(() => viewport.move(roomPortal('memory-walk')));
    expect(screen.queryByRole('button', { name: '기념사진 찍기' })).toBeNull();
  });

  it('redraws others from sessionReady (without me) and drops older moves (BR5.8)', async () => {
    const { socket, viewport } = setup();
    await waitFor(() => expect(socket()).toBeDefined());
    act(() => {
      socket().open();
      socket().receive(
        ready(5, [{ ...JUNHO }, { ...JUNHO, guestId: MINJI.guestId, nickname: '민지' }]),
      );
    });
    await waitFor(() => expect(viewport.calls).toContain('show:준호'));

    act(() => {
      socket().receive({
        type: 'presenceMoved',
        seq: 7,
        sentAt: AT,
        payload: { guestId: JUNHO.guestId, position: { x: 600, y: 528 } },
      });
      socket().receive({
        type: 'presenceMoved',
        seq: 6,
        sentAt: AT,
        payload: { guestId: JUNHO.guestId, position: { x: 1, y: 1 } },
      });
    });
    const avatar = { ...MINJI.avatar, parts: { ...MINJI.avatar.parts, skinTone: 'skin-4' } };
    act(() => socket().receive({ type: 'presenceAvatarChanged', seq: 8, sentAt: AT, payload: { guestId: MINJI.guestId, avatar } }));
    expect(viewport.calls).toContain(`avatar:${MINJI.guestId}:skin-4`);
    expect(viewport.calls).toContain('move:guest-junho:600,528');
    expect(viewport.calls).not.toContain('move:guest-junho:1,1');
  });

  it('BR5.3 OPENED_ELSEWHERE shows the notice and "여기서 다시 열기" reconnects from the arch', async () => {
    const user = userEvent.setup();
    const { socket, sockets, viewport } = setup();
    await waitFor(() => expect(socket()).toBeDefined());
    act(() => {
      socket().open();
      socket().receive(ready(1));
    });
    act(() => {
      socket().receive(closed('OPENED_ELSEWHERE'));
      socket().drop();
    });

    const notice = await screen.findByTestId('opened-elsewhere');
    expect(notice.textContent).toContain('다른 창에서 정원을 열었어요');
    expect(sockets).toHaveLength(1);

    await user.click(screen.getByTestId('reopen-here'));
    await waitFor(() => expect(sockets).toHaveLength(2));
    expect(screen.queryByTestId('opened-elsewhere')).toBeNull();
    await waitFor(() => expect(viewport.calls).toContain('reset'));
  });

  it.each(['NOT_AUTHORIZED', 'CREDENTIAL_REVOKED'])('%s reopens /garden', async (reason) => {
    const { socket, reload } = setup();
    await waitFor(() => expect(socket()).toBeDefined());
    act(() => {
      socket().open();
      socket().receive(closed(reason));
      socket().drop();
    });
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
  });

  it('offers a real walk back after reconnecting at the entrance', async () => {
    const { socket, viewport } = setup();
    await waitFor(() => expect(socket()).toBeDefined());
    act(() => { socket().open(); socket().receive(ready(1)); });
    const previous = { x: 560, y: 464 };
    act(() => viewport.move(previous));
    act(() => socket().receive(ready(2)));
    await userEvent.click(await screen.findByRole('button', { name: '이전 위치로 이동' }));
    expect(viewport.calls).toContain('walk:560,464');
    expect(screen.queryByRole('button', { name: '이전 위치로 이동' })).toBeNull();
  });

  it('a plain drop sets the status chip, not a reload', async () => {
    const { socket, reload, slots } = setup();
    await waitFor(() => expect(socket()).toBeDefined());
    act(() => {
      socket().open();
      socket().drop();
    });
    await waitFor(() => expect(slots.getSnapshot().statusChip).toBe('disconnected'));
    expect(reload).not.toHaveBeenCalled();
  });

  it('BR7.3 shows "눌러서 움직여요" on the first visit until the first tap', async () => {
    const { viewport } = setup(true);
    expect(screen.getByTestId('tap-hint').textContent).toBe('눌러서 움직여요');
    await waitFor(() => expect(viewport.calls.length).toBeGreaterThanOrEqual(0));
    await act(async () => viewport.tap());
    expect(screen.queryByTestId('tap-hint')).toBeNull();
  });

  it('a returning guest gets no hint', () => {
    setup(false);
    expect(screen.queryByTestId('tap-hint')).toBeNull();
  });
});
