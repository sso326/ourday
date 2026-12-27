/**
 * Guest-side HTTP (functional-spec W1, "U1 안의 브라우저-서버 동작").
 *   GET  /garden      page with boot data: the guest (if the cookie checks out),
 *                     garden state (C2, read only) and the approved avatar list.
 *   POST /api/guests  registration; the secret goes only into the HttpOnly cookie.
 */
import type { FastifyError, FastifyInstance, FastifyReply } from 'fastify';
import type { GardenState, GardenStateReader, WeddingInfo } from '@contracts/garden-state';
import { AVATAR_UPDATE_PATH, type GuestIdentityApi, type GuestProfile } from '@contracts/guest-identity';
import type { AvatarAvailability } from '../../domain/avatar-catalog';
import { validateAvatar } from '../../domain/avatar-validation';
import type { GuestRepository } from '../identity/guest-repository';
import { toProfile } from '../identity/guest-record';
import { GUEST_COOKIE_NAME, readCookie } from '../identity/guest-identity';
import type { RegistrationService } from '../identity/registration-service';
import { errorFields, type ServerLogger } from '../logger';
import { clientIpOf } from './origin';

export const GARDEN_PAGE_PATH = '/garden';
export const REGISTER_PATH = '/api/guests';
export const BOOT_PLACEHOLDER = '<!--ourday-boot-->';
const REGISTER_BODY_LIMIT = 4 * 1024;

export interface BootAsset {
  readonly id: string;
  readonly path: string;
  /** A folder entry's file names, as the catalog lists them (none for a single file). */
  readonly files?: readonly string[];
}

/** What the guest app reads from the page (U1-internal). */
export interface BootData {
  readonly guest: GuestProfile | null;
  readonly gardenState: GardenState | null;
  readonly avatars: AvatarAvailability;
  /** Approved catalog entries only, so the app never asks for an unapproved file (FR13.1). */
  readonly assets: readonly BootAsset[];
}

const STATUS_BY_CODE: Readonly<Record<string, number>> = {
  BLANK: 400,
  TOO_SHORT: 400,
  TOO_LONG: 400,
  INVALID_AVATAR: 400,
  INVALID_REQUEST: 400,
  FORBIDDEN_ORIGIN: 403,
  NICKNAME_TAKEN: 409,
  RATE_LIMITED: 429,
  AVATARS_UNAVAILABLE: 503,
  INTERNAL: 500,
};

/** JSON that is safe inside a <script> element: no "</script>", no line separators. */
export function serializeBoot(boot: BootData): string {
  return JSON.stringify(boot)
    .replace(/</g, '\\u003c')
    .replace(/\u{2028}/gu, '\\u2028')
    .replace(/\u{2029}/gu, '\\u2029');
}

export function renderPage(template: string, boot: BootData): string {
  const script = `<script id="ourday-boot" type="application/json">${serializeBoot(boot)}</script>`;
  // A function replacement keeps "$&" and friends in nicknames literal.
  return template.replace(BOOT_PLACEHOLDER, () => script);
}

export function guestCookie(secret: string, expiresAt: Date): string {
  return `${GUEST_COOKIE_NAME}=${secret}; Path=/; Expires=${expiresAt.toUTCString()}; HttpOnly; Secure; SameSite=Lax`;
}

export function clearedGuestCookie(): string {
  return `${GUEST_COOKIE_NAME}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=Lax`;
}

/** The public part of the startup wedding configuration, independent of the DB. */
export type UnavailableWeddingInfo = Pick<
  WeddingInfo,
  'weddingDate' | 'venueName' | 'invitationUrl'
>;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** G8 without scripts, assets, or a working database (FR1.4). */
export function renderUnavailablePage(info: UnavailableWeddingInfo): string {
  const date = new Date(info.weddingDate + 'T00:00:00Z');
  const dateLabel = Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat('ko-KR', { dateStyle: 'full', timeZone: 'UTC' }).format(date);
  const venue = info.venueName ? `<p>${escapeHtml(info.venueName)}</p>` : '';
  let invitation = '';
  try {
    const url = new URL(info.invitationUrl);
    if (url.protocol === 'https:') {
      invitation = `<p><a href="${escapeHtml(url.href)}" rel="noreferrer">청첩장 열기</a></p>`;
    }
  } catch {
    // An unset invitation is deliberately omitted.
  }
  return (
    '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>OUR DAY 정원</title></head>' +
    '<body><main><h1>정원을 불러오지 못했어요</h1><p>인터넷 연결을 확인하고 다시 시도해 주세요</p>' +
    `<p><a href="${GARDEN_PAGE_PATH}">다시 시도</a></p><section aria-label="예식 정보">` +
    (dateLabel
      ? `<p><time datetime="${escapeHtml(info.weddingDate)}">${escapeHtml(dateLabel)}</time></p>`
      : '') +
    venue +
    invitation +
    '</section></main></body></html>'
  );
}

function noStore(reply: FastifyReply): FastifyReply {
  return reply
    .header('cache-control', 'no-store')
    .header('x-content-type-options', 'nosniff')
    .header('referrer-policy', 'no-referrer');
}

export interface GuestRoutesDeps {
  readonly identity: GuestIdentityApi;
  readonly registration: RegistrationService;
  readonly guests: GuestRepository;
  readonly isAllowedOrigin: (origin: string | undefined) => boolean;
  readonly onAvatarUpdated: (guest: GuestProfile) => void;
  readonly gardenState: GardenStateReader;
  readonly weddingInfo: UnavailableWeddingInfo;
  readonly availability: AvatarAvailability;
  readonly assets: readonly BootAsset[];
  readonly pageTemplate: string;
  readonly logger: ServerLogger;
}

export async function registerGuestRoutes(
  app: FastifyInstance,
  deps: GuestRoutesDeps,
): Promise<void> {
  if (!deps.pageTemplate.includes(BOOT_PLACEHOLDER)) {
    throw new Error(`page template has no ${BOOT_PLACEHOLDER} placeholder`);
  }

  await app.register(async (scope) => {
    // Malformed bodies and wrong content types answer in the shared error shape.
    scope.setErrorHandler((error: FastifyError, _request, reply) => {
      const status = error.statusCode ?? 500;
      if (status >= 400 && status < 500) {
        return noStore(reply)
          .status(400)
          .send({
            error: { code: 'INVALID_REQUEST', retryable: false, message: 'malformed request' },
          });
      }
      deps.logger.error(
        { event: 'http.unhandled_error', ...errorFields(error) },
        'unhandled error',
      );
      return noStore(reply)
        .status(500)
        .send({ error: { code: 'INTERNAL', retryable: true, message: 'unexpected failure' } });
    });

    const unavailablePage = renderUnavailablePage(deps.weddingInfo);
    const unavailable = (reply: FastifyReply) =>
      noStore(reply).status(503).type('text/html; charset=utf-8').send(unavailablePage);

    scope.get(GARDEN_PAGE_PATH, async (request, reply) => {
      const result = await deps.identity.getGuestFromRequest({ headers: request.headers });
      if (!result.ok && result.error.code === 'INTERNAL') {
        // Not a verdict on the cookie: keep it and ask to come back.
        deps.logger.error({ event: 'garden_page.identity_unavailable' }, 'identity check failed');
        return unavailable(reply);
      }
      if (!result.ok && readCookie(request.headers, GUEST_COOKIE_NAME) !== undefined) {
        // W1-2: a cookie that does not check out is removed; the arch entry is shown.
        reply.header('set-cookie', clearedGuestCookie());
      }
      const state = await deps.gardenState.getGardenState();
      if (!state.ok) {
        deps.logger.error({ event: 'garden_page.state_unavailable' }, 'garden state read failed');
        return unavailable(reply);
      }
      const boot: BootData = {
        guest: result.ok ? result.value : null,
        gardenState: state.value,
        avatars: deps.availability,
        assets: deps.assets,
      };
      return noStore(reply)
        .type('text/html; charset=utf-8')
        .send(renderPage(deps.pageTemplate, boot));
    });

    scope.patch(AVATAR_UPDATE_PATH, { bodyLimit: REGISTER_BODY_LIMIT }, async (request, reply) => {
      noStore(reply);
      const origin = typeof request.headers.origin === 'string' ? request.headers.origin : undefined;
      if (!deps.isAllowedOrigin(origin)) {
        return reply.status(403).send({ error: { code: 'FORBIDDEN_ORIGIN', retryable: false } });
      }
      const identity = await deps.identity.getGuestFromRequest({ headers: request.headers });
      if (!identity.ok) {
        return reply.status(identity.error.code === 'INTERNAL' ? 500 : 401).send({ error: identity.error });
      }
      const avatar = validateAvatar(request.body, deps.availability);
      if (!avatar.ok) return reply.status(STATUS_BY_CODE[avatar.error.code] ?? 400).send({ error: avatar.error });
      // An edit can only target the authenticated guest; never trust a guestId from the browser.
      const updated = await deps.guests.updateAvatar(identity.value.guestId, avatar.value.avatar);
      if (!updated) return reply.status(401).send({ error: { code: 'NOT_FOUND', retryable: false } });
      const guest = toProfile(updated);
      deps.onAvatarUpdated(guest);
      return reply.send({ guest, adjustedSlots: avatar.value.adjustedSlots });
    });

    scope.post(REGISTER_PATH, { bodyLimit: REGISTER_BODY_LIMIT }, async (request, reply) => {
      const origin =
        typeof request.headers.origin === 'string' ? request.headers.origin : undefined;
      const outcome = await deps.registration.register({
        origin,
        clientIp: clientIpOf(request.headers),
        body: request.body,
      });
      noStore(reply);
      if (!outcome.ok) {
        deps.logger.info(
          { event: 'guest.register_rejected', code: outcome.error.code },
          'registration refused',
        );
        const body =
          outcome.suggestion === undefined
            ? { error: outcome.error }
            : { error: outcome.error, suggestion: outcome.suggestion };
        return reply.status(STATUS_BY_CODE[outcome.error.code] ?? 500).send(body);
      }
      deps.logger.info({ event: 'guest.registered', resumed: outcome.resumed }, 'guest registered');
      return reply
        .status(201)
        .header('set-cookie', guestCookie(outcome.secret, outcome.expiresAt))
        .send({ guest: outcome.guest, adjustedSlots: outcome.adjustedSlots });
    });
  });
}
