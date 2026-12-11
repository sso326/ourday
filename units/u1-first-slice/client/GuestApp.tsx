/**
 * Guest app root: the arch entry (G1) until the guest is known, then the shell
 * with the garden (G4). The garden state is only read (BR8.1).
 */
import { useCallback, useState } from 'react';
import type { GardenState } from '@contracts/garden-state';
import type { GuestProfile } from '@contracts/guest-identity';
import type { Boot } from './boot';
import { EntryScreen, type EntryScreenProps } from './entry/EntryScreen';
import { GardenScreen, type GardenScreenProps } from './garden/GardenScreen';
import { GuestAppShell } from './shell/GuestAppShell';
import type { SlotRegistry } from './shell/slots';

export interface GuestAppProps {
  readonly boot: Boot;
  readonly slots: SlotRegistry;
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

export function GuestApp({
  boot,
  slots,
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
  const onEntered = useCallback((guest: GuestProfile, adjustedSlots: readonly string[]) => {
    setEntered({ guest, firstVisit: true, adjustedSlots });
  }, []);

  if (!entered) {
    return (
      <EntryScreen
        boot={boot}
        onEntered={onEntered}
        {...(register ? { register } : {})}
        {...(passingMs !== undefined ? { passingMs } : {})}
      />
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
        {...(viewportFactory ? { viewportFactory } : {})}
        {...(connectionOptions ? { connectionOptions } : {})}
        {...(reload ? { reload } : {})}
      />
    </GuestAppShell>
  );
}
