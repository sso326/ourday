/**
 * C5 adminTab registration in the admin bundle (BR5.1). Tabs are registered
 * before the console mounts; the list is ordered by order, then id. A duplicate
 * id is refused with DUPLICATE_ID, and the starting set must register cleanly
 * or the console does not start.
 */
import {
  ADMIN_SLOT_ERRORS,
  type AdminConsoleSlots,
  type AdminTabRegistration,
} from '@contracts/admin-console-slots';
import { err, ok, type Result } from '@contracts/common';
import { isValidSlot, sortSlots } from '../domain/admin-tabs';

export interface AdminTabRegistry extends AdminConsoleSlots {
  tabs(): AdminTabRegistration[];
}

export function createAdminTabRegistry(
  initial: readonly AdminTabRegistration[] = [],
): AdminTabRegistry {
  const registered = new Map<string, AdminTabRegistration>();
  const registry: AdminTabRegistry = {
    registerAdminTab(registration): Result<void> {
      if (!isValidSlot(registration) || typeof registration.component !== 'function') {
        return err(
          ADMIN_SLOT_ERRORS.INVALID_REGISTRATION,
          'a tab needs an id, an integer order, a label and a component',
        );
      }
      if (registered.has(registration.id)) {
        return err(
          ADMIN_SLOT_ERRORS.DUPLICATE_ID,
          `admin tab ${registration.id} is already registered`,
        );
      }
      registered.set(registration.id, registration);
      return ok(undefined);
    },
    tabs: () => sortSlots([...registered.values()]),
  };
  for (const registration of initial) {
    const result = registry.registerAdminTab(registration);
    // BR5.1: a bad starting set stops the console from starting.
    if (!result.ok) throw new Error(`admin tab ${registration.id}: ${result.error.code}`);
  }
  return registry;
}
