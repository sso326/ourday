/**
 * The Memory Garden picture table as it will be once both people add usage memory to GAR-009
 * and GAR-010 and approve MEM-001 (code generation plan Step 10). The real table
 * (client/memory-art-slots.ts) keeps those slots empty until then; screen tests pass this one
 * to check the drawing, and the real one to check that nothing is drawn now (BR3.2, BR3.3).
 */
import type { MemoryArtSlots } from '../../client/memory-art-slots';

export const PLANNED_MEMORY_ART: MemoryArtSlots = {
  bloom: { asset: 'GAR-009', frame: 2, size: { width: 96, height: 96 } },
  pathPetals: { asset: 'GAR-010', file: 'plum-petals-path.png', frameSize: 32, frames: 4 },
  bannerOrnament: { asset: 'MEM-001' },
  farewell: null,
};
