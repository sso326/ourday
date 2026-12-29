/**
 * Guest app frame with the five C4 slots (functional-spec "하객 앱 뼈대").
 * Every slot may be empty: the frame still renders the garden (BR8.1).
 * Pieces may open their sheets with params, and rename, disable or annotate their
 * own dock button (C4 extensions for U4); a broken sheet piece closes, not the app.
 * A dock button registered without an icon shows its label only (C4 change for U5).
 * A dock button's label is the one its piece set with updateActionDockButton, else
 * labelWhen(state), else the registered one (C4 change for U7 BR2.2); a sheet opened from it
 * without its own title is titled the same way.
 */
import { useSyncExternalStore, type ReactNode } from 'react';
import type { GardenState } from '@contracts/garden-state';
import type {
  ActionDockButtonRegistration,
  ActionDockButtonUpdate,
  IconFrame,
} from '@contracts/guest-app-slots';
import type { Boot } from '../boot';
import { approvedAssetUrl } from '../boot';
import { COPY } from '../copy';
import { PieceBoundary, reportPieceError } from './PieceBoundary';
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

  const modeScreen = gardenState
    ? snapshot.modeScreens.find((m) => m.mode === gardenState.mode)
    : undefined;
  const dockButtons = gardenState
    ? snapshot.actionDockButtons.filter((b) => (!b.rooms || b.rooms.includes(snapshot.room)) && safeVisible(b.visibleWhen, gardenState))
    : [];
  const openSheetState = snapshot.openSheet;
  const openSheet = openSheetState
    ? snapshot.sheets.find((s) => s.id === openSheetState.id)
    : undefined;
  const Screen = modeScreen?.component;
  const SheetBody = openSheet?.component;
  const params = openSheetState?.params;
  const closeSheet = () => {
    const back = openSheet?.closeTo?.(params);
    if (back && slots.openSheet(back.id, back.params).ok) return;
    slots.closeSheet();
  };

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
              onClick={() => slots.openSheet(b.opensSheet)}
            >
              {b.label}
            </button>
          ))}
        </div>
      )}

      <main className="od-mode-area" data-testid="mode-area">
        {Screen && gardenState ? <Screen gardenState={gardenState} /> : children}
      </main>

      {gardenState && dockButtons.length > 0 && (
        <nav className="od-action-dock" aria-label="행동" data-testid="action-dock">
          {dockButtons.map((b) => (
            <DockButton
              key={b.id}
              button={b}
              label={dockLabel(b, snapshot.dockButtonUpdates[b.id], gardenState)}
              change={snapshot.dockButtonUpdates[b.id]}
              icon={b.icon === undefined ? undefined : approvedAssetUrl(boot.assets, b.icon, b.iconFile)}
              onOpen={() => slots.openSheet(b.opensSheet)}
            />
          ))}
        </nav>
      )}

      {openSheet && SheetBody && gardenState && (
        <Sheet
          title={openSheet.title ?? dockOrTopLabel(snapshot, openSheet.id, gardenState)}
          onClose={closeSheet}
          testId="slot-sheet"
          focusKey={openSheet.id}
        >
          <PieceBoundary name={`sheet ${openSheet.id}`}>
            <SheetBody
              gardenState={gardenState}
              close={closeSheet}
              {...(params !== undefined ? { params } : {})}
            />
          </PieceBoundary>
        </Sheet>
      )}
    </div>
  );
}

interface DockButtonProps {
  readonly button: ActionDockButtonRegistration;
  readonly label: string;
  readonly change: ActionDockButtonUpdate | undefined;
  readonly icon: string | undefined;
  readonly onOpen: () => void;
}

function DockButton({ button, label, change, icon, onOpen }: DockButtonProps) {
  const disabled = change?.disabled === true;
  const note = change?.note ?? null;
  const noteId = `dock-note-${button.id}`;

  function onClick() {
    if (disabled) return;
    if (!button.onPress) {
      onOpen();
      return;
    }
    try {
      button.onPress();
    } catch (error) {
      reportPieceError(`dock button ${button.id}`, error);
    }
  }

  return (
    <>
      <button
        type="button"
        className="od-dock-button"
        data-testid={`dock-button-${button.id}`}
        aria-disabled={disabled || undefined}
        aria-describedby={note ? noteId : undefined}
        onClick={onClick}
      >
        {icon && <DockIcon url={icon} frame={button.iconFrame} />}
        <span>{label}</span>
      </button>
      {note && (
        <span id={noteId} className="od-dock-note" data-testid={`dock-note-${button.id}`}>
          {note}
        </span>
      )}
    </>
  );
}

const DOCK_ICON_PX = 32;

function DockIcon({ url, frame }: { readonly url: string; readonly frame: IconFrame | undefined }) {
  if (!frame) return <img src={url} alt="" className="od-pixel" width={32} height={32} />;
  const { index, size } = frame;
  if (!Number.isInteger(index) || index < 0 || !Number.isInteger(size) || size <= 0) return null;
  // One square frame of a one-row sheet, scaled to 32 x 32.
  return (
    <span className="od-dock-icon" aria-hidden="true" data-testid="dock-icon-frame">
      <span
        className="od-pixel"
        style={{
          display: 'block',
          width: size,
          height: size,
          backgroundImage: `url(${JSON.stringify(url)})`,
          backgroundPosition: `-${index * size}px 0`,
          backgroundRepeat: 'no-repeat',
          transform: `scale(${DOCK_ICON_PX / size})`,
          transformOrigin: '0 0',
        }}
      />
    </span>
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

/**
 * The label a dock button shows: its piece's update, then labelWhen(state), then the
 * registered label. A labelWhen that throws is logged and the registered label is used.
 */
function dockLabel(
  button: ActionDockButtonRegistration,
  change: ActionDockButtonUpdate | undefined,
  state: GardenState,
): string {
  if (change?.label !== undefined) return change.label;
  if (!button.labelWhen) return button.label;
  try {
    return button.labelWhen(state);
  } catch (error) {
    reportPieceError(`dock button ${button.id} label`, error);
    return button.label;
  }
}

function dockOrTopLabel(
  snapshot: ReturnType<SlotRegistry['getSnapshot']>,
  sheetId: string,
  state: GardenState,
): string {
  const dock = snapshot.actionDockButtons.find((b) => b.opensSheet === sheetId);
  if (dock) return dockLabel(dock, snapshot.dockButtonUpdates[dock.id], state);
  return snapshot.topButtons.find((b) => b.opensSheet === sheetId)?.label ?? '';
}
