/**
 * C1 guest identity (owner U1). Consumers: U2, U3, U4, U5.
 * Browser credentials are stored as hashes only (ADR-008).
 */
import { z } from 'zod';
import type { AdminId, GuestId, Result } from './common';

export const AVATAR_UPDATE_PATH = '/api/guests/me/avatar';

/** The six avatar slots (garden-avatar.md §2, entities.md AvatarConfig). */
export const AVATAR_SLOTS = [
  'skinTone',
  'hairStyle',
  'hairColor',
  'outfit',
  'outfitColor',
  'accessory',
] as const;
export type AvatarSlot = (typeof AVATAR_SLOTS)[number];

const partId = z.string().min(1).max(64);

/** All six slots are required; unknown slots are dropped (BR3.1). */
export const avatarPartsSchema = z.object({
  skinTone: partId,
  hairStyle: partId,
  hairColor: partId,
  outfit: partId,
  outfitColor: partId,
  accessory: partId,
});

export const avatarConfigSchema = z.object({
  /** One of the approved presets. */
  presetId: z.string().min(1).max(64),
  parts: avatarPartsSchema,
});
export type AvatarConfig = z.infer<typeof avatarConfigSchema>;

export const guestProfileSchema = z.object({
  guestId: z.string().min(1),
  /** 2..8 graphemes after BR2.1 clean-up, shown as-is (text only, BR2.6). */
  nickname: z.string().min(1),
  avatar: avatarConfigSchema,
  createdAt: z.iso.datetime(),
});
export type GuestProfile = z.infer<typeof guestProfileSchema>;

export const CREDENTIAL_KINDS = ['browser', 'recovery'] as const;
export type CredentialKind = (typeof CREDENTIAL_KINDS)[number];

/** Minimal request shape: identity is read from the Cookie header only (BR4.5). */
export interface HttpRequest {
  readonly headers: Readonly<Record<string, string | string[] | undefined>>;
}

export const GUEST_IDENTITY_ERRORS = {
  NO_CREDENTIAL: 'NO_CREDENTIAL',
  CREDENTIAL_REVOKED: 'CREDENTIAL_REVOKED',
  CREDENTIAL_EXPIRED: 'CREDENTIAL_EXPIRED',
  NOT_FOUND: 'NOT_FOUND',
  NOT_ADMIN: 'NOT_ADMIN',
  INVALID_CREDENTIAL: 'INVALID_CREDENTIAL',
  LOCKED: 'LOCKED',
  INTERNAL: 'INTERNAL',
} as const;

export interface IssuedCredential {
  /** Returned once; only its hash is stored. */
  readonly secret: string;
  readonly expiresAt: string | null;
}

export interface GuestIdentityApi {
  /** Errors: NO_CREDENTIAL, CREDENTIAL_REVOKED, CREDENTIAL_EXPIRED. Every guest-side server action calls this first. */
  getGuestFromRequest(request: HttpRequest): Promise<Result<GuestProfile>>;
  /** Errors: NOT_FOUND. */
  getGuest(guestId: GuestId): Promise<Result<GuestProfile>>;
  /** Call only after C6 requireAdmin passed. Errors: NOT_ADMIN. */
  listGuests(adminId: AdminId): Promise<Result<GuestProfile[]>>;
  /** Errors: NOT_FOUND (also for a guest whose access is blocked, BR4.7). */
  issueCredential(guestId: GuestId, kind: CredentialKind): Promise<Result<IssuedCredential>>;
  /** Errors: INVALID_CREDENTIAL, CREDENTIAL_REVOKED, LOCKED (LOCKED is decided by U2 before this call). */
  verifyCredential(kind: CredentialKind, secret: string): Promise<Result<{ guestId: GuestId }>>;
  /** Used by the C7 revoke-access step. */
  revokeCredentials(guestId: GuestId): Promise<Result<{ revoked: number }>>;
}
