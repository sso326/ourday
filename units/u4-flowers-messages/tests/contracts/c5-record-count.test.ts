// C5 guestRecordCount column 꽃·메시지 (U4 registers, U3 shows it, BR5.2).
// Written before the U4 implementation (plan Step 10, Testing Contract custom ordering).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  call,
  plantFlower,
  registerGuest,
  startTestServer,
  valueOf,
  type FlowerView,
  type TestServer,
} from '../support/test-server';

interface GuestList {
  columns: Array<{ id: string; label: string }>;
  partial: boolean;
  guests: Array<{ guestId: string; counts: Record<string, number | null> }>;
}

describe('C5 record-count column for flowers and messages', () => {
  let server: TestServer;
  beforeEach(async () => {
    server = await startTestServer();
  });
  afterEach(async () => {
    await server.close();
  });

  it('registers one column, 꽃·메시지, counting with C8 countRecordsByGuest', async () => {
    const registration = server.composed.u4.recordCount;
    expect(registration).toMatchObject({ id: 'flowers-messages', label: '꽃·메시지' });
    expect(Number.isInteger(registration.order)).toBe(true);
    expect(await registration.countByGuest(['nobody'])).toEqual({ ok: true, value: { nobody: 0 } });
  });

  it('shows each guest flower and message count in the admin guest list', async () => {
    const minji = await registerGuest(server, '민지');
    const junho = await registerGuest(server, '준호');
    const sua = await registerGuest(server, '수아');
    const flower = valueOf<{ flower: FlowerView }>(
      await plantFlower(server, minji, { spotId: 't17-10', message: '축하' }),
    ).flower;
    await plantFlower(server, junho, { spotId: 't16-10' });
    const { cookie } = await adminCookie(server);
    // A hidden message still counts (BR5.2).
    await call(server, 'POST', `/admin/api/messages/${flower.message?.messageId}/hide`, { cookie });

    const list = valueOf<GuestList>(await call(server, 'GET', '/admin/api/guests', { cookie }));
    expect(list.columns).toEqual([{ id: 'flowers-messages', label: '꽃·메시지' }]);
    expect(list.partial).toBe(false);
    const counts = Object.fromEntries(
      list.guests.map((g) => [g.guestId, g.counts['flowers-messages']]),
    );
    expect(counts).toEqual({ [minji.guestId]: 2, [junho.guestId]: 1, [sua.guestId]: 0 });
  });
});
