/**
 * Venue screen start (composition only; U6 BR3.3). The server serves this page only on
 * /admin/venue after the admin check, with the approved asset list (folder entries with
 * their files) in its boot data. U1's venue garden gets:
 * - U6's garden layer (bloom, couple, path petals, VenueOverlay) and realtime subscription;
 * - U4's venue flower layer and subscription (the guests' flowers, read with the admin
 *   cookie from /admin/api/flowers, no taps; added by the U6 follow-up contract change, #24).
 */
import { mountVenueGarden } from '../../../units/u1-first-slice/client/index';
import { createU4VenuePieces } from '../../../units/u4-flowers-messages/client/venue-pieces';
import { createU6VenuePieces } from '../../../units/u6-festival/client/venue/register-venue-pieces';
import { readVenueBoot } from '../../../units/u6-festival/client/venue/venue-boot';

const root = document.getElementById('venue-root');
if (root) {
  const { assets } = readVenueBoot(document);
  const u6 = createU6VenuePieces({ assets });
  const u4 = createU4VenuePieces({ assets });
  mountVenueGarden(root, {
    layers: [...u6.layers, ...u4.layers],
    subscriptions: [...u6.subscriptions, ...u4.subscriptions],
    assets,
  });
}
