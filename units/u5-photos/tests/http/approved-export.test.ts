import { crc32 } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  registerGuest,
  reviewPhoto,
  startTestServer,
  uploadAndFindId,
  type TestServer,
} from '../support/test-server';
import { jpegPhoto } from '../support/test-photos';
import { displayKey } from '../../server/storage/photo-storage';

describe('approved photo ZIP export', () => {
  let server: TestServer;
  beforeEach(async () => {
    server = await startTestServer();
  });
  afterEach(async () => {
    await server.close();
  });
  it('requires admin, includes only approved processed JPEG, and writes valid ZIP32 records', async () => {
    const guest = await registerGuest(server, '테스트');
    const { cookie } = await adminCookie(server);
    const url = server.baseUrl + '/admin/api/photos/export.zip';
    expect((await fetch(url)).ok).toBe(false);
    expect((await fetch(url, { headers: { cookie: guest.cookie } })).ok).toBe(false);
    const approved = await uploadAndFindId(server, guest, cookie, await jpegPhoto({ width: 201 }));
    await uploadAndFindId(server, guest, cookie, await jpegPhoto({ width: 202 }));
    const rejected = await uploadAndFindId(server, guest, cookie, await jpegPhoto({ width: 203 }));
    expect((await reviewPhoto(server, cookie, approved, 'approved')).status).toBe(200);
    expect((await reviewPhoto(server, cookie, rejected, 'rejected')).status).toBe(200);
    const response = await fetch(url, { headers: { cookie } });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-disposition')).toContain('ourday-approved-photos.zip');
    expect(response.headers.get('cache-control')).toContain('no-store');
    const zip = Buffer.from(await response.arrayBuffer());
    expect(zip.readUInt32LE(0)).toBe(0x04034b50);
    const size = zip.readUInt32LE(18);
    const nameEnd = 30 + zip.readUInt16LE(26);
    expect(zip.subarray(30, nameEnd).toString()).toBe('ourday-photo-0001.jpg');
    const jpg = zip.subarray(nameEnd, nameEnd + size);
    expect(jpg).toEqual(Buffer.from(server.storage!.objects.get(displayKey(approved))!));
    expect(zip.readUInt32LE(14)).toBe(crc32(jpg));
    expect(zip.readUInt32LE(nameEnd + size)).toBe(0x02014b50);
    expect(zip.readUInt32LE(zip.length - 22)).toBe(0x06054b50);
    expect(zip.readUInt16LE(zip.length - 12)).toBe(1);
  });
});
