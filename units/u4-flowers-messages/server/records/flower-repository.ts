/**
 * U4's tables (flower, flower_message). Every method answers a Result and never
 * throws: a database failure is INTERNAL (retryable) and logged as
 * `flowers.store_failed` with the operation name only (monitoring-design.md).
 *
 * The callers (flower-service, moderation-service, deletion-step) run writes for
 * one guest or one flower one at a time; the unique indexes and the conditional
 * update behind them make the result the same as running one after the other.
 */
import { err, internalError, ok, type Result } from '@contracts/common';
import type { FlowerStyle } from '@contracts/flower-style';
import { errorFields, type ServerLogger } from '../logger';
import {
  isUniqueViolation,
  toDate,
  toDateOrNull,
  type Database,
  type Queryable,
} from '../db/queryable';

export interface MessageRecord {
  readonly messageId: string;
  readonly flowerId: string;
  readonly text: string;
  readonly hidden: boolean;
  readonly hiddenAt: Date | null;
  readonly hiddenBy: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface FlowerRecord {
  readonly flowerStyle?: FlowerStyle | undefined;
  readonly flowerId: string;
  readonly guestId: string;
  readonly spotId: string;
  readonly plantedAt: Date;
  readonly message: MessageRecord | null;
}

export interface NewFlower {
  readonly flowerStyle?: FlowerStyle | undefined;
  readonly flowerId: string;
  readonly guestId: string;
  readonly spotId: string;
  readonly plantedAt: Date;
  /** Saved with the flower in one transaction (BR2.6), or none. */
  readonly message: { readonly messageId: string; readonly text: string } | null;
}

export const SPOT_TAKEN = 'SPOT_TAKEN';
export const ALREADY_PLANTED = 'ALREADY_PLANTED';

export interface FlowerRepository {
  /** Every flower with its message, for the in-memory list at start. */
  loadAll(): Promise<Result<FlowerRecord[]>>;
  /** Errors: SPOT_TAKEN (spot unique), ALREADY_PLANTED (guest unique), INTERNAL. */
  insertFlower(flower: NewFlower): Promise<Result<FlowerRecord>>;
  /** A first message on a flower. Errors: MESSAGE_EXISTS, INTERNAL. */
  insertMessage(input: {
    readonly messageId: string;
    readonly flowerId: string;
    readonly text: string;
    readonly at: Date;
  }): Promise<Result<MessageRecord>>;
  /** Changes the text only while the message is not hidden (BR3.4). `changed` is 0 when hidden. */
  updateMessageText(
    messageId: string,
    text: string,
    at: Date,
  ): Promise<Result<{ changed: number }>>;
  /** Hides a visible message. `changed` 0 when already hidden or gone. */
  hideMessage(messageId: string, adminId: string, at: Date): Promise<Result<{ changed: number }>>;
  /** Shows a hidden message. `changed` 0 when already visible or gone. */
  showMessage(messageId: string): Promise<Result<{ changed: number }>>;
  /** The guest's flower and message. `removed` counts both rows; 0 when none. */
  deleteByGuest(guestId: string): Promise<Result<{ removed: number }>>;
  deleteAll(): Promise<Result<{ removed: number }>>;
}

interface Row {
  flower_id: string;
  guest_id: string;
  spot_id: string;
  flower_style: FlowerStyle | null;
  planted_at: unknown;
  message_id: string | null;
  text: string | null;
  hidden: boolean | null;
  hidden_at: unknown;
  hidden_by: string | null;
  created_at: unknown;
  updated_at: unknown;
}

function messageOf(
  row: Omit<Row, 'guest_id' | 'spot_id' | 'planted_at' | 'flower_style'>,
): MessageRecord | null {
  if (row.message_id === null || row.text === null) return null;
  return {
    messageId: row.message_id,
    flowerId: row.flower_id,
    text: row.text,
    hidden: row.hidden === true,
    hiddenAt: toDateOrNull(row.hidden_at),
    hiddenBy: row.hidden_by,
    createdAt: toDate(row.created_at),
    updatedAt: toDate(row.updated_at),
  };
}

async function deleteCounting(
  tx: Queryable,
  where: string,
  params: readonly unknown[],
): Promise<number> {
  const messages = await tx.query(
    `DELETE FROM flower_message WHERE flower_id IN (SELECT flower_id FROM flower ${where})`,
    params,
  );
  const flowers = await tx.query(`DELETE FROM flower ${where}`, params);
  return messages.rowCount + flowers.rowCount;
}

export function createFlowerRepository(deps: {
  readonly db: Database;
  readonly logger: ServerLogger;
}): FlowerRepository {
  const { db, logger } = deps;

  async function attempt<T>(operation: string, run: () => Promise<Result<T>>): Promise<Result<T>> {
    try {
      return await run();
    } catch (error) {
      logger.error({ event: 'flowers.store_failed', operation, ...errorFields(error) });
      return internalError(`flowers.${operation}`);
    }
  }

  return {
    loadAll: () =>
      attempt('load', async () => {
        const result = await db.query<Row>(
          `SELECT f.flower_id, f.guest_id, f.spot_id, f.planted_at, f.flower_style,
                  m.message_id, m.text, m.hidden, m.hidden_at, m.hidden_by, m.created_at, m.updated_at
             FROM flower f LEFT JOIN flower_message m ON m.flower_id = f.flower_id
            ORDER BY f.planted_at, f.flower_id`,
          [],
        );
        return ok(
          result.rows.map((row) => ({
            flowerId: row.flower_id,
            guestId: row.guest_id,
            spotId: row.spot_id,
            ...(row.flower_style ? { flowerStyle: row.flower_style } : {}),
            plantedAt: toDate(row.planted_at),
            message: messageOf(row),
          })),
        );
      }),

    insertFlower: async (flower) => {
      try {
        await db.transaction(async (tx) => {
          await tx.query(
            'INSERT INTO flower (flower_id, guest_id, spot_id, planted_at, flower_style) VALUES ($1, $2, $3, $4, $5)',
            [
              flower.flowerId,
              flower.guestId,
              flower.spotId,
              flower.plantedAt,
              flower.flowerStyle ?? null,
            ],
          );
          if (flower.message) {
            await tx.query(
              `INSERT INTO flower_message (message_id, flower_id, text, created_at, updated_at)
               VALUES ($1, $2, $3, $4, $4)`,
              [flower.message.messageId, flower.flowerId, flower.message.text, flower.plantedAt],
            );
          }
        });
      } catch (error) {
        if (isUniqueViolation(error, 'flower_spot_id_unique'))
          return err(SPOT_TAKEN, 'someone planted on this spot first');
        if (isUniqueViolation(error, 'flower_guest_id_unique'))
          return err(ALREADY_PLANTED, 'this guest has a flower');
        logger.error({ event: 'flowers.store_failed', operation: 'plant', ...errorFields(error) });
        return internalError('flowers.plant');
      }
      return ok({
        flowerId: flower.flowerId,
        guestId: flower.guestId,
        spotId: flower.spotId,
        ...(flower.flowerStyle ? { flowerStyle: flower.flowerStyle } : {}),
        plantedAt: flower.plantedAt,
        message: flower.message
          ? {
              messageId: flower.message.messageId,
              flowerId: flower.flowerId,
              text: flower.message.text,
              hidden: false,
              hiddenAt: null,
              hiddenBy: null,
              createdAt: flower.plantedAt,
              updatedAt: flower.plantedAt,
            }
          : null,
      });
    },

    insertMessage: async (input) => {
      try {
        await db.query(
          `INSERT INTO flower_message (message_id, flower_id, text, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $4)`,
          [input.messageId, input.flowerId, input.text, input.at],
        );
      } catch (error) {
        if (isUniqueViolation(error, 'flower_message_flower_id_unique'))
          return err('MESSAGE_EXISTS', 'this flower has a message');
        logger.error({
          event: 'flowers.store_failed',
          operation: 'message.insert',
          ...errorFields(error),
        });
        return internalError('flowers.message.insert');
      }
      return ok({
        messageId: input.messageId,
        flowerId: input.flowerId,
        text: input.text,
        hidden: false,
        hiddenAt: null,
        hiddenBy: null,
        createdAt: input.at,
        updatedAt: input.at,
      });
    },

    updateMessageText: (messageId, text, at) =>
      attempt('message.update', async () => {
        const result = await db.query(
          `UPDATE flower_message SET text = $2, updated_at = $3
            WHERE message_id = $1 AND hidden = false`,
          [messageId, text, at],
        );
        return ok({ changed: result.rowCount });
      }),

    hideMessage: (messageId, adminId, at) =>
      attempt('message.hide', async () => {
        const result = await db.query(
          `UPDATE flower_message SET hidden = true, hidden_at = $3, hidden_by = $2
            WHERE message_id = $1 AND hidden = false`,
          [messageId, adminId, at],
        );
        return ok({ changed: result.rowCount });
      }),

    showMessage: (messageId) =>
      attempt('message.show', async () => {
        const result = await db.query(
          `UPDATE flower_message SET hidden = false, hidden_at = NULL, hidden_by = NULL
            WHERE message_id = $1 AND hidden = true`,
          [messageId],
        );
        return ok({ changed: result.rowCount });
      }),

    deleteByGuest: (guestId) =>
      attempt('delete.one', async () =>
        ok({
          removed: await db.transaction((tx) =>
            deleteCounting(tx, 'WHERE guest_id = $1', [guestId]),
          ),
        }),
      ),

    deleteAll: () =>
      attempt('delete.all', async () =>
        ok({ removed: await db.transaction((tx) => deleteCounting(tx, '', [])) }),
      ),
  };
}
