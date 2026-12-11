/**
 * C7 deletion step registry (BR4.2). Units register the steps that delete their
 * own data; U3 runs them by order. A step's order must be the one fixed in
 * DELETION_STEP_ORDER, and an id the contract does not know is refused, so a
 * step can never run before access is revoked.
 */
import { err, ok, type Result } from '@contracts/common';
import {
  DELETION_STEP_ORDER,
  type DeletionStep,
  type GuestDeletionRegistry,
} from '@contracts/guest-deletion';

export interface DeletionRegistry extends GuestDeletionRegistry {
  /** Registered steps, order ascending. */
  steps(): DeletionStep[];
  /** Registered step ids, order ascending (for the `deletion.steps_registered` log line). */
  stepIds(): string[];
}

function knownOrder(id: string): number | undefined {
  return Object.prototype.hasOwnProperty.call(DELETION_STEP_ORDER, id)
    ? DELETION_STEP_ORDER[id as keyof typeof DELETION_STEP_ORDER]
    : undefined;
}

export function createDeletionRegistry(): DeletionRegistry {
  const registered = new Map<string, DeletionStep>();
  const sorted = () => [...registered.values()].sort((a, b) => a.order - b.order);
  return {
    registerDeletionStep(step: DeletionStep): Result<void> {
      const expected = knownOrder(step.id);
      if (expected === undefined || step.order !== expected) {
        return err(
          'INVALID_STEP_ORDER',
          `step ${step.id} must use the order in DELETION_STEP_ORDER`,
        );
      }
      if (registered.has(step.id))
        return err('DUPLICATE_STEP', `step ${step.id} is already registered`);
      registered.set(step.id, step);
      return ok(undefined);
    },
    steps: sorted,
    stepIds: () => sorted().map((s) => s.id),
  };
}
