import { afterEach, describe, expect, it, vi } from 'vitest';
import { OPEN_AVATARS, bootWith, MINJI } from './fixtures';
import { composeAvatar, loadImage } from '../../client/avatar/compose';
import { makeSouvenir, souvenirAvailable, photoPosesAvailable } from '../../client/garden/PhotoSouvenir';

vi.mock('../../client/avatar/compose', () => ({
  loadImage: vi.fn(async () => new Image()),
  composeAvatar: vi.fn(async () => document.createElement('canvas')),
}));
afterEach(() => vi.restoreAllMocks());

const art = ['GAR-017', 'GAR-015', 'CHR-008', 'CHR-009'];
const boot = bootWith({
  assets: art.map(id => ({ id, path: `assets/test/${id}.png` })),
  avatars: { ...OPEN_AVATARS, approvedAssetIds: [...OPEN_AVATARS.approvedAssetIds, ...art] },
});

describe('private photo-zone keepsake', () => {
  it('is unavailable without approved character and backdrop artwork', () => {
    expect(souvenirAvailable(bootWith())).toBe(false);
    expect(souvenirAvailable(boot)).toBe(true);
  });

  it('composes only approved art and the own avatar into a local PNG', async () => {
    vi.mocked(loadImage).mockClear();
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage, fillRect: vi.fn(), fillText: vi.fn(), strokeRect: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(callback => {
      callback(new Blob(['test'], { type: 'image/png' }));
    });
    const fetch = vi.spyOn(window, 'fetch');
    const blob = await makeSouvenir(boot, MINJI);
    expect(blob.type).toBe('image/png');
    expect(vi.mocked(loadImage).mock.calls.map(([url]) => url)).toEqual(art.map(id => `/assets/test/${id}.png`));
    expect(vi.mocked(composeAvatar)).toHaveBeenCalledWith(MINJI.avatar.parts, expect.anything());
    expect(drawImage).toHaveBeenCalledTimes(6); // backdrop, two planters, own avatar and couple
    expect(fetch).not.toHaveBeenCalled();
  });
  it('uses approved heart and peace portrait frames instead of idle sprites', async () => {
    vi.mocked(loadImage).mockClear();
    const poseBoot = bootWith({
      assets: [...boot.assets, { id: 'CHR-012', path: 'assets/test/poses/', files: ['bride-photo.png', 'groom-photo.png'] }],
      avatars: { ...boot.avatars, approvedAssetIds: [...boot.avatars.approvedAssetIds, 'CHR-012'] },
    });
    expect(photoPosesAvailable(poseBoot)).toBe(true);
    expect(photoPosesAvailable(boot)).toBe(false);
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage, fillRect: vi.fn(), fillText: vi.fn(), strokeRect: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(callback => callback(new Blob(['test'], {type:'image/png'})));
    await makeSouvenir(poseBoot, MINJI, 'heart');
    expect(drawImage.mock.calls[3]?.[1]).toBe(0);
    expect(drawImage.mock.calls[5]?.[1]).toBe(0);
    drawImage.mockClear();
    await makeSouvenir(poseBoot, MINJI, 'peace');
    expect(drawImage.mock.calls[3]?.[1]).toBe(32);
    expect(drawImage.mock.calls[4]?.[1]).toBe(0);
    expect(drawImage.mock.calls[5]?.[1]).toBe(32);
    expect(vi.mocked(loadImage).mock.calls.map(([url])=>url)).toContain('/assets/test/poses/bride-photo.png');
  });
});
