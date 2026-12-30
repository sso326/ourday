import { useEffect, useState } from 'react';
import type { AvatarConfig } from '@contracts/guest-identity';
import { AVATAR_PRESETS } from '../../domain/avatar-options';
import type { Boot } from '../boot';
import { approvedAssetUrl } from '../asset-files';
import { composeAvatar, loadImage } from '../avatar/compose';

export const rehearsalAvatars = Array.from({ length: 10 }, (_, i) => {
  const p = AVATAR_PRESETS[i % AVATAR_PRESETS.length]!;
  return { presetId: p.id, parts: p.parts };
});

// Snapshot only avatar parts, never names, account identifiers or uploaded photographs.
async function paint(boot: Boot, people: readonly AvatarConfig[]) {
  const cache = new Map<string, Promise<CanvasImageSource>>();
  const loadLayer = (url: string) => {
    const image = cache.get(url) ?? loadImage(url);
    cache.set(url, image);
    return image;
  };
  const approvedAssetIds = new Set(boot.avatars.approvedAssetIds);
  const art = async (id: string) => {
    const url = approvedAssetUrl(boot.assets, id);
    if (!url || !approvedAssetIds.has(id)) throw Error('missing portrait art');
    return loadLayer(url);
  };
  const [arch, flowers, bride, groom, guests] = await Promise.all([
    art('GAR-017'),
    art('GAR-015'),
    art('CHR-008'),
    art('CHR-009'),
    Promise.all(
      people.map((a) =>
        composeAvatar(a.parts, {
          approvedAssetIds,
          loadLayer,
          createCanvas: () => document.createElement('canvas'),
        }),
      ),
    ),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = 1440;
  canvas.height = 960;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  c.fillStyle = '#fff9ed';
  c.fillRect(0, 0, 1440, 960);
  c.fillStyle = '#dce7ce';
  c.fillRect(36, 36, 1368, 762);
  c.fillStyle = '#a4b997';
  c.fillRect(36, 365, 1368, 433);
  c.fillStyle = '#e9d7b6';
  c.fillRect(580, 365, 280, 433);
  c.drawImage(arch, 520, 58, 400, 375);
  for (const x of [95, 1155]) c.drawImage(flowers, x, 242, 190, 154);
  const actor = (img: CanvasImageSource, x: number, y: number, s: number) => {
    c.fillStyle = '#55684955';
    c.beginPath();
    c.ellipse(x, y - 2, 11 * s, 2 * s, 0, 0, Math.PI * 2);
    c.fill();
    c.drawImage(img, 0, 0, 32, 48, x - 16 * s, y - 46 * s, 32 * s, 48 * s);
  };
  actor(bride, 655, 432, 4);
  actor(groom, 785, 432, 4);
  const rows = Math.max(1, Math.ceil(guests.length / 17)),
    cols = Math.ceil(guests.length / rows);
  const scale = rows === 1 && cols <= 11 ? 4 : rows === 3 ? 2.5 : 3;
  guests.forEach((img, i) => {
    if (!img) throw Error('missing avatar');
    const row = Math.floor(i / cols),
      width = Math.min(cols, guests.length - row * cols);
    actor(
      img,
      720 + ((i % cols) - (width - 1) / 2) * Math.min(32 * scale, 1260 / width),
      rows === 1 ? 673 : rows === 2 ? 566 + row * 151 : 538 + row * 116,
      scale,
    );
  });
  c.strokeStyle = '#c7a579';
  c.lineWidth = 3;
  c.strokeRect(17, 17, 1406, 926);
  c.fillStyle = '#375643';
  c.textAlign = 'center';
  c.font = 'bold 42px Georgia, serif';
  c.fillText('OUR DAY   ·   2027.02.27', 720, 865);
  c.fillStyle = '#925463';
  c.font = '30px serif';
  c.fillText('진용  ♥  소정     ·     함께 피운 봄', 720, 917);
  return canvas.toDataURL('image/png');
}

export function GroupPortrait({
  boot,
  avatars,
  demo,
  venue,
}: {
  boot: Boot;
  avatars: readonly AvatarConfig[];
  demo: boolean;
  venue: boolean;
}) {
  const [people] = useState(() => (demo ? rehearsalAvatars : avatars));
  const [url, set] = useState<string>();
  useEffect(() => {
    let active = true;
    void paint(boot, people)
      .then((src) => {
        if (active) set(src);
      })
      .catch(() => {
        if (active) set('');
      });
    return () => {
      active = false;
    };
  }, [boot, people]);
  return (
    <div className="u6-print">
      {url ? (
        <img alt="웨딩정원에서 함께 찍은 단체사진" src={url} />
      ) : (
        <p role="status">{url === '' ? '사진을 만들지 못했어요' : '함께한 순간을 담고 있어요…'}</p>
      )}
      {url && (!venue || demo) && (
        <a download="ourday-together.png" href={url}>
          단체사진 저장
        </a>
      )}
    </div>
  );
}
