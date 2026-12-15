/**
 * Admin message moderation (W5, BR4.2, BR4.3, BR4.5). The caller (message-admin-routes)
 * has already passed C6 requireAdmin and the origin check; the adminId comes in here.
 *
 * - The list holds every message, hidden ones too, newest updatedAt first. Text is
 *   plain data; the admin screen shows it as text (BR3.5).
 * - Hide and show run under the flower key, so a hide and the author's edit of the
 *   same message never interleave: after messageHidden no messageUpdated with text
 *   goes out (AC4.5.2).
 * - Hiding an already hidden message (or showing a visible one) changes nothing and
 *   sends nothing, and still succeeds.
 * - messageHidden never carries the text; C3 strips any extra field anyway.
 */
import { err, internalError, ok, type Result } from '@contracts/common';
import type { GardenChannelApi } from '@contracts/garden-realtime';
import type { Clock } from '../clock';
import type { ServerLogger } from '../logger';
import type { FlowerRepository } from './flower-repository';
import type { FlowerStore } from './flower-store';
import { flowerKey, type KeyedQueue } from './keyed-queue';
import { publishSafely } from './publish';

export interface AdminMessageItem {
  readonly messageId: string;
  readonly flowerId: string;
  readonly nickname: string;
  readonly text: string;
  readonly hidden: boolean;
  readonly hiddenAt: string | null;
  readonly updatedAt: string;
}

export interface ModerationAnswer {
  readonly messageId: string;
  readonly hidden: boolean;
}

export interface ModerationService {
  list(): Promise<Result<{ messages: AdminMessageItem[] }>>;
  hide(adminId: string, messageId: string): Promise<Result<ModerationAnswer>>;
  show(adminId: string, messageId: string): Promise<Result<ModerationAnswer>>;
}

export interface ModerationServiceDeps {
  readonly store: FlowerStore;
  readonly repo: FlowerRepository;
  readonly channel: Pick<GardenChannelApi, 'publish'>;
  readonly queue: KeyedQueue;
  readonly clock: Clock;
  readonly logger: ServerLogger;
}

const NOT_FOUND = () => err<never>('MESSAGE_NOT_FOUND', 'no such message');

export function createModerationService(deps: ModerationServiceDeps): ModerationService {
  const { store, repo, queue, clock, logger } = deps;

  async function change(
    adminId: string,
    messageId: string,
    toHidden: boolean,
  ): Promise<Result<ModerationAnswer>> {
    const owner = store.flowerOfMessage(messageId);
    if (!owner) return NOT_FOUND();
    return queue.run(flowerKey(owner.flowerId), async () => {
      const flower = store.get(owner.flowerId);
      const message = flower?.message;
      if (!flower || !message || message.messageId !== messageId) return NOT_FOUND();
      if (message.hidden === toHidden) return ok({ messageId, hidden: toHidden });

      const at = clock.now();
      const saved = toHidden
        ? await repo.hideMessage(messageId, adminId, at)
        : await repo.showMessage(messageId);
      if (!saved.ok) return saved;
      if (saved.value.changed === 0) {
        // Memory and store disagree; never guess. The next start reloads the truth.
        logger.error({
          event: 'flowers.store_failed',
          operation: toHidden ? 'hide.out_of_sync' : 'show.out_of_sync',
        });
        return internalError('flowers.moderation');
      }
      store.setMessage(flower.flowerId, {
        ...message,
        hidden: toHidden,
        hiddenAt: toHidden ? at : null,
        hiddenBy: toHidden ? adminId : null,
      });
      if (toHidden) {
        logger.info({ event: 'messages.hidden', messageId, adminId });
        publishSafely(deps.channel, logger, flower.flowerId, 'messageHidden', {
          messageId,
          flowerId: flower.flowerId,
        });
      } else {
        logger.info({ event: 'messages.shown', messageId, adminId });
        publishSafely(deps.channel, logger, flower.flowerId, 'messageShown', {
          messageId,
          flowerId: flower.flowerId,
          text: message.text,
        });
      }
      return ok({ messageId, hidden: toHidden });
    });
  }

  const safely = async <T>(context: string, run: () => Promise<Result<T>>): Promise<Result<T>> => {
    try {
      return await run();
    } catch (error) {
      logger.error({
        event: 'flowers.store_failed',
        operation: context,
        errorName: error instanceof Error ? error.name : typeof error,
      });
      return internalError(`flowers.${context}`);
    }
  };

  return {
    list: () =>
      safely('moderation.list', async () => {
        const withMessages = store
          .all()
          .flatMap((f) => (f.message ? [{ flower: f, message: f.message }] : []));
        withMessages.sort(
          (a, b) =>
            b.message.updatedAt.getTime() - a.message.updatedAt.getTime() ||
            a.message.messageId.localeCompare(b.message.messageId),
        );
        const messages = await Promise.all(
          withMessages.map(async ({ flower, message }) => ({
            messageId: message.messageId,
            flowerId: flower.flowerId,
            nickname: await store.nicknameOf(flower.guestId),
            text: message.text,
            hidden: message.hidden,
            hiddenAt: message.hiddenAt?.toISOString() ?? null,
            updatedAt: message.updatedAt.toISOString(),
          })),
        );
        return ok({ messages });
      }),
    hide: (adminId, messageId) => safely('moderation.hide', () => change(adminId, messageId, true)),
    show: (adminId, messageId) =>
      safely('moderation.show', () => change(adminId, messageId, false)),
  };
}
