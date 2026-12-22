/**
 * A Memory Garden picture table with nothing in it: what the screen falls back to when no
 * picture may be used (BR3.2, BR3.3). The other screen tests use the real table (MEMORY_ART).
 */
import type { MemoryArtSlots } from '../../client/memory-art-slots';

export const EMPTY_MEMORY_ART: MemoryArtSlots = {
  bloom: null,
  pathPetals: null,
  bride: null,
  groom: null,
  bannerOrnament: null,
  farewell: null,
};
