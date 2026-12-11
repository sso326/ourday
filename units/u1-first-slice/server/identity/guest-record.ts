import type { AvatarConfig, GuestProfile } from '@contracts/guest-identity';

/** Row shape of the guest table (snake_case as stored). */
export interface GuestRow {
  guest_id: string;
  nickname: string;
  nickname_key: string;
  avatar: AvatarConfig;
  created_at: Date;
  access_blocked_at: Date | null;
}

export interface GuestRecord {
  readonly guestId: string;
  readonly nickname: string;
  readonly nicknameKey: string;
  readonly avatar: AvatarConfig;
  readonly createdAt: Date;
  readonly accessBlockedAt: Date | null;
}

export function toGuestRecord(row: GuestRow): GuestRecord {
  return {
    guestId: row.guest_id,
    nickname: row.nickname,
    nicknameKey: row.nickname_key,
    avatar: row.avatar,
    createdAt: new Date(row.created_at),
    accessBlockedAt: row.access_blocked_at === null ? null : new Date(row.access_blocked_at),
  };
}

/** The public profile (C1 GuestProfile). Never includes keys or hashes. */
export function toProfile(record: GuestRecord): GuestProfile {
  return {
    guestId: record.guestId,
    nickname: record.nickname,
    avatar: record.avatar,
    createdAt: record.createdAt.toISOString(),
  };
}
