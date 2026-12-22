/**
 * U7's server piece alone, on its own Fastify app on 127.0.0.1 (NFR6), with the contracts it
 * uses (C1 listGuests, C2, C6, C7 run and status read, C8 countFlowers, C9 countPhotosByGuest)
 * replaced by recording stand-ins built from the contract shapes only. Used where a test must
 * see exactly what U7 calls and when (contract and access tests); the acceptance tests run the
 * real composition instead (test-server.ts).
 */
import Fastify, { type FastifyInstance } from 'fastify';
import { err, ok, type Result } from '@contracts/common';
import type { AdminAccessApi } from '@contracts/admin-access';
import type { GardenState, GardenStateReader } from '@contracts/garden-state';
import type {
  GuestDeletionRunView,
  RunGuestDeletion,
  RunGuestDeletionInput,
} from '@contracts/guest-deletion';
import type { GuestProfile } from '@contracts/guest-identity';
import { createU7ServerModule, type U7ServerModule } from '../../server/u7-server-module';
import { createCapturingLogger, type CapturingLogger } from './capturing-logger';
import { CLOSES_AT, ManualClock, recordingWait } from './manual-clock';
import { TEST_ORIGIN } from './test-server';

export const ADMIN_COOKIE = 'ourday_admin=test-admin-session';
export const ADMIN_ID = 'admin-1';

export const GARDEN_STATE: GardenState = {
  mode: 'memory',
  photoUploadsOpen: false,
  modeChangedAt: '2027-02-28T03:00:00.000Z',
  undoableUntil: null,
  festivalEndedAt: '2027-02-27T05:00:00.000Z',
  weddingInfo: {
    weddingDate: '2027-02-27',
    venueName: '<b>매화홀</b>',
    invitationUrl: 'https://invitation.test/ourday?a=1&b=2',
    retentionUntil: '2028-02-27',
    deletionContact: '연락처',
  },
};

const profile = (guestId: string): GuestProfile => ({
  guestId,
  nickname: `하객${guestId}`,
  avatar: {
    presetId: 'p1',
    parts: {
      skinTone: 's',
      hairStyle: 'h',
      hairColor: 'c',
      outfit: 'o',
      outfitColor: 'oc',
      accessory: 'a',
    },
  },
  createdAt: '2027-01-05T00:00:00.000Z',
});

export interface HarnessCalls {
  requireAdmin: number;
  listGuests: Array<string>;
  countFlowers: number;
  countPhotosByGuest: Array<readonly string[]>;
  runGuestDeletion: RunGuestDeletionInput[];
  latestAllDeletion: number;
  getGardenState: number;
}

export interface HarnessOptions {
  readonly clockStart?: string;
  /** What C6 answers: ok, or an error code. */
  readonly admin?: 'ok' | 'NOT_ADMIN' | 'SESSION_EXPIRED' | 'INTERNAL';
  /** Garden state reads: an answer per call; the last one repeats. */
  readonly gardenStates?: ReadonlyArray<Result<GardenState>>;
  readonly guests?: number;
  readonly flowers?: number;
  /** Photos per guest. */
  readonly photosPerGuest?: number;
  readonly countsFail?: boolean;
  /** The C7 run; default finishes at once and records the run in `runs`. */
  readonly runGuestDeletion?: RunGuestDeletion;
  /** Status read answers; default: the latest of `runs`. */
  readonly latestAllDeletion?: () => Promise<Result<GuestDeletionRunView | null>>;
}

export interface Harness {
  readonly app: FastifyInstance;
  readonly baseUrl: string;
  readonly module: U7ServerModule;
  readonly clock: ManualClock;
  readonly logger: CapturingLogger;
  readonly calls: HarnessCalls;
  readonly waits: number[];
  /** The scope-all runs the default C7 stand-in made. */
  readonly runs: GuestDeletionRunView[];
  close(): Promise<void>;
}

export async function startHarness(options: HarnessOptions = {}): Promise<Harness> {
  const clock = new ManualClock(options.clockStart ?? CLOSES_AT);
  const logger = createCapturingLogger();
  const waits = recordingWait();
  const runs: GuestDeletionRunView[] = [];
  const calls: HarnessCalls = {
    requireAdmin: 0,
    listGuests: [],
    countFlowers: 0,
    countPhotosByGuest: [],
    runGuestDeletion: [],
    latestAllDeletion: 0,
    getGardenState: 0,
  };
  const guestIds = Array.from({ length: options.guests ?? 3 }, (_, i) => `g${i + 1}`);
  const adminAccess: AdminAccessApi = {
    async requireAdmin(request) {
      calls.requireAdmin += 1;
      const admin = options.admin ?? 'ok';
      if (admin === 'INTERNAL') return err('INTERNAL', 'store down', true);
      if (admin !== 'ok') return err(admin, 'not an admin');
      const cookie = request.headers.cookie;
      return cookie === ADMIN_COOKIE ? ok({ adminId: ADMIN_ID }) : err('NOT_ADMIN', 'no cookie');
    },
  };
  const states = options.gardenStates ?? [ok(GARDEN_STATE)];
  const gardenState: GardenStateReader = {
    async getGardenState() {
      const answer = states[Math.min(calls.getGardenState, states.length - 1)] ?? ok(GARDEN_STATE);
      calls.getGardenState += 1;
      return answer;
    },
  };
  const defaultRun: RunGuestDeletion = async (input) => {
    const view: GuestDeletionRunView = {
      deletionId: `del-${runs.length + 1}`,
      startedAt: clock.now().toISOString(),
      completedAt: clock.now().toISOString(),
      stepsDone: [
        'identity.revoke-access',
        'records.flowers-messages',
        'photos.photos',
        'identity.delete',
      ],
      stepsSkipped: [],
      failedStep: null,
      overSevenDays: false,
    };
    runs.push(view);
    void input;
    return ok({ deletionId: view.deletionId, stepsDone: [...view.stepsDone] });
  };
  const run = options.runGuestDeletion ?? defaultRun;
  const module = await createU7ServerModule({
    guests: {
      async listGuests(adminId) {
        calls.listGuests.push(adminId);
        if (options.countsFail) return err('INTERNAL', 'down', true);
        return ok(guestIds.map(profile));
      },
    },
    gardenState,
    adminAccess,
    runGuestDeletion: async (input) => {
      calls.runGuestDeletion.push(input);
      return run(input);
    },
    deletionStatus: {
      async latestAllDeletion() {
        calls.latestAllDeletion += 1;
        if (options.latestAllDeletion) return options.latestAllDeletion();
        return ok(runs[runs.length - 1] ?? null);
      },
    },
    records: {
      async countFlowers() {
        calls.countFlowers += 1;
        if (options.countsFail) return err('INTERNAL', 'down', true);
        return ok({ planted: options.flowers ?? 2, spots: 360 });
      },
    },
    photos: {
      async countPhotosByGuest(ids) {
        calls.countPhotosByGuest.push([...ids]);
        if (options.countsFail) return err('INTERNAL', 'down', true);
        const per = options.photosPerGuest ?? 1;
        return ok(Object.fromEntries(ids.map((id) => [id, per])));
      },
    },
    allowedOrigins: [TEST_ORIGIN],
    memoryAssets: [],
    clock,
    logger,
    wait: waits.wait,
  });
  const app = Fastify({ logger: false });
  await module.registerGuard(app);
  app.get('/garden', async (_request, reply) => reply.type('text/html').send('<p>garden</p>'));
  app.get('/api/flowers', async () => ({ ok: true, value: { flowers: [] } }));
  app.get('/healthz', async () => ({ status: 'ok' }));
  await module.registerRoutes(app);
  await app.listen({ host: '127.0.0.1', port: 0 });
  const address = app.server.address();
  if (address === null || typeof address === 'string') throw new Error('no harness address');
  return {
    app,
    baseUrl: `http://127.0.0.1:${address.port}`,
    module,
    clock,
    logger,
    calls,
    waits: waits.waits,
    runs,
    close: async () => {
      module.close();
      await app.close();
    },
  };
}
