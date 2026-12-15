/**
 * Test data written straight into the store (unit-test-instructions "테스트 데이터"):
 * for example 360 flowers for the "garden full" case, without registering 360 guests.
 * Rows use made-up guest ids; U4's tables have no foreign key to U1's.
 */
import { randomUUID } from 'node:crypto';
import { computeFlowerSpots, type FlowerSpot } from '../../domain/flower-spots';
import type { Queryable } from '../../server/db/queryable';

export function allSpots(): readonly FlowerSpot[] {
  const spots = computeFlowerSpots();
  if (!spots.ok) throw new Error(`flower spots: ${spots.error.message}`);
  return spots.value;
}

/** Inserts one flower per spot for the first `count` spots (fill order), skipping `skip`. */
export async function seedFlowers(
  db: Queryable,
  count: number,
  options: { skip?: readonly string[]; plantedAt?: string } = {},
): Promise<string[]> {
  const skip = new Set(options.skip ?? []);
  const spots = allSpots()
    .filter((s) => !skip.has(s.spotId))
    .slice(0, count);
  for (const spot of spots) {
    await db.query(
      'INSERT INTO flower (flower_id, guest_id, spot_id, planted_at) VALUES ($1, $2, $3, $4)',
      [
        randomUUID(),
        `seed-guest-${spot.spotId}`,
        spot.spotId,
        options.plantedAt ?? '2027-01-04T00:00:00Z',
      ],
    );
  }
  return spots.map((s) => s.spotId);
}
