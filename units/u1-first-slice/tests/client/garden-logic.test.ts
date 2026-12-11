import { describe, expect, it, vi } from 'vitest';
import {
  canCompose,
  composeAvatar,
  SHEET_HEIGHT,
  SHEET_WIDTH,
  type CanvasLike,
} from '../../client/avatar/compose';
import { createMoveSender } from '../../client/garden/move-sender';
import { RemoteGuests } from '../../client/garden/remote-guests';
import { fenceFrame, pathFrame, PATH_FRAMES, shadowGround } from '../../client/garden/map-tiles';
import {
  connectGarden,
  gardenSocketUrl,
  parseServerFrame,
  type SocketLike,
} from '../../client/realtime/garden-connection';
import { GARDEN_MAP } from '../../domain/garden-map';
import { MINJI, OPEN_AVATARS } from './fixtures';

describe('move sender (W3-2)', () => {
  it('never sends more than 10 times in any one-second window while walking every frame', () => {
    const sent: number[] = [];
    let now = 0;
    const sender = createMoveSender(() => sent.push(now));
    for (let frame = 0; frame < 180; frame += 1) {
      now = frame * (1000 / 60);
      sender.update({ x: 100 + frame, y: 100 }, now);
    }
    for (const start of sent)
      expect(sent.filter((t) => t >= start && t < start + 1000).length).toBeLessThanOrEqual(10);
    expect(sent.length).toBeGreaterThanOrEqual(25);
  });

  it('sends nothing while standing still and rounds to whole pixels', () => {
    const send = vi.fn();
    const sender = createMoveSender(send);
    expect(sender.update({ x: 10.4, y: 20.6 }, 0)).toBe(true);
    expect(sender.update({ x: 10.2, y: 20.9 }, 500)).toBe(false);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({ x: 10, y: 21 });
  });

  it('still sends the stop position once the gap allows it', () => {
    const send = vi.fn();
    const sender = createMoveSender(send);
    sender.update({ x: 1, y: 1 }, 0);
    expect(sender.update({ x: 2, y: 1 }, 50)).toBe(false);
    expect(sender.update({ x: 2, y: 1 }, 120)).toBe(true);
    expect(send).toHaveBeenLastCalledWith({ x: 2, y: 1 });
  });
});

describe('remote guests (BR5.8)', () => {
  const junho = { guestId: 'g2', nickname: '준호', avatar: MINJI.avatar, position: { x: 1, y: 1 } };

  it('keeps me out, applies newer moves and drops older or equal ones', () => {
    const remote = new RemoteGuests(MINJI.guestId);
    remote.reset({ count: 2, guests: [junho, { ...junho, guestId: MINJI.guestId }] }, 3);
    expect(remote.list().map((g) => g.guestId)).toEqual(['g2']);
    expect(remote.moved('g2', { x: 5, y: 5 }, 3).type).toBe('none');
    expect(remote.moved('g2', { x: 5, y: 5 }, 4).type).toBe('moved');
    expect(remote.moved('g2', { x: 9, y: 9 }, 2).type).toBe('none');
    expect(remote.list()[0]?.position).toEqual({ x: 5, y: 5 });
  });

  it('ignores moves for unknown guests and my own join', () => {
    const remote = new RemoteGuests(MINJI.guestId);
    expect(remote.moved('nobody', { x: 1, y: 1 }, 9).type).toBe('none');
    expect(remote.joined({ ...junho, guestId: MINJI.guestId }, 1).type).toBe('none');
    expect(remote.left('nobody').type).toBe('none');
  });
});

describe('garden connection', () => {
  class Socket implements SocketLike {
    readyState = 0;
    sent: string[] = [];
    onopen: ((e: unknown) => void) | null = null;
    onmessage: ((e: { data: unknown }) => void) | null = null;
    onclose: ((e: unknown) => void) | null = null;
    onerror: ((e: unknown) => void) | null = null;
    send(d: string) {
      this.sent.push(d);
    }
    close() {
      this.readyState = 3;
    }
  }

  it('uses wss on https and keeps credentials out of the URL', () => {
    expect(gardenSocketUrl({ protocol: 'https:', host: 'ourday.example' })).toBe(
      'wss://ourday.example/ws/garden',
    );
    expect(gardenSocketUrl({ protocol: 'http:', host: '127.0.0.1:5173' })).toBe(
      'ws://127.0.0.1:5173/ws/garden',
    );
  });

  it('rejects frames that do not match the contract', () => {
    expect(parseServerFrame('not json')).toBeNull();
    expect(parseServerFrame(JSON.stringify({ type: 'presenceMoved', seq: 1 }))).toBeNull();
    expect(parseServerFrame(new ArrayBuffer(2))).toBeNull();
    const snapshot = { count: 0, guests: [] };
    const frame = {
      type: 'sessionReady',
      seq: 2,
      sentAt: '2027-01-05T03:00:00.000Z',
      payload: { self: { role: 'guest', guestId: 'g' }, snapshot, gardenState: null },
    };
    expect(parseServerFrame(JSON.stringify(frame))).toEqual({
      type: 'ready',
      seq: 2,
      snapshot,
      gardenState: null,
    });
  });

  it('sends a heartbeat every 10 s once open and stops it on close', () => {
    const socket = new Socket();
    let tick: (() => void) | undefined;
    const clear = vi.fn();
    const events: string[] = [];
    connectGarden((e) => events.push(e.type), {
      url: 'ws://127.0.0.1/ws/garden',
      createSocket: () => socket,
      setInterval: (fn, ms) => {
        expect(ms).toBe(10_000);
        tick = fn;
        return 7;
      },
      clearInterval: clear,
    });
    socket.readyState = 1;
    socket.onopen?.({});
    tick?.();
    expect(socket.sent).toEqual([JSON.stringify({ type: 'heartbeat' })]);
    socket.onclose?.({});
    expect(clear).toHaveBeenCalledWith(7);
    expect(events).toEqual(['dropped']);
  });

  it('does not send moves before the socket is open', () => {
    const socket = new Socket();
    const connection = connectGarden(() => undefined, {
      url: 'ws://127.0.0.1/ws/garden',
      createSocket: () => socket,
    });
    connection.sendMove({ x: 1, y: 2 });
    expect(socket.sent).toEqual([]);
    socket.readyState = 1;
    connection.sendMove({ x: 1, y: 2 });
    expect(JSON.parse(socket.sent[0] as string)).toEqual({
      type: 'presenceMove',
      payload: { x: 1, y: 2 },
    });
  });
});

describe('avatar compose (garden-avatar.md §6)', () => {
  function fakeCanvas() {
    const drawn: unknown[] = [];
    const context = { imageSmoothingEnabled: true, drawImage: (img: unknown) => drawn.push(img) };
    const canvas: CanvasLike & { drawn: unknown[]; context: typeof context } = {
      width: 0,
      height: 0,
      drawn,
      context,
      getContext: () => context as unknown as CanvasRenderingContext2D,
    };
    return canvas;
  }

  it('draws nothing when any asset is not approved (BR3.3)', async () => {
    const createCanvas = vi.fn(fakeCanvas);
    const result = await composeAvatar(MINJI.avatar.parts, {
      approvedAssetIds: new Set(['GAR-007']),
      loadLayer: vi.fn(),
      createCanvas,
    });
    expect(result).toBeNull();
    expect(createCanvas).not.toHaveBeenCalled();
  });

  it('stacks every approved layer once into one 192 x 144 sheet without smoothing', async () => {
    const approved = new Set(OPEN_AVATARS.approvedAssetIds);
    expect(canCompose(MINJI.avatar.parts, approved)).toBe(true);
    const loaded: string[] = [];
    const canvas = await composeAvatar(MINJI.avatar.parts, {
      approvedAssetIds: approved,
      loadLayer: async (url) => {
        loaded.push(url);
        return url as unknown as CanvasImageSource;
      },
      createCanvas: fakeCanvas,
    });
    expect(canvas).not.toBeNull();
    expect([canvas?.width, canvas?.height]).toEqual([SHEET_WIDTH, SHEET_HEIGHT]);
    expect(canvas?.drawn).toEqual(loaded);
    expect(canvas?.context.imageSmoothingEnabled).toBe(false);
  });

  it('returns null when a layer fails to load', async () => {
    const result = await composeAvatar(MINJI.avatar.parts, {
      approvedAssetIds: new Set(OPEN_AVATARS.approvedAssetIds),
      loadLayer: async () => {
        throw new Error('404');
      },
      createCanvas: fakeCanvas,
    });
    expect(result).toBeNull();
  });
});

describe('map tiles', () => {
  it('picks path edges and centres from the neighbours', () => {
    // pathFrame reads only `rows`, so a small picture is enough here.
    const map = { ...GARDEN_MAP, rows: ['#####', '#===#', '#===#', '#===#', '#####'] };
    expect(pathFrame(map, 1, 1)).toBe(PATH_FRAMES.NW);
    expect(pathFrame(map, 2, 1)).toBe(PATH_FRAMES.N);
    expect(pathFrame(map, 3, 3)).toBe(PATH_FRAMES.SE);
    expect([PATH_FRAMES.C, PATH_FRAMES.C2, PATH_FRAMES.C3]).toContain(pathFrame(map, 2, 2));
  });

  it('builds the fence bitmask from fence neighbours inside the map', () => {
    expect(fenceFrame(GARDEN_MAP, 0, 0)).toBe(2 + 4);
    expect(fenceFrame(GARDEN_MAP, 5, 0)).toBe(2 + 8);
    expect(fenceFrame(GARDEN_MAP, 0, 5)).toBe(1 + 4);
  });
});

describe('avatar ground shadow (DESIGN.md F10, CHR-007)', () => {
  // One path tile at (1, 1) in a 3 x 3 grass square; tiles are 32 px.
  const map = { ...GARDEN_MAP, rows: ['...', '.=.', '...'] };

  it('uses the path mask on a path tile and the grass mask elsewhere', () => {
    expect(shadowGround(map, { x: 48, y: 48 })).toBe('path');
    expect(shadowGround(map, { x: 16, y: 48 })).toBe('grass');
    expect(shadowGround(map, { x: 48, y: 80 })).toBe('grass');
  });

  it('reads the tile under the rounded foot position at tile edges', () => {
    expect(shadowGround(map, { x: 31.6, y: 48 })).toBe('path');
    expect(shadowGround(map, { x: 63.4, y: 48 })).toBe('path');
    expect(shadowGround(map, { x: 63.6, y: 48 })).toBe('grass');
  });

  it('falls back to the grass mask outside the map', () => {
    expect(shadowGround(map, { x: -40, y: 48 })).toBe('grass');
    expect(shadowGround(map, { x: 48, y: 500 })).toBe('grass');
  });
});
