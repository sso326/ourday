/**
 * U2 guest app composition: registers the C4 pieces ("청첩장 보기" and "내 정보"
 * top buttons with their sheets) and returns the screen pieces apps/web hands to
 * U1's mountGuestApp (G2, G8, G1 privacy notice and "코드로 이어 하기", the top bar
 * before the garden, the garden overlay, reconnect and G7). U2 never imports U1:
 * the shapes below match U1's GuestAppExtensions structurally.
 */
import type { ComponentType, ReactNode } from 'react';
import type { GardenState, WeddingInfo } from '@contracts/garden-state';
import type { GuestAppSlots, StatusChipState } from '@contracts/guest-app-slots';
import type { GuestProfile } from '@contracts/guest-identity';
import { createRecoveryCodeEntry } from './entry/RecoveryCodeEntry';
import { EntryPrivacyNotice } from './entry/PrivacyNotice';
import { createReturningEntry } from './entry/ReturningEntry';
import {
  INVITATION_TOP_BUTTON,
  MY_INFO_SHEET_ID,
  MY_INFO_TOP_BUTTON,
  WEDDING_INFO_SHEET_ID,
} from './info/InvitationButton';
import { createEntryInvitationBar, createWeddingInfoSheet } from './info/WeddingInfoSheet';
import { createGardenOverlay, createMyInfoSheet } from './myinfo/MyInfoSheet';
import { createRecoveryApi, type RecoveryApi } from './myinfo/recovery-api';
import { makeReconnectView } from './status/DisconnectedSheet';
import { createGardenFullScreen } from './status/GardenFullScreen';
import { createLoadFailedScreen } from './status/LoadFailedScreen';
import { createReconnectController } from './status/reconnect-controller';
import { browserStorage, createCurrentGuestStore, type U2ClientDeps } from './u2-context';

export interface RegisterU2Options {
  readonly MemoryPanel?: U2ClientDeps['MemoryPanel'];
  readonly AvatarEditor?: U2ClientDeps['AvatarEditor'];
  readonly api?: RecoveryApi;
  readonly localStorage?: Storage | null;
  readonly sessionStorage?: Storage | null;
  readonly reload?: () => void;
}

interface GardenReconnectHooks {
  reconnect(): void;
  setStatusChip(state: StatusChipState): void;
}

export interface U2GardenPieces {
  readonly createReconnect: (hooks: GardenReconnectHooks) => {
    connected(): void;
    dropped(): void;
    dispose(): void;
    readonly View: ComponentType<{ readonly gardenState: GardenState | null }>;
  };
  readonly GardenFull: ComponentType<{
    readonly gardenState: GardenState | null;
    readonly onRetry: () => void;
  }>;
}

export interface U2GuestAppPieces {
  readonly LoadFailedScreen: ComponentType<{
    readonly weddingInfo: WeddingInfo | null;
    readonly reload: () => void;
  }>;
  readonly ReturningEntry: ComponentType<{
    readonly guest: GuestProfile;
    readonly gardenState: GardenState;
    readonly scene: ReactNode;
    readonly onEnter: () => void;
  }>;
  readonly EntryTopBar: ComponentType<{ readonly gardenState: GardenState | null }>;
  readonly PrivacyNotice: ComponentType<{ readonly gardenState: GardenState }>;
  readonly RecoveryEntry: ComponentType<{ readonly gardenState: GardenState | null }>;
  readonly GardenOverlay: ComponentType<{
    readonly self: GuestProfile;
    readonly firstVisit: boolean;
    readonly gardenState: GardenState | null;
  }>;
  readonly garden: U2GardenPieces;
}

function mustRegister(result: { ok: boolean }, what: string): void {
  // A duplicate id is a composition mistake: fail at start, never half-registered.
  if (!result.ok) throw new Error(`U2 could not register ${what}`);
}

export function registerU2(slots: GuestAppSlots, options: RegisterU2Options = {}): U2GuestAppPieces {
  const deps: U2ClientDeps = {
    api: options.api ?? createRecoveryApi(),
    localStorage:
      options.localStorage === undefined ? browserStorage('localStorage') : options.localStorage,
    sessionStorage:
      options.sessionStorage === undefined
        ? browserStorage('sessionStorage')
        : options.sessionStorage,
    reload: options.reload ?? (() => window.location.assign('/garden')),
    guests: createCurrentGuestStore(),
    ...(options.MemoryPanel ? { MemoryPanel: options.MemoryPanel } : {}),
    ...(options.AvatarEditor ? { AvatarEditor: options.AvatarEditor } : {}),
  };

  mustRegister(slots.registerTopButton(INVITATION_TOP_BUTTON), 'the wedding info button');
  mustRegister(
    slots.registerSheet({ id: WEDDING_INFO_SHEET_ID, component: createWeddingInfoSheet(deps) }),
    'the wedding info sheet',
  );
  mustRegister(slots.registerTopButton(MY_INFO_TOP_BUTTON), 'the my info button');
  mustRegister(
    slots.registerSheet({ id: MY_INFO_SHEET_ID, component: createMyInfoSheet(deps) }),
    'the my info sheet',
  );

  return {
    LoadFailedScreen: createLoadFailedScreen(deps),
    ReturningEntry: createReturningEntry(deps),
    EntryTopBar: createEntryInvitationBar(deps),
    PrivacyNotice: EntryPrivacyNotice,
    RecoveryEntry: createRecoveryCodeEntry(deps),
    GardenOverlay: createGardenOverlay(deps),
    garden: {
      createReconnect(hooks) {
        const controller = createReconnectController({
          reconnect: hooks.reconnect,
          setStatusChip: hooks.setStatusChip,
        });
        return {
          connected: () => controller.connected(),
          dropped: () => controller.dropped(),
          dispose: () => controller.dispose(),
          View: makeReconnectView(controller, deps),
        };
      },
      GardenFull: createGardenFullScreen(deps),
    },
  };
}
