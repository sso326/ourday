/**
 * Guest app frame with the five C4 slots (functional-spec "하객 앱 뼈대").
 * Every slot may be empty: the frame still renders the garden (BR8.1).
 */
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import type { GardenState } from '@contracts/garden-state';
import type { Boot } from '../boot';
import { assetUrl } from '../boot';
import { COPY } from '../copy';
import { Sheet } from './Sheet';
import type { SlotRegistry } from './slots';

export interface GuestAppShellProps {
  readonly slots: SlotRegistry;
  readonly boot: Boot;
  readonly gardenState: GardenState | null;
  /** The normal garden; shown when no mode screen is registered for the mode (BR8.1). */
  readonly children: ReactNode;
}

export function GuestAppShell({ slots, boot, gardenState, children }: GuestAppShellProps) {
  const snapshot = useSyncExternalStore(slots.subscribe, slots.getSnapshot, slots.getSnapshot);
  const [openSheetId, setOpenSheetId] = useState<string | null>(null);

  const modeScreen = gardenState
    ? snapshot.modeScreens.find((m) => m.mode === gardenState.mode)
    : undefined;
  const dockButtons = gardenState
    ? snapshot.actionDockButtons.filter((b) => safeVisible(b.visibleWhen, gardenState))
    : [];
  const openSheet = openSheetId ? snapshot.sheets.find((s) => s.id === openSheetId) : undefined;
  const Screen = modeScreen?.component;
  const SheetBody = openSheet?.component;

  return (
    <div className="od-shell" data-testid="guest-app-shell">
      {snapshot.statusChip !== 'connected' && (
        <div className="od-status-chip" role="status" data-testid="status-chip">
          {snapshot.statusChip === 'reconnecting' ? COPY.reconnecting : COPY.disconnected}
        </div>
      )}

      {snapshot.topButtons.length > 0 && (
        <div className="od-top-buttons" data-testid="top-buttons">
          {snapshot.topButtons.map((b) => (
            <button
              key={b.id}
              type="button"
              className="od-pill-button"
              data-testid={`top-button-${b.id}`}
              onClick={() => setOpenSheetId(b.opensSheet)}
            >
              {b.label}
            </button>
          ))}
        </div>
      )}

      <main className="od-mode-area" data-testid="mode-area">
        {Screen && gardenState ? <Screen gardenState={gardenState} /> : children}
      </main>

      {dockButtons.length > 0 && (
        <nav className="od-action-dock" aria-label="행동" data-testid="action-dock">
          {dockButtons.map((b) => {
            const icon = assetUrl(boot, b.icon);
            return (
              <button
                key={b.id}
                type="button"
                className="od-dock-button"
                data-testid={`dock-button-${b.id}`}
                onClick={() => setOpenSheetId(b.opensSheet)}
              >
                {icon && <img src={icon} alt="" className="od-pixel" width={32} height={32} />}
                <span>{b.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {openSheet && SheetBody && gardenState && (
        <Sheet
          title={dockOrTopLabel(snapshot, openSheet.id)}
          onClose={() => setOpenSheetId(null)}
          testId="slot-sheet"
        >
          <SheetBody gardenState={gardenState} close={() => setOpenSheetId(null)} />
        </Sheet>
      )}
    </div>
  );
}

function safeVisible(visibleWhen: (state: GardenState) => boolean, state: GardenState): boolean {
  try {
    return visibleWhen(state);
  } catch {
    // A broken slot piece hides its button instead of breaking the shell.
    return false;
  }
}

function dockOrTopLabel(
  snapshot: ReturnType<SlotRegistry['getSnapshot']>,
  sheetId: string,
): string {
  return (
    snapshot.actionDockButtons.find((b) => b.opensSheet === sheetId)?.label ??
    snapshot.topButtons.find((b) => b.opensSheet === sheetId)?.label ??
    ''
  );
}
