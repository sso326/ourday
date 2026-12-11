# U3 관리자 핵심 — 코드 요약

승인된 계획(`code-generation-plan.md`) Step 1~19를 모두 마쳤다. 체크박스 79개가 모두 `[x]`다. Step 15~19는 2026-12-11 U3 게이트에서 고쳐 달라고 한 세 가지를 반영한 수정 단계다. 바뀐 소스 파일 108개의 전체 목록은 `source-manifest.json`에 있다.

## 수정 단계에서 바뀐 것 (Step 15~19)

| 요청 | 바뀐 동작 | 주요 파일 |
|---|---|---|
| 로그인 남용 막기 | 64자를 넘는 아이디는 비교 없이 INVALID_LOGIN이고 잠금 기록을 만들지 않는다. 비밀번호 비교는 동시에 2개까지만 돌리고, 넘치면 LOGIN_BUSY(HTTP 429)를 돌려준다. 이 응답은 실패로 세지 않는다. 잠금 기록은 1,000줄까지만 둔다 | `domain/login-id.ts`, `domain/login-throttle.ts`, `server/access/password.ts`, `admin-access.ts`, `login-throttle-repository.ts` |
| 삭제 단계 누락 막기 | 등록되지 않은 단계를 `deletion_record.steps_skipped`에 남긴다. 지우기 결과는 "지웠어요. 꽃·메시지, 사진은 아직 저장하는 곳이 없어 건너뛰었어요"로 알리고, 지운 기록 목록에 "건너뛴 단계 있음" 칩을 붙인다. C7 결과 모양은 그대로다 | `0002_u3_admin_core.sql`, `server/retention/*`, `server/http/admin-routes.ts`, `client/guests/*` |
| Festival 오조작 막기 | 시작하고 1분 안에 끝내면 시작 취소로 처리해 festivalEndedAt이 생기지 않는다. Memory로 바꿀 때는 undoSnapshot도 비운다. 로그는 `garden.mode_undone`이고 `via: 'end'`를 붙인다(직접 되돌리면 `via: 'undo'`) | `domain/mode-transition.ts`, `server/garden/garden-operations.ts` |

규칙이 바뀌면서 기존 테스트 두 개의 기대값을 새 규칙에 맞췄다. 하나는 두 관리자가 동시에 0초 만에 끝내는 경우로, 이제 시작 취소로 처리된다. 다른 하나는 BR2.6 되돌리기로, 61초 뒤에 끝내는 것으로 바꿨다. 기준을 낮춘 수정은 아니다. 0002 마이그레이션은 아직 `main`에 병합되지 않아서 새 파일을 만들지 않고 0002를 직접 고쳤다.

## 만든 것

| 영역 | 경로 | 내용 |
|---|---|---|
| 공유 접점 | `shared/contracts/admin-access.ts`, `admin-console-slots.ts` (새 파일) | C6 `requireAdmin`, `ADMIN_PAGE_PATH`·`ADMIN_API_PREFIX`. C5 탭 등록·기록 수 등록 모양 |
| 공유 접점 | `shared/contracts/garden-realtime.ts`, `garden-state.ts`, `guest-deletion.ts` (수정) | C3 `publish`와 `PUBLISHABLE_MESSAGE_TYPES`, C2 `undoModeChange`, C7 `requestedOn` |
| U1 | `units/u1-first-slice/server/presence/presence-hub.ts`, `u1-server-module.ts` (수정) | 비공개 `broadcast`를 감싼 공개 `publish`, 모듈에서 `channel.publish` 연결 |
| 데이터 | `units/u3-admin-core/server/db/migrations/0002_u3_admin_core.sql` | 표 다섯 개(`admin_account`, `admin_session`, `admin_login_throttle`, `garden_settings`, `deletion_record`). 이 밖의 표·칸은 더하지 않았다 |
| 도메인 | `units/u3-admin-core/domain/` | 로그인 아이디, 로그인 잠금, 모드 전환, 요청일(KST), 예식 정보, 탭 목록 |
| 서버 | `units/u3-admin-core/server/` | 접근(비밀번호·세션·잠금·계정 명령), 정원 운영, 삭제 실행·등록부, 기록 수, 관리 API·쿠키·출처 확인, 모듈 조립 |
| 클라이언트 | `units/u3-admin-core/client/` | 로그인 화면, 셸·머리말·탭, 하객 기록 탭(검색·카드·삭제 확인창·삭제 이력) |
| 앱 조립 | `apps/web/server/compose.ts`, `migrations.ts`, `admin-account.ts` (새 파일), `main.ts`, `migrate.ts`, `vite.config.ts` (수정) | U1과 U3를 늦게 묶어 조립, 마이그레이션 디렉터리 두 개, 계정 CLI, 관리 번들 분리 |
| 앱 화면 | `apps/web/admin.html`, `apps/web/admin/main.tsx` | 관리 화면 입구(손님 번들과 따로 빌드) |
| 설정 | `package.json`, `apps/web/tsconfig.client.json` | `test:u3` 스크립트 추가, `admin/**` 포함 |

## 주요 결정

- **비밀번호**: Node 내장 `crypto.scrypt`(N=2^15, r=8, p=1, salt 16바이트)를 쓴다. 저장 형식은 `scrypt$N$r$p$salt$hash`이고 `timingSafeEqual`로 비교한다. 없는 계정에도 더미 해시를 한 번 검증해 응답 시간으로 계정 유무가 드러나지 않게 했다. 새 의존성은 없다.
- **세션**: 32바이트 비밀값을 만들어 DB에는 sha256만 남긴다. 60일 뒤 끝나며 쓸 때마다 늘어나지 않는다. 쿠키는 `ourday_admin`(HttpOnly, Secure, SameSite=Lax, Path=/admin, Domain 없음)이다.
- **관리 API**: 쓰기 요청은 본문을 읽기 전에 출처 확인과 `requireAdmin`부터 거친다. 본문 한도는 4096바이트다. `/admin` 페이지 응답에는 no-store, nosniff, no-referrer, `x-frame-options: DENY`를 붙인다.
- **정원 모드**: 한 줄씩 처리하는 큐 안에서 트랜잭션 → 행 잠금 → 판단 → version 확인 저장 순으로 처리한 뒤 `gardenStateChanged`를 방송한다. 방송에 실패하면 로그만 남기고 상태는 되돌리지 않는다.
- **삭제 실행**: 하객마다 따로 줄을 세운다. 열린 기록이 있으면 같은 deletionId로 이어서 하고, 두 요청이 동시에 와서 고유 인덱스 경합이 나면 먼저 만든 쪽 기록을 이어받는다. 단계가 실패하면 그 자리에서 멈추고 STEP_FAILED(retryable)를 돌려준다.
- **기록 수 칸**: 칸마다 5초 제한을 둔다. 실패하거나 늦은 칸은 null(화면에는 "?")로 보내고 `partial=true`를 붙인다.
- **번들 분리**: `tests/build/admin-bundle.test.ts`가 두 입구의 import 그래프를 type import까지 따라간다. 손님 번들은 U3 파일에 닿지 않아야 하고, 관리 번들에는 `server/` 파일, 다른 Unit 파일, 비밀 변수 이름이 없어야 한다.
- **글꼴과 에셋**: 시스템 글꼴만 쓴다(Pretendard는 승인되지 않았다). 픽셀 아트와 카탈로그 에셋은 쓰지 않는다.

## 테스트

| 명령 | 결과 |
|---|---|
| `npm run lint` | 오류·경고 0 |
| `npm run typecheck` | 서버와 클라이언트 tsconfig 둘 다 오류 0 |
| `npx vitest run units/u3-admin-core` | 파일 36개, 테스트 262개 통과(수정 단계에서 39개 추가) |
| `npm run test:u1` | 파일 33개, 테스트 235개 통과(기존 U1 테스트 그대로 녹색) |
| `npm run build` | 성공. `index.html`과 `admin.html`, `index-*.js`와 `admin-*.js`가 따로 나온다. 브라우저 번들에 `DATABASE_URL`·`CLIENT_IP_HASH_SECRET`은 없다. `dist/migrations/`에 0001·0002가 들어가고 `dist/admin-account.js`가 생긴다 |

수용 기준 테스트(US8.1, US6.1, US7.1, US8.2)와 공유 접점 테스트(C2, C3 publish, C5, C6, C7)는 구현 전에 먼저 썼다. 안쪽 층은 층마다 구현한 뒤 단위 테스트를 써서 돌렸다. 커버리지 하한은 두지 않는다(`team.md`).

돌리지 않은 테스트: 관리자 계정 CLI(`apps/web/server/admin-account.ts`)는 TTY 입력이 필요해 직접 실행하는 테스트가 없다. CLI가 부르는 `account-commands.ts`는 테스트 8개로 확인했고, CLI 자체는 typecheck와 build로만 검증했다.

Prettier는 코드 생성 뒤 U3 파일과 `apps/web/server/compose.ts`에 `prettier --write`로 적용했다. 그 뒤에 lint, typecheck, U3·U1 테스트를 다시 돌렸고 결과는 위 표와 같다.

## 계획과 다른 점

1. **계획에 없던 보조 파일**: `server/logger.ts`, `server/serial-queue.ts`, `client/form-helpers.ts`, `client/guests/record-counts.ts`, `tests/support/capturing-logger.ts`, `tests/client/fixtures.ts`. `form-helpers.ts`는 노드 쪽 tsconfig에 DOM lib이 없어서 따로 뺐다. 데이터 모델은 Step 6의 다섯 표와 수정 단계의 `steps_skipped` 칸 밖으로 더한 것이 없다.
2. **경계 규칙 예외(테스트 전용)**: `tests/support/app-composition.ts`와 `app-migrations.ts`는 `apps/web`을 다시 내보내므로 `no-restricted-imports` 예외 주석을 달았다. U3 제품 코드에는 예외가 없다.
3. **수용 테스트 데이터 수정**: us7-1 테스트의 닉네임 '둘'은 U1 규칙(2~8자)에 맞지 않아 '둘째'로 바꿨다. 확인하는 내용은 같다.
4. **규칙 해석**: 다섯 번째로 틀린 요청에 바로 LOCKED를 돌려준다. 실패 횟수는 15분 동안 실패가 없으면 처음부터 다시 센다. 기록 수 답에 빠진 하객은 0으로 센다. unlock 명령은 계정이 있어야 하고 이유는 선택(100자까지)이다.
5. **응답에서 뺀 것**: 삭제 이력 목록에는 performedBy를 넣지 않았다.
6. **로그 이벤트 추가**: 인프라 설계의 이벤트 말고도 `admin.login_succeeded`, `admin.logged_out`, `admin.account_created`, `admin.password_changed`, `garden.photo_uploads_changed`, `admin.record_count_failed`, `deletion.internal_error`, `deletion.list_failed`, `admin.maintenance_done`·`admin.maintenance_failed`를 남긴다. 비밀번호, 세션 비밀값, 입력한 로그인 아이디, 닉네임은 어떤 로그에도 남기지 않는다.
7. **남은 오래된 주석**: `units/u1-first-slice/server/u1-server-module.ts`에 "Until U3 lands, apps/web supplies a fixed normal-mode state"라는 주석이 남아 있다. 이제는 사실과 다르지만, U1 수정 범위를 넓히지 않으려고 그대로 뒀다.

## 확인할 점

- 공유 접점 다섯 개 파일, U1 파일 두 개, `apps/web/`, `package.json`이 바뀌었다. `team.md` 규칙대로 PR을 병합하기 전에 다른 한 사람(신부)이 확인해야 한다.
- 저장소에 CI 워크플로 파일이 없어서 PR마다 검사를 자동으로 돌리는 약속은 아직 사람이 직접 지켜야 한다.
