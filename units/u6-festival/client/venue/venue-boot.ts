/**
 * Reads the approved asset list the server put in the venue page
 * (`<script id="ourday-venue" type="application/json">`). Checked like any input; a page
 * without it gets an empty list, so nothing but the plain garden and Paper cards is drawn.
 */
import { z } from 'zod';
import type { ApprovedAsset } from '../asset-url';

export const VENUE_BOOT_ELEMENT_ID = 'ourday-venue';

const bootSchema = z.object({
  assets: z.array(z.object({ id: z.string(), path: z.string() })),
});

export function readVenueBoot(doc: Document): { assets: ApprovedAsset[] } {
  const text = doc.getElementById(VENUE_BOOT_ELEMENT_ID)?.textContent;
  if (!text) return { assets: [] };
  try {
    const parsed = bootSchema.safeParse(JSON.parse(text));
    return parsed.success ? { assets: parsed.data.assets } : { assets: [] };
  } catch {
    return { assets: [] };
  }
}
