/** Stored (uncompressed) ZIP32, streamed one already-compressed JPEG at a time.
 * No signed URLs, original uploads, guests' credentials or unapproved records are included.
 */
import { crc32 } from 'node:zlib';
import type { PhotoRepository } from './photo-repository';
import { displayKey, type PhotoStorage } from '../storage/photo-storage';

const ZIP32_LIMIT = 0xffffffff;
const FILE_LIMIT = 0xfffe;
export const MAX_ARCHIVE_FILES = FILE_LIMIT;

export async function* approvedPhotoZip(
  photoIds: readonly string[],
  repo: Pick<PhotoRepository, 'get'>,
  storage: Pick<PhotoStorage, 'get'>,
): AsyncGenerator<Buffer> {
  if (photoIds.length > FILE_LIMIT) throw new Error('too many photos for ZIP32');
  const directory: Buffer[] = [];
  let offset = 0;
  let index = 0;
  for (const photoId of photoIds) {
    // Recheck approval after the list was read. Do not export a photo taken down meanwhile.
    const record = await repo.get(photoId);
    if (!record.ok) throw new Error('photo lookup failed');
    if (!record.value || record.value.status !== 'approved') continue;
    const result = await storage.get(displayKey(photoId));
    if (!result.ok || !result.value.byteLength) throw new Error('approved photo unavailable');
    const bytes = Buffer.from(result.value);
    const checked = await repo.get(photoId);
    if (!checked.ok) throw new Error('photo lookup failed');
    if (!checked.value || checked.value.status !== 'approved') continue;
    const name = Buffer.from(`ourday-photo-${String(++index).padStart(4, '0')}.jpg`);
    const checksum = crc32(bytes);
    const size = bytes.length;
    const local = Buffer.alloc(30 + name.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x21, 12); // DOS date: 1980-01-01, no personal time metadata
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(size, 18);
    local.writeUInt32LE(size, 22);
    local.writeUInt16LE(name.length, 26);
    name.copy(local, 30);
    const center = Buffer.alloc(46 + name.length);
    center.writeUInt32LE(0x02014b50, 0);
    center.writeUInt16LE(20, 4);
    center.writeUInt16LE(20, 6);
    center.writeUInt16LE(0x21, 14);
    center.writeUInt32LE(checksum, 16);
    center.writeUInt32LE(size, 20);
    center.writeUInt32LE(size, 24);
    center.writeUInt16LE(name.length, 28);
    center.writeUInt32LE(offset, 42);
    name.copy(center, 46);
    if (offset + local.length + size >= ZIP32_LIMIT)
      throw new Error('photo archive exceeds ZIP32 size');
    directory.push(center);
    offset += local.length + size;
    yield local;
    yield bytes;
  }
  const directorySize = directory.reduce((sum, entry) => sum + entry.length, 0);
  if (offset + directorySize + 22 >= ZIP32_LIMIT)
    throw new Error('photo archive exceeds ZIP32 size');
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(directory.length, 8);
  end.writeUInt16LE(directory.length, 10);
  end.writeUInt32LE(directorySize, 12);
  end.writeUInt32LE(offset, 16);
  for (const entry of directory) yield entry;
  yield end;
}
