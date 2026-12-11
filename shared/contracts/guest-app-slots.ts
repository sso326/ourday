/**
 * C4 guest app slots (owner U1). Feature Units plug screen pieces into the
 * guest app shell; a piece never calls another Unit's piece directly.
 *
 * Rules: icons and pictures use approved catalog IDs only (FR13.1); screen copy
 * is Korean only (NFR5); pieces only read GardenState (C2).
 */
import type { ComponentType } from 'react';
import type { Mode, Result } from './common';
import type { GardenState } from './garden-state';

/** An approved asset id from assets/asset-catalog.json. */
export type AssetId = string;

export interface SheetProps {
  readonly gardenState: GardenState;
  /** Closes the sheet and returns focus to the control that opened it. */
  close(): void;
}

export interface ScreenProps {
  readonly gardenState: GardenState;
}

export type SheetComponent = ComponentType<SheetProps>;
export type ScreenComponent = ComponentType<ScreenProps>;

export interface ActionDockButtonRegistration {
  readonly id: string;
  readonly order: number;
  readonly label: string;
  readonly icon: AssetId;
  readonly opensSheet: string;
  readonly visibleWhen: (state: GardenState) => boolean;
}

export interface SheetRegistration {
  readonly id: string;
  readonly component: SheetComponent;
}

export interface TopButtonRegistration {
  readonly id: string;
  readonly order: number;
  readonly label: string;
  readonly opensSheet: string;
}

export interface ModeScreenRegistration {
  readonly mode: Mode;
  readonly component: ScreenComponent;
}

export const STATUS_CHIP_STATES = ['connected', 'disconnected', 'reconnecting'] as const;
export type StatusChipState = (typeof STATUS_CHIP_STATES)[number];

/** Registration surface handed to feature Units at composition time. Errors: DUPLICATE_ID. */
export interface GuestAppSlots {
  registerActionDockButton(registration: ActionDockButtonRegistration): Result<void>;
  registerSheet(registration: SheetRegistration): Result<void>;
  registerTopButton(registration: TopButtonRegistration): Result<void>;
  registerModeScreen(registration: ModeScreenRegistration): Result<void>;
  /** U1 sets connected (chip hidden); U2 sets disconnected and reconnecting. */
  setStatusChip(state: StatusChipState): void;
}
