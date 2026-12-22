/**
 * The Memory Garden picture table (code generation plan Step 10, Step 15; rules.md BR3.2,
 * BR3.3). Every picture U7 draws comes from this table, and only catalog entries that are
 * approved AND list `memory` in their usage may fill a slot (project.md Forbidden, team.md
 * Code Style). A null slot is not drawn: the screen then shows the usual garden and the text
 * banner. The build test (tests/build/assets.test.ts) checks every id here.
 *
 * Now (2026-12-22): no catalog entry has usage memory yet and MEM-001/MEM-002 are not
 * approved, so every slot is empty. Once both people add usage memory to GAR-009 and GAR-010
 * and approve the MEM drafts (Step 10), fill the slots like this:
 *   bloom:          { asset: 'GAR-009', frame: 2, size: { width: 96, height: 96 } }
 *   pathPetals:     { asset: 'GAR-010', file: 'plum-petals-path.png', frameSize: 32, frames: 4 }
 *   bannerOrnament: { asset: 'MEM-001' }   (full-width band, BR3.2)
 *   farewell:       { asset: 'MEM-002' }   (drawn by the server farewell page)
 * Pure data with no browser code, so the server reads the farewell slot from here too.
 */
import type { MemoryArtSlots } from '../domain/memory-view';

export type { FileArt, MemoryArtSlots, SheetArt, SpriteArt } from '../domain/memory-view';

export const MEMORY_ART: MemoryArtSlots = {
  bloom: null,
  pathPetals: null,
  bannerOrnament: null,
  farewell: null,
};

/** Every asset id the table names (for the approval check). */
export function memoryArtAssetIds(art: MemoryArtSlots): string[] {
  const ids = [
    art.bloom?.asset,
    art.pathPetals?.asset,
    art.bannerOrnament?.asset,
    art.farewell?.asset,
  ];
  return [...new Set(ids.filter((id): id is string => id !== undefined))];
}
