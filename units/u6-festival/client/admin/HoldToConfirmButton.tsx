/**
 * A mode button that must be held for 2 s (rules.md BR4.2; frontend-components
 * HoldToConfirmButton). The bar fills while it is held; letting go early does nothing
 * (the tab shows "2초 동안 누르고 있어 주세요"). Space or Enter held on the focused button
 * works the same. The tab owns the timers and the countdown that follows.
 */
import type { KeyboardEvent } from 'react';

export interface HoldToConfirmButtonProps {
  readonly label: string;
  readonly testId: string;
  readonly disabled: boolean;
  /** This button is being held now (the bar fills). */
  readonly holding: boolean;
  /** The smaller, secondary look (ending the Festival). */
  readonly secondary?: boolean;
  /** id of the text that explains why it is blocked or what it does. */
  readonly describedBy?: string;
  readonly onPress: () => void;
  readonly onRelease: () => void;
}

const isHoldKey = (event: KeyboardEvent) => event.key === ' ' || event.key === 'Enter';

export function HoldToConfirmButton(props: HoldToConfirmButtonProps) {
  return (
    <button
      type="button"
      className={`admin-button u6-hold${props.secondary ? ' u6-hold-secondary' : ''}`}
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
      <span className="u6-hold-bar" aria-hidden="true" />
      <span className="u6-hold-label">{props.label}</span>
    </button>
  );
}
