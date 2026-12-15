/**
 * Publishes one U4 message through C3. A refusal or a throw is logged as
 * `flowers.broadcast_failed` (type and flowerId only) and never undoes the saved
 * write: screens catch up on their next reconnect or return (BR2.7, BR3.6).
 */
import type {
  GardenChannelApi,
  GardenPayload,
  PublishableMessageType,
} from '@contracts/garden-realtime';
import type { ServerLogger } from '../logger';

export function publishSafely<T extends PublishableMessageType>(
  channel: Pick<GardenChannelApi, 'publish'>,
  logger: ServerLogger,
  flowerId: string,
  type: T,
  payload: GardenPayload<T>,
): void {
  let failed = false;
  let code: string | undefined;
  try {
    const result = channel.publish(type, payload);
    if (!result.ok) {
      failed = true;
      code = result.error.code;
    }
  } catch {
    failed = true;
  }
  if (failed) {
    logger.warn({
      event: 'flowers.broadcast_failed',
      type,
      flowerId,
      ...(code === undefined ? {} : { code }),
    });
  }
}
