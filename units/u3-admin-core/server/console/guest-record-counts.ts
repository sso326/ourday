/**
 * C5 guest record-count columns, server side (BR5.1, BR5.3, BR5.4).
 * Other Units (U4 flowers/messages, U5 photos) register a count function at
 * composition time; the guest list calls every registered column by order.
 * One column that fails or does not answer within 5 seconds is unknown (null,
 * shown as "?"); the others still show. Unknown is never mixed up with 0.
 * Count functions are only called inside a request that passed requireAdmin.
 */
import type {
  GuestRecordCountRegistration,
  GuestRecordCountRegistry,
} from '@contracts/admin-console-slots';
import { err, ok, type GuestId, type Result } from '@contracts/common';
import { isValidSlot, sortSlots } from '../../domain/admin-tabs';
import { errorFields, silentLogger, type ServerLogger } from '../logger';

export const RECORD_COUNT_TIMEOUT_MS = 5_000;

export interface RecordCountColumn {
  readonly id: string;
  readonly label: string;
}

export interface RecordCounts {
  readonly columns: RecordCountColumn[];
  /** Per column: guestId -> count, or null when that column is unknown this time. */
  readonly counts: Record<string, Record<GuestId, number> | null>;
  /** True when at least one column is unknown. */
  readonly partial: boolean;
}

export interface GuestRecordCounts extends GuestRecordCountRegistry {
  columns(): RecordCountColumn[];
  countAll(guestIds: readonly GuestId[]): Promise<RecordCounts>;
}

export interface GuestRecordCountOptions {
  readonly timeoutMs?: number;
  readonly logger?: ServerLogger;
}

const TIMED_OUT = Symbol('timed-out');

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

export function createGuestRecordCountRegistry(
  options: GuestRecordCountOptions = {},
): GuestRecordCounts {
  const timeoutMs = options.timeoutMs ?? RECORD_COUNT_TIMEOUT_MS;
  const logger = options.logger ?? silentLogger;
  const registered = new Map<string, GuestRecordCountRegistration>();
  const ordered = () => sortSlots([...registered.values()]);

  async function countColumn(
    column: GuestRecordCountRegistration,
    guestIds: readonly GuestId[],
  ): Promise<Record<GuestId, number> | null> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<typeof TIMED_OUT>((resolve) => {
      timer = setTimeout(() => resolve(TIMED_OUT), timeoutMs);
    });
    try {
      const answer = await Promise.race([column.countByGuest(guestIds), timeout]);
      if (answer === TIMED_OUT) {
        logger.warn(
          { event: 'admin.record_count_failed', columnId: column.id, code: 'TIMEOUT' },
          'count timed out',
        );
        return null;
      }
      if (!answer.ok) {
        logger.warn(
          { event: 'admin.record_count_failed', columnId: column.id, code: answer.error.code },
          'count failed',
        );
        return null;
      }
      const counts: Record<GuestId, number> = {};
      for (const guestId of guestIds) {
        const value = answer.value[guestId];
        if (value === undefined) counts[guestId] = 0;
        else if (isCount(value)) counts[guestId] = value;
        else {
          logger.warn(
            { event: 'admin.record_count_failed', columnId: column.id, code: 'BAD_VALUE' },
            'bad count',
          );
          return null;
        }
      }
      return counts;
    } catch (error) {
      logger.warn(
        {
          event: 'admin.record_count_failed',
          columnId: column.id,
          code: 'THROWN',
          ...errorFields(error),
        },
        'count threw',
      );
      return null;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  return {
    registerGuestRecordCount(registration): Result<void> {
      if (!isValidSlot(registration) || typeof registration.countByGuest !== 'function') {
        return err(
          'INVALID_REGISTRATION',
          'a column needs an id, an integer order, a label and countByGuest',
        );
      }
      if (registered.has(registration.id)) {
        return err('DUPLICATE_ID', `record-count column ${registration.id} is already registered`);
      }
      registered.set(registration.id, registration);
      return ok(undefined);
    },

    columns: () => ordered().map(({ id, label }) => ({ id, label })),

    async countAll(guestIds) {
      const columns = ordered();
      const answers = await Promise.all(columns.map((column) => countColumn(column, guestIds)));
      const counts: Record<string, Record<GuestId, number> | null> = {};
      columns.forEach((column, index) => {
        counts[column.id] = answers[index] ?? null;
      });
      return {
        columns: columns.map(({ id, label }) => ({ id, label })),
        counts,
        partial: answers.some((a) => a === null),
      };
    },
  };
}
