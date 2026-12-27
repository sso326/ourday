/**
 * Other guests as this browser sees them. Moves of one guest with a smaller
 * server sequence than the last applied one are dropped (W3-5, BR5.8).
 */
import type { AvatarConfig } from '@contracts/guest-identity';
import type { Position } from '@contracts/garden-realtime';
import type { PresenceSnapshot } from '@contracts/presence-read';

export interface RemoteGuest {
  readonly guestId: string;
  readonly nickname: string;
  readonly avatar: AvatarConfig;
  readonly position: Position;
  readonly seq: number;
}

export type RemoteChange =
  | { type: 'reset'; guests: RemoteGuest[] }
  | { type: 'joined'; guest: RemoteGuest }
  | { type: 'moved'; guestId: string; position: Position }
  | { type: 'left'; guestId: string }
  | { type: 'none' };

export class RemoteGuests {
  private readonly guests = new Map<string, RemoteGuest>();

  /** `selfId` null (the venue screen) keeps every guest. */
  constructor(private readonly selfId: string | null) {}

  list(): RemoteGuest[] {
    return [...this.guests.values()];
  }

  /** Everyone in the snapshot except me (everyone when there is no me). */
  reset(snapshot: PresenceSnapshot, seq: number): RemoteChange {
    this.guests.clear();
    for (const g of snapshot.guests) {
      if (g.guestId === this.selfId) continue;
      this.guests.set(g.guestId, { ...g, seq });
    }
    return { type: 'reset', guests: this.list() };
  }

  joined(guest: Omit<RemoteGuest, 'seq'>, seq: number): RemoteChange {
    if (guest.guestId === this.selfId) return { type: 'none' };
    const entry = { ...guest, seq };
    this.guests.set(guest.guestId, entry);
    return { type: 'joined', guest: entry };
  }

  avatarChanged(guestId: string, avatar: AvatarConfig, seq: number): boolean {
    const current = this.guests.get(guestId);
    if (!current || seq <= current.seq) return false;
    this.guests.set(guestId, { ...current, avatar, seq });
    return true;
  }

  moved(guestId: string, position: Position, seq: number): RemoteChange {
    const current = this.guests.get(guestId);
    if (!current || seq <= current.seq) return { type: 'none' };
    this.guests.set(guestId, { ...current, position, seq });
    return { type: 'moved', guestId, position };
  }

  left(guestId: string): RemoteChange {
    return this.guests.delete(guestId) ? { type: 'left', guestId } : { type: 'none' };
  }
}
