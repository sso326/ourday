<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-11T01:05:34Z — 기술 스택을 따로 묻지 않고 계획 안에 제안으로 넣었다; 인프라 설계가 "웹 프레임워크와 정원 엔진은 코드 생성 계획에서 두 사람이 승인한다"고 남겨서, 계획 승인이 그 결정 자리라고 보았다. 승인 전에는 후보로 표기했다.
- 2026-12-11T01:30:00Z — 먼저 쓴 계약·수용 기준 테스트(11개 파일)를 구현 전에 한 번 돌렸다; 11개 파일 모두 U1 모듈이 없어 불러오기 단계에서 실패했다("Cannot find module '../../domain/avatar-options'"). 실행된 테스트는 0개다.
- 2026-12-11T01:30:00Z — presetId는 카탈로그 CHR ID가 아니라 프리셋 데이터 ID(preset-1~4)로 둔다; garden-avatar.md §6이 "프리셋과 옵션 이름은 그림이 아니라 데이터, 카탈로그 대상이 아니다"라고 했고, "승인된 프리셋"은 그 프리셋이 쓰는 CHR 에셋이 모두 승인된 경우로 본다(BR3.1).
- 2026-12-11T01:30:00Z — garden 채널에 연결이 확인되면 U1 내부 프레임 `sessionReady`(C10 접속 현황과 C2 정원 상태를 담음)를 그 연결에만 보낸다; 기능 명세 W2-5와 브라우저-서버 동작 표가 "연결은 C10 접속 현황과 C2 정원 상태를 받는다"고 했다. C3 메시지 10종은 바꾸지 않았다. 살아 있음 신호도 U1 내부 프레임(`heartbeat`)이다.
- 2026-12-11T01:05:34Z — 하객 아바타 에셋(CHR)이 카탈로그에 없어도 코드는 만든다; BR3.3대로 잠김 상태를 구현하고, 승인되면 코드 수정 없이 열리게 한다. 실기기 점검은 Batch 02 승인 전에는 통과할 수 없다고 계획에 적었다.
- 2026-12-11T01:43:02Z — 등록 재시도(BR4.3)는 닉네임 키가 있어야 찾을 수 있어서, 닉네임 정리만 재시도 확인 앞에서 미리 하고 거절은 W1 순서대로 4번에서 한다; 이어 준 재시도는 주소당 횟수에 세지 않는다(BR4.4). 등록 키가 없거나 모양이 이상하면 오류 대신 재시도 없는 일반 등록으로 본다(새 오류 코드를 만들지 않으려고).
- 2026-12-11T01:43:02Z — getGuestFromRequest는 browser 종류 접근 정보만 쿠키로 받는다; 복구 코드 비밀값을 쿠키에 넣어도 NO_CREDENTIAL이다. verifyCredential은 기한이 지난 경우를 INVALID_CREDENTIAL로 돌려준다(C1 오류 목록에 EXPIRED가 없어서). listGuests는 adminId가 비어 있을 때만 NOT_ADMIN이고, 실제 관리자 확인은 C6(U3) 몫이다.
- 2026-12-11T01:43:02Z — 접근 막기 "모두"(BR6.2)에는 C3에 없는 U1 내부 함수 `disconnectAllGuests`를 쓴다; C3 `disconnectGuest`는 한 명만 받는다. 계약은 바꾸지 않았다.
- 2026-12-11T01:55:00Z — 실시간 연결의 확인 함수가 서버 쪽 고장(데이터베이스 끊김 등)으로 실패하면 NOT_AUTHORIZED를 보내지 않고 본문 없이 닫는다(닫힘 코드 4011). NOT_AUTHORIZED를 받은 브라우저는 `/garden`을 다시 열어 쿠키를 지우게 되는데, 서버 고장 때문에 하객의 접근 정보를 잃게 하면 안 되기 때문이다. `/garden`도 같은 이유로 확인이 INTERNAL이면 쿠키를 지우지 않고 503 안내 페이지를 보인다.
- 2026-12-11T01:55:00Z — 접근 막기와 실시간 확인이 겹치는 경우를 막으려고, 허브가 취소 시점을 세대 번호로 기억한다; 확인을 시작한 뒤 그 하객(또는 전체)이 취소되면 확인이 통과해도 들여보내지 않는다(BR6.1, BR4.7).
- 2026-12-11T01:55:00Z — 닫힘 코드: NOT_AUTHORIZED 4001, OPENED_ELSEWHERE 4002, CREDENTIAL_REVOKED 4003, GARDEN_FULL 4004, 무신호 정리 4008, 서버 고장 4011. 무신호 정리 때는 sessionClosed를 보내지 않는다(C3 이유 목록에 없고 받을 쪽이 이미 조용하다).
- 2026-12-11T01:55:00Z — 등록 요청 본문이 JSON이 아니거나 너무 크면(4KB) 400 `INVALID_REQUEST`로 답한다. W1 표에 없는 코드지만 하객 앱은 이런 요청을 만들지 않으므로 화면 문구는 일반 "다시 시도"로 둔다.
- 2026-12-11T02:18:44Z — 하객 앱의 끊김 처리는 statusChip을 "연결이 끊겼어요"로 바꾸는 데서 멈춘다. 자동 다시 연결은 계획대로 U2 몫이다. NOT_AUTHORIZED·CREDENTIAL_REVOKED는 `/garden`을 다시 열고, OPENED_ELSEWHERE는 안내와 "여기서 다시 열기"를 보인다. 다시 열면 내 아바타는 아치 앞에서 다시 시작한다.
- 2026-12-11T02:18:44Z — Phaser는 정원 화면에 들어갈 때만 따로 불러온다(`client/garden/viewport.ts`의 동적 import). 아치 앞 화면만 쓰는 하객은 큰 엔진 파일(약 1.2MB, gzip 320KB)을 받지 않고, 화면 테스트(jsdom)는 가짜 뷰포트로 돈다. 빌드의 "500KB 넘는 조각" 경고는 이 파일 하나 때문이며 경고 한도는 바꾸지 않았다.
- 2026-12-11T02:18:44Z — `/healthz`는 프로그램 상태만 본다. 데이터베이스까지 확인하면 Fly가 15초마다 묻는 동안 Neon 무료 등급이 잠들지 못한다. 서버 시작은 정적 파일을 손으로 짠 작은 경로(`/assets/*`, 경로 탈출 막음, 확장자 허용 목록)로 보낸다. 계획에 `@fastify/static`이 없고 다른 패키지는 설치하지 않기로 했기 때문이다.
- 2026-12-11T02:18:44Z — Dockerfile의 "실행 단계에는 `dist/`만"은 빌드 결과물 기준으로 읽었다. 서버 번들은 Node 패키지를 밖에 두므로 실행 단계에는 `npm ci --omit=dev`로 만든 운영용 node_modules와 package.json이 함께 들어간다. 테스트·문서·에셋 원본·`.env*`는 들어가지 않는다.
- 2026-12-11T03:16:00Z — Step 15(Unit 끝 승인 변경 요청): 두 사람이 (가)안을 골라 `.gitignore`의 `build/` 줄 바로 아래에 `!apps/web/build/`, `!units/*/tests/build/`, `.vitest/` 세 줄만 더했다. 이제 두 빌드 파일은 `git check-ignore`에 걸리지 않고 커밋 대상에 잡힌다. `.dockerignore`는 루트의 `tests`·`dist`만 빼므로 두 파일은 Docker 빌드에 들어간다. C3 계약 문서와 `SESSION_CLOSED_REASONS`는 같은 네 값이라 둘 다 고치지 않았다. 테스트 224개, 타입 검사, 린트, 빌드 모두 통과했다.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-11T01:20:00Z — Context7가 API 키 오류("Invalid API key")로 응답하지 않아 다시 부르지 않았다; 라이브러리 사용법은 설치한 패키지의 타입 정의(.d.ts)와 README로 확인하고, Fly 설정 항목은 공식 문서를 직접 읽어 확인한다.
- 2026-12-11T01:20:00Z — TypeScript 최신판(7.x)은 typescript-eslint가 아직 받지 않아(<6.1.0) 6.0.x를 쓴다. Phaser 최신판은 4.x지만 계획대로 3.x를 쓴다.
- 2026-12-11T01:30:00Z — Step 1의 `.env.example`을 만들지 못했다; 권한 설정의 `.env.*` 읽기 금지 규칙이 이 파일 쓰기도 막았다. 셸로 돌아가 만들지 않고 사람에게 알린다. 변수 이름 목록은 `docs/setup/u1-infra-setup.md`에 적는다.
- 2026-12-11T01:30:00Z — 계획에 없는 `.prettierignore`를 더했다; `npx prettier --check .`가 사람이 만든 문서(docs, aidlc, DESIGN.md 등)까지 검사하면 그 파일을 고치지 않고는 통과할 수 없어서, 이 코드 밖의 기존 파일을 검사 대상에서 뺐다.
- 2026-12-11T01:43:02Z — 계획에 파일 이름이 없는 작은 도움 파일 세 개를 더했다: `server/clock.ts`(시계 주입), `server/logger.ts`(기록 모양, 비밀값·주소·닉네임 빼기), `server/identity/guest-record.ts`(행 → GuestProfile 변환). 데이터 구조는 늘지 않았다(테이블은 네 개와 schema_migrations뿐).
- 2026-12-11T01:43:02Z — Step 4에서 먼저 쓴 수용 기준 테스트 하나(AC2.2.3 "제안 이름을 뺏기면 새 제안")가 `민지3`을 기대했는데 BR2.4는 보낸 닉네임 뒤에 숫자를 붙이므로 `민지2`가 뺏기면 `민지22`가 나온다. 테스트가 규칙보다 앞서 나간 것이라 BR2.4 그대로 `민지22`를 기대하도록 고쳤다. 기대값을 낮춘 것이 아니라 규칙에 맞춘 것이다.
- 2026-12-11T01:55:00Z — Step 12 파일인 `apps/web/index.html`을 Step 10에서 먼저 만들었다; Step 3·4에서 먼저 쓴 테스트가 이 파일을 페이지 틀로 읽기 때문이다. 내용은 Step 12 계획 그대로다(`lang="ko"`, 한국어 제목과 noscript, 시작 정보 자리).
- 2026-12-11T01:55:00Z — 파일 쓰기 도구가 `\uXXXX` 네 자리 이스케이프를 실제 문자(폭 없는 공백, 줄 구분자 등)로 바꿔 써서, 줄 구분자가 정규식 안에 들어가 구문 오류가 났다. 해당 자리를 모두 `\u{XXXX}` 꼴로 다시 써서 코드에 보이지 않는 문자가 남지 않게 했다.
- 2026-12-11T02:18:44Z — 계획의 `tests/build/approved-assets.test.ts`는 다른 테스트 경로처럼 U1 폴더 기준(`units/u1-first-slice/tests/build/`)으로 두었다. 그런데 린터 규칙상 Unit 파일은 `apps/`를 가져올 수 없다. 그래서 복사 규칙 본체를 계획에 없는 U1 파일 `server/assets/approved-asset-files.ts`에 두고, `apps/web/build/copy-approved-assets.ts`는 이를 불러 쓰는 Vite 빌드 단계로 만들었다. 린터 규칙은 풀지 않았다.
- 2026-12-11T02:18:44Z — Vite가 설정 파일을 읽을 때는 `@contracts` 별칭이 없어 빌드 단계가 U1 코드를 바로 가져오지 못했다. 그래서 빌드 시점에 Vite의 `runnerImport`(실험 기능)로 불러온다. Vite 버전을 올리다가 이 부분이 깨지면 여기를 먼저 본다.
- 2026-12-11T02:18:44Z — 사람 승인 없이 기존 파일을 바꾸지 않으려고 `npx prettier --write`를 이 작업에서 만든 코드 경로(`units/u1-first-slice`, `shared/contracts`, `apps/web`의 새 파일)에만 돌렸다. 고친 77개 파일이 모두 새 코드인지 먼저 확인했다. 린트 오류 하나(`tests/support/test-server.ts`의 쓰이지 않는 초기값)는 직접 고쳤다.
- 2026-12-11T02:18:44Z — `apps/web/tsconfig.client.json`의 `types`에 `vite/client`를 넣었다. CSS를 가져오는 줄의 타입 오류를 없애기 위해서다.
- 2026-12-11T02:18:44Z — 화면 테스트를 처음 돌렸을 때 실패한 두 건은 테스트 데이터 잘못이었다. 접속 현황에 `count`가 빠졌고 `sentAt`이 날짜 꼴이 아니었다. 계약 스키마는 그대로 두고 테스트 데이터만 고쳤다. 같은 김에 브라우저도 `sessionReady`의 `sentAt`을 다른 프레임처럼 검사하게 했다.
- 2026-12-11T01:55:00Z — 계획의 "살아 있음 신호" 통합 테스트는 서버가 신호를 처리한 시점을 테스트가 알 수 없어 순서가 흔들렸다. 그래서 프레임 해석 단위 테스트(`tests/presence/garden-socket.test.ts`)와 허브 단위 테스트(어떤 프레임이든 들은 것으로 침)로 나눠 확인한다. 두 클라이언트 테스트의 무신호 정리는 US3.2 수용 기준 테스트가 진짜 서버로 확인한다.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-11T01:05:34Z — Next.js 대신 Fastify + Vite/React를 제안했다; 인프라 설계가 한 프로그램에서 페이지·API·WebSocket을 받기로 해서 Next.js 사용자 정의 서버보다 단순하다. 테스트 DB는 Docker 대신 PGlite로 진짜 Postgres 조건(동시 닉네임 하나뿐)을 시험한다.
- 2026-12-11T01:43:02Z — 주소당 등록 횟수는 `INSERT ... ON CONFLICT DO UPDATE ... WHERE ... RETURNING` 한 문장으로 세고 올린다; 행이 돌아오지 않으면 거절이다. 읽고 나서 쓰는 두 단계보다 동시 요청에 안전하다. 대신 거절된 시도는 세지 않는다(창 안에서 30을 넘지 않게 하는 것이 목적).
- 2026-12-11T01:43:02Z — 접근 정보 외래 키에 ON DELETE CASCADE를 두지 않았다; 신원 지우기 단계가 접근 정보를 먼저 지우도록 데이터베이스가 순서를 강제한다(BR6.3). 대신 지우는 코드가 순서를 꼭 지켜야 한다.
- 2026-12-11T02:18:44Z — 길 autotile은 이웃 네 칸으로 가장자리를 고르고, 네 방향이 다 길일 때만 대각선을 보고 안쪽 모서리를 고른다. 길 폭이 3칸인 지금 지도에서는 충분하다. 1칸 폭 길처럼 15칸 시트로 못 그리는 모양은 가장 가까운 가장자리로 그린다.
- 2026-12-11T02:18:44Z — 카메라 배율은 2배로 고정했다(정수 배율). 기기 화소 비율(dpr)에 따라 정수 배율을 다시 고르는 일은 실기기 점검 때 보고 정한다. 이름판 글자는 흐려지지 않게 dpr × 배율 해상도로 그린다.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-11T01:05:34Z — 정원 지도 배치(아치 위치, 입장 칸, 막힌 칸)는 제안값이다; 두 사람이 화면에서 보고 고칠 수 있게 글자 그림 설정으로 두었다. sessionClosed에 OPENED_ELSEWHERE를 더하는 계약 변경은 PR에서 다른 한 사람이 확인해야 한다.
- 2026-12-11T01:43:02Z — 제안 이름이 이미 숫자로 끝날 때(`민지2` → `민지22`) 숫자를 떼고 다시 세는 편(`민지3`)이 하객에게 더 자연스러울 수 있다. BR2.4에는 그런 말이 없어 규칙대로 두었다. 바꾸려면 BR2.4를 고친 뒤 `domain/nickname.ts`만 고치면 된다.
- 2026-12-11T02:18:44Z — Fly 설정 문서에서 `fly.toml` 항목 이름은 확인했다. `fly certs`, `fly releases --image`, `fly deploy --image` 명령과 Neon 무료 한도·도쿄 근처 지역 이름은 확인하지 못했다. 처음 따라 할 때 `--help`와 Neon 콘솔로 확인해야 한다. 도메인 이름은 여전히 Unresolved다.
- 2026-12-11T02:18:44Z — 기존 `.gitignore`의 `build/` 줄 때문에 계획이 이름 붙인 `apps/web/build/copy-approved-assets.ts`와 `units/u1-first-slice/tests/build/approved-assets.test.ts`가 git에 잡히지 않는다. 이대로 커밋하면 새로 받은 저장소(CI, CI 안의 Docker 빌드)에서 `vite.config.ts`가 이 파일을 찾지 못해 빌드가 깨진다. 사람의 파일인 `.gitignore`는 고치지 않았다. 두 사람이 고를 일이다. (가) `.gitignore`에 `!apps/web/build/`, `!units/*/tests/build/` 예외를 더한다. (나) 두 폴더 이름을 바꾸도록 계획을 고친다.
- 2026-12-11T02:18:44Z — `.env.example`이 없다(권한 규칙). 두 사람 중 한 사람이 값 없이 이름만 적은 파일을 직접 만들거나, 이 파일에 한해 규칙을 조정할지 정해야 한다. 변수 이름은 `docs/setup/u1-infra-setup.md` 3단계 표에 있다.
