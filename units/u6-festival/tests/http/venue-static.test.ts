// The venue page opens only on /admin/venue (BR3.1). Needs `npm run build` first
// (unit-test-instructions.md); without dist/public/venue.html the test is skipped.
// - The build writes venue.html next to index.html, outside dist/public/assets, the only
//   folder the server serves as files (apps/web/server/main.ts).
// - The built page keeps the boot placeholder, and the server fills it after the admin check.
// - No public path gives the page: /venue.html, /assets/../venue.html, /public/venue.html.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  adminCookie,
  call,
  sendHttp,
  startTestServer,
  type TestServer,
} from '../support/test-server';

const fromRoot = (path: string) => fileURLToPath(new URL(`../../../../${path}`, import.meta.url));
const builtVenue = fromRoot('dist/public/venue.html');
const built = existsSync(builtVenue);

describe.skipIf(!built)('the built venue page', () => {
  let server: TestServer;
  beforeAll(async () => {
    server = await startTestServer({ venuePageTemplate: readFileSync(builtVenue, 'utf8') });
  });
  afterAll(async () => {
    await server.close();
  });

  it('is built outside the static assets folder and keeps the boot placeholder', () => {
    expect(readdirSync(fromRoot('dist/public/assets'))).not.toContain('venue.html');
    const html = readFileSync(builtVenue, 'utf8');
    expect(html).toContain('<!--ourday-venue-->');
    expect(html).toContain('id="venue-root"');
  });

  it('is served on /admin/venue with the approved assets after the admin check', async () => {
    const { cookie } = await adminCookie(server);
    const page = await call(server, 'GET', '/admin/venue', { cookie, origin: null });
    expect(page.status).toBe(200);
    expect(page.text).toContain('<script id="ourday-venue" type="application/json">');
    expect(page.text).not.toContain('<!--ourday-venue-->');
  });

  it('is not served from a public path', async () => {
    for (const path of [
      '/venue.html',
      '/assets/../venue.html',
      '/public/venue.html',
      '/admin/venue.html',
    ]) {
      const result = await sendHttp(`${server.baseUrl}${path}`);
      expect([path, result.status]).toEqual([path, 404]);
    }
  });
});
