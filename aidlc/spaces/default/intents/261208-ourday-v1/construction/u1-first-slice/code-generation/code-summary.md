# U1 첫 조각 코드 요약

승인된 `code-generation-plan.md`의 Step 1~14를 순서대로 만들었다. 비워 둔 칸은 Step 1에 두 개 있다. `.env.example` 만들기와 Context7 확인인데, 이유는 아래 "계획과 달라진 점"에 적었다.

## 만들거나 고친 파일

전체 목록은 `source-manifest.json`에 있다. 모두 새 파일이고 기존 파일은 고치지 않았다.

| 위치 | 내용 |
|---|---|
| 저장소 루트 | `package.json`, `package-lock.json`, `tsconfig.base.json`, `tsconfig.json`, `eslint.config.js`, `vitest.config.ts`, `.prettierrc.json`, `.prettierignore` |
| 배포 | `Dockerfile`, `.dockerignore`, `fly.toml`, `fly.preview.toml`, `docs/setup/u1-infra-setup.md` |
| `shared/contracts/` | C1 `guest-identity.ts`, C2 `garden-state.ts`, C3 `garden-realtime.ts`, C4 `guest-app-slots.ts`, C7 `guest-deletion.ts`, C10 `presence-read.ts`, 공통 `common.ts` |
| `units/u1-first-slice/domain/` | 닉네임, 아바타 선택지·카탈로그·검증, 정원 지도, 길찾기, 움직임 검사 |
| `units/u1-first-slice/server/` | DB 연결과 마이그레이션(`0001_guest_identity.sql`), 신원 저장소 3종, 등록 서비스, 비밀값 처리, 하객 확인(C1), 삭제 단계(C7), 접속 허브와 WebSocket, HTTP 경로와 출처 검사, U1 서버 모듈 |
| `units/u1-first-slice/client/` | 하객 앱 틀(C4 빈 자리), 아치 입장 화면, 아바타 꾸미기 시트와 합성, 정원 화면(Phaser), 실시간 연결 |
| `units/u1-first-slice/tests/` | 테스트 33개 파일과 도움 파일(PGlite DB, 수동 시계, 테스트 서버, WS 클라이언트, 테스트 카탈로그) |
| `apps/web/` | `index.html`, `vite.config.ts`, `tsconfig.client.json`, `server/main.ts`, `server/migrate.ts`, `client/main.tsx`, `build/copy-approved-assets.ts` |

## 주요 결정

- 스택은 계획대로다. Node 22·TypeScript strict, Fastify 5와 @fastify/websocket, React 19와 Vite, Phaser 3, zod, `pg`와 SQL 마이그레이션, Vitest(jsdom·Testing Library·PGlite).
- 테이블은 네 개다(`guest`, `guest_credential`, `recovery_lockout`, `registration_throttle`). 여기에 마이그레이션 기록용 `schema_migrations`를 더했다.
- 승인된 에셋(GAR-001~007)만 빌드 결과로 복사한다. 복사 규칙은 `server/assets/approved-asset-files.ts`에 두었다. 린터가 Unit 코드에서 `apps/`를 가져오지 못하게 막기 때문이다. 빌드 단계는 Vite `runnerImport`(실험 기능)로 이 파일을 불러온다.
- `@fastify/static`은 계획 의존성에 없다. 그래서 `/assets/*` 정적 경로를 직접 만들었다. 경로 탈출을 막고, 허용하는 확장자를 정해 두었다.
- 로컬 서버는 `127.0.0.1`에 바인드한다. `0.0.0.0`은 컨테이너 안([Q4] 승인)에만 쓰고, `Dockerfile`과 fly 설정의 `[env]`에만 나온다.
- 브라우저 번들에는 `DATABASE_URL`, `CLIENT_IP_HASH_SECRET` 같은 서버 비밀값 이름이 들어 있지 않다. 빌드 결과를 검색해 확인했다.

## 테스트 범위

- `npx vitest run shared/contracts units/u1-first-slice` 결과 33개 파일, 224개 테스트가 모두 통과했다. 조율자가 따로 한 번 더 돌려 같은 결과를 확인했다.
- 계약 테스트(c1·c3·c7·c10)와 수용 기준 테스트(us1-1~us8-2, 7개 파일)는 구현 전에 먼저 썼다. 그때 돌려서 11개 파일이 모두 모듈이 없다는 이유로 실패하는 것을 확인했다.
- 그 밖에 팀이 정한 네 가지 자동 테스트를 모두 두었다.
  - 도메인 단위 테스트 5개
  - 두 클라이언트가 서로의 움직임을 받는 실시간 테스트(`realtime/two-clients.test.ts`)
  - 접근 권한 테스트(`access/http-access.test.ts`, `access/realtime-access.test.ts`)
  - 저장소·마이그레이션·신원·접속 허브·화면 테스트
- 타입 검사, ESLint, `prettier --check`, `npm run build`가 모두 통과했다. Phaser 조각 크기(1.2MB, gzip 322KB) 때문에 500KB 경고가 하나 뜬다. 정원에 들어갈 때만 불러오는 파일이라 경고 한도는 그대로 두었다.
- 서버를 `127.0.0.1:18080`에 띄워 확인했다. `/healthz` 200, `/garden` 200(잠긴 입장 화면), 아치 이미지 200, 경로 탈출 시도 404.
- 요구사항별 연결은 `traceability.json`에 있다. 70개 ID 가운데 OK가 66개다. N/A 2개(AC8.2.1, AC8.2.4)는 U3 `u3-admin-core`가 맡고, Deferred 2개(AC1.1.4, BR7.5)는 실기기 손 점검으로 확인한다.

## 써 두었지만 돌리지 못한 확인

- **실기기 점검표**(iPhone Safari·카카오톡, Android Chrome·카카오톡): CHR-001~006 아바타 에셋이 아직 승인되지 않았다. 그래서 지금 정원은 BR3.3대로 "정원 준비 중이에요"만 보여 준다. Batch 02 에셋이 승인되기 전에는 통과할 수 없다.
- **실제 Neon Postgres 연결과 `node dist/migrate.js`**: 테스트는 PGlite로만 했다.
- **Docker 이미지 빌드와 Fly 배포**: 계정과 비밀값이 필요해 하지 않았다. 순서는 `docs/setup/u1-infra-setup.md`에 적었다.

## 계획과 달라진 점

- **`.env.example`을 만들지 못했다.** 이 컴퓨터의 권한 설정에 있는 `.env.*` 차단 규칙이 이 파일까지 막는다. 우회하지 않았다. 필요한 변수 이름은 `docs/setup/u1-infra-setup.md` 3단계 표에 있다.
- **Context7 문서 확인을 하지 못했다.** API 키 오류가 났다. 그래서 설치된 패키지의 타입 정의와 README로 API를 확인했다. Fly 명령(`fly certs`, `fly releases --image`, `fly deploy --image`)과 Neon 무료 한도는 확인하지 못했다.
- **`.gitignore`에 예외 줄을 넣었다(Step 15, 2026-12-11 변경 요청).** `build/` 줄이 `apps/web/build/copy-approved-assets.ts`와 `units/u1-first-slice/tests/build/approved-assets.test.ts`를 가려, 새로 받은 저장소에서 빌드가 깨질 상황이었다. 그래서 `build/` 바로 아래에 `!apps/web/build/`, `!units/*/tests/build/`, `.vitest/` 세 줄을 넣었고 다른 줄은 그대로 두었다. 바꾼 뒤 `git check-ignore`는 두 파일에 대해 아무것도 출력하지 않는다. `git ls-files --others --exclude-standard`에도 두 파일이 나온다. `.dockerignore`는 두 파일을 빼지 않는다.
- 계획에 이름이 없던 도움 파일을 더했다. `server/clock.ts`, `server/logger.ts`, `server/identity/guest-record.ts`, `server/assets/approved-asset-files.ts`, `.prettierignore`다.
- **수용 기준 AC2.2.3의 기대값을 고쳤다.** `민지3`이던 것을 `민지22`로 바꿨다. BR2.4에 맞춘 것이고 기준을 낮춘 것은 아니다. 이름이 이미 숫자로 끝날 때 숫자를 떼고 다시 셀지는 두 사람이 정할 일로 남겼다.
- 살아 있음 신호 통합 테스트는 실행 순서가 흔들렸다. 그래서 프레임 해석 단위 테스트와 허브 단위 테스트로 나눴다.
- Docker 실행 단계에는 `dist/` 말고도 운영용 `node_modules`와 `package.json`을 넣었다. 서버 번들이 Node 패키지를 밖에 두기 때문이다.
- C3 `sessionClosed`에 `OPENED_ELSEWHERE`를 더한 계약 변경은 2026-12-11에 `contract-summary.md` C3에도 반영했다(기능 설계 단계). 이제 문서와 `shared/contracts/garden-realtime.ts`의 `SESSION_CLOSED_REASONS`가 같은 네 값이다. 공유 접점이므로 PR에서 다른 한 사람이 확인해야 병합할 수 있다.
- `.vitest/`는 테스트를 돌릴 때 생기는 폴더라 `.gitignore`에 넣었다.
- Step 15를 마친 뒤 테스트(33개 파일, 224개), 타입 검사, 린트, 빌드를 다시 돌렸고 모두 통과했다. 빌드 때 Vite가 `vite.config.ts`의 확장자 없는 가져오기에 대해 앞으로 바뀔 기본값(`configLoader: 'native'`)을 알리는 경고를 하나 낸다. 빌드는 실패하지 않고 이번 범위 밖이라 그대로 두었다.
