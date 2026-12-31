import { beforeEach, describe, expect, it } from 'vitest';
import { MEMORY_WALK_MAP, type GardenRoom } from '@contracts/garden-rooms';
import type { GuestProfile } from '@contracts/guest-identity';
import { GARDEN_MAP } from '../../domain/garden-map';
import { silentLogger } from '../../server/logger';
import { CLOSE_CODES, PresenceHub, type HubConnection } from '../../server/presence/presence-hub';
import { ManualClock } from '../support/manual-clock';

interface Frame {
  type: string;
  seq: number;
  payload: Record<string, unknown>;
}

class FakeConnection implements HubConnection {
  frames: Frame[] = [];
  closedWith: { code: number; reason: string } | null = null;
  send(text: string): void {
    this.frames.push(JSON.parse(text) as Frame);
  }
  close(code: number, reason: string): void {
    this.closedWith = { code, reason };
  }
  types(): string[] {
    return this.frames.map((f) => f.type);
  }
}

const ENTRY = { x: 560, y: 528 };

function profile(guestId: string, nickname = guestId): GuestProfile {
  return {
    guestId,
    nickname,
    avatar: {
      presetId: 'preset-1',
      parts: {
        skinTone: 'skin-1',
        hairStyle: 'hair-short',
        hairColor: 'hair-dark-brown',
        outfit: 'outfit-suit',
        outfitColor: 'outfit-forest',
        accessory: 'none',
      },
    },
    createdAt: '2027-01-05T03:00:00.000Z',
  };
}

describe('PresenceHub', () => {
  let clock: ManualClock;
  let hub: PresenceHub;

  beforeEach(() => {
    clock = new ManualClock();
    hub = new PresenceHub({ clock, map: GARDEN_MAP, logger: silentLogger });
  });

  function join(guestId: string, room: GardenRoom = 'garden') {
    const connection = new FakeConnection();
    const session = hub.open(connection, room);
    hub.activate(session, { role: 'guest', profile: profile(guestId), gardenState: null });
    return { connection, session };
  }

  it('only relays the garden heart to the venue during the festival', () => {
    const venue = new FakeConnection();
    hub.activate(hub.open(venue), {role:'venue',profile:null,gardenState:null});
    const guest=join('a');
    const outside=join('b','memory-walk');
    const change=(mode:'normal'|'festival')=>hub.publish('gardenStateChanged',{
      mode,modeChangedAt:clock.now().toISOString(),undoableUntil:null,photoUploadsOpen:true});
    const say=(text:string)=>{clock.advance(3100);hub.speak(guest.session,text)};
    say('💗');
    change('festival');
    say('💗 비공개');
    hub.speak(outside.session,'💗');
    expect(venue.types()).not.toContain('presenceBubble');
    say('💗');
    hub.speak(guest.session,'💗');
    change('normal');
    say('💗');
    expect(venue.frames.filter(x=>x.type==='presenceBubble').map(x=>x.payload.text)).toEqual(['💗']);
  });

  it('ends the heart relay automatically and refuses overlapping finales',()=>{
    const venue=new FakeConnection();
    hub.activate(hub.open(venue),{role:'venue',profile:null,gardenState:null});
    const a=join('a'), walk=join('walk','memory-walk');
    const start=()=>hub.publish('weddingFinale',{remainingMs:20000});
    expect(start().ok).toBe(true);
    expect(start().ok).toBe(false);
    expect(walk.connection.types()).not.toContain('weddingFinale');
    hub.speak(a.session,'💗');
    clock.advance(20000);
    hub.speak(a.session,'💗');
    expect(venue.types().filter(t=>t==='presenceBubble')).toHaveLength(1);
    expect(start().ok).toBe(true);
  });

  it('isolates movement, snapshots and bubbles by room but counts guests globally', () => {
    const garden = join('garden');
    const a = join('a', 'memory-walk');
    const b = join('b', 'memory-walk');
    const ready = b.connection.frames[0]?.payload as { snapshot: { count: number } };
    expect(ready.snapshot.count).toBe(2);
    expect(garden.connection.types()).toEqual(['sessionReady']);
    hub.move(a.session, { x: MEMORY_WALK_MAP.entryPosition.x, y: MEMORY_WALK_MAP.entryPosition.y - 8 });
    expect(b.connection.types()).toContain('presenceMoved');
    hub.speak(a.session, '축하해요');
    expect(b.connection.types()).toContain('presenceBubble');
    expect(garden.connection.types()).not.toContain('presenceMoved');
    expect(garden.connection.types()).not.toContain('presenceBubble');
    expect(hub.getPresenceSnapshot()).toMatchObject({ ok: true, value: { count: 3 } });
  });

  it('replaces a session across rooms without leaving a ghost avatar or duplicating capacity', () => {
    const garden = join('garden');
    const walk = join('walk', 'memory-walk');
    const first = join('a');
    const second = join('a', 'memory-walk');
    expect(first.connection.closedWith?.reason).toBe('OPENED_ELSEWHERE');
    expect(garden.connection.frames.at(-1)).toMatchObject({ type: 'presenceLeft', payload: { guestId: 'a' } });
    expect(walk.connection.frames.at(-1)).toMatchObject({ type: 'presenceJoined', payload: { guestId: 'a' } });
    hub.closed(first.session);
    expect(hub.getPresenceSnapshot()).toMatchObject({ ok: true, value: { count: 3 } });
    hub.closed(second.session);
    expect(walk.connection.frames.at(-1)).toMatchObject({ type: 'presenceLeft', payload: { guestId: 'a' } });
  });

  it('BR5.1 sends nothing to an authorizing connection, and only sessionClosed on reject', () => {
    const a = join('a');
    const stranger = new FakeConnection();
    const session = hub.open(stranger);
    hub.move(a.session, { x: 560, y: 520 });
    expect(stranger.frames).toEqual([]);

    hub.reject(session);
    expect(stranger.types()).toEqual(['sessionClosed']);
    expect(stranger.frames[0]?.payload).toEqual({ reason: 'NOT_AUTHORIZED' });
    expect(stranger.closedWith?.code).toBe(CLOSE_CODES.NOT_AUTHORIZED);
  });

  it('BR5.2 places a new guest at the entry and tells only the others', () => {
    const a = join('a');
    const b = join('b');

    expect(a.connection.frames.at(-1)).toMatchObject({
      type: 'presenceJoined',
      payload: { guestId: 'b', nickname: 'b', position: ENTRY },
    });
    expect(b.connection.types()).toEqual(['sessionReady']);
    const ready = b.connection.frames[0]?.payload as { snapshot: { count: number } };
    expect(ready.snapshot.count).toBe(2);
  });

  it('BR5.8 relays an accepted move to the others with a rising sequence, never back to the sender', () => {
    const a = join('a');
    const b = join('b');
    hub.move(a.session, { x: 560, y: 520 });
    hub.move(a.session, { x: 560, y: 512 });

    const moves = b.connection.frames.filter((f) => f.type === 'presenceMoved');
    expect(moves.map((m) => m.payload)).toEqual([
      { guestId: 'a', position: { x: 560, y: 520 } },
      { guestId: 'a', position: { x: 560, y: 512 } },
    ]);
    expect(moves[1]!.seq).toBeGreaterThan(moves[0]!.seq);
    expect(a.connection.types()).not.toContain('presenceMoved');
  });

  it('BR5.4-BR5.7 drops blocked moves without relaying them', () => {
    const a = join('a');
    const b = join('b');
    hub.move(a.session, { x: 540, y: 528 }); // pillar
    hub.move(a.session, { x: 560, y: 100 }); // teleport
    hub.move(a.session, { x: -5, y: 3 });
    expect(b.connection.types()).not.toContain('presenceMoved');
  });

  it('BR5.3 closes the older tab with OPENED_ELSEWHERE and moves the one avatar to the entry', () => {
    const watcher = join('w');
    const tab1 = join('a');
    hub.move(tab1.session, { x: 560, y: 520 });
    const tab2 = join('a');

    expect(tab1.connection.frames.at(-1)?.payload).toEqual({ reason: 'OPENED_ELSEWHERE' });
    expect(tab1.connection.closedWith?.code).toBe(CLOSE_CODES.OPENED_ELSEWHERE);
    expect(watcher.connection.frames.at(-1)).toMatchObject({
      type: 'presenceMoved',
      payload: { guestId: 'a', position: ENTRY },
    });
    hub.closed(tab1.session); // the old socket's close event arrives later
    expect(watcher.connection.types().filter((t) => t === 'presenceLeft')).toEqual([]);
    expect(watcher.connection.types().filter((t) => t === 'presenceJoined')).toHaveLength(1);

    hub.move(tab1.session, { x: 560, y: 520 });
    hub.move(tab2.session, { x: 560, y: 520 });
    expect(watcher.connection.frames.filter((f) => f.type === 'presenceMoved')).toHaveLength(3);
  });

  it('BR5.9 sends presenceLeft when a connection closes and sweeps one silent for over 25 s', () => {
    const a = join('a');
    const b = join('b');
    const c = join('c');
    hub.closed(c.session);
    expect(a.connection.frames.at(-1)).toMatchObject({
      type: 'presenceLeft',
      payload: { guestId: 'c' },
    });

    clock.advance(20_000);
    hub.heard(b.session);
    clock.advance(5_001);
    expect(hub.sweep()).toBe(1);
    expect(a.connection.closedWith?.code).toBe(CLOSE_CODES.SILENT_TIMEOUT);
    expect(b.connection.frames.at(-1)).toMatchObject({
      type: 'presenceLeft',
      payload: { guestId: 'a' },
    });
    expect(b.connection.closedWith).toBeNull();
  });

  it('BR6.1 disconnectGuest closes that guest with CREDENTIAL_REVOKED and counts closed sessions', () => {
    const a = join('a');
    const b = join('b');
    expect(hub.disconnectGuest('a', 'CREDENTIAL_REVOKED')).toEqual({
      ok: true,
      value: { closed: 1 },
    });
    expect(a.connection.frames.at(-1)?.payload).toEqual({ reason: 'CREDENTIAL_REVOKED' });
    expect(b.connection.frames.at(-1)).toMatchObject({
      type: 'presenceLeft',
      payload: { guestId: 'a' },
    });
    expect(hub.disconnectGuest('a', 'CREDENTIAL_REVOKED')).toEqual({
      ok: true,
      value: { closed: 0 },
    });
  });

  it('BR6.1 refuses an authorization that started before the revoke', () => {
    const connection = new FakeConnection();
    const session = hub.open(connection); // authorizing, database already said "ok"
    hub.disconnectGuest('a', 'CREDENTIAL_REVOKED');
    hub.activate(session, { role: 'guest', profile: profile('a'), gardenState: null });
    expect(connection.types()).toEqual(['sessionClosed']);
    expect(hub.getPresenceSnapshot()).toEqual({ ok: true, value: { count: 0, guests: [] } });
  });

  it('BR6.2 disconnectAllGuests leaves venue connections open', () => {
    const a = join('a');
    const venue = new FakeConnection();
    hub.activate(hub.open(venue), { role: 'venue', profile: null, gardenState: null });
    expect(hub.disconnectAllGuests('CREDENTIAL_REVOKED')).toEqual({
      ok: true,
      value: { closed: 1 },
    });
    expect(a.connection.closedWith?.code).toBe(CLOSE_CODES.CREDENTIAL_REVOKED);
    expect(venue.closedWith).toBeNull();
    expect(venue.frames.at(-1)).toMatchObject({ type: 'presenceLeft', payload: { guestId: 'a' } });
  });

  it('BR5.10 counts guests once and ignores venue connections; venue cannot move', () => {
    join('a');
    join('a');
    join('b');
    const venueConnection = new FakeConnection();
    const venue = hub.open(venueConnection);
    hub.activate(venue, { role: 'venue', profile: null, gardenState: null });
    hub.move(venue, { x: 560, y: 520 });

    const snapshot = hub.getPresenceSnapshot();
    expect(snapshot.ok && snapshot.value.count).toBe(2);
    expect(snapshot.ok && snapshot.value.guests.map((g) => g.guestId).sort()).toEqual(['a', 'b']);
  });

  it('BR5.11 forgets the position on leave: rejoining starts at the entry', () => {
    const a = join('a');
    hub.move(a.session, { x: 560, y: 520 });
    hub.closed(a.session);
    join('a');
    const snapshot = hub.getPresenceSnapshot();
    expect(snapshot.ok && snapshot.value.guests[0]?.position).toEqual(ENTRY);
  });
});
