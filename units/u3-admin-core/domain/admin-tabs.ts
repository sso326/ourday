/**
 * Admin console ordering and search (BR5.1, BR5.3). Pure; used by the server
 * (record-count columns, guest list) and the admin bundle (tabs, search).
 */

export interface OrderedSlot {
  readonly id: string;
  readonly order: number;
}

/** BR5.1: order ascending, then id (plain code-unit comparison, so it never depends on locale). */
export function sortSlots<T extends OrderedSlot>(items: readonly T[]): T[] {
  return [...items].sort((a, b) =>
    a.order !== b.order ? a.order - b.order : a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
}

/** A registration needs a non-empty id and label and an integer order. */
export function isValidSlot(item: { id: unknown; order: unknown; label: unknown }): boolean {
  return (
    typeof item.id === 'string' &&
    item.id.trim().length > 0 &&
    typeof item.label === 'string' &&
    item.label.trim().length > 0 &&
    typeof item.order === 'number' &&
    Number.isInteger(item.order)
  );
}

const fold = (value: string) => value.normalize('NFC').toLowerCase();

/** BR5.3: the NFC, lower-cased nickname contains the NFC, lower-cased query. Blank matches all. */
export function nicknameMatches(nickname: string, query: string): boolean {
  const q = fold(query.trim());
  return q.length === 0 || fold(nickname).includes(q);
}

/** BR5.3: guests who came in later first; the same time by guestId. */
export function sortGuestsNewestFirst<T extends { guestId: string; createdAt: string }>(
  guests: readonly T[],
): T[] {
  return [...guests].sort((a, b) => {
    const ta = Date.parse(a.createdAt);
    const tb = Date.parse(b.createdAt);
    if (ta !== tb) return tb - ta;
    return a.guestId < b.guestId ? -1 : a.guestId > b.guestId ? 1 : 0;
  });
}
