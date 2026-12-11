/**
 * The arch in front of the garden (G1): GAR-007 at an integer scale, the chosen
 * avatar standing in its opening. Only approved assets are drawn.
 */
import type { AvatarSlot } from '@contracts/guest-identity';
import { assetUrl, type Boot } from '../boot';
import { AvatarPreview } from '../avatar/AvatarPreview';

const ARCH_SIZE = 96;
export const ARCH_SCALE = 3;

export interface ArchEntrySceneProps {
  readonly boot: Boot;
  readonly parts: Readonly<Record<AvatarSlot, string>> | null;
  readonly passing: boolean;
  readonly avatarLabel: string;
}

export function ArchEntryScene({ boot, parts, passing, avatarLabel }: ArchEntrySceneProps) {
  const arch = assetUrl(boot, 'GAR-007');
  return (
    <div
      className={`od-arch-scene${passing ? ' od-arch-scene--passing' : ''}`}
      data-testid="arch-scene"
    >
      <div
        className="od-arch-frame"
        style={{ width: ARCH_SIZE * ARCH_SCALE, height: ARCH_SIZE * ARCH_SCALE }}
      >
        {arch && (
          <img
            src={arch}
            alt=""
            className="od-pixel od-arch-image"
            width={ARCH_SIZE * ARCH_SCALE}
            height={ARCH_SIZE * ARCH_SCALE}
          />
        )}
        {parts && (
          <div className="od-arch-avatar">
            <AvatarPreview
              parts={parts}
              approvedAssetIds={boot.avatars.approvedAssetIds}
              scale={ARCH_SCALE}
              label={avatarLabel}
            />
          </div>
        )}
      </div>
    </div>
  );
}
