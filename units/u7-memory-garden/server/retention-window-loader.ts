/**
 * Reads the retention window once at server start (rules.md BR4.1; infrastructure design;
 * project.md Mandated): C2 getGardenState gives WeddingInfo (retentionUntil, the wedding date,
 * the venue and the invitation link). One read, then up to three more one second apart. If
 * none works the server still starts: `retention.window_unavailable` is logged, the guard
 * stays open (U1's credentials expire at the same instant, so guests are stopped a second
 * way), and later requests read again at most every 30 seconds.
 */
import type { GardenStateReader } from '@contracts/garden-state';
import { retentionWindow, type RetentionWindow } from '../domain/retention-window';
import type { Clock } from './clock';
import { errorFields, type ServerLogger } from './logger';

export const WINDOW_RETRIES = 3;
export const WINDOW_RETRY_WAIT_MS = 1_000;
export const WINDOW_REREAD_MS = 30_000;

/** What the guard and the farewell page need, all from C2 WeddingInfo. */
export interface LoadedWindow {
  readonly window: RetentionWindow;
  readonly weddingDate: string;
  readonly venueName: string;
  readonly invitationUrl: string;
}

export interface RetentionWindowSource {
  /** The window, or null while it could not be read. */
  current(): LoadedWindow | null;
  /**
   * The window; when it is missing and 30 seconds passed since the last try, reads again
   * (one try). Two callers at once share one read.
   */
  ensure(): Promise<LoadedWindow | null>;
}

export interface WindowLoaderOptions {
  readonly gardenState: GardenStateReader;
  readonly clock: Clock;
  readonly logger: ServerLogger;
  readonly wait?: (ms: number) => Promise<void>;
  readonly retries?: number;
  readonly retryWaitMs?: number;
  readonly rereadMs?: number;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function loadRetentionWindow(
  options: WindowLoaderOptions,
): Promise<RetentionWindowSource> {
  const retries = options.retries ?? WINDOW_RETRIES;
  const wait = options.wait ?? sleep;
  const rereadMs = options.rereadMs ?? WINDOW_REREAD_MS;
  let loaded: LoadedWindow | null = null;
  let lastTryMs = options.clock.monotonicMs();
  let reading: Promise<LoadedWindow | null> | null = null;

  /** One read; logs why it failed (code or error class only). */
  async function readOnce(attempt: number): Promise<LoadedWindow | null> {
    lastTryMs = options.clock.monotonicMs();
    try {
      const state = await options.gardenState.getGardenState();
      if (!state.ok) {
        options.logger.warn(
          { event: 'retention.window_retry', attempt, errorCode: state.error.code },
          'garden state could not be read',
        );
        return null;
      }
      const info = state.value.weddingInfo;
      const window = retentionWindow(info.retentionUntil);
      if (!window.ok) {
        options.logger.warn(
          { event: 'retention.window_retry', attempt, errorCode: window.error.code },
          'retention date is not a date',
        );
        return null;
      }
      return {
        window: window.value,
        weddingDate: info.weddingDate,
        venueName: info.venueName,
        invitationUrl: info.invitationUrl,
      };
    } catch (error) {
      options.logger.warn(
        { event: 'retention.window_retry', attempt, ...errorFields(error) },
        'garden state read threw',
      );
      return null;
    }
  }

  for (let attempt = 0; attempt <= retries && loaded === null; attempt += 1) {
    if (attempt > 0) await wait(options.retryWaitMs ?? WINDOW_RETRY_WAIT_MS);
    loaded = await readOnce(attempt + 1);
  }
  if (loaded === null) {
    options.logger.warn(
      { event: 'retention.window_unavailable', retries },
      'retention window unavailable; the server starts with the guard open',
    );
  } else {
    options.logger.info(
      {
        event: 'retention.window',
        closesAt: loaded.window.closesAt,
        requestedOn: loaded.window.requestedOn,
        dueOn: loaded.window.dueOn,
      },
      'retention window',
    );
  }

  return {
    current: () => loaded,
    async ensure() {
      if (loaded !== null) return loaded;
      if (reading !== null) return reading;
      if (options.clock.monotonicMs() - lastTryMs < rereadMs) return null;
      reading = readOnce(0).then((value) => {
        reading = null;
        if (value !== null && loaded === null) {
          loaded = value;
          options.logger.info(
            { event: 'retention.window', closesAt: value.window.closesAt, late: true },
            'retention window read on a later request',
          );
        }
        return loaded;
      });
      return reading;
    },
  };
}
