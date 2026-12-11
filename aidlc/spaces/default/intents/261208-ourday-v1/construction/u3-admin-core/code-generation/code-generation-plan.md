# U3 관리자 기본 코드 생성 계획

## Summary

- Builds: 관리자 로그인과 관리자 확인(C6), 관리 화면 틀과 하객 탭(A1·A2·A5), 모드·사진 받기 스위치의 서버 규칙(C2 쓰기), 하객 한 명 지우기(C7 실행), 계정 명령
- Touches: `units/u3-admin-core/`(새 폴더), `shared/contracts/`(C5·C6 새 파일, C2·C3·C7 더하기), `units/u1-first-slice/server/`의 C3 보내기 구현 두 파일, `apps/web/`(조립·관리 화면 진입·빌드), `package.json`
- Revision: 2026-12-11 U3 게이트 요청으로 Step 15~19를 더했다(로그인 남용 막기, 삭제 단계 누락 막기, Festival 오조작 막기). 테스트 약 20개가 늘어난다.
- Tests: 약 170개. 계약 테스트와 수용 기준 테스트를 구현 전에 먼저 쓰고, 층마다 단위 테스트, 실시간 1개 파일, 접근 권한 1개 파일, 화면 테스트(jsdom)

## 기준

- 테스트 순서(Testing Contract, custom): 스토리의 Given/When/Then 수용 기준과 Unit 사이 공유 접점(계약)의 테스트는 구현 전에 먼저 쓴다. Unit 안쪽 코드는 한 층을 구현한 뒤 그 층의 단위 테스트를 써서 돌린다.
- 테스트 전략은 Standard다. 컴포넌트마다 5~8개, 주요 경계에는 통합 테스트를 둔다. 전체 커버리지 숫자 하한은 없다(team.md Testing Posture). 이미 있는 U1 테스트는 계속 통과해야 한다.
- 언어와 도구는 U1과 같다. TypeScript 엄격 모드, Fastify, zod, React, Vite, Vitest, 테스트 데이터베이스는 PGlite다. 새 패키지는 더하지 않는다. 비밀번호 해시는 Node 내장 `crypto.scrypt`를 쓴다.
- U3 코드는 U1 폴더의 코드를 가져다 쓰지 않는다(team.md Way of Working). 데이터베이스 접근 모양(`Queryable`)과 시계(`Clock`)는 U3 안에 같은 모양으로 따로 둔다. U1과 U3을 잇는 일은 `apps/web`의 조립 코드만 한다.
- 화면은 승인된 에셋을 쓰지 않는다(BR5.5, 픽셀 그림 없음). Pretendard는 아직 승인되지 않아 U1처럼 시스템 글꼴을 쓴다.
- 서버는 `127.0.0.1`에만 바인드한다(NFR6). 테스트 서버도 같다.

## 단계

### Step 1: 테스트 실행 준비 확인
- [x] `package.json`에 `"test:u3": "vitest run units/u3-admin-core"` 스크립트를 더한다. `vitest.config.ts`는 이미 `units/*/tests/**`를 node와 jsdom 두 프로젝트로 나눠 돌리므로 바꾸지 않는다.
- [x] `npx vitest run units/u3-admin-core --passWithNoTests`가 도는지 확인하고 명령을 `unit-test-instructions.md`에 적은 그대로 둔다.
- 스토리: 전체(테스트 실행 기반)

### Step 2: 공유 계약 모양 바꾸기 (`shared/contracts/`, 다른 한 사람 확인 필요)
- [x] `admin-access.ts`(C6, 새 파일): `AdminAccessApi.requireAdmin(request: HttpRequest): Promise<Result<{ adminId: AdminId }>>`, 오류 코드 `NOT_ADMIN`·`SESSION_EXPIRED`, 경로 상수 `ADMIN_PAGE_PATH = '/admin'`, `ADMIN_API_PREFIX = '/admin/api'`와 "관리 API와 관리자 확인이 필요한 연결은 /admin 아래에 둔다" 규칙 주석(BR1.9, [Q3]).
- [x] `admin-console-slots.ts`(C5, 새 파일): `AdminTabRegistration { id, order, label, component }`, 탭 조각이 받는 `AdminTabProps { api: AdminApiClient; onSessionEnded(reason) }`, `GuestRecordCountRegistration { id, order, label, countByGuest }`, 등록 함수와 `DUPLICATE_ID` 오류.
- [x] `garden-realtime.ts`(C3, 더하기만): `GardenChannelApi.publish(type, payload): Result<{ sent: number }>`. 보낼 수 있는 종류는 `PUBLISHABLE_MESSAGE_TYPES`(flowerPlanted, messageUpdated, messageHidden, messageShown, gardenStateChanged)로 묶는다. 움직임과 sessionClosed는 U1만 보낸다.
- [x] `garden-state.ts`(C2, 더하기만): `GardenStateWriter.undoModeChange(adminId)`를 더하고, `updateWeddingInfo` 오류 주석에 `NOT_SUPPORTED`, `changeMode` 오류 주석의 `UNDO_WINDOW_CLOSED`를 `undoModeChange`로 옮긴다(기능 설계 리뷰 Major 2).
- [x] `guest-deletion.ts`(C7): `RunGuestDeletionInput.requestedOn`을 `string | null`로 넓히고([Q6]) 오류 주석에 `INVALID_INPUT`을 더한다. U1 쪽 코드는 이 필드를 읽지 않아 바뀌지 않는다.
- 스토리: US8.1(C6), US6.1·US7.1(C2·C3), US8.2(C5·C7)

### Step 3: 계약 테스트 먼저 쓰기 (구현 전, 실패 상태로 둔다)
- [x] `units/u3-admin-core/tests/support/`: PGlite 데이터베이스(U1·U3 데이터 구조 변경을 모두 적용), 수동 시계, U1+U3을 조립한 테스트 서버(`apps/web/server/compose.ts`를 그대로 씀), 관리자 계정을 테스트 안에서 만드는 도우미, 하객 등록 도우미. 테스트 비밀번호는 테스트 안에서만 만들고 버린다.
- [x] `tests/contracts/c6-require-admin.test.ts`: 통과, 쿠키 없음·모르는 비밀값·취소된 세션은 NOT_ADMIN, 60일 지남은 SESSION_EXPIRED, 하객 쿠키만 있으면 NOT_ADMIN, 저장소 오류는 INTERNAL로 통과 안 함(BR1.4).
- [x] `tests/contracts/c2-garden-state.test.ts`: 읽기 모양(undoSnapshot·modeChangedBy 없음, BR3.2), changeMode·setPhotoUploadsOpen·undoModeChange의 결과와 오류, 빈 adminId는 NOT_ADMIN, updateWeddingInfo는 NOT_SUPPORTED(BR3.4).
- [x] `tests/contracts/c3-publish.test.ts`: publish로 보낸 gardenStateChanged를 연결된 하객이 받음, 모양이 틀리면 INVALID_MESSAGE, 보낼 수 없는 종류는 거절.
- [x] `tests/contracts/c5-admin-slots.test.ts`: 탭과 기록 수 칸의 등록, 같은 id는 DUPLICATE_ID, order·id 순서(BR5.1).
- [x] `tests/contracts/c7-run-deletion.test.ts`: 차례대로 실행, 접근 막기 실패 시 다음 단계 안 함, 실패하면 멈추고 같은 deletionId로 이어 감, 등록 안 된 단계 건너뜀, order가 다른 단계 등록 거절, 두 번 지우기는 NOT_FOUND(BR4.2~BR4.4).
- 스토리: US8.1, US6.1, US7.1, US8.2

### Step 4: 수용 기준 테스트 먼저 쓰기 (구현 전, Given/When/Then)
- [x] `tests/acceptance/us8-1-admin-login.test.ts`: AC8.1.1(로그인한 관리자는 관리 홈), AC8.1.2(가입·비밀번호 찾기 주소는 404, A1에 링크 없음), AC8.1.3(관리자가 아니면 관리 기능 거절).
- [x] `tests/acceptance/us6-1-festival.test.ts`: AC6.1.1(평소 → Festival), AC6.1.2(하객 연결이 10초 안에 gardenStateChanged), AC6.1.3(바꿔도 다른 데이터 그대로), AC6.1.4(관리자 아님 거절).
- [x] `tests/acceptance/us7-1-memory.test.ts`: AC7.1.1(Memory로 바꾸고 알림), AC7.1.2(관리자 아님 거절), AC7.1.3(바꿔도 기록 그대로).
- [x] `tests/acceptance/us8-2-guest-deletion.test.ts`: AC8.2.1(지우면 그 하객 기록이 사라짐), AC8.2.2(같은 닉네임을 다시 쓸 수 있음), AC8.2.3(다른 하객 화면에서 그 하객이 사라짐), AC8.2.4(요청 받은 날과 지운 날이 남고 7일 넘김 표시).
- 스토리: US8.1, US6.1, US7.1, US8.2

### Step 5: C3 서버 메시지 보내기 구현 (U1 폴더, 다른 한 사람 확인 필요)
- [x] `units/u1-first-slice/server/presence/presence-hub.ts`: 지금 있는 비공개 `broadcast`를 쓰는 공개 `publish(type, payload)`를 더한다. 보낸 연결 수를 돌려준다.
- [x] `units/u1-first-slice/server/u1-server-module.ts`: `channel`에 `publish`를 잇는다.
- [x] Step 3의 `c3-publish.test.ts`를 돌려 통과시키고 U1 테스트(`npm run test:u1`)가 계속 통과하는지 본다.
- 스토리: US6.1(AC6.1.2), US7.1(AC7.1.1)

### Step 6: 데이터 구조 변경 (더하기만, 트랜잭션 하나)
- [x] `units/u3-admin-core/server/db/migrations/0002_u3_admin_core.sql`에 다섯 테이블을 만든다.
  - `admin_account`(AdminAccount): `admin_id` 기본키, `login_id`, `login_id_key` 유일(BR1.1), `display_name`, `password_hash`, `password_changed_at`, `created_at`.
  - `admin_session`(AdminSession): `session_id` 기본키, `admin_id`(admin_account 참조), `secret_hash` 유일, `created_at`, `expires_at`, `revoked_at`. 계정별 세션을 한 번에 취소하려고(BR1.7) `admin_id` 색인을 둔다.
  - `admin_login_throttle`(AdminLoginThrottle): `login_id_key` 기본키, `failed_count`(0 이상), `last_failed_at`, `locked_until`(BR1.2).
  - `garden_settings`(GardenSettings): 한 줄만 있도록 `settings_id` 기본키(값 1만 허용, BR2.7 "기록은 하나뿐"), `mode`(normal·festival·memory만), `photo_uploads_open`, `mode_changed_at`, `mode_changed_by`(admin_account 참조), `undoable_until`, `undo_snapshot`(jsonb), `festival_ended_at`, `version`(BR2.6).
  - `deletion_record`(DeletionRecord): `deletion_id` 기본키, `scope`(one·all만), `subject_guest_id`, `requested_on`(date), `started_at`, `completed_at`, `steps_done`(text 배열), `failed_step`, `performed_by`(admin_account 참조), `over_seven_days`. 대상별 끝나지 않은 기록이 하나뿐이도록 `completed_at IS NULL` 조건의 유일 색인을 둔다(entities.md DeletionRecord 제약, BR4.7).
- [x] `apps/web/server/migrations.ts`: 데이터 구조 변경 폴더 목록(U1, U3)과 차례대로 적용하는 함수. `apps/web/server/migrate.ts`가 이 함수를 쓴다.
- [x] `apps/web/vite.config.ts`: 서버 빌드가 U3 변경 파일도 `dist/migrations`로 복사한다.
- [x] `tests/db/migrations.test.ts`: 다섯 테이블이 생김, 다시 돌려도 바뀌지 않음, `login_id_key` 중복 거절, `garden_settings` 두 번째 줄 거절, 같은 대상의 끝나지 않은 기록 두 개 거절, U1 테이블은 그대로.
- 스토리: US8.1(admin_*), US6.1·US7.1(garden_settings), US8.2(deletion_record)

### Step 7: 저장소 층과 단위 테스트
- [x] `units/u3-admin-core/server/db/queryable.ts`, `server/clock.ts`: U3 안에서 쓰는 데이터베이스 접근 모양과 시계(U1과 같은 모양, 가져오지 않음).
- [x] `server/access/admin-account-repository.ts`, `admin-session-repository.ts`, `login-throttle-repository.ts`: 찾기, 만들기, 세션 취소(하나, 계정 전체), 실패 세기(같은 아이디 동시 실패를 하나씩, `INSERT … ON CONFLICT … RETURNING`), 정리(BR1.6).
- [x] `server/garden/garden-settings-repository.ts`: 없으면 만들기(BR2.7), 줄 잠그고 읽기(`SELECT … FOR UPDATE`), version 올려 저장(BR2.6).
- [x] `server/retention/deletion-record-repository.ts`: 대상의 끝나지 않은 기록 찾기, 만들기, 단계 끝·실패·완료 기록, 최근 것부터 목록.
- [x] `tests/repositories/*.test.ts`: 저장소마다 5~8개(정상, 없는 값, 중복, 동시 실패 세기, 정리 경계, 잠금 순서).
- 스토리: US8.1, US6.1, US7.1, US8.2

### Step 8: 도메인 규칙 층과 단위 테스트 (순수 함수)
- [x] `units/u3-admin-core/domain/login-id.ts`: 앞뒤 공백 지우기, NFC, 소문자로 접기(BR1.1), 길이 3~32자 확인.
- [x] `domain/login-throttle.ts`: 실패 뒤 상태, 잠금 판단, 15분 지난 뒤 초기화(BR1.2).
- [x] `domain/mode-transition.ts`: 모드 전환 표 전체, Memory 조건(2027-02-27T15:00:00Z), 같은 모드는 바꾸지 않음, 되돌리기 시한(BR2.1~BR2.3).
- [x] `domain/requested-on.ts`: 한국 시간 오늘 계산, 빈 값·형식·미래 날짜 거절, 7일 넘김(BR4.5).
- [x] `domain/wedding-info.ts`: 예식 정보 환경 변수 확인(60자, https 주소, 100자), 오류에 값 없이 변수 이름만(BR3.3).
- [x] `domain/admin-tabs.ts`: 탭과 기록 수 칸 정렬(order, 같으면 id), 닉네임 찾기(NFC·소문자 포함 검사, BR5.3).
- [x] `tests/domain/*.test.ts`: 경계값 위주. 로그인 4·5번째 실패와 15분 정각, 되돌리기 59·60·61초, Memory 14:59:59Z·15:00:00Z, 요청일 빈 값·오늘·내일·7일째·8일째, 탭 순서.
- 스토리: US8.1, US6.1, US7.1, US8.2

### Step 9: 서비스 층과 단위 테스트
- [x] `server/access/password.ts`: scrypt 해시(솔트 16바이트, 비용 값을 문자열에 함께 저장), 같은 시간 비교, 계정이 없을 때 쓰는 가짜 해시 비교(BR1.1).
- [x] `server/access/admin-access.ts`: 로그인(BR1.1~BR1.3), requireAdmin(C6, BR1.4), 로그아웃(BR1.6), 정리, "나" 조회. 로그에는 결과 코드와 adminId만(BR1.10).
- [x] `server/garden/garden-operations.ts`: C2 읽기(서버 메모리 값 + 예식 정보), changeMode·undoModeChange·setPhotoUploadsOpen(잠금→판단→저장→메모리 갱신→알림, BR2.1~BR2.7, BR3.1), updateWeddingInfo는 NOT_SUPPORTED. 알림이 실패하면 `garden.state_broadcast_failed`를 남기고 바꾼 값은 그대로 둔다(BR2.5).
- [x] `server/retention/deletion-registry.ts`, `guest-deletion.ts`: 단계 등록(DUPLICATE_STEP, order 확인), runGuestDeletion(BR4.1~BR4.9). 같은 대상 요청은 서버 안에서 하나씩 처리하고 데이터베이스 유일 색인으로 한 번 더 막는다. 지우기 사건 기록(`deletion.started`, `step_done`, `step_failed`, `completed`)에 닉네임을 넣지 않는다.
- [x] `server/console/guest-record-counts.ts`: 기록 수 칸 등록과 부르기. 한 칸이 실패하거나 5초 안에 답하지 않으면 그 칸만 모름(BR5.4).
- [x] `tests/services/*.test.ts`: 서비스마다 5~8개. 로그인 시간 비교(없는 아이디도 해시 비교를 함), 동시 모드 바꾸기 두 개의 순서 결과, 알림 실패에도 저장됨, 같은 하객 동시 지우기에서 단계가 한 번씩만 돎, 기록 수 칸 하나 실패·시간 초과.
- 스토리: US8.1, US6.1, US7.1, US8.2

### Step 10: 관리 API 층과 접근 권한 테스트
- [x] `server/http/admin-routes.ts`: `/admin` 페이지(관리 화면 번들), `/admin/api` 아래 로그인, 로그아웃, 나, 관리 홈 요약, 모드 바꾸기, 되돌리기, 사진 받기 스위치, 하객 목록(C1 listGuests + 기록 수 칸), 하객 기록 지우기(scope one만, BR4.8), 지운 기록 목록. 쓰기는 출처 확인 뒤 requireAdmin, 읽기는 requireAdmin을 다른 일보다 먼저(BR1.5, BR1.9). 응답은 `Result` 모양, `cache-control: no-store`.
- [x] `server/http/admin-cookie.ts`: 쿠키 이름 `ourday_admin`, HttpOnly, Secure, SameSite=Lax, Path=/admin, Max-Age 60일, Domain 없음(BR1.3). 지우는 쿠키.
- [x] `server/http/origin.ts`: 허용된 출처 확인(U1과 같은 규칙, U3 안에 따로 둔다).
- [x] `tests/access/admin-api-access.test.ts`: 쓰기 관리 API 전부를 로그인 없이·하객 쿠키로·끝난 세션으로·취소된 세션으로·다른 출처에서 부르면 거절, 이때 C1 listGuests와 삭제 단계가 불리지 않음, 가입·비밀번호 찾기 주소 404(AC6.1.4, AC7.1.2, AC8.1.2, AC8.1.3).
- [x] `tests/http/admin-routes.test.ts`: 정상 응답 모양, 쿠키 속성, 로그아웃 뒤 거절, 잘못된 입력(INVALID_INPUT), 요청 본문 크기 제한.
- 스토리: US8.1, US6.1, US7.1, US8.2

### Step 11: 계정 명령
- [x] `server/access/account-commands.ts`: 계정 만들기(12자 이상, 두 개까지, 아이디 중복 거절), 비밀번호 바꾸기(그 계정 세션 모두 취소), 잠금 풀기(그 아이디 잠금 기록 지우고 `admin.login_unlocked`를 남김)(BR1.7, 인프라 설계 cicd-pipeline.md 운영 작업).
- [x] `apps/web/server/admin-account.ts`: 서버에서 돌리는 명령 진입점. 비밀번호는 화면에 보이지 않는 입력으로 두 번 받고 인자로 받지 않는다. `DATABASE_URL`만 읽고 출력에 비밀값을 쓰지 않는다. `apps/web/vite.config.ts` 서버 빌드 입력에 더해 `dist/admin-account.js`로 만든다.
- [x] `tests/commands/account-commands.test.ts`: 만들기, 세 번째 거절, 11자 거절, 중복 아이디 거절, 비밀번호 바꾸면 세션 끊김, 잠금 풀기 뒤 로그인됨.
- 스토리: US8.1

### Step 12: 조립과 실시간 테스트 (`apps/web`, 다른 한 사람 확인 필요)
- [x] `units/u3-admin-core/server/u3-server-module.ts`: U3의 서버 조각 하나. 시작할 때 정원 설정 읽기·만들기, C2 읽기·쓰기, C6, C7 등록·실행, C5 기록 수 칸 등록, 관리 API 등록, 하루 한 번 정리 타이머, 닫기.
- [x] `apps/web/server/compose.ts`: U1·U3을 조립한다. 예식 정보 확인(BR3.3)은 U3이 맡고, U1에는 U3의 C2 읽기를 넘기고, U3에는 U1의 C1, C3 보내기, C10, 삭제 단계 두 개를 넘긴다. 서로 기대는 순서는 늦게 잇는 함수로 푼다. 등록된 삭제 단계 목록을 `deletion.steps_registered`로 남긴다(인프라 설계 monitoring-design.md).
- [x] `apps/web/server/main.ts`: 고정된 평소 모드 정원 상태를 지우고 `compose.ts`를 쓴다. 시작할 때 데이터베이스에 닿지 못하면 지금처럼 이유를 남기고 끝낸다(BR2.7).
- [x] `tests/realtime/garden-state-broadcast.test.ts`: 하객 두 명이 연결한 채로 모드를 바꾸면 둘 다 10초 안에 gardenStateChanged를 받음, 같은 모드 요청과 같은 값 스위치는 보내지 않음, 되돌리기도 보냄, 연결이 끊겼다 다시 붙으면 C2로 지금 모드를 읽음.
- 스토리: US6.1(AC6.1.2), US7.1(AC7.1.1), US8.2

### Step 13: 관리 화면과 화면 테스트
- [x] `units/u3-admin-core/client/`: `AdminApp`, `AdminLoginScreen`(A1), `AdminShell`·`AdminHeader`·`AdminTabNav`(A2 틀), `GuestRecordsTab`·`GuestSearchField`·`AdminListRow`·`GuestRecordCard`·`DeleteGuestDialog`·`DeletionHistory`(A5), 관리 API 부르기(`admin-api.ts`), 탭 등록(`tab-registry.ts`), 문구(`copy.ts`), 스타일(`admin.css`, Ivory·Paper, 시스템 글꼴). 누를 수 있는 요소에 `data-testid`를 둔다.
- [x] `apps/web/admin.html`, `apps/web/admin/main.tsx`: 관리 화면 진입(조립만). `apps/web/vite.config.ts` 화면 빌드 입력에 `admin.html`을 더하고 `apps/web/tsconfig.client.json`에 `admin/**`를 더한다.
- [x] `tests/client/*.test.tsx`: 로그인(빈 칸, 틀림, 잠김, 연결 실패, 세션 끝남 안내, 가입·비밀번호 찾기 링크 없음), 셸(모드 칩 세 가지, 요약 실패, 로그아웃, 세션 끝나면 로그인 화면), 하객 탭(불러오는 중, 빈 목록, 오류, 일부 수 "?", 찾기 결과 없음, 닉네임을 글자로만 보임), 지우기 확인 창(처음 포커스 취소, Esc, 두 번 안 보냄, 7일 넘김 문구, 성공·STEP_FAILED 다시 시도·NOT_FOUND·미래 날짜·세션 끝남), 지운 기록(빈 목록, "—", 7일 넘김 칩, 다시 시도).
- [x] `tests/build/admin-bundle.test.ts`: 하객 화면 진입(`apps/web/client/main.tsx`)이 가져오는 파일 안에 `units/u3-admin-core/client`가 없음, 관리 화면 진입이 가져오는 파일 안에 서버 코드(`server/`)와 비밀값 이름이 없음.
- 스토리: US8.1(A1·A2), US8.2(A5)

### Step 14: 문서와 마무리
- [x] `apps/web/README.md`(U1 작업이 만든 문서)에 관리 화면 주소와 계정 명령 쓰는 법을 더한다. 비밀번호를 인자로 넘기지 않는다는 점을 적는다.
- [x] `units/u3-admin-core/README.md`: U3 폴더 구조, 다른 Unit이 C5·C6·C7을 쓰는 법.
- [x] `npm run lint`, `npm run typecheck`, `npx vitest run units/u3-admin-core`, `npm run test:u1`을 돌려 모두 통과하는지 본다.
- 스토리: 전체

## 수정 단계 (2026-12-11 U3 게이트 요청)

U3 승인 자리에서 세 가지를 고쳐 달라는 요청이 있었다(로그인 남용 막기, 삭제 단계 누락 막기, Festival 오조작 막기). 기능 설계 BR1.1, BR1.2, BR2.1~BR2.3, BR4.2와 DeletionRecord.stepsSkipped가 바뀌었다. Step 1~14에서 만든 코드를 고친다. 공유 계약(`shared/contracts/`)과 U1 폴더는 바꾸지 않는다.

### Step 15: 바뀐 수용 기준과 계약 테스트 먼저 쓰기 (구현 전, 실패 상태로 둔다)
- [x] `tests/acceptance/us6-1-festival.test.ts`: Festival을 시작하고 59초 뒤 끝내면 평소 정원으로 돌아가고 festivalEndedAt이 비어 있으며, 그 뒤 Memory로 바꾸기는 MODE_TRANSITION_NOT_ALLOWED. 61초 뒤 끝내면 지금처럼 festivalEndedAt이 생긴다.
- [x] `tests/acceptance/us8-1-admin-login.test.ts`: 65자 아이디는 INVALID_LOGIN이고 잠금 기록이 생기지 않는다. 비밀번호 비교 두 개가 도는 동안 세 번째 로그인은 LOGIN_BUSY이고 실패로 세지 않는다.
- [x] `tests/acceptance/us8-2-guest-deletion.test.ts`와 `tests/contracts/c7-run-deletion.test.ts`: `records.flowers-messages`·`photos.photos`가 등록되지 않은 채 지우면 DeletionRecord.stepsSkipped에 두 id가 순서대로 남고 completedAt이 들어가며, 관리 API 응답과 지운 기록 목록이 stepsSkipped를 돌려준다. 모두 등록되면 stepsSkipped는 빈 목록이다. C7 `RunGuestDeletion`의 결과 모양은 바꾸지 않는다(stepsSkipped는 U3 관리 API에만 싣는다).
- 스토리: US6.1, US7.1, US8.1, US8.2

### Step 16: 데이터 구조와 저장소 층
- [x] `server/db/migrations/0002_u3_admin_core.sql`의 `deletion_record`에 `steps_skipped text[] not null default '{}'` 칸을 더한다. 0002는 아직 `main`에 병합·배포되지 않아 새 파일(0003)을 만들지 않고 0002를 고친다. `tests/db/migrations.test.ts`에 칸 확인을 더한다.
- [x] `server/retention/deletion-record-repository.ts`: stepsSkipped를 쓰고 읽는다. 테스트를 더한다.
- [x] `server/access/login-throttle-repository.ts`: 새 기록을 만든 뒤 1,000줄이 넘으면 last_failed_at이 가장 오래된 기록부터 지워 1,000줄에 맞춘다(BR1.2). 999·1,000·1,001줄 경계 테스트를 더한다.
- 스토리: US8.1, US8.2

### Step 17: 도메인 규칙과 서비스 층
- [x] `domain/login-id.ts`: loginIdKey가 64자를 넘는지 판단하는 함수. `server/access/admin-access.ts`는 64자가 넘으면 잠금 기록을 만들지 않고 비밀번호도 비교하지 않은 채 INVALID_LOGIN을 돌려준다(BR1.1). 64자·65자 테스트.
- [x] `server/access/password.ts` 또는 `admin-access.ts`: 프로세스 안에서 느린 비교를 동시에 2개까지만 돌리는 제한. 넘치면 비교하지 않고 LOGIN_BUSY(retryable true)를 돌려주고 실패로 세지 않으며 `admin.login_busy`를 로그에 남긴다(아이디는 남기지 않는다, BR1.10). 동시 3개 테스트.
- [x] `domain/mode-transition.ts`: festival → normal 요청이 지금 ≤ undoableUntil이고 undoSnapshot.mode가 normal이면 시작 취소로 판단한다(undoSnapshot으로 돌려놓고 되돌리기 칸을 비움, festivalEndedAt을 새로 넣지 않음). normal → memory는 undoableUntil과 undoSnapshot을 함께 비운다(BR2.2, BR2.3). 59초·60초·61초 경계 테스트.
- [x] `server/garden/garden-operations.ts`: 시작 취소도 저장 뒤 gardenStateChanged를 보내고 `garden.mode_undone`을 `via: 'end'`와 함께 남긴다. 서비스 테스트를 더한다.
- [x] `server/retention/guest-deletion.ts`: `DELETION_STEP_ORDER`에 있지만 등록되지 않은 단계 id를 order 순서로 stepsSkipped에 남기고, 결과와 `deletion.completed` 로그에 싣는다(BR4.2). 서비스 테스트를 더한다.
- 스토리: US6.1, US7.1, US8.1, US8.2

### Step 18: 관리 API와 화면
- [x] `server/http/admin-routes.ts`: 로그인의 LOGIN_BUSY를 응답으로 넘기고, 지우기 응답과 지운 기록 목록에 stepsSkipped를 싣는다. `tests/http/admin-routes.test.ts`에 더한다.
- [x] `client/copy.ts`, `client/login/AdminLoginScreen.tsx`: LOGIN_BUSY 문구 "로그인 요청이 많아요. 잠시 뒤에 다시 해 주세요", 입력은 그대로 둔다.
- [x] `client/guests/DeleteGuestDialog.tsx`(또는 결과를 알리는 GuestRecordsTab): 건너뛴 단계가 있으면 "지웠어요. 꽃·메시지, 사진은 아직 저장하는 곳이 없어 건너뛰었어요"처럼 건너뛴 종류를 적는다(`records.flowers-messages` → "꽃·메시지", `photos.photos` → "사진").
- [x] `client/guests/DeletionHistory.tsx`: stepsSkipped가 있는 줄에 "건너뛴 단계 있음" 칩.
- [x] `tests/client/`: 로그인 LOGIN_BUSY, 지우기 성공 문구(건너뜀 있음·없음), 지운 기록 칩 테스트를 더한다.
- 스토리: US8.1, US8.2

### Step 19: 마무리
- [x] 바꾼 파일에 `npx prettier --write`를 돌린다.
- [x] `npm run lint`, `npm run typecheck`, `npx vitest run units/u3-admin-core`, `npm run test:u1`, `npm run build`를 돌려 모두 통과하는지 본다.
- 스토리: 전체

## 스토리와 단계

| 스토리 | 단계 |
|---|---|
| US8.1 관리자 로그인과 관리 기능 보호 | 2, 3, 4, 6, 7, 8, 9, 10, 11, 13, 15, 16, 17, 18 |
| US6.1 Festival 켜고 끄기(서버 규칙) | 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 17 |
| US7.1 Memory Garden으로 바꾸기(서버 규칙) | 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 17 |
| US8.2 하객 한 명 기록 지우기 | 2, 3, 4, 6, 7, 8, 9, 10, 12, 13, 15, 16, 17, 18 |

## 결정과 확인할 점

- Step 2, 5, 12는 공유 폴더(`shared/contracts/`), U1 폴더, `apps/web`을 바꾼다. 기능 설계가 정한 "공유 계약에 필요한 변경"과 그 구현이다. team.md에 따라 이 변경은 신부가 확인한 뒤 병합한다. 코드 PR을 나눌 때는 Step 2·5를 먼저 올린다(인프라 설계 cicd-pipeline.md).
- U1 폴더는 C3 보내기 함수를 잇는 두 파일만 고친다. C3의 주인이 U1이라 구현이 U1에 있어야 한다. 이 작업 폴더가 U1 파일 쓰기를 막으면 그 자리에서 멈추고 어떻게 할지 묻는다.
- 관리 화면 탭 목록(C5 adminTab)은 화면 조각이라 관리 화면 번들 안에서 등록한다. 기능 설계 표의 "관리 홈 요약 … 탭 목록" 가운데 탭 목록은 서버가 아니라 화면이 가진다. 서버 요약은 모드, 사진 받기, 접속 수만 준다. 중복 id는 화면을 띄울 때 오류로 멈춘다(BR5.1).
- 잠금 풀기 명령은 기능 설계 BR1.7 계정 명령에 인프라 설계가 더한 동작이다(cicd-pipeline.md, 운영 작업). 이 계획 승인으로 함께 정한다.
- 기능 설계 리뷰 Major 1(등록되지 않은 단계를 건너뛴 채 completedAt을 넣음)은 2026-12-11 U3 게이트 결정으로 규칙을 바꿨다. 건너뛴 단계를 DeletionRecord.stepsSkipped에 남기고 화면에 보인다(Step 15~18). 서버 시작 기록의 단계 목록 확인도 그대로 둔다.
- stepsSkipped는 U3 관리 API 응답에만 싣고 공유 계약 C7 `RunGuestDeletion`의 결과 모양은 바꾸지 않는다. 다른 Unit은 이 값을 쓰지 않아 공유 계약을 넓힐 이유가 없다.
- 로그인 동시 비교 제한(2개)은 서버 프로세스 안의 값이다. 서버가 한 대라 이것으로 충분하다(인프라 설계).
- 수정 단계(Step 15~19)는 0002 마이그레이션 파일을 고친다. 아직 `main`에 병합·배포되지 않았으므로 "데이터 구조는 더하는 방향으로만" 규칙(team.md Deployment)과 어긋나지 않는다.
- CI 작업 흐름 파일(`.github/workflows/`)은 저장소에 아직 없다. U3은 CI 파일을 만들지 않고, 검사 명령은 `unit-test-instructions.md`와 Step 14에 둔다.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "custom",
  "source": "team",
  "ordering": "스토리의 Given/When/Then 수용 기준과 Unit 사이 공유 접점(계약)의 테스트는 해당 Unit 구현 전에 먼저 쓰고 각 Unit 안쪽 코드는 한 층을 구현한 뒤 그 층의 단위 테스트를 써서 돌린다.",
  "scope": "classic",
  "test_strategy": "standard",
  "project_type": "greenfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: custom\n- **Methodology evidence**: 두 사람은 테스트 시점을 섞어 쓰기로 했다(결정 Q7). 스토리 수용 기준과 Unit 사이 공유 접점은 Unit을 동시에 만들기 전에 고정돼야 하므로 구현 전에 테스트를 쓴다. project.md의 \"구현 전 사용자 스토리별 수용 기준 정의\"와 Inception 규칙의 Given/When/Then 형식도 같은 방향이다. Unit 안쪽 코드는 주 10~20시간 일정(DL-14)에 맞춰 구현 뒤에 테스트를 쓴다. 두 흐름이 섞이므로 `custom`이다.\n- **Ordering**: 스토리의 Given/When/Then 수용 기준과 Unit 사이 공유 접점(계약)의 테스트는 해당 Unit 구현 전에 먼저 쓰고 각 Unit 안쪽 코드는 한 층을 구현한 뒤 그 층의 단위 테스트를 써서 돌린다.\n- 전체 커버리지에 숫자 하한은 두지 않는다. 대신 공유 접점과 도메인 로직(입력 검증, 권한, 정원 상태 계산)은 반드시 테스트를 둔다. 이미 있는 테스트는 늘 통과 상태로 둔다. (결정 Q8)\n- 자동 테스트는 네 가지다. 공유 접점 테스트, 도메인 로직 단위 테스트, 두 클라이언트가 서로의 움직임을 받는 실시간 테스트, 접근 권한 테스트. (결정 Q10)\n- 공개 전마다 Q6 기기 목록(iPhone Safari·카카오톡, Android Chrome·카카오톡)으로 손으로 점검한다. 모바일 브라우저를 먼저 검증한다. (결정 Q6, Q10, Source-derived: project.md)\n- 하객 접근 권한과 데이터 접근 제어를 테스트한다. 다른 하객의 기록을 고치거나, 숨겨진 메시지나 승인 전 사진을 보는 일이 없어야 한다. (Source-derived: project.md, DL-11, DL-20)\n- 실시간 움직임과 사진 업로드는 실패 상황까지 테스트한다. 연결이 끊겼다 다시 붙는 경우, 업로드 실패, 너무 큰 파일 같은 경우다. (Source-derived: project.md. 재연결은 결정 Q9)\n- v1에서는 부하 테스트를 하지 않는다. 재연결은 부하 테스트가 아니라 기능 실패 상황으로 확인한다. `tests/README.md`와 `docs/DEVELOPMENT_ROADMAP.md` M3의 부하 테스트 문구는 나중에 이 결정에 맞춘다. (결정 Q9)\n- 테스트는 PR마다 자동으로 돌린다. 테스트가 실패한 PR은 병합하지 않는다. GitHub이 막지 않으므로 두 사람의 약속으로 지킨다. (결정 Q16, Q20)\n- 이 작업의 테스트 전략은 Standard다. 위 항목은 그 위에 더할 뿐 줄이지 않는다. (Source-derived: aidlc-state.md)\n- 테스트 도구는 기술 스택을 정한 뒤 고른다. (Unresolved)"
    },
    {
      "layer": "project",
      "text": "- 구현 전 사용자 스토리별 수용 기준을 정의한다.\n- 모바일 브라우저 환경을 우선 검증한다.\n- 게스트 접근 권한과 데이터 접근 제어를 검증한다.\n- 사진 업로드 및 실시간 상호작용은 실패 상황까지 테스트한다.\n- 결혼식 당일 네트워크·서버 장애에 대비한 대체 운영 방안을 검토한다.\n- 구체적인 테스트 전략과 자동화 범위는 Inception에서 결정한다."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "custom",
    "runner_step": "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
      "Custom ordering - 스토리의 Given/When/Then 수용 기준과 Unit 사이 공유 접점(계약)의 테스트는 해당 Unit 구현 전에 먼저 쓰고 각 Unit 안쪽 코드는 한 층을 구현한 뒤 그 층의 단위 테스트를 써서 돌린다.",
      "Implementation and tests - preserve that exact ordering; do not convert it to layer-local TDD.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:6235d3e34dbd7d1defd1c36a0cb5ce6ea4dc4d1de85c8937f548f4e19d789264",
  "contract_sha256": "sha256:3cbaa676bdc149b7b44d848d7a7907a3536165003803963253832be4a7d34fc0"
}
```
