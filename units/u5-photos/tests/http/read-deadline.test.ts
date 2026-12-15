// A real stalled multipart body over HTTP hits the 60-second read deadline (BR2.7,
// Unit-end review fix R-01). The U5 photo routes run on their own Fastify server on
// 127.0.0.1 with the service harness, whose hand-driven timers stand in for the 60
// seconds, so nothing sleeps. C1 is a stand-in that knows one guest.
import { request as httpRequest } from 'node:http';
import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { registerPhotoRoutes } from '../../server/http/photo-routes';
import { createHarness, until, type Harness } from '../support/service-harness';
import { multipartBody, TEST_ORIGIN, uploadPhoto, type HttpResult } from '../support/test-server';
import { jpegLikeOfSize, jpegPhoto } from '../support/test-photos';

const FILE_BYTES = 512 * 1024;
const SENT_FILE_BYTES = 64 * 1024;

/**
 * Sends the headers, the two fields, the file part header and the first 64 KB of the
 * file, then stops sending (the request never ends). Resolves with the answer.
 */
function stalledUpload(baseUrl: string): { answer: Promise<HttpResult>; stop(): void } {
  const file = jpegLikeOfSize(FILE_BYTES);
  const { body, contentType } = multipartBody([
    { kind: 'field', name: 'uploadKey', value: 'stalled-upload-key-0123456789' },
    { kind: 'field', name: 'consent', value: 'true' },
    { kind: 'file', bytes: file, filename: 'secret-name.jpg' },
  ]);
  const fileStart = body.indexOf(file.subarray(0, 16));
  const firstPart = body.subarray(0, fileStart + SENT_FILE_BYTES);
  const req = httpRequest(`${baseUrl}/api/photos`, {
    method: 'POST',
    headers: {
      'content-type': contentType,
      'content-length': String(body.length),
      cookie: 'ourday_guest=test',
      origin: TEST_ORIGIN,
    },
  });
  // The server closes the connection after answering; writes left over may fail.
  req.on('error', () => undefined);
  const answer = new Promise<HttpResult>((resolve, reject) => {
    req.on('response', (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve({
          status: res.statusCode ?? 0,
          headers: res.headers,
          text,
          json: text ? (JSON.parse(text) as unknown) : null,
        });
      });
      res.on('error', reject);
    });
  });
  req.write(firstPart);
  return { answer, stop: () => req.destroy() };
}

describe('POST /api/photos with a stalled body (60-second read deadline)', () => {
  let h: Harness;
  let app: FastifyInstance;
  let baseUrl: string;
  beforeEach(async () => {
    h = await createHarness({ g1: '민지' });
    app = Fastify({ logger: false });
    await registerPhotoRoutes(app, {
      guests: { getGuestFromRequest: async () => h.guests.getGuest('g1') },
      service: { upload: h.upload, reads: h.reads },
      isAllowedOrigin: (origin) => origin === TEST_ORIGIN,
      logger: h.logger,
    });
    await app.listen({ host: '127.0.0.1', port: 0 });
    const address = app.server.address();
    if (address === null || typeof address === 'string') throw new Error('no address');
    baseUrl = `http://127.0.0.1:${address.port}`;
  });
  afterEach(async () => {
    await app.close();
    await h.close();
  });

  it('answers 503 UPLOAD_BUSY at the deadline, closes the connection, frees the slot and stores nothing', async () => {
    const upload = stalledUpload(baseUrl);
    try {
      // The slot is held and the deadline timer runs once the file part is being read.
      await until(() => h.slots.inUse() === 1 && h.timers.size === 1);
      h.timers.fire(60_000);
      const answer = await upload.answer;
      expect(answer.status).toBe(503);
      expect(answer.json).toMatchObject({
        ok: false,
        error: { code: 'UPLOAD_BUSY', retryable: true },
      });
      expect(answer.headers.connection).toBe('close');
    } finally {
      upload.stop();
    }
    expect(h.slots.inUse()).toBe(0);
    expect(h.storage.objects.size).toBe(0);
    const rows = await h.db.query<{ n: number }>('SELECT count(*)::int AS n FROM photo');
    expect(rows.rows[0]?.n).toBe(0);

    const line = h.logger.find('photos.read_timeout')[0];
    expect(line?.level).toBe('warn');
    expect(Object.keys(line?.obj ?? {}).sort()).toEqual(['event', 'receivedBytes']);
    const received = line?.obj.receivedBytes;
    expect(typeof received).toBe('number');
    expect(received as number).toBeLessThanOrEqual(SENT_FILE_BYTES);
    const text = h.logger.text();
    expect(text).not.toContain('secret-name');
    expect(text).not.toContain('민지');
  });

  it('the next upload gets the freed slot and goes through as usual', async () => {
    const upload = stalledUpload(baseUrl);
    await until(() => h.timers.size === 1);
    h.timers.fire(60_000);
    await upload.answer;
    upload.stop();

    const ok = await uploadPhoto({ baseUrl }, { cookie: 'ourday_guest=test' }, await jpegPhoto());
    expect(ok.status).toBe(200);
    expect(ok.json).toEqual({ ok: true, value: { alreadyUploaded: false, myPendingCount: 1 } });
    expect(h.storage.objects.size).toBe(2);
    expect(h.slots.inUse()).toBe(0);
    expect(h.timers.size).toBe(0);
  });
});
