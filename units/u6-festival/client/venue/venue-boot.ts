/**
 * Reads the approved asset list the server put in the venue page
 * (`<script id="ourday-venue" type="application/json">`). Checked like any input; a page
 * without it gets an empty list, so nothing but the plain garden and Paper cards is drawn.
 */
import { z } from 'zod';
import type { ApprovedAsset } from '../asset-url';

export const VENUE_BOOT_ELEMENT_ID = 'ourday-venue';

const bootSchema = z.object({
  assets: z.array(
    z.object({ id: z.string(), path: z.string(), files: z.array(z.string()).optional() }),
  ),
});

export function readVenueBoot(doc: Document): { assets: ApprovedAsset[] } {
  const text = doc.getElementById(VENUE_BOOT_ELEMENT_ID)?.textContent;
  if (!text) return { assets: [] };
  try {
    const parsed = bootSchema.safeParse(JSON.parse(text));
    if (!parsed.success) return { assets: [] };
    // A folder entry keeps its file list (C4 file rule); a single file has none.
    const assets = parsed.data.assets.map(({ id, path, files }) =>
      files === undefined ? { id, path } : { id, path, files },
    );
    return { assets };
  } catch {
    return { assets: [] };
  }
}
