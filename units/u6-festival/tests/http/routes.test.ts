// The U6 answers as the screens read them: shapes, no caching, the venue link after a
// heartbeat, the status values for the mode tab, and INVALID_INPUT for bodies.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  call,
  errorCodeOf,
  festivalOn,
  changeMode,
  festivalStatus,
  heartbeat,
  registerGuest,
  startTestServer,
  TEST_VENUE_PAGE,
  u6Of,
  valueOf,
  venueFrame,
  type TestServer,
} from '../support/test-server';

let server: TestServer;
let cookie: string;
beforeEach(async () => {
  server = await startTestServer();
  cookie = (await adminCookie(server)).cookie;
});
afterEach(async () => {
  await server.close();
});

interface StatusBody {
  readiness: { environment: string; startAllowed: boolean; missingAssets: string[] };
  venue: { connected: boolean; lastSeenAt: string | null };
  festivalEndedAt: string | null;
  weddingDate: string;
  serverTime: string;
}

describe('U6 routes', () => {
  it('only allows the admin finale after a completed festival, leaving the end date intact', async () => {
    const cue = () => call(server, 'POST', '/admin/api/festival/finale', { cookie });
    expect((await cue()).status).toBe(409);
    await festivalOn(server, cookie);
    expect((await cue()).status).toBe(409);
    server.clock.advance(61000);
    await changeMode(server, cookie, 'normal');
    const ended = valueOf<StatusBody>(await festivalStatus(server, cookie)).festivalEndedAt;
    expect(ended).toBeTruthy();
    expect((await cue()).status).toBe(200);
    expect((await cue()).status).toBe(409);
    expect(valueOf<StatusBody>(await festivalStatus(server, cookie)).festivalEndedAt).toBe(ended);
  });
  it('status answers readiness, venue link, festivalEndedAt, wedding date and server time', async () => {
    const status = valueOf<StatusBody>(await festivalStatus(server, cookie));
    expect(status).toEqual({
      readiness: {
        environment: 'development',
        requiredAssets: ['FES-001', 'FES-002', 'FES-003'],
        missingAssets: [],
        startAllowed: true,
        catalogReadFailed: false,
      },
      venue: { connected: false, lastSeenAt: null },
      festivalEndedAt: null,
      weddingDate: '2027-02-27',
      serverTime: '2027-02-27T03:00:00.000Z',
    });
  });

  it('a heartbeat answers null and makes the venue connected for 60 s', async () => {
    const beat = await heartbeat(server, cookie);
    expect(beat.status).toBe(200);
    expect(beat.json).toEqual({ ok: true, value: null });
    expect(valueOf<StatusBody>(await festivalStatus(server, cookie)).venue).toEqual({
      connected: true,
      lastSeenAt: '2027-02-27T03:00:00.000Z',
    });
    server.clock.advance(60_000);
    expect(valueOf<StatusBody>(await festivalStatus(server, cookie)).venue.connected).toBe(false);
    expect(u6Of(server).venueLink.state().lastSeenAt).toBe('2027-02-27T03:00:00.000Z');
  });

  it('every answer is no-store', async () => {
    await festivalOn(server, cookie);
    const guest = await registerGuest(server, '수아');
    for (const result of [
      await festivalStatus(server, cookie),
      await venueFrame(server, cookie),
      await heartbeat(server, cookie),
      await call(server, 'GET', '/api/festival/frame', { cookie: guest.cookie }),
      await call(server, 'GET', '/api/festival/frame', {}),
    ]) {
      expect(result.headers['cache-control']).toBe('no-store');
    }
  });

  it('a start or heartbeat with a body, or a broken body, answers INVALID_INPUT and changes nothing', async () => {
    const withBody = await call(server, 'POST', '/admin/api/festival/start', {
      cookie,
      body: { mode: 'festival' },
    });
    expect(withBody.status).toBe(400);
    expect(errorCodeOf(withBody)).toBe('INVALID_INPUT');
    const broken = await call(server, 'POST', '/admin/api/venue/heartbeat', {
      cookie,
      rawBody: '{"x":',
    });
    expect(errorCodeOf(broken)).toBe('INVALID_INPUT');
    const state = await server.composed.u3.gardenState.getGardenState();
    expect(state.ok && state.value.mode).toBe('normal');
    expect(u6Of(server).venueLink.state().lastSeenAt).toBeNull();
  });

  it('the venue page carries the approved assets for the screen, script-safe', async () => {
    const page = await call(server, 'GET', '/admin/venue', { cookie, origin: null });
    expect(page.text).not.toContain('<!--ourday-venue-->');
    const boot = page.text.match(
      /<script id="ourday-venue" type="application\/json">([\s\S]*?)<\/script>/,
    );
    const assets = (
      JSON.parse(boot?.[1] ?? '{}') as { assets: Array<{ id: string; files?: string[] }> }
    ).assets;
    expect(assets.map((a) => a.id)).toEqual(expect.arrayContaining(['GAR-009', 'FES-001']));
    // A folder entry carries its file list, so the screen draws only listed files (C4 file).
    expect(assets.find((a) => a.id === 'GAR-010')?.files).toEqual([
      'plum-petals-falling.png',
      'plum-petals-path.png',
    ]);
    expect(assets.find((a) => a.id === 'GAR-009')?.files).toBeUndefined();
    expect(page.headers['x-frame-options']).toBe('DENY');
    expect(TEST_VENUE_PAGE).toContain('<!--ourday-venue-->');
  });

  it('the venue page answers 503 when venue.html was not built (after the admin check)', async () => {
    await server.close();
    server = await startTestServer({ venuePageTemplate: null });
    const { cookie: fresh } = await adminCookie(server);
    expect((await call(server, 'GET', '/admin/venue', { origin: null })).status).toBe(302);
    const page = await call(server, 'GET', '/admin/venue', { cookie: fresh, origin: null });
    expect(page.status).toBe(503);
    expect(errorCodeOf(page)).toBe('PAGE_UNAVAILABLE');
  });
});
