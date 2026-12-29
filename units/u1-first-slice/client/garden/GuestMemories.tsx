import { useEffect, useState } from 'react';
import type { GuestProfile } from '@contracts/guest-identity';
import type { VisibleFlower } from '@contracts/garden-records-read';
import type { GardenState } from '@contracts/garden-state';
import { FLOWER_STYLES } from '@contracts/flower-style';
import { approvedAssetUrl, type Boot } from '../boot';
import { composeAvatar, loadImage } from '../avatar/compose';
import { readVisitStamps } from './memory-stamps';

type MemoryProps = {
  boot: Boot;
  guest: GuestProfile;
  gardenState: GardenState | null;
  flower: VisibleFlower | null;
  flowerState: 'loading' | 'ready' | 'failed';
  retry: () => void;
};

/** Fit the complete approved message, including explicit line breaks, into the PNG. */
export function wrapMemoryText(text: string, fits: (line: string) => boolean): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let line = '';
    for (const part of new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(paragraph)) {
      const char = part.segment;
      if (line && !fits(line + char)) { lines.push(line); line = char; }
      else line += char;
    }
    lines.push(line);
  }
  return lines;
}

function flowerArtwork(boot: Boot, flower: VisibleFlower) {
  const extended = approvedAssetUrl(boot.assets, 'INT-007');
  const url = extended ?? approvedAssetUrl(boot.assets, 'INT-001');
  const style = flower.flowerStyle ? FLOWER_STYLES.indexOf(flower.flowerStyle) : -1;
  const legacy = (flower.tileX + 2 * flower.tileY) % 3;
  const frame = style >= 0 && (extended || style < 3) ? style : legacy;
  return url ? { url, frame } : null;
}

export async function makeMemoryCard({ boot, guest, flower, gardenState }: Pick<MemoryProps, 'boot' | 'guest' | 'flower' | 'gardenState'>): Promise<Blob> {
  const art = flower ? flowerArtwork(boot, flower) : null;
  const [avatar, bloom] = await Promise.all([
    composeAvatar(guest.avatar.parts, {
      approvedAssetIds: new Set(boot.avatars.approvedAssetIds),
      loadLayer: loadImage,
      createCanvas: () => document.createElement('canvas'),
    }),
    art ? loadImage(art.url) : Promise.resolve(null),
  ]);
  if (!avatar || (flower && (!art || !bloom))) throw new Error('card art unavailable');
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  const message = flower?.message?.text ?? (flower ? '정원에 꽃을 남겼어요.' : '웨딩정원에 함께해 주셔서 고마워요.');
  ctx.font = '30px sans-serif';
  const lines = wrapMemoryText(message, line => ctx.measureText(line).width <= 544);
  canvas.height = Math.max(780, 720 + lines.length * 44);
  ctx.fillStyle = '#f9f0dc'; ctx.fillRect(0, 0, 720, canvas.height);
  ctx.strokeStyle = '#b7a37b'; ctx.lineWidth = 2; ctx.strokeRect(18, 18, 684, canvas.height - 36);
  ctx.fillStyle = '#3b5848'; ctx.textAlign = 'center';
  ctx.font = 'bold 42px Georgia, serif'; ctx.fillText('OUR DAY', 360, 85);
  ctx.font = '26px sans-serif'; ctx.fillText('웨딩정원에서 만난 우리', 360, 130);
  ctx.fillStyle = '#deead4'; ctx.fillRect(52, 160, 616, 286);
  ctx.fillStyle = '#bbcea9'; ctx.fillRect(52, 384, 616, 62);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#829d78'; ctx.fillRect(304, 402, 112, 8);
  ctx.drawImage(avatar, 0, 0, 32, 48, 280, 188, 160, 240);
  if (art && bloom) ctx.drawImage(bloom, art.frame * 32, 0, 32, 32, 434, 316, 112, 112);
  ctx.fillStyle = '#3b5848'; ctx.font = 'bold 32px sans-serif'; ctx.fillText(guest.nickname, 360, 498, 596);
  ctx.fillStyle = '#6a765d'; ctx.font = '23px sans-serif'; ctx.fillText(flower?.message ? '내가 남긴 축하 메시지' : '나의 추억', 360, 547);
  ctx.fillStyle = '#435343'; ctx.font = '30px sans-serif';
  lines.forEach((line, index) => ctx.fillText(line, 360, 602 + index * 44, 544));
  ctx.strokeStyle = '#b7a37b'; ctx.beginPath(); ctx.moveTo(96, canvas.height - 99); ctx.lineTo(624, canvas.height - 99); ctx.stroke();
  ctx.fillStyle = '#3b5848'; ctx.font = '25px sans-serif';
  ctx.fillText(`진용 ♥ 소정  ·  ${(gardenState?.weddingInfo.weddingDate ?? '2027-02-27').replaceAll('-', '.')}`, 360, canvas.height - 55);
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('card export failed')), 'image/png'));
}

export function GuestMemories(props: MemoryProps) {
  const { guest, flower, flowerState, retry } = props;
  const visits = readVisitStamps(guest.guestId);
  const stamps = [
    { label: '꽃 심기', icon: '✿', done: Boolean(flower), pending: flowerState !== 'ready' },
    { label: '소원 분수', icon: '✧', done: visits.has('fountain') },
    { label: '기념사진', icon: '▣', done: visits.has('photo') },
    { label: '추억 앨범', icon: '♡', done: visits.has('album') },
  ];
  // Keyed underneath: a moderation, flower or avatar change must invalidate a previous card.
  const cardKey = JSON.stringify([guest, flower, props.gardenState?.weddingInfo.weddingDate, flowerState]);
  return <section className="od-memory-panel" aria-label="나의 추억">
    <header><h2>나의 추억</h2><p>오늘의 추억을 한 장씩 모아봐요.</p></header>
    <ul className="od-memory-stamps" aria-label="정원 스탬프">
      {stamps.map(stamp => <li key={stamp.label} data-earned={stamp.done}>
        <span className="od-memory-stamp-seal" aria-hidden="true">{stamp.icon}</span>
        <strong>{stamp.label}</strong>
        <small>{stamp.pending ? (flowerState === 'failed' ? '확인 필요' : '확인 중') : stamp.done ? '기록 완료' : '아직 방문 전'}</small>
      </li>)}
    </ul>
    <p className="od-field-hint">꽃은 서버에 저장되고, 나머지 스탬프는 이 브라우저의 기록이에요.</p>
    {flowerState === 'failed' && <p role="status">내 꽃을 확인하지 못했어요. <button type="button" className="od-link-button" onClick={retry}>다시 확인</button></p>}
    <MemoryCard key={cardKey} {...props} />
  </section>;
}

function MemoryCard(props: MemoryProps) {
  const [request, setRequest] = useState(0);
  const [result, setResult] = useState<{ blob: Blob; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  useEffect(() => {
    if (!request) return;
    let cancelled = false;
    let url: string | undefined;
    void makeMemoryCard(props).then(blob => {
      if (cancelled) return;
      url = URL.createObjectURL(blob);
      setResult({ blob, url });
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [request]);
  async function save() {
    if (!result) return;
    setSaveFailed(false);
    try {
      const file = new File([result.blob], 'ourday-memory-card.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] }) && navigator.share) {
        try { await navigator.share({ files: [file] }); return; }
        catch (error) { if (error instanceof Error && error.name === 'AbortError') return; }
      }
      const link = document.createElement('a');
      link.href = result.url; link.download = file.name;
      document.body.append(link); link.click(); link.remove();
    } catch { setSaveFailed(true); }
  }
  return <div className="od-memory-card">
    <h3>나만의 기념 카드</h3>
    {result ? <img src={result.url} alt="내 아바타와 꽃, 축하 메시지가 담긴 기념 카드" />
      : <p>{failed ? '카드를 만들지 못했어요.' : request ? '카드를 만들고 있어요…' : '내 아바타와 심은 꽃, 축하 메시지를 기념 카드로 간직해요.'}</p>}
    {result ? <button type="button" className="od-primary-button" onClick={() => void save()}>기념 카드 저장하기</button>
      : <button type="button" className="od-primary-button" disabled={props.flowerState !== 'ready' || Boolean(request && !failed)} onClick={() => { setFailed(false); setRequest(n => n + 1); }}>{failed ? '다시 만들기' : request ? '만드는 중…' : '기념 카드 만들기'}</button>}
    {saveFailed && <p role="alert">저장하지 못했어요. 다시 시도해 주세요.</p>}
  </div>;
}
