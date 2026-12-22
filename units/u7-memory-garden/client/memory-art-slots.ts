/**
 * The Memory Garden picture table (code generation plan Step 10, Step 15; rules.md BR3.2,
 * BR3.3). Every picture U7 draws comes from this table, and only catalog entries that are
 * approved AND list `memory` in their usage may fill a slot (project.md Forbidden, team.md
 * Code Style). A null slot is not drawn: the screen then shows the usual garden and the text
 * banner. The build test (tests/build/assets.test.ts) checks every id here.
 *
 * Both owners approved the pictures and their `memory` usage: GAR-009, GAR-010, MEM-001 and
 * MEM-002 on 2026-12-17 (docs/asset-review/batch-05/README.md), CHR-008 and CHR-009 on
 * 2026-12-22.
 * Pure data with no browser code, so the server reads the farewell slot from here too.
 */
import type { MemoryArtSlots } from '../domain/memory-view';

export type { FileArt, MemoryArtSlots, SheetArt, SpriteArt } from '../domain/memory-view';

const COUPLE_SIZE = { width: 32, height: 48 } as const;

export const MEMORY_ART: MemoryArtSlots = {
  bloom: { asset: 'GAR-009', frame: 2, size: { width: 96, height: 96 } },
  pathPetals: { asset: 'GAR-010', file: 'plum-petals-path.png', frameSize: 32, frames: 4 },
  // Frame 0 is idle0 facing front (CHR-008 / CHR-009 sheet layout).
  bride: { asset: 'CHR-008', frame: 0, size: COUPLE_SIZE },
  groom: { asset: 'CHR-009', frame: 0, size: COUPLE_SIZE },
  bannerOrnament: { asset: 'MEM-001' },
  farewell: { asset: 'MEM-002' },
};

/** Every asset id the table names (for the approval check). */
export function memoryArtAssetIds(art: MemoryArtSlots): string[] {
  const ids = [
    art.bloom?.asset,
    art.pathPetals?.asset,
    art.bride?.asset,
    art.groom?.asset,
    art.bannerOrnament?.asset,
    art.farewell?.asset,
  ];
  return [...new Set(ids.filter((id): id is string => id !== undefined))];
}
