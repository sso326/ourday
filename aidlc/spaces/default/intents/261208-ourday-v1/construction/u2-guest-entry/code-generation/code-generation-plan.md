# U2 하객 입장 완성 코드 생성 계획

## Summary

- Builds: 다시 옴(G2), 복구 코드 발급·보기·이어 하기·잠금, 예식 정보 시트, 개인정보 안내, 불러오기 실패(G8), 정원 50명 제한과 가득 참(G7), 끊김·다시 연결(G6)
- Touches: `units/u2-guest-entry/` 새 폴더, U1 폴더 6곳(복구 코드 발급, 인원 제한, 첫 화면 고르기, 다시 연결), `apps/web` 조립과 시작 설정, `package.json`, 새 `.env.example`
- Tests: 약 70개. 계약 테스트 2묶음, 스토리 수용 테스트 8묶음, 도메인 단위, 저장소, 접근 권한, 실시간, 화면(jsdom). 기존 U1·U3 테스트는 모두 계속 통과
- Adds: 1 data-model element no requirement asks for: `recovery_lockout.updated_at`; see Assumptions

## 근거

- 기능 설계: `aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/functional-design/functional-spec.md`, `rules.md`(BR1.1~BR7.6), `entities.md`
- 인프라 설계: `aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/infrastructure-design/infrastructure-specification.md`, `cicd-pipeline.md`, `monitoring-design.md`
- 계약: `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`(C1, C2, C3, C4, C10, E1)
- Unit 범위와 스토리: `inception/units-generation/unit-of-work.md`(U2), `unit-of-work-story-map.md`, `inception/user-stories/stories.md`(US1.2, US1.3, US1.4, US2.4, US2.5, US2.6, US3.3, US3.4)
- 요구사항: `inception/requirements-analysis/requirements.md`(FR1.3, FR1.4, FR2.1, FR2.2, FR3.5~FR3.7, FR4.3~FR4.5, NFR2, NFR3, NFR5, NFR6)
- 시험 순서: 팀 Testing Contract(custom). 스토리 수용 기준과 Unit 사이 공유 접점 테스트를 구현 전에 먼저 쓰고, Unit 안쪽 코드는 한 층을 구현한 뒤 그 층의 단위 테스트를 써서 돌린다.

## 기술 기준

기존 코드를 그대로 따른다. TypeScript 엄격 모드, Fastify 서버, React 하객 앱, zod 검증, `pg`(운영)와 PGlite(테스트, 메모리 안 Postgres), Vitest(node와 jsdom 두 묶음). 새 의존 패키지는 더하지 않는다. 계약은 `@contracts/*`로만 읽는다.

## 단계

### Step 1: 폴더 뼈대와 설정 [US1.2~US3.4 공통]

- [x] `units/u2-guest-entry/` 아래 `domain/`, `server/`, `client/`, `tests/` 폴더를 만든다.
- [x] `units/u2-guest-entry/README.md`에 이 Unit이 무엇을 만들고 U1 폴더의 어디를 고쳤는지 적는다.
- [x] 새 `.env.example`을 저장소 루트에 만든다. 값 없이 이름만 둔다: `DATABASE_URL`, `CLIENT_IP_HASH_SECRET`, `RECOVERY_HASH_SECRET`, `ALLOWED_ORIGINS`, `PUBLIC_ORIGIN`, `HOST`, `PORT`, `WEDDING_VENUE_NAME`, `INVITATION_URL`, `DELETION_CONTACT`, `MAX_GUESTS`. (인프라 설계는 이미 있다고 보았지만 저장소에 없다. team.md Deployment "값이 빠진 `.env.example`만 둔다")

### Step 2: 테스트 실행 준비 [공통]

- [x] `package.json`에 `"test:u2": "vitest run units/u2-guest-entry"`를 더한다. 기존 `vitest.config.ts`의 node·jsdom 묶음이 `units/*/tests/**`를 이미 잡으므로 설정 파일은 바꾸지 않는다.
- [x] `units/u2-guest-entry/tests/support/`에 테스트 도구를 만든다: `test-db.ts`(PGlite에 U1·U3·U2 데이터 구조 변경을 순서대로 적용), `manual-clock.ts`, `test-server.ts`(127.0.0.1에 조립된 서버를 띄움, NFR6), `ws-client.ts`, `fixtures.ts`(테스트용 비밀값 32바이트 이상, 예식 정보). 다른 Unit의 테스트 도구는 가져다 쓰지 않는다.
- [x] `npx vitest run units/u2-guest-entry/tests/support`가 도는지 확인한다(아직 테스트 파일이 없으므로 "no test files"가 정상).

### Step 3: 공유 접점 테스트 먼저 [US2.5, US3.4]

구현 전에 쓰고 실패하는 것을 확인한다.

- [x] `tests/contracts/c1-recovery-credential.test.ts`: `issueCredential(guestId, 'recovery')`가 BR3.1 형식(32글자 모음 8자)을 돌려준다. 두 번 발급하면 옛 코드가 `verifyCredential`에서 실패한다(BR3.3). `verifyCredential('recovery', code)`가 맞는 코드로 하객을 찾는다. 저장된 `secret_hash`가 키 없는 SHA-256(code)과 다르다(BR3.2). browser 종류는 지금과 같다(43자). 정리 전 코드(소문자, 하이픈)는 `verifyCredential`에 직접 넣으면 실패한다(정리는 U2 서비스 몫).
- [x] `tests/contracts/c3-garden-full.test.ts`: `maxGuests` 2로 띄운 서버에서 세 번째 새 하객 연결이 `sessionClosed(GARDEN_FULL)`을 받고 닫힌다. 같은 하객의 두 번째 연결은 세지 않는다. venue 연결은 세지 않는다. 자리가 나면 다음 새 하객이 들어간다(BR6.1, BR6.2).

### Step 4: 스토리 수용 테스트 먼저 [US1.2, US1.3, US1.4, US2.4, US2.5, US2.6, US3.3, US3.4]

Given/When/Then 수용 기준을 실행 가능한 테스트로 먼저 쓴다. 서버 쪽은 조립된 서버(test-server), 화면 쪽은 jsdom.

- [x] `tests/acceptance/us2-4-same-browser.test.ts`: AC2.4.1(쿠키가 있으면 처음 데이터에 하객이 있음), AC2.4.2(쿠키 없음 → 하객 없음), AC2.4.3(지운 하객 쿠키 → 하객 없음, 쿠키 지움).
- [x] `tests/acceptance/us2-5-recovery-code.test.ts`: AC2.5.1(복구 코드 받기 → 8자 코드와 코드 번호), AC2.5.2(형식), AC2.5.3(다른 쿠키 없는 기기에서 코드로 이어 하기 → 같은 하객 쿠키, 원래 기기 쿠키도 계속 유효, BR4.4), AC2.5.4(틀린 코드 → INVALID_CODE).
- [x] `tests/acceptance/us2-6-lockout.test.ts`: AC2.6.1(5번째 틀림 → LOCKED 600초), AC2.6.2(잠긴 동안 등록과 정원 페이지는 됨), AC2.6.3(10분 뒤 맞는 코드 → 들어감).
- [x] `tests/acceptance/us3-4-garden-full.test.ts`: AC3.4.2(51번째 → GARDEN_FULL, 정원 페이지의 예식 정보는 그대로), AC3.4.3(자리가 나면 다시 연결해 들어감).
- [x] `tests/client/us1-2-privacy-notice.test.tsx`: AC1.2.1(G1에 저장하는 것·보관 기한·삭제 요청 방법), AC1.2.2(연락 창구 문구), AC1.2.3(G2에는 안내가 없고 예식 정보 시트에서 열림).
- [x] `tests/client/us1-3-wedding-info.test.tsx`: AC1.3.1(G1·G2·G4·G6·G7에서 버튼 한 번), AC1.3.2(청첩장 링크 주소), AC1.3.4(편집 기능 없음). AC1.3.3(글자 200%)은 손 점검.
- [x] `tests/client/us1-4-load-failed.test.tsx`: AC1.4.1(GardenState 없음·503·10초 안에 연결 안 열림 → G8), AC1.4.2(G8의 예식 정보), AC1.4.3(다시 시도 → 페이지 다시 불러오기), AC1.4.4(세 상태 문구가 다름).
- [x] `tests/client/us3-3-reconnect.test.tsx`: AC3.3.1(끊기면 "다시 연결하는 중"), AC3.3.2(다시 연결되면 안내가 걷힘), AC3.3.3(글자로도 알림), 30초 뒤 G6.

### Step 5: 데이터 구조 변경 [US2.6]

- [x] `units/u2-guest-entry/server/db/migrations/0003_u2_guest_entry.sql`: `recovery_lockout`에 `updated_at timestamptz NOT NULL DEFAULT now()` 열을 더한다(오래된 행 정리, 인프라 명세 "저장소 정리"). 더하기만 한다(team.md Deployment).
- [x] `apps/web/server/migrations.ts`가 U2 폴더의 데이터 구조 변경도 순서대로 적용하게 한다.
- [x] `tests/db/migrations.test.ts`: 새 열이 있고 기존 행에 기본값이 들어간다. 두 번 적용해도 안전하다. 테이블이나 열을 지우는 문장이 없다.

### Step 6: U1 폴더 변경, 복구 코드 발급 [US2.5, [Q5] A]

다른 한 사람 확인이 필요한 변경이다(team.md Way of Working).

- [x] `units/u1-first-slice/server/identity/secrets.ts`: `generateRecoveryCode()`(32글자 모음에서 암호학적 난수 8자), `hashRecoveryCode(code, secret)`(HMAC-SHA256)를 더한다(BR3.1, BR3.2).
- [x] `units/u1-first-slice/server/identity/credential-repository.ts`: 복구 코드 발급과 같은 하객의 옛 복구 코드 취소를 한 트랜잭션으로 하는 함수, 하객의 살아 있는 복구 코드 번호 하나를 읽는 함수를 더한다(BR3.3, BR3.6).
- [x] `units/u1-first-slice/server/identity/guest-identity.ts`: `issueCredential(…, 'recovery')`는 위 함수로 8자 코드를 키 있는 해시로 저장하고, `verifyCredential('recovery', …)`는 키 있는 해시로 찾는다. browser 종류는 바꾸지 않는다. C1 입력·출력 모양은 바뀌지 않는다.
- [x] `units/u1-first-slice/server/u1-server-module.ts`: 옵션 `recoveryHashSecret`(32바이트 미만이면 시작 실패)과 `maxGuests`를 받고, U2가 쓰는 GuestIdentity 안쪽 기능(`recoveryCodes`: 코드와 코드 번호를 함께 돌려주는 발급, 지금 코드 번호 읽기)을 모듈 결과에 더한다. 공유 계약에는 넣지 않는다.
- [x] U1 테스트(`npm run test:u1`)가 모두 통과하는지 확인하고, U1의 기존 테스트 중 새 옵션이 필요한 조립 도구가 있으면 테스트용 값을 넣는다.

### Step 7: U1 폴더 변경, 정원 인원 제한 [US3.4, [Q5] A]

- [x] `units/u1-first-slice/server/presence/presence-hub.ts`: 신원 확인을 통과한 guest 연결을 받을 때 "이미 정원에 있는 하객인가"를 먼저 보고, 새 하객이면서 지금 하객 수가 `maxGuests`(기본 50)면 `sessionClosed(GARDEN_FULL)`을 보내고 닫는다. 같은 프로세스 안에서 확인과 차지를 한 번에 한다. venue는 세지 않는다. `presence.garden_full` 기록을 남긴다(BR6.1, monitoring-design.md).
- [x] Step 3의 `c3-garden-full` 테스트가 통과하는지 확인하고 U1 실시간 테스트가 계속 통과하는지 확인한다.

### Step 8: U2 도메인 로직과 단위 테스트 [US2.5, US2.6, US3.3]

한 층을 구현한 뒤 그 층의 단위 테스트를 쓴다.

- [x] `domain/recovery-code.ts`: 입력 정리(64자 초과 거절, 하이픈·공백 제거, 대문자), 형식 확인, 화면 표시용 4자 하이픈(BR3.1, BR4.1).
- [x] `domain/lockout.ts`: 지금 상태와 시각으로 "막힘(남은 초) / 열림"을 판단하고, 실패 하나를 더한 다음 상태(5번째면 잠금 10분, 횟수 0)와 성공 뒤 상태를 계산하는 순수 함수(BR5.1~BR5.4).
- [x] `domain/stored-code.ts`: 기기에 저장한 값, 지금 하객, 서버가 알려 준 코드 번호로 "보임 / 이 기기에 없음 / 더 이상 쓰이지 않음 / 확인 못 함"을 고르는 함수(BR3.6).
- [x] `domain/connection-status.ts`: connected → reconnecting → disconnected(30초) 전환과 다음 시도 시각(바로 한 번, 그 뒤 10초)을 계산하는 순수 함수(BR7.1~BR7.3).
- [x] 단위 테스트: `tests/domain/recovery-code.test.ts`(정리, 길이, 잘못된 글자, 표시), `tests/domain/lockout.test.ts`(4번까지, 5번째 잠금, 잠김 중, 풀림 뒤 0부터, 성공 시 지움), `tests/domain/stored-code.test.ts`(네 가지 결과), `tests/domain/connection-status.test.ts`(30초 경계, 시도 간격). 각 5~8개.

### Step 9: U2 저장소와 단위 테스트 [US2.6]

- [x] `server/lockout-repository.ts`: lockKey로 읽기, 실패 하나를 한 SQL 문장으로 원자적으로 올리고 5번째면 잠금으로 바꾸기, 성공 시 지우기, 정리(잠기지 않았고 `updated_at`이 하루 지난 행 삭제, 기능 설계 리뷰와 인프라 설계 리뷰의 지적 반영). 쓸 때마다 `updated_at`을 지금으로 바꾼다.
- [x] `tests/repositories/lockout-repository.test.ts`: 동시 실패 두 개가 둘 다 세어짐, 5번째 잠금, 성공 시 지움, 정리가 잠긴 행과 오늘 행은 남김, 저장소 오류는 INTERNAL로 올라감.

### Step 10: U2 서비스와 HTTP, 접근 권한 테스트 [US2.5, US2.6]

- [x] `server/recovery-service.ts`: 복구 코드 받기(C1 `getGuestFromRequest` 확인 → U1 `recoveryCodes` 발급), 지금 코드 번호 보기, 코드로 이어 하기(잠금 확인 → 정리·형식 → `verifyCredential` → 성공이면 횟수 지우고 `issueCredential(browser)`, 실패면 횟수 올리고 INVALID_CODE 하나로 응답, BR4.1~BR5.5). `verifyCredential`의 INTERNAL은 횟수에 세지 않고 retryable INTERNAL로 돌려준다(기능 설계 리뷰 지적).
- [x] `server/http/recovery-routes.ts`: 세 경로(`POST /api/recovery-code`, `GET /api/recovery-code`, `POST /api/recovery`), 세 경로 모두 출처 확인(FORBIDDEN_ORIGIN, 기능 설계 리뷰 지적), `no-store`, 잠금용 쿠키(`ourday_lock`, HttpOnly, Secure, SameSite=Lax, Path=/, 보관 기한까지)는 이어 하기 경로에서만 읽고 만듦, 성공 시 U1과 같은 방식의 접근 정보 쿠키. 복구 코드·입력 코드·쿠키 값은 기록에 남기지 않는다. 기록 이름은 monitoring-design.md를 따른다.
- [x] `server/u2-server-module.ts`: U1 모듈의 `identity`와 `recoveryCodes`, 허용 출처, `RECOVERY_HASH_SECRET`을 받아 경로를 등록한다.
- [x] 단위·접근 권한 테스트: `tests/services/recovery-service.test.ts`, `tests/access/recovery-access.test.ts`(쿠키 없는 발급·번호 보기 거절, 다른 출처 세 경로 거절, 요청 본문의 하객 ID 무시, 응답과 기록에 코드 원문 없음, 지운 하객 코드 → INVALID_CODE).

### Step 11: 조립과 시작 설정 [공통]

- [x] `apps/web/server/compose.ts`: U2 모듈을 U1 뒤에 만들고 경로를 등록한다. `recoveryHashSecret`, `maxGuests`를 U1에 넘긴다.
- [x] `apps/web/server/main.ts`: `RECOVERY_HASH_SECRET`(필수, 32바이트 미만이면 시작 실패), `MAX_GUESTS`(선택, 1 미만이거나 숫자가 아니면 50)를 읽는다. 파일 머리 주석의 환경 변수 목록에 더한다.
- [x] U3 테스트의 조립 도구가 새 필수 옵션 때문에 깨지지 않는지 확인한다. 깨지면 U3 테스트 도구에 테스트용 값을 넣는다(다른 한 사람 확인 대상).
- [x] `tests/build/guest-bundle.test.ts`: 하객 화면 번들에 `RECOVERY_HASH_SECRET`, `CLIENT_IP_HASH_SECRET`, `DATABASE_URL` 이름이 없다(NFR3).

### Step 12: 하객 화면, U1 폴더 변경 [US1.4, US2.4, US3.3]

- [x] `units/u1-first-slice/client/GuestApp.tsx`: 처음 데이터에 GardenState가 없으면 U2의 G8 화면, 하객이 있으면 U2의 G2(다시 옴)를 먼저 보이고 "정원으로 들어가기"로 정원에 들어가게 한다. G2·G8 화면은 U2가 넘겨 주는 컴포넌트로 받는다(U1이 U2 폴더를 가져다 쓰지 않도록 `mountGuestApp`의 선택 인자로 받는다).
- [x] `units/u1-first-slice/client/garden/GardenScreen.tsx`: 이유 없이 끊기면(`dropped`) U2의 다시 연결 제어기를 부르고, `GARDEN_FULL`이면 G7로, 10초 안에 처음 연결이 열리지 않으면 G8로 가게 한다. 상태 칩은 U2가 `reconnecting`, `disconnected`로 바꾼다(C4).
- [x] `units/u1-first-slice/client/entry/EntryScreen.tsx`: 개인정보 안내 자리와 "코드로 이어 하기" 버튼 자리에 U2 컴포넌트를 받는다.
- [x] U1 화면 테스트(`tests/client/**`)가 계속 통과하는지 확인한다.

### Step 13: U2 하객 화면 조각 [US1.2, US1.3, US1.4, US2.4, US2.5, US2.6, US3.3, US3.4]

- [x] `client/copy.ts`: 모든 문구(한국어, NFR5). 기능 설계와 화면 설계의 문구를 그대로 쓴다.
- [x] `client/entry/ReturningEntry.tsx`(G2), `client/entry/PrivacyNotice.tsx`(G1 안내, G5·G14 펼침), `client/entry/RecoveryCodeEntry.tsx`(G3, 입력 정리, 남은 시간 1초마다).
- [x] `client/info/InvitationButton.ts`(C4 topButton), `client/info/WeddingInfoSheet.tsx`(G5, 기기 저장 값 사용, https만), `client/info/wedding-info-cache.ts`(기기 저장).
- [x] `client/myinfo/MyInfoSheet.tsx`(G14, 복사, 새 코드 받기 확인), `client/myinfo/recovery-api.ts`, `client/myinfo/stored-recovery-code.ts`(기기 저장, 저장 실패 시 조용히 "이 기기에 없음"으로). 처음 정원에 들어갈 때 자동 발급은 서버에 살아 있는 코드가 없을 때만 한다(기능 설계 리뷰 Major 지적 반영. 살아 있는 코드가 있는데 이 기기에 없으면 자동 발급하지 않고 내 정보에서 "새 코드 받기"를 안내).
- [x] `client/status/LoadFailedScreen.tsx`(G8), `client/status/DisconnectedSheet.tsx`(G6), `client/status/GardenFullScreen.tsx`(G7, 30초 재시도, 그동안 이름 정하기 가능), `client/status/reconnect-controller.ts`(Step 8 순수 함수와 네트워크 복귀·화면 복귀 이벤트).
- [x] `client/register-u2.ts`: C4 자리에 버튼·시트를 등록하고 G2·G8·안내·G3 컴포넌트를 `mountGuestApp`에 넘긴다. `apps/web/client/main.tsx`에서 부른다.
- [x] 모든 누르는 요소에 `data-testid`를 단다. 그림과 아이콘은 승인된 카탈로그 ID만 쓰고 없으면 글자만 보인다(FR13.1).
- [x] 화면 단위 테스트: `tests/client/my-info.test.tsx`(보임, 없음, 바뀜, 새 코드 받기 확인), `tests/client/recovery-entry.test.tsx`(입력 정리, 틀림 시 입력 남김, 잠김 시 막힘과 남은 시간), `tests/client/garden-full.test.tsx`(30초 재시도, 이름 정하기 가능).

### Step 14: 실시간 테스트 [US3.3, US3.4]

- [x] `tests/realtime/last-seat.test.ts`: 마지막 한 자리에 두 하객이 동시에 들어오면 한 명만 들어간다.
- [x] `tests/realtime/reconnect.test.ts`: 연결을 끊었다 다시 붙인 하객이 같은 닉네임으로 다른 하객에게 보이고 아바타가 하나다(AC3.3.2, AC3.3.4).

### Step 15: 전체 확인과 기록 [공통]

- [x] `npm run test:u2`, `npm run test:u1`, `npm run test:u3`, `npm run typecheck`, `npm run lint`를 돌려 모두 통과하는지 확인한다.
- [x] 계획 단계 상자를 모두 표시한다.

## 스토리와 단계

| 스토리 | 단계 |
|---|---|
| US1.2 개인정보 안내 | Step 4, Step 12, Step 13 |
| US1.3 예식 정보 | Step 4, Step 13 |
| US1.4 불러오기 실패 | Step 4, Step 12, Step 13 |
| US2.4 같은 브라우저 재입장 | Step 4, Step 12, Step 13 |
| US2.5 복구 코드 | Step 3, Step 4, Step 6, Step 8, Step 10, Step 13 |
| US2.6 복구 코드 잠금 | Step 4, Step 5, Step 8, Step 9, Step 10, Step 13 |
| US3.3 끊김과 다시 연결 | Step 4, Step 8, Step 12, Step 13, Step 14 |
| US3.4 정원이 가득 참 | Step 3, Step 4, Step 7, Step 13, Step 14 |

## 다른 한 사람 확인이 필요한 변경

[Q5] A와 team.md Way of Working에 따라 아래 파일은 소정 님 확인 뒤 병합한다: `units/u1-first-slice/server/identity/secrets.ts`, `credential-repository.ts`, `guest-identity.ts`, `units/u1-first-slice/server/u1-server-module.ts`, `units/u1-first-slice/server/presence/presence-hub.ts`, `units/u1-first-slice/client/GuestApp.tsx`, `garden/GardenScreen.tsx`, `entry/EntryScreen.tsx`, `apps/web/server/compose.ts`, `main.ts`, `migrations.ts`, `apps/web/client/main.tsx`, `package.json`, `.env.example`, 그리고 U3 테스트 도구를 고치게 되면 그 파일.

## Assumptions

- `recovery_lockout.updated_at` (Step 5): 기능 설계의 RecoveryLockout에는 없는 열이다. 인프라 설계의 "하루 지난 행 정리"와 두 리뷰가 지적한 표 증가를 막으려면 마지막으로 바뀐 시각이 필요하다. 더하는 방향의 변경이라 되돌린 앱에도 해가 없다.
- 기능 설계 리뷰의 지적 가운데 코드로 풀 수 있는 것(자동 발급이 옛 코드를 말없이 취소하는 문제, 세 경로의 출처 확인, INTERNAL을 잠금 횟수에 세지 않음, 정리 조건)은 이 계획의 해당 단계에 넣었다. 설계 문서 자체의 고침은 U2 마지막 검토에서 두 사람이 판단한다.
- U1 폴더를 고칠 때 U1이 U2 폴더를 가져다 쓰지 않게 한다. U2 화면은 `apps/web/client/main.tsx`가 U1에 넘겨 준다.
- GitHub Actions 작업 흐름 파일이 아직 저장소에 없다. PR 검사 연결은 CI 파이프라인 단계에서 한다. 이 계획은 `test:u2` 명령까지만 만든다.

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
