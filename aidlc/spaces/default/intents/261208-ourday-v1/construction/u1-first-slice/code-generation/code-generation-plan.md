# U1 첫 조각 코드 생성 계획

## Summary

- Builds: 하객 등록·접근 정보·실시간 정원(서버), 하객 앱 뼈대와 아치 입장·정원 화면(브라우저), 공유 계약 C1·C2·C3·C4·C7·C10, Fly 배포 파일
- Touches: 저장소 루트 설정 파일, `shared/contracts/`, `units/u1-first-slice/`, `apps/web/`(새 파일만), `docs/setup/`, `Dockerfile`, `fly.toml`, `fly.preview.toml`, `.gitignore`(Step 15, 변경 요청)
- Tests: 약 75개. 공유 계약 테스트와 스토리 수용 기준 테스트를 구현 전에 먼저 쓰고, 도메인 로직·저장소·실시간(두 클라이언트)·접근 권한·화면 동작 테스트는 각 층을 만든 뒤 쓴다
- Adds: 1 (`schema_migrations` 테이블); see Assumptions

## 이 계획이 정하는 것 (계획 승인으로 확정)

인프라 설계가 "웹 프레임워크와 정원 엔진은 코드 생성 계획에서 두 사람이 승인한다"고 남겼다. 아래는 제안이고, 이 계획을 승인하면 확정된다. 승인 전에는 후보다(project.md Corrections).

| 영역 | 제안 | 검토한 다른 안 | 고른 이유 |
|---|---|---|---|
| 런타임·언어 | Node.js 22 LTS, TypeScript 엄격 모드 | — | 인프라 설계가 Node.js 위 TypeScript 프로그램으로 정했다. team.md Code Style의 엄격 모드 |
| 서버 | Fastify 5와 `@fastify/websocket` 한 프로그램이 페이지, API, 실시간 연결을 모두 받는다 | Next.js 사용자 정의 서버 | 인프라 설계는 프로그램 하나가 WebSocket까지 받는 구성이다. Next.js는 WebSocket을 같은 서버에서 받으려면 사용자 정의 서버를 따로 짜야 하고, 하객 앱은 화면 하나짜리라 서버 렌더링 이점이 작다 |
| 하객 앱 화면 | React 19, Vite 빌드 | Next.js, 프레임워크 없이 DOM 직접 | C4 화면 자리가 "SheetComponent", "ScreenComponent"를 끼우는 모양이라 컴포넌트 단위가 맞다. 접근성(라디오 그룹, dialog 포커스 가두기)을 손으로 다루기 쉽다 |
| 정원 화면 | Phaser 3 (GardenViewport 한 장면) | Canvas 2D 직접 | 카메라 이동, 타일맵, 정수 배율, 터치 입력, 걷기 보간이 들어 있다. project.md 후보다. 길 찾기와 전송 횟수 제한은 Phaser 밖 순수 TypeScript로 두어 테스트한다 |
| 검증 스키마 | zod | 손으로 쓴 검사 | 계약이 "TypeScript 타입과 검증 스키마"를 공유 폴더에 두라고 했다. 타입과 실행 중 검증을 한 곳에서 만든다 |
| 데이터베이스 접근 | `pg`(운영 Neon Postgres), SQL 파일로 쓰는 더하는 방향 마이그레이션 | ORM(Prisma, Drizzle) | 테이블 4개다. 마이그레이션이 SQL 그대로 보여야 "더하는 방향만" 규칙을 PR에서 확인하기 쉽다 |
| 테스트 | Vitest, 브라우저 동작은 jsdom과 Testing Library, 데이터베이스는 PGlite(메모리 안 Postgres) | Docker로 띄운 Postgres | Docker 없이 진짜 Postgres 문법과 하나뿐 조건(동시 닉네임)을 시험한다. 실시간 테스트는 `ws` 클라이언트 두 개로 `127.0.0.1` 임의 포트의 서버에 붙는다 |
| 포맷·린트 | Prettier, ESLint(typescript-eslint). Unit 폴더끼리 직접 가져오기를 막는 `no-restricted-imports` 규칙 | — | team.md Code Style. "다른 Unit 폴더 코드를 직접 쓰지 않는다"를 린터로 지킨다 |

폴더 구조(제안):

```
shared/contracts/          공유 계약 C1, C2, C3, C4, C7, C10과 공통 Result. 이 폴더를 바꾸는 PR은 다른 한 사람이 확인한다
units/u1-first-slice/
  domain/                  닉네임, 아바타 검증, 정원 지도, 움직임 검사 (순수 TypeScript, 서버와 브라우저가 함께 씀)
  server/                  GuestIdentity, GardenPresence, 하객 쪽 HTTP와 실시간 연결
  client/                  하객 앱 뼈대(C4 자리), 아치 입장(G1), 정원(G4)
  tests/                   U1 테스트 전부
apps/web/                  조립만 한다. 서버 시작, 브라우저 시작, 빌드 설정. Unit 코드는 공유 계약을 거쳐 끼운다
```

`apps/web/README.md`와 `packages/game/README.md`는 그대로 둔다. 정원 엔진 코드는 GardenViewport 주인인 U1 폴더에 둔다.

U1 안의 브라우저-서버 주소(기능 명세가 Code Generation에서 정하라고 남김):

| 동작 | 주소 |
|---|---|
| 정원 입장 페이지(E1) | `GET /garden` |
| 하객 등록 | `POST /api/guests` |
| garden 채널 연결 | `GET /ws/garden` (WebSocket, 같은 주소라 쿠키가 함께 간다) |
| 상태 확인 | `GET /healthz` |
| 접근 정보 쿠키 이름 | `ourday_guest` (HttpOnly, Secure, SameSite=Lax, Path=/, Domain 없음, 만료 = expiresAt) |

## MISSING_ASSETS

- CHR-001~005와 제안된 CHR-006(소품): `assets/asset-catalog.json`에 아직 없다. 승인 전에는 BR3.3에 따라 아치 앞 화면이 "정원 준비 중이에요"만 보이고 서버는 등록을 AVATARS_UNAVAILABLE로 거절한다. 코드는 승인된 에셋이 들어오면 그대로 열리게 만들지만, 실기기 점검표(두 기기가 서로 움직이는 모습 보기)는 Batch 02가 승인될 때까지 통과할 수 없다.
- UI-001(돌려 보기, 처음으로, 체크 아이콘): 카탈로그에 없다. 체크 표시는 그림 없이 글자와 테두리로 그리고, 돌려 보기는 R1 꾸미기 범위라 이 Unit에서는 버튼만 두지 않는다.
- Pretendard 글꼴 파일: 카탈로그에 없다. 시스템 글꼴 목록(`-apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`)을 쓴다.
- 정원 바닥, 길, 울타리, 나무, 벤치, 아치(GAR-001~007)는 승인돼 있어 정원 화면에 쓴다.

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

## 구현 단계

스토리 번호는 `stories.md`, 규칙 번호는 `functional-design/rules.md`를 가리킨다. 순서는 Testing Contract의 custom 순서를 따른다. 공유 계약 테스트와 스토리 수용 기준 테스트를 먼저 쓰고(이때는 실패한다), 그다음 층마다 구현하고 그 층의 단위 테스트를 써서 돌린다.

### Step 1. 프로젝트 뼈대와 공통 설정 (모든 스토리의 바탕)

- [ ] 저장소 루트에 `package.json`(npm, `"type": "module"`, Node 22 엔진 표시, 스크립트 `dev`, `build`, `start`, `typecheck`, `lint`, `format`, `test:u1`), `package-lock.json`을 만든다
- [ ] `tsconfig.base.json`(strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), `tsconfig.json`(서버·공유), `apps/web/tsconfig.client.json`(브라우저, DOM)을 만든다. 경로 별칭 `@contracts/*` → `shared/contracts/*`
- [ ] `.prettierrc.json`, `eslint.config.js`를 만든다. `units/*/`가 다른 `units/*/`를 가져오면 린트 오류가 나게 한다. `any`는 이유 주석이 있을 때만 허용하도록 `@typescript-eslint/no-explicit-any`를 켠다
- [ ] `.env.example`에 값 없이 이름만 적는다: `HOST`, `PORT`, `DATABASE_URL`, `CLIENT_IP_HASH_SECRET`, `ALLOWED_ORIGINS`, `PUBLIC_ORIGIN`, `WEDDING_VENUE_NAME`, `INVITATION_URL`, `DELETION_CONTACT` (NFR3)
- [ ] 라이브러리 버전과 사용법은 Context7로 현재 문서를 확인하고 쓴다(Fastify 5, `@fastify/websocket`, Phaser 3, zod, PGlite, Vitest)

### Step 2. 테스트 실행기 준비

- [ ] `vitest.config.ts`를 만든다. 서버·공유 테스트는 node 환경, `units/u1-first-slice/tests/client/**`는 jsdom 환경으로 돈다
- [ ] 개발 의존성으로 `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@electric-sql/pglite`, `ws`를 더한다
- [ ] `units/u1-first-slice/tests/support/`에 테스트 도우미를 둔다: PGlite로 마이그레이션을 적용한 새 데이터베이스, `127.0.0.1` 임의 포트로 서버 띄우기, 쿠키와 `Origin` 헤더를 실은 `ws` 클라이언트, 승인된 가짜 CHR 항목을 담은 테스트용 카탈로그(그림 파일은 없다)
- [ ] `unit-test-instructions.md`의 명령 `npx vitest run shared/contracts units/u1-first-slice`가 테스트 0개 상태로 실행되는지 확인한다

### Step 3. 공유 계약 모양과 계약 테스트 (구현 전에 먼저)

US2.1, US3.2, US8.2 · C1, C2, C3, C4, C7, C10

- [ ] `shared/contracts/common.ts`: `Result<T>`, `AppError`, `GuestId`, `AdminId`, `Mode`, `ok()`, `err()` 도우미
- [ ] `shared/contracts/guest-identity.ts`(C1): `GuestProfile`, `AvatarConfig`, `CredentialKind`와 zod 스키마, `GuestIdentityApi` 함수 모양(`getGuestFromRequest`, `getGuest`, `listGuests`, `issueCredential`, `verifyCredential`, `revokeCredentials`)과 오류 코드
- [ ] `shared/contracts/garden-state.ts`(C2): `GardenState`, `WeddingInfo`와 스키마, `GardenStateReader` 모양(U1은 읽기만)
- [ ] `shared/contracts/garden-realtime.ts`(C3): `Envelope`, `Position`, 메시지 10종 스키마, `ChannelRole`, `ChannelAuthorizer`, `registerChannelAuthorizer`, `disconnectGuest` 모양. `sessionClosed.reason`에 `OPENED_ELSEWHERE`를 더한다(BR5.3. 공유 계약 변경이라 PR에서 다른 한 사람이 확인한다)
- [ ] `shared/contracts/guest-app-slots.ts`(C4): 자리 5개의 등록 모양
- [ ] `shared/contracts/guest-deletion.ts`(C7): `DeletionScope`, `DeletionStep`, `registerDeletionStep`, `runGuestDeletion` 모양(실행은 U3)
- [ ] `shared/contracts/presence-read.ts`(C10): `PresenceSnapshot`, `getPresenceSnapshot` 모양
- [ ] 계약 테스트 `units/u1-first-slice/tests/contracts/`를 쓴다. 이 시점에는 구현이 없어 실패한다:
  - `c1-get-guest-from-request.test.ts`: 성공, NO_CREDENTIAL, CREDENTIAL_REVOKED, CREDENTIAL_EXPIRED 네 결과. 계약 함수가 예외를 던지지 않음
  - `c3-messages.test.ts`: 봉투 모양, 메시지 10종 스키마, `OPENED_ELSEWHERE` 포함, `messageHidden`에 본문 없음, 확인 전 메시지 본문 없음
  - `c7-deletion-steps.test.ts`: order 10·90 단계의 한 명, 모두, 다시 실행(removed 0)
  - `c10-presence-snapshot.test.ts`: 같은 하객 연결 둘이면 한 명으로 셈, venue는 세지 않음

### Step 4. 스토리 수용 기준 테스트 (구현 전에 먼저)

US1.1, US2.1, US2.2, US2.3, US3.2, US3.5, US8.2

- [ ] `units/u1-first-slice/tests/acceptance/`에 Given/When/Then 이름 그대로 서버 경계(HTTP와 WebSocket)에서 도는 테스트를 쓴다. 이 시점에는 실패한다:
  - `us1-1-entry.test.ts`: AC1.1.1, AC1.1.2(쿠키 없이 `/garden`이 아치 앞 화면, 두 클라이언트 모두), AC1.1.3(서버가 내는 화면 문구 사전이 한국어)
  - `us2-1-nickname.test.ts`: AC2.1.1~AC2.1.5
  - `us2-2-suggestion.test.ts`: AC2.2.1~AC2.2.3
  - `us2-3-avatar.test.ts`: AC2.3.1(승인 목록 밖 거절), AC2.3.3(승인된 아바타가 없으면 AVATARS_UNAVAILABLE)
  - `us3-2-presence.test.ts`: AC3.2.1(한쪽 움직임이 다른 쪽에 닿음), AC3.2.2(연결 닫기 뒤 presenceLeft, 25초 무신호 정리는 가짜 시계로), AC3.2.3(탭 두 개면 아바타 하나, 나중 탭 위치), AC3.2.4(나중에 들어온 하객이 지금 위치를 받음)
  - `us3-5-move-guard.test.ts`: AC3.5.1~AC3.5.3
  - `us8-2-identity-deletion.test.ts`: AC8.2.2(신원 지우기 뒤 같은 닉네임 등록 성공), AC8.2.3(접근 막기 뒤 다른 화면에 presenceLeft)

### Step 5. 데이터 구조와 마이그레이션

US2.1, US2.3, US8.2 · BR2.3, BR4.1~BR4.4, BR4.7, BR6.3, BR6.4

- [ ] `units/u1-first-slice/server/db/migrations/0001_guest_identity.sql`을 만든다. 모두 entities.md가 요구한 것이다:
  - 테이블 `guest`(Guest): `guest_id`(text, 기본 키), `nickname`(text), `nickname_key`(text, UNIQUE, BR2.3), `avatar`(jsonb, AvatarConfig), `created_at`(timestamptz), `registration_key_hash`(text, 비어 있을 수 있음, BR4.3), `registration_key_expires_at`(timestamptz, BR4.3), `access_blocked_at`(timestamptz, BR4.7). `registration_key_hash`에 색인(BR4.3 재시도 찾기)
  - 테이블 `guest_credential`(GuestCredential): `credential_id`(기본 키), `guest_id`(→ guest, BR6.3), `kind`(`browser`|`recovery` CHECK), `secret_hash`(UNIQUE, ADR-008), `issued_at`, `expires_at`(BR4.2), `revoked_at`(BR6.1). `guest_id`에 색인(하객 단위 취소)
  - 테이블 `recovery_lockout`(RecoveryLockout): `lock_key`(기본 키), `failed_count`(integer, 기본 0), `locked_until`. 모양만, 규칙은 U2
  - 테이블 `registration_throttle`(RegistrationThrottle): `source_key`(기본 키), `window_started_at`, `count`(BR4.4)
- [ ] `units/u1-first-slice/server/db/migrate.ts`: 마이그레이션 실행기. 적용한 파일을 `schema_migrations`(`version` 기본 키, `applied_at`)에 남기고 한 파일을 한 트랜잭션으로 적용한다(Assumptions 참고). `apps/web/server/migrate.ts`가 이것을 불러 `fly.toml`의 `release_command`가 된다
- [ ] `units/u1-first-slice/server/db/database.ts`: `query`와 `transaction`만 가진 작은 접근 모양. 운영은 `pg` Pool(TLS 필수, 연결 제한 10초, 잠든 뒤 첫 연결 실패 때 한 번 다시 시도), 테스트는 PGlite로 같은 모양을 만든다
- [ ] 테스트 `tests/db/migrations.test.ts`: 두 번 실행해도 같음, 닉네임 키 하나뿐 조건, 비밀값 해시 하나뿐 조건, 하객 삭제 시 접근 정보가 남지 않는 순서

### Step 6. 도메인 로직

US2.1, US2.2, US2.3, US3.1, US3.5 · BR2.1~BR2.5, BR3.1, BR3.2, BR5.4~BR5.7, BR7.1, BR7.2

- [ ] `domain/nickname.ts`: 정리(64 코드 단위 상한, NFC, 보이지 않는 글자 지우기와 이모지 이음 글자 남기기, 공백 줄이기, 앞뒤 공백), `Intl.Segmenter`로 화면 글자 수 세기, BLANK·TOO_SHORT·TOO_LONG 판단, `nicknameKey`(NFC + 대소문자 접기), 제안 이름 후보 만들기(2~999, 8자 맞춰 끝 글자 떼기)
- [ ] `domain/avatar-options.ts`: 프리셋 4개와 슬롯 6개 옵션의 데이터(garden-avatar.md §2). 각 옵션이 필요로 하는 카탈로그 ID와 파일 경로를 적는다. 그림이 아니라 데이터다
- [ ] `domain/avatar-catalog.ts`: `assets/asset-catalog.json`을 읽어 옵션이 가리키는 모든 에셋이 `status: approved`인 프리셋과 부품만 남긴다. 하나도 없으면 "잠김"이다(BR3.3)
- [ ] `domain/avatar-validation.ts`: 승인된 프리셋만 받기(BR3.1), 승인 안 된 부품은 그 슬롯만 프리셋 값으로 바꾸고 `adjustedSlots`에 담기(BR3.2), 모르는 슬롯 무시
- [ ] `domain/garden-map.ts`: 36×18 칸 지도와 입장 위치를 글자 그림으로 적은 설정(Assumptions의 제안 지도), 칸 계산, 지나갈 수 있는지
- [ ] `domain/pathfinding.ts`: 지나갈 수 있는 칸만 지나는 길 찾기(4방향 A*), 닿을 수 없으면 가장 가까운 닿을 수 있는 칸(BR7.1)
- [ ] `domain/move-guard.ts`: 정수·범위(BR5.4), 칸(BR5.5), 최근 1초 10번(BR5.6, `maxMovesPerSecond` 설정값), 걸음 속도 초당 128px × 1.5 + 32px(BR5.7). 시계는 밖에서 넣어 테스트에서 바꾼다
- [ ] 단위 테스트(구현 뒤):
  - `tests/domain/nickname.test.ts`: 1자, 2자, 8자, 9자, 공백만, 앞뒤 공백, 이모지 1자, 가족 이모지(이음 글자) 1자, 폭 없는 공백 지우기, 65 코드 단위 TOO_LONG, "Minji"와 "minji" 같은 키, 8자 겹침 제안이 8자 이내
  - `tests/domain/avatar.test.ts`: 승인된 프리셋 통과, 모르는 프리셋 거절, 승인 안 된 부품 바꿈과 `adjustedSlots`, 슬롯 빠짐 거절, 모르는 슬롯 무시, 승인 에셋 없음이면 잠김
  - `tests/domain/garden-map.test.ts`: 크기 36×18, 입장 위치가 지나갈 수 있는 칸, 모든 지나갈 수 있는 칸이 이어짐, 동서남북 가장자리 가까운 칸에 닿음(BR7.2), 아치 기둥 칸은 막힘, 아치 틈은 지나감
  - `tests/domain/pathfinding.test.ts`: 직선, 울타리 돌아가기, 막힌 칸 누르면 가장 가까운 칸, 닿을 수 없는 섬, 시작 칸 그대로
  - `tests/domain/move-guard.test.ts`: 범위 밖, 소수 좌표, 막힌 칸, 11번째 버림, 1초 뒤 다시 받음, 순간이동 버림, 버린 뒤 마지막 위치 기준

### Step 7. 저장소 층

US2.1, US8.2 · BR2.3, BR4.1, BR4.3, BR4.4, BR6.1~BR6.4

- [ ] `server/identity/guest-repository.ts`: 하객과 접근 정보를 한 트랜잭션으로 저장(BR4.1), 닉네임 키 충돌을 결과 값으로 돌려줌, 등록 키 해시로 10분 안 하객 찾기, 키 지우기, 접근 막기 표시, 하객 지우기
- [ ] `server/identity/credential-repository.ts`: 해시로 찾기, 발급, 하객 단위 취소, 전부 취소, 전부 지우기
- [ ] `server/identity/throttle-repository.ts`: 1분 창 세기와 올리기를 한 문장으로(동시 요청에도 30을 넘지 않게), 지난 창 버리기
- [ ] 테스트 `tests/repositories/*.test.ts`(PGlite): 함께 저장 실패 시 둘 다 없음, 동시 같은 닉네임 두 건 중 하나만 성공, 등록 키 10분 지나면 못 찾음, 접근 막힌 하객 표시, 1분 30건 뒤 거절과 다음 창 초기화

### Step 8. 하객 신원 서비스 (C1, C7 U1 단계)

US2.1, US2.2, US2.3, US8.2 · BR2.3~BR2.5, BR3.3, BR4.1~BR4.8, BR6.1~BR6.4

- [ ] `server/identity/secrets.ts`: 128비트 이상 난수(`crypto.randomBytes(32)`, base64url), SHA-256 해시, 인터넷 주소 해시는 `CLIENT_IP_HASH_SECRET` HMAC. 원문과 쿠키 헤더를 기록에 남기지 않는다
- [ ] `server/identity/registration-service.ts`: 기능 명세 W1의 7번 순서 그대로(출처 → 재시도 이어 주기 → 주소당 1분 30명 → 닉네임 → 아바타 → 함께 저장, 겹치면 제안 이름). 접근 막힌 하객은 이어 주지 않는다(BR4.7). 예상 못 한 오류는 INTERNAL(retryable true)
- [ ] `server/identity/guest-identity.ts`: C1 구현. `getGuestFromRequest`는 `ourday_guest` 쿠키에서만 비밀값을 읽고 주소나 본문은 보지 않는다(BR4.5). `issueCredential`·`verifyCredential`은 접근 막힌 하객에게 NOT_FOUND·CREDENTIAL_REVOKED(BR4.7). `listGuests`는 C6 확인을 거친 adminId를 받는 모양만 두고 목록을 돌려준다
- [ ] `server/identity/deletion-steps.ts`: C7 단계 `identity.revoke-access`(order 10: 막힘 표시 → 취소 → `disconnectGuest`, 모두는 guest 연결만)와 `identity.delete`(order 90: 접근 정보와 하객, 모두는 네 테이블). U3이 아직 없으므로 등록은 조립 단계에서 하고, U1은 단계 객체를 내보낸다
- [ ] 단위 테스트 `tests/identity/*.test.ts`: 등록 성공(본문에 비밀값 없음), 출처 거절, 재시도 같은 하객과 앞 접근 정보 취소, 접근 막힌 하객 재시도 거절, 주소당 31번째 RATE_LIMITED, 제안 이름, 제안 이름 뺏김 시 새 제안, 승인 아바타 없음 AVATARS_UNAVAILABLE, 확인 네 결과, 주소에 실은 비밀값 무시, 삭제 단계 다시 실행 removed 0

### Step 9. 실시간 정원 (C3, C10)

US3.1, US3.2, US3.5, US8.2 · BR5.1~BR5.11, BR6.1, BR6.2

- [ ] `server/presence/authorizers.ts`: 확인 함수 등록(`registerChannelAuthorizer`, 같은 역할 두 번이면 DUPLICATE_ROLE), 차례로 불러 처음 통과한 역할. U1의 guest 확인 함수는 C1 `getGuestFromRequest`
- [ ] `server/presence/presence-hub.ts`: 세션(authorizing → active → closed), 하객당 active 세션 하나(앞 세션 OPENED_ELSEWHERE로 닫고 presenceMoved로 알림), 새 하객은 입장 위치와 presenceJoined, 움직임 검사(move-guard) 통과 시 순번 붙여 보낸 연결 빼고 전달, 닫히면 presenceLeft, 10초 살아 있음 신호와 25초 무신호 정리, `disconnectGuest`, `getPresenceSnapshot`(하객 단위로 셈), 위치를 저장하지 않음
- [ ] `server/presence/garden-socket.ts`: WebSocket 연결 처리. 출처 확인 먼저, 확인 전에는 아무 메시지 본문도 보내지 않음, 들어오는 메시지는 C3 스키마로 검사하고 맞지 않으면 버림
- [ ] 단위 테스트 `tests/presence/presence-hub.test.ts`(가짜 연결과 가짜 시계): 입장 위치, presenceJoined가 본인에게 안 감, 순번 증가, OPENED_ELSEWHERE 흐름, 25초 정리, 막힌 움직임은 전달 안 됨, `disconnectGuest` 닫은 수, 스냅샷 하객 단위
- [ ] 두 클라이언트 실시간 테스트 `tests/realtime/two-clients.test.ts`(진짜 서버, `ws` 두 개): 한쪽 움직임이 다른 쪽에 닿음, 탭 두 개면 아바타 하나, 나중 하객이 지금 위치 받음, 연결 닫기 뒤 presenceLeft, 끊었다 다시 붙으면 아치 앞에서 같은 하객으로 시작(재연결 실패 상황, team.md Testing Posture)
- [ ] 접근 권한 테스트 `tests/access/realtime-access.test.ts`: 쿠키 없음·취소·만료·지운 하객 연결은 NOT_AUTHORIZED로 닫히고 본문 없음, 다른 출처 연결 거절, venue 역할은 움직임을 보낼 수 없음

### Step 10. 하객 쪽 HTTP

US1.1, US2.1, US2.2, US2.3 · BR1.1, BR4.5, BR4.6, BR4.8, BR8.1, E1

- [ ] `server/http/guest-routes.ts`: `GET /garden`은 쿠키를 확인해 통과하면 하객 정보를, 아니면 쿠키를 지우고 입장 화면 시작 정보를 페이지에 싣는다. 페이지에는 정원 상태(C2, 읽기만)와 승인된 아바타 목록도 싣는다(FR1.4). `POST /api/guests`는 등록 서비스를 부르고 성공하면 `ourday_guest` 쿠키를 내린다. 응답 본문에는 하객 정보와 `adjustedSlots`만 싣는다
- [ ] `server/http/origin.ts`: `ALLOWED_ORIGINS` 허용 목록으로 출처 확인. 인터넷 주소는 `Fly-Client-IP` 헤더에서만 읽고 `X-Forwarded-For`는 믿지 않는다. 헤더가 없으면 `unknown`
- [ ] `server/u1-server-module.ts`: U1 서버 조각 하나로 묶어 내보낸다(라우트, 실시간, 확인 함수, 삭제 단계, C1·C10 구현)
- [ ] 접근 권한 테스트 `tests/access/http-access.test.ts`: 등록 응답 본문과 헤더 밖에 비밀값 없음, 쿠키 속성(HttpOnly, Secure, SameSite=Lax, Path=/, Domain 없음), 다른 출처 등록 FORBIDDEN_ORIGIN, 출처 없음 거절, 잘못된 쿠키로 `/garden`이면 쿠키 지움, `X-Forwarded-For`로 횟수 제한을 피하지 못함

### Step 11. 하객 앱 화면

US1.1, US2.1, US2.2, US2.3, US3.1, US3.2 · BR1.2, BR2.6, BR3.3, BR5.3, BR7.1, BR7.3, BR7.4, BR8.1, C4

- [ ] `client/shell/`: 하객 앱 틀과 C4 자리 5개(actionDockButton은 버튼이 없으면 숨김, sheet는 dialog·Escape 닫기·포커스 가두기, topButton, modeScreen은 등록 없으면 평소 정원, statusChip은 연결됨이면 숨김). 자리 등록부는 조립 단계에서 다른 Unit이 쓴다
- [ ] `client/entry/`: 아치 앞 화면(G1). ArchEntryScene(GAR-007 아치, 정수 배율), EntrySheet 상태(잠김, 기본, 준비, 보내는 중, 아치 통과, 오류, 겹침), 프리셋 줄, AvatarCustomizeSheet(피부·헤어·옷·소품, 라디오 그룹, 글 요약, 처음 모습으로). 잠김이면 "정원 준비 중이에요"만. 서버 오류 코드별 한국어 문구(기능 명세 W1 표), 등록 키는 성공할 때까지 같은 값으로 다시 보냄
- [ ] `client/garden/`: Phaser GardenViewport 장면(GAR-001~007로 지도 그리기, 카메라, 정수 배율), 다른 하객 아바타와 이름판(이름판은 글자로만 그림, BR2.6), 누르면 길 찾기로 걷기, 걷는 동안만 1초 10번 이내 전송, "눌러서 움직여요" 첫 안내, 같은 하객 움직임 중 순번 작은 것 버림
- [ ] `client/avatar/compose.ts`: 승인된 레이어를 garden-avatar.md §6 쌓는 순서와 32×48 프레임 규칙으로 한 번 합성해 한 장의 텍스처로 쓰는 함수. 레이어가 승인되지 않으면 아무것도 그리지 않는다
- [ ] `client/realtime/garden-connection.ts`: `/ws/garden` 연결, 10초 살아 있음 신호, `sessionClosed` 처리(NOT_AUTHORIZED·CREDENTIAL_REVOKED면 `/garden` 다시 열기, OPENED_ELSEWHERE면 "다른 창에서 정원을 열었어요"와 "여기서 다시 열기"), 연결이 붙으면 접속 현황과 정원 상태로 다시 그리기. 끊김 안내와 자동 다시 연결은 U2가 statusChip 자리에 더한다
- [ ] 화면 동작 테스트 `tests/client/*.test.tsx`(jsdom): 잠김이면 입장 시트 없음, 2~8자일 때만 주 버튼 켜짐, 보내는 중 버튼 비활성과 "들어가는 중", 성공 응답 뒤에만 아치 통과, 오류 코드별 문구와 입력 유지, 제안 버튼 누르면 칸에 들어가고 주 버튼 포커스, 닉네임의 꺾쇠가 글자로 보임, 화면 문구 한국어, 자리가 비어도 깨지지 않음, OPENED_ELSEWHERE 화면, 움직임 전송기가 1초 10번을 넘지 않음

### Step 12. 조립과 빌드 (`apps/web`)

US1.1 · BR1.1, BR3.3, NFR6

- [ ] `apps/web/server/main.ts`: Fastify 시작, U1 서버 조각 끼우기, 정원 상태 기본값 공급자(U3이 들어오기 전까지 `mode: normal`, 예식 날짜 2027-02-27, 보관 기한 2028-02-27, 장소·청첩장 주소·연락 창구는 환경 변수), `GET /healthz`. 기본 바인드는 `127.0.0.1`이고 `HOST` 환경 변수로만 바꾼다(NFR6, 인프라 [Q4])
- [ ] `apps/web/client/main.tsx`, `apps/web/index.html`, `apps/web/vite.config.ts`: 하객 앱 시작, U1 화면 조각 끼우기. 개발 서버도 `127.0.0.1`
- [ ] `apps/web/build/copy-approved-assets.ts`: 빌드할 때 카탈로그에서 `status: approved`인 에셋 파일만 `dist/public/assets/`로 복사한다. 승인 안 된 파일은 배포물에 들어가지 않는다(FR13.1)
- [ ] 테스트 `tests/build/approved-assets.test.ts`: 승인된 것만 복사, 승인 안 된 항목 건너뜀, 카탈로그에 없는 경로 거절

### Step 13. 배포 파일

US1.1 · 인프라 설계

- [ ] `Dockerfile`: 빌드 단계와 실행 단계를 나눈 Node 22 이미지, 비루트 사용자, `dist/`만 실행 단계로. 컨테이너 안에서만 `HOST=0.0.0.0`
- [ ] `.dockerignore`
- [ ] `fly.toml`(운영 `ourday-prod`, 늘 켬, 최소 1대), `fly.preview.toml`(미리보기 `ourday-preview`, 멈춤 허용, 최소 0대). 지역 `nrt`, 내부 포트 8080, HTTPS 강제, 상태 확인 `/healthz`, `release_command`로 마이그레이션. 항목 이름은 Fly 공식 문서로 확인한다
- [ ] `docs/setup/u1-infra-setup.md`: Neon 프로젝트와 운영·미리보기 분리, Fly 앱 두 개와 비밀값 넣기(`fly secrets set`), 도메인 연결과 인증서, 각 단계 되돌리는 방법. 도메인 이름은 Unresolved로 둔다

### Step 14. 전부 돌려 보기

모든 스토리

- [ ] `npx vitest run shared/contracts units/u1-first-slice`: Step 3·4에서 먼저 쓴 계약·수용 기준 테스트까지 모두 통과
- [ ] `npm run typecheck`, `npm run lint`, `npx prettier --check .`이 통과
- [ ] `npm run build` 뒤 `npm start`로 `127.0.0.1`에서 띄워 `/healthz`와 `/garden`이 열리는지 확인

### Step 15. Unit 끝 승인에서 받은 변경 요청 반영 (2026-12-11)

FR13.1(승인 에셋만 배포), C3 계약

- [x] `.gitignore`의 `build/` 줄 아래에 `!apps/web/build/`와 `!units/*/tests/build/` 예외를 넣는다. 그래야 `apps/web/build/copy-approved-assets.ts`와 `units/u1-first-slice/tests/build/approved-assets.test.ts`가 git에 잡히고, 새로 받은 저장소와 CI에서도 `vite.config.ts`가 빌드 단계를 찾는다. 테스트 실행 때 생기는 `.vitest/`는 제외 목록에 넣는다. 다른 줄은 건드리지 않는다
- [x] `git check-ignore`로 위 두 파일이 더 이상 가려지지 않는지, `git ls-files --others --exclude-standard`로 커밋 대상에 잡히는지 확인한다. `.dockerignore`도 두 파일을 빼지 않는지 본다
- [x] C3 계약 문서 맞추기: `contract-summary.md` C3 `sessionClosed` 이유에 `OPENED_ELSEWHERE`를 더한 것(기능 설계 단계에서 반영)과 `shared/contracts/garden-realtime.ts`의 `SESSION_CLOSED_REASONS`가 같은지 확인한다. 코드는 이미 같은 네 값을 쓰므로 바꾸지 않는다. 공유 계약이라 PR에서 다른 한 사람이 확인해야 병합한다
- [x] `npx vitest run shared/contracts units/u1-first-slice`, `npm run typecheck`, `npm run lint`, `npm run build`를 다시 돌려 모두 통과하는지 본다

## Assumptions

- `schema_migrations` 테이블(`version`, `applied_at`): 어느 설계 문서도 요구하지 않았다. Step 5의 마이그레이션 실행기가 이미 적용한 파일을 다시 적용하지 않으려면 필요하다. 운영 배포 때 `release_command`가 매번 실행되기 때문이다.
- 정원 지도(Step 6, Proposed): 바깥 둘레는 울타리(GAR-005)로 막고, 안쪽은 잔디(GAR-001)와 3칸 폭 길(GAR-002)로 채운다. 아치(GAR-007)는 아래쪽 가운데(칸 x 16~18, y 14~16)에 두고 기둥 아래 칸(x 16, x 18의 y 16)만 막는다. 입장 위치는 아치 틈 칸 (x 17, y 16)의 가운데 픽셀 (560, 528)이다. 맨 아래 줄(y 17)은 울타리다. 나무 두 그루와 덤불 몇 개, 벤치 하나를 막힌 칸으로 둔다. 실제 배치는 이 지도를 두 사람이 화면에서 보고 고칠 수 있고, BR7.2 테스트가 고친 지도도 검사한다.
- 정원 상태 기본값(Step 12): U3이 들어오기 전 U1은 `mode: normal` 고정값을 읽는다. 장소 이름, 청첩장 주소, 삭제 연락 창구는 Unresolved라 환경 변수로 두고 U1 화면에는 보이지 않는다.
- 하객 아바타 그림은 아직 없으므로 합성 함수(Step 11)는 garden-avatar.md §6의 제안 규격(32×48 프레임, 시트 192×144, 쌓는 순서)을 따른다. Batch 02 카탈로그 항목의 실제 규격이 다르면 그때 이 함수와 `avatar-options.ts`만 고친다.
- 다음은 이 계획 밖에서 사람이 정할 일이다. 도메인 이름과 등록 업체, Fly·Neon 계정 만들기, CI 작업 흐름(CI Pipeline 단계에서 만든다), team.md Walking Skeleton 문구와 unit-of-work.md의 첫 조각 범위 맞추기.

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/functional-spec.md`, `rules.md`, `entities.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/infrastructure-specification.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`
- `assets/asset-catalog.json`, `.impeccable/surfaces/garden-avatar.md`
- `aidlc/spaces/default/memory/team.md`, `aidlc/spaces/default/memory/project.md`
