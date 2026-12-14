/**
 * Keeps a broken C4 piece from taking the guest app down: the piece's screen part
 * disappears, the error is logged, and the garden keeps running.
 */
import { Component, type ReactNode } from 'react';

/** Logs a failure inside another Unit's piece (never shown on screen as-is, NFR5). */
export function reportPieceError(what: string, error: unknown): void {
  console.error(`[guest app] ${what} failed`, error);
}

export interface PieceBoundaryProps {
  /** Who the piece is, for the log line. */
  readonly name: string;
  readonly children: ReactNode;
}

interface PieceBoundaryState {
  readonly failed: boolean;
}

export class PieceBoundary extends Component<PieceBoundaryProps, PieceBoundaryState> {
  override state: PieceBoundaryState = { failed: false };

  static getDerivedStateFromError(): PieceBoundaryState {
    return { failed: true };
  }

  override componentDidCatch(error: unknown): void {
    reportPieceError(this.props.name, error);
  }

  override render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}
