/**
 * Venue screen start (composition only; U6 BR3.3). The server serves this page only on
 * /admin/venue after the admin check, with the approved asset list in its boot data.
 * U1's venue garden gets U6's garden layer (bloom, couple, VenueOverlay) and its realtime
 * subscription. U4's flower layer is not handed over: it reads /api/flowers with a guest
 * cookie, which the venue screen does not have (a U4 follow-up; see the U6 README).
 */
import { mountVenueGarden } from '../../../units/u1-first-slice/client/index';
import { createU6VenuePieces } from '../../../units/u6-festival/client/venue/register-venue-pieces';
import { readVenueBoot } from '../../../units/u6-festival/client/venue/venue-boot';

const root = document.getElementById('venue-root');
if (root) {
  const { assets } = readVenueBoot(document);
  const u6 = createU6VenuePieces({ assets });
  mountVenueGarden(root, { layers: u6.layers, subscriptions: u6.subscriptions, assets });
}
