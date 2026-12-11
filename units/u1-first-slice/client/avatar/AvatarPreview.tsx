/**
 * Shows one composed avatar frame (front, idle 0) at an integer scale.
 * Draws nothing while any needed asset is unapproved (BR3.3): no placeholder art.
 */
import { useEffect, useRef, useState } from 'react';
import type { AvatarSlot } from '@contracts/guest-identity';
import { canCompose, composeAvatar, FRAME_HEIGHT, FRAME_WIDTH, loadImage } from './compose';

export interface AvatarPreviewProps {
  readonly parts: Readonly<Record<AvatarSlot, string>>;
  readonly approvedAssetIds: readonly string[];
  readonly scale: number;
  readonly label: string;
}

export function AvatarPreview({ parts, approvedAssetIds, scale, label }: AvatarPreviewProps) {
  const target = useRef<HTMLCanvasElement>(null);
  const [drawn, setDrawn] = useState(false);
  const approved = new Set(approvedAssetIds);
  const possible = canCompose(parts, approved);
  const key = JSON.stringify(parts);

  useEffect(() => {
    let cancelled = false;
    setDrawn(false);
    if (!possible) return;
    void composeAvatar(parts, {
      approvedAssetIds: new Set(approvedAssetIds),
      loadLayer: loadImage,
      createCanvas: () => document.createElement('canvas'),
    }).then((sheet) => {
      const canvas = target.current;
      const context = canvas?.getContext('2d');
      if (cancelled || !sheet || !canvas || !context) return;
      context.imageSmoothingEnabled = false;
      context.clearRect(0, 0, FRAME_WIDTH, FRAME_HEIGHT);
      context.drawImage(sheet, 0, 0, FRAME_WIDTH, FRAME_HEIGHT, 0, 0, FRAME_WIDTH, FRAME_HEIGHT);
      setDrawn(true);
    });
    return () => {
      cancelled = true;
    };
    // `key` stands for `parts`; approved ids never change while the page is open.
  }, [key, possible]);

  if (!possible) return null;
  return (
    <canvas
      ref={target}
      role="img"
      aria-label={label}
      data-testid="avatar-preview"
      data-drawn={drawn ? 'yes' : 'no'}
      className="od-pixel"
      width={FRAME_WIDTH}
      height={FRAME_HEIGHT}
      style={{ width: FRAME_WIDTH * scale, height: FRAME_HEIGHT * scale }}
    />
  );
}
