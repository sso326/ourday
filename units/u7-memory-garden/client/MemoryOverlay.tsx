/**
 * The memory layer's screen part: it passes the garden state to the layer (which draws the
 * bloom and petals on the garden) and shows the banner in Memory Garden only (BR3.1).
 */
import { useEffect } from 'react';
import type { GardenState } from '@contracts/garden-state';
import type { GardenOverlayProps } from '@contracts/guest-app-slots';
import { memoryView, type MemoryArtSlots } from '../domain/memory-view';
import type { AssetUrl, MemoryLayer } from './memory-layer';
import { MemoryBanner } from './MemoryBanner';

export function createMemoryOverlay(
  layer: MemoryLayer,
  art: MemoryArtSlots,
  assetUrl: AssetUrl,
  onGardenState?: (state: GardenState) => void,
) {
  const approved = (asset: string, file?: string) => assetUrl(asset, file) !== undefined;
  return function MemoryOverlay({ gardenState }: GardenOverlayProps) {
    useEffect(() => {
      layer.setGardenState(gardenState);
      onGardenState?.(gardenState);
    }, [gardenState]);
    const view = memoryView(gardenState.mode, art, approved);
    if (!view.banner) return null;
    const ornamentUrl =
      view.ornament === null ? undefined : assetUrl(view.ornament.asset, view.ornament.file);
    return (
      <div className="u7-overlay" data-testid="memory-overlay">
        <MemoryBanner ornamentUrl={ornamentUrl} weddingDate={gardenState.weddingInfo.weddingDate} />
      </div>
    );
  };
}
