/**
 * Guest app root: the arch entry (G1) until the guest is known, then the shell
 * with the garden (G4). The garden state is only read (BR8.1).
 *
 * U2 pieces ([Q5] A) come in through `extensions` (apps/web hands them over, so
 * U1 never imports the U2 folder). With them:
 * - no garden state in the page, or a garden that cannot load, shows G8 (U2 BR1.6);
 * - a known guest first sees G2 "다시 오셨네요" and enters with one press (U2 BR1.1);
 * - G1 and G2 carry U2's top bar ("청첩장 보기", U2 BR2.2), G1 the privacy notice
 *   and "코드로 이어 하기";
 * - the garden gets U2's reconnect, G7 and an overlay (recovery code, U2 BR3.4).
 * Without extensions the U1 behaviour is unchanged.
 */
import { useCallback, useState, type ComponentType, type ReactNode } from 'react';
import type { GardenState, WeddingInfo } from '@contracts/garden-state';
import type { AvatarConfig, GuestProfile } from '@contracts/guest-identity';
import type { Boot } from './boot';
import { ArchEntryScene } from './entry/ArchEntryScene';
import { lookSummary } from './entry/AvatarCustomizeSheet';
import { EntryScreen, type EntryScreenProps } from './entry/EntryScreen';
import {
  GardenScreen,
  type GardenExtensions,
  type GardenScreenProps,
} from './garden/GardenScreen';
import { GuestAppShell } from './shell/GuestAppShell';
import type { SlotRegistry } from './shell/slots';

export interface LoadFailedScreenProps {
  /** From the page, else null (the piece may fall back to its device copy). */
  readonly weddingInfo: WeddingInfo | null;
  readonly reload: () => void;
}

export interface ReturningEntryProps {
  readonly guest: GuestProfile;
  readonly gardenState: GardenState;
  /** The arch with the guest's last look, drawn by U1. */
  readonly scene: ReactNode;
  readonly onEnter: () => void;
}

export interface EntryPieceProps {
  readonly gardenState: GardenState | null;
}

export interface PrivacyNoticeProps {
  readonly gardenState: GardenState;
}

export interface GardenOverlayProps {
  readonly self: GuestProfile;
  readonly firstVisit: boolean;
  readonly gardenState: GardenState | null;
}

/** Optional screen pieces from other Units (U2), handed in at composition. */
export interface GuestAppExtensions {
  readonly LoadFailedScreen?: ComponentType<LoadFailedScreenProps>;
  readonly ReturningEntry?: ComponentType<ReturningEntryProps>;
  readonly EntryTopBar?: ComponentType<EntryPieceProps>;
  readonly PrivacyNotice?: ComponentType<PrivacyNoticeProps>;
  readonly RecoveryEntry?: ComponentType<EntryPieceProps>;
  readonly GardenOverlay?: ComponentType<GardenOverlayProps>;
  readonly garden?: GardenExtensions;
}

export interface GuestAppProps {
  readonly boot: Boot;
  readonly slots: SlotRegistry;
  readonly extensions?: GuestAppExtensions;
  /** Test seams; production uses the defaults. */
  readonly register?: EntryScreenProps['register'];
  readonly passingMs?: number;
  readonly viewportFactory?: GardenScreenProps['viewportFactory'];
  readonly connectionOptions?: GardenScreenProps['connectionOptions'];
  readonly reload?: () => void;
}

interface Entered {
  readonly guest: GuestProfile;
  readonly firstVisit: boolean;
  readonly adjustedSlots: readonly string[];
}

const reloadGardenPage = () => window.location.assign('/garden');

export function GuestApp({
  boot,
  slots,
  extensions = {},
  register,
  passingMs,
  viewportFactory,
  connectionOptions,
  reload,
}: GuestAppProps) {
  const [entered, setEntered] = useState<Entered | null>(
    boot.guest ? { guest: boot.guest, firstVisit: false, adjustedSlots: [] } : null,
  );
  const [gardenState, setGardenState] = useState<GardenState | null>(boot.gardenState);
  const [loadFailed, setLoadFailed] = useState(false);
  const [returnConfirmed, setReturnConfirmed] = useState(false);
  const onEntered = useCallback((guest: GuestProfile, adjustedSlots: readonly string[]) => {
    setEntered({ guest, firstVisit: true, adjustedSlots });
  }, []);
  const onSelfAvatarChanged = useCallback((avatar: AvatarConfig) => {
    setEntered((current) => current && JSON.stringify(current.guest.avatar) !== JSON.stringify(avatar)
      ? { ...current, guest: { ...current.guest, avatar } }
      : current);
  }, []);
  const onLoadFailed = useCallback(() => setLoadFailed(true), []);
  const {
    LoadFailedScreen,
    ReturningEntry,
    EntryTopBar,
    PrivacyNotice,
    RecoveryEntry,
    GardenOverlay,
  } = extensions;

  if (LoadFailedScreen && (boot.gardenState === null || loadFailed)) {
    return (
      <LoadFailedScreen
        weddingInfo={gardenState?.weddingInfo ?? null}
        reload={reload ?? reloadGardenPage}
      />
    );
  }

  const topBar = EntryTopBar ? <EntryTopBar gardenState={gardenState} /> : null;

  if (!entered) {
    return (
      <>
        {topBar}
        <EntryScreen
          boot={boot}
          onEntered={onEntered}
          {...(register ? { register } : {})}
          {...(passingMs !== undefined ? { passingMs } : {})}
          {...(PrivacyNotice && gardenState
            ? { privacyNotice: <PrivacyNotice gardenState={gardenState} /> }
            : {})}
          {...(RecoveryEntry ? { recoveryEntry: <RecoveryEntry gardenState={gardenState} /> } : {})}
        />
      </>
    );
  }

  if (ReturningEntry && !entered.firstVisit && !returnConfirmed && gardenState) {
    const parts = entered.guest.avatar.parts;
    return (
      <>
        {topBar}
        <ReturningEntry
          guest={entered.guest}
          gardenState={gardenState}
          scene={
            <ArchEntryScene boot={boot} parts={parts} passing={false} avatarLabel={lookSummary(parts)} />
          }
          onEnter={() => setReturnConfirmed(true)}
        />
      </>
    );
  }

  return (
    <GuestAppShell slots={slots} boot={boot} gardenState={gardenState}>
      <GardenScreen
        boot={boot}
        self={entered.guest}
        firstVisit={entered.firstVisit}
        adjustedSlots={entered.adjustedSlots}
        slots={slots}
        onGardenState={setGardenState}
        onSelfAvatarChanged={onSelfAvatarChanged}
        gardenState={gardenState}
        {...(extensions.garden ? { extensions: extensions.garden } : {})}
        {...(LoadFailedScreen ? { onLoadFailed } : {})}
        {...(viewportFactory ? { viewportFactory } : {})}
        {...(connectionOptions ? { connectionOptions } : {})}
        {...(reload ? { reload } : {})}
      />
      {GardenOverlay && (
        <GardenOverlay
          self={entered.guest}
          firstVisit={entered.firstVisit}
          gardenState={gardenState}
        />
      )}
    </GuestAppShell>
  );
}
