/**
 * What the U2 screen pieces share: the recovery API, the browser's storage, a way
 * to reload the garden page, and who the current guest is (so "내 정보" knows
 * whose code to show). Made once by register-u2.ts.
 */
import type { ComponentType } from 'react';
import type { GardenState } from '@contracts/garden-state';
import type { GuestProfile } from '@contracts/guest-identity';
import type { RecoveryApi } from './myinfo/recovery-api';

export interface U2ClientDeps {
  readonly api: RecoveryApi;
  /** null when the browser blocks storage; pieces then behave as if nothing is stored. */
  readonly localStorage: Storage | null;
  readonly sessionStorage: Storage | null;
  /** Reopens the garden page (W2, W5 step 6). */
  readonly reload: () => void;
  readonly guests: CurrentGuestStore;
  readonly MemoryPanel?: ComponentType<{ guest: GuestProfile; gardenState: GardenState | null }>;
  readonly AvatarEditor?: ComponentType<{ guest: GuestProfile; onSaved: (guest: GuestProfile) => void; onCancel: () => void }>;
}

export interface CurrentGuestStore {
  get(): GuestProfile | null;
  set(guest: GuestProfile): void;
  subscribe(listener: () => void): () => void;
}

export function createCurrentGuestStore(): CurrentGuestStore {
  let current: GuestProfile | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set(guest) {
      if (current?.guestId === guest.guestId && current.nickname === guest.nickname && JSON.stringify(current.avatar) === JSON.stringify(guest.avatar)) return;
      current = guest;
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** The browser's storage, or null when reading it throws (private modes, blocked cookies). */
export function browserStorage(kind: 'localStorage' | 'sessionStorage'): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window[kind];
  } catch {
    return null;
  }
}
