// Optional, device-local visits; the planted flower is always read from U4.
export const VISIT_STAMPS = ['fountain', 'photo', 'album'] as const;
export type VisitStamp = typeof VISIT_STAMPS[number];
const current = new Map<string, Set<VisitStamp>>();
const key = (guestId: string) => `ourday:visits:v1:${guestId}`;

export function readVisitStamps(guestId: string): ReadonlySet<VisitStamp> {
  const result = new Set(current.get(guestId));
  try {
    const values: unknown = JSON.parse(localStorage.getItem(key(guestId)) ?? '[]');
    if (Array.isArray(values)) for (const stamp of VISIT_STAMPS) if (values.includes(stamp)) result.add(stamp);
  } catch { /* storage can be blocked; keep the current page's visits */ }
  return result;
}

export function markVisit(guestId: string, stamp: VisitStamp): void {
  const stamps = new Set(readVisitStamps(guestId));
  stamps.add(stamp);
  current.set(guestId, stamps);
  try { localStorage.setItem(key(guestId), JSON.stringify([...stamps])); } catch { /* page-only fallback */ }
}
