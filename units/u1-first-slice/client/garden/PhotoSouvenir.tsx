import { useEffect, useState } from 'react';
import type { GuestProfile } from '@contracts/guest-identity';
import type { Boot } from '../boot';
import { approvedAssetUrl } from '../asset-files';
import { composeAvatar, loadImage } from '../avatar/compose';
import { markVisit } from './memory-stamps';
import { Sheet } from '../shell/Sheet';

const PHOTO_ASSETS = ['GAR-017', 'GAR-015', 'CHR-008', 'CHR-009'] as const;
const POSES = ['heart', 'peace'] as const;
export type PhotoPose = (typeof POSES)[number];
export function photoPosesAvailable(boot: Boot): boolean {
  return boot.avatars.approvedAssetIds.includes('CHR-012') &&
    ['bride-photo.png', 'groom-photo.png'].every(file => approvedAssetUrl(boot.assets, 'CHR-012', file));
}

export function souvenirAvailable(boot: Boot): boolean {
  return PHOTO_ASSETS.every(id => boot.avatars.approvedAssetIds.includes(id) && approvedAssetUrl(boot.assets, id));
}

/** Keeps the keepsake private: only approved local sprites and the guest's own avatar. */
export async function makeSouvenir(boot: Boot, guest: GuestProfile, pose: PhotoPose = 'heart'): Promise<Blob> {
  if (!souvenirAvailable(boot)) throw new Error('photo art unavailable');
  const posed = photoPosesAvailable(boot);
  const coupleUrls = posed
    ? ['bride-photo.png', 'groom-photo.png'].map(file => approvedAssetUrl(boot.assets, 'CHR-012', file)!)
    : ['CHR-008', 'CHR-009'].map(id => approvedAssetUrl(boot.assets, id)!);
  const [backdrop, planter, bride, groom, avatar] = await Promise.all([
    ...['GAR-017', 'GAR-015'].map(id => loadImage(approvedAssetUrl(boot.assets, id)!)),
    ...coupleUrls.map(url => loadImage(url)),
    composeAvatar(guest.avatar.parts, {
      approvedAssetIds: new Set(boot.avatars.approvedAssetIds),
      loadLayer: loadImage,
      createCanvas: () => document.createElement('canvas'),
    }),
  ]);
  if (!avatar || !backdrop || !planter || !bride || !groom) throw new Error('photo art unavailable');
  const canvas = document.createElement('canvas');
  canvas.width = 720; canvas.height = 800;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  ctx.fillStyle = '#f5efdf'; ctx.fillRect(0, 0, 720, 800);
  ctx.fillStyle = '#8d9f7b'; ctx.fillRect(24, 24, 672, 610);
  ctx.fillStyle = '#dfe9d2'; ctx.fillRect(32, 32, 656, 594);
  ctx.fillStyle = '#a8b99a'; ctx.fillRect(32, 414, 656, 212);
  ctx.fillStyle = '#e5d1aa'; ctx.fillRect(32, 530, 656, 96);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(backdrop!, 168, 100, 384, 360);
  ctx.drawImage(planter!, 76, 437, 128, 104);
  ctx.drawImage(planter!, 516, 437, 128, 104);
  const actor = (image: CanvasImageSource, x: number, frame = 0) => {
    ctx.fillStyle = '#718568'; ctx.fillRect(x + 24, 554, 80, 9);
    ctx.drawImage(image, frame * 32, 0, 32, 48, x, 372, 128, 192);
  };
  const pictureFrame = posed ? POSES.indexOf(pose) : 0;
  actor(bride!, 160, pictureFrame); actor(avatar!, 296); actor(groom!, 432, pictureFrame);
  ctx.fillStyle = '#dce6ca'; ctx.fillRect(32, 618, 656, 8);
  ctx.fillStyle = '#3e5440'; ctx.textAlign = 'center';
  ctx.font = 'bold 44px Georgia, serif'; ctx.fillText('OUR DAY', 360, 694);
  ctx.font = '27px sans-serif'; ctx.fillText('진용 ♥ 소정  ·  2027.02.27', 360, 743);
  ctx.strokeStyle = '#c5b28e'; ctx.lineWidth = 2; ctx.strokeRect(12, 12, 696, 776);
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('photo export failed')), 'image/png'));
}

export function PhotoSouvenir({ boot, guest, close }: { boot: Boot; guest: GuestProfile; close: () => void }) {
  const [result, setResult] = useState<{ blob: Blob; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [pose, setPose] = useState<PhotoPose>('heart');
  const posesAvailable = photoPosesAvailable(boot);
  const [shareError, setShareError] = useState(false);
  useEffect(() => {
    let cancelled = false;
    let localUrl: string | undefined;
    void makeSouvenir(boot, guest, pose).then(blob => {
      if (cancelled) return;
      localUrl = URL.createObjectURL(blob);
      setResult({ blob, url: localUrl });
      markVisit(guest.guestId, 'photo');
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; if (localUrl) URL.revokeObjectURL(localUrl); };
  }, [boot, guest, attempt, pose]);

  async function save() {
    if (!result) return;
    setShareError(false);
    const file = new File([result.blob], 'ourday-2027-02-27.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] }) && navigator.share) {
      try { await navigator.share({ files: [file] }); return; }
      catch (error) { if (error instanceof Error && error.name === 'AbortError') return; }
    }
    try {
      const link = document.createElement('a');
      link.href = result.url;
      link.download = file.name;
      document.body.append(link); link.click(); link.remove();
    } catch { setShareError(true); }
  }
  return (
    <Sheet title="포토존 기념사진" onClose={close} testId="souvenir-sheet">
      <div className="od-souvenir">
        {result ? <img className="od-souvenir-photo" src={result.url} alt="진용, 소정 캐릭터와 내 아바타가 함께 찍은 웨딩 기념사진" />
          : <div className="od-souvenir-placeholder" role="status">{failed ? '기념사진을 만들지 못했어요.' : '기념사진을 만들고 있어요…'}</div>}
        <div className="od-souvenir-actions">
          {posesAvailable && <div className="od-souvenir-poses" role="group" aria-label="기념사진 포즈 선택">
            {POSES.map(value => <button key={value} type="button" className="od-pill-button" aria-pressed={pose === value}
              onClick={() => { if (pose !== value) { setResult(null); setFailed(false); setShareError(false); setPose(value); } }}>
              {value === 'heart' ? '하트 포즈' : '브이 포즈'}
            </button>)}
          </div>}
          {failed ? <button type="button" className="od-primary-button" onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>다시 만들기</button>
            : <button type="button" className="od-primary-button" disabled={!result} onClick={() => void save()}>사진 저장하기</button>}
          {shareError && <p role="alert">저장하지 못했어요. 다시 시도해 주세요.</p>}
        </div>
      </div>
    </Sheet>
  );
}
