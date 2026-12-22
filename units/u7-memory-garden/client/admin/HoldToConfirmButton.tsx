/**
 * A button that must be held for 2 s (rules.md BR4.3; frontend-components DeleteAllConfirm).
 * Same behaviour as U6's, kept inside U7: the bar fills while it is held; letting go early
 * cancels. Space or Enter held on the focused button works the same. The caller owns the
 * timer.
 */
import type { KeyboardEvent } from 'react';

export interface HoldToConfirmButtonProps {
  readonly label: string;
  readonly testId: string;
  readonly disabled: boolean;
  readonly holding: boolean;
  readonly describedBy?: string;
  readonly onPress: () => void;
  readonly onRelease: () => void;
}

const isHoldKey = (event: KeyboardEvent) => event.key === ' ' || event.key === 'Enter';

export function HoldToConfirmButton(props: HoldToConfirmButtonProps) {
  return (
    <button
      type="button"
      className="admin-button u7-hold"
      data-testid={props.testId}
      data-holding={props.holding ? 'true' : 'false'}
      disabled={props.disabled}
      aria-describedby={props.describedBy}
      onPointerDown={(event) => {
        if (props.disabled) return;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        props.onPress();
      }}
      onPointerUp={props.onRelease}
      onPointerCancel={props.onRelease}
      onPointerLeave={props.onRelease}
      onKeyDown={(event) => {
        if (!isHoldKey(event)) return;
        event.preventDefault();
        if (!event.repeat && !props.disabled) props.onPress();
      }}
      onKeyUp={(event) => {
        if (isHoldKey(event)) props.onRelease();
      }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span className="u7-hold-bar" aria-hidden="true" />
      <span className="u7-hold-label">{props.label}</span>
    </button>
  );
}
