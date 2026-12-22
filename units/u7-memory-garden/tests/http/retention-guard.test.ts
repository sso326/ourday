// rules.md BR4.1, BR4.6: the retention guard on U7's own app (server clock only).
import { afterEach, describe, expect, it } from 'vitest';
import { err, ok } from '@contracts/common';
import { BEFORE_CLOSE, CLOSES_AT } from '../support/manual-clock';
import { GARDEN_STATE, startHarness, type Harness } from '../support/module-harness';
import { sendHttp } from '../support/test-server';

let harness: Harness | null = null;
afterEach(async () => {
  await harness?.close();
  harness = null;
});

describe('retention guard', () => {
  it('does nothing before closesAt, even 1 ms before, whatever time the browser sends', async () => {
    harness = await startHarness({ clockStart: BEFORE_CLOSE });
    harness.clock.setWall(new Date(Date.parse(CLOSES_AT) - 1).toISOString());
    const garden = await sendHttp(`${harness.baseUrl}/garden`, {
      headers: { date: 'Tue, 29 Feb 2028 00:00:00 GMT' },
    });
    expect(garden.text).toBe('<p>garden</p>');
    expect((await sendHttp(`${harness.baseUrl}/api/flowers`)).status).toBe(200);
  });

  it('from closesAt: /garden is the farewell page with no-store, CSP and escaped values', async () => {
    harness = await startHarness({ clockStart: CLOSES_AT });
    const page = await sendHttp(`${harness.baseUrl}/garden?from=invite`);
    expect(page.status).toBe(200);
    expect(page.headers['cache-control']).toBe('no-store');
    expect(String(page.headers['content-security-policy'])).toContain("default-src 'none'");
    expect(String(page.headers['content-type'])).toContain('text/html');
    expect(page.text).toContain('&lt;b&gt;매화홀&lt;/b&gt;');
    expect(page.text).toContain('href="https://invitation.test/ourday?a=1&amp;b=2"');
    expect(page.text).not.toContain('<p>garden</p>');
    const head = await sendHttp(`${harness.baseUrl}/garden`, { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(head.text).toBe('');
  });

  it('answers 410 RETENTION_ENDED for guest paths, unknown paths and a POST to /garden', async () => {
    harness = await startHarness({ clockStart: CLOSES_AT });
    for (const [method, path] of [
      ['GET', '/api/flowers'],
      ['POST', '/api/guests'],
      ['GET', '/'],
      ['GET', '/nothing-here'],
      ['POST', '/garden'],
    ] as const) {
      const answer = await sendHttp(`${harness.baseUrl}${path}`, { method });
      expect(answer.status).toBe(410);
      expect(answer.headers['cache-control']).toBe('no-store');
      expect(answer.json).toEqual({
        ok: false,
        error: {
          code: 'RETENTION_ENDED',
          retryable: false,
          message: expect.any(String),
        },
      });
    }
  });

  it('lets /healthz and the admin API through', async () => {
    harness = await startHarness({ clockStart: CLOSES_AT });
    expect((await sendHttp(`${harness.baseUrl}/healthz`)).status).toBe(200);
    expect((await sendHttp(`${harness.baseUrl}/admin/api/retention`)).status).toBe(403);
  });

  it('logs the ended request with the method, status and path prefix only', async () => {
    harness = await startHarness({ clockStart: CLOSES_AT });
    await sendHttp(`${harness.baseUrl}/api/flowers/0b6f7e1c-aaaa?nickname=%EC%88%98%EC%95%84`, {
      headers: { cookie: 'ourday_guest=secret-cookie-value' },
    });
    const line = harness.logger.find('retention.ended_request')[0]?.obj;
    expect(line).toEqual({
      event: 'retention.ended_request',
      method: 'GET',
      path: '/api/flowers',
      status: 410,
    });
    expect(harness.logger.text()).not.toContain('secret-cookie-value');
    expect(harness.logger.text()).not.toContain('nickname');
  });

  it('stays open while the window cannot be read, and closes once a later read works', async () => {
    harness = await startHarness({
      clockStart: CLOSES_AT,
      gardenStates: [
        err('INTERNAL', 'x', true),
        err('INTERNAL', 'x', true),
        err('INTERNAL', 'x', true),
        err('INTERNAL', 'x', true),
        ok(GARDEN_STATE),
      ],
    });
    expect(harness.logger.find('retention.window_unavailable')).toHaveLength(1);
    expect((await sendHttp(`${harness.baseUrl}/garden`)).text).toBe('<p>garden</p>');
    harness.clock.advance(30_000);
    // This request starts the read without waiting for it.
    await sendHttp(`${harness.baseUrl}/garden`);
    await harness.module.window.ensure();
    expect((await sendHttp(`${harness.baseUrl}/garden`)).text).toContain('함께해 주셔서');
  });
});
