## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-11T02:25:39Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | .gitignore > `build/` 줄, apps/web/build/copy-approved-assets.ts, units/u1-first-slice/tests/build/approved-assets.test.ts | `.gitignore`의 `build/` 줄이 파일 두 개를 가린다. 하나는 `apps/web/vite.config.ts`가 import하는 빌드 필수 파일이다. 지금 커밋하면 새로 받은 저장소와 PR CI에서 `npm run build`가 실패한다. 로컬에서만 통과하는 상태다. 에셋 승인 규칙(GAR-001~007만 복사)을 지키는 코드와 그 테스트도 저장소에 남지 않는다. code-summary.md가 열린 항목으로 적었지만 해결되지 않았다. | 병합 전에 정한다. `.gitignore`에 `!apps/web/build/`와 `!units/**/tests/build/` 예외를 넣거나 폴더 이름을 바꾼다. 두 파일이 `git status`에 나타나는지 확인한다. `.vitest/`도 같이 `.gitignore`에 넣을지 정한다. | New |
| R-02 | Major | shared/contracts/garden-realtime.ts > `SESSION_CLOSED_REASONS`(`OPENED_ELSEWHERE` 추가), inception/contract-design/contract-summary.md C3 `sessionClosed` | 승인된 contract-summary의 C3 `sessionClosed` reason은 `CREDENTIAL_REVOKED \| GARDEN_FULL \| NOT_AUTHORIZED` 세 가지인데 코드는 `OPENED_ELSEWHERE`를 더했다. 서버(presence-hub)는 이 값을 실제로 보낸다. U2의 하객 앱이 reason 목록으로 화면을 가르면 모르는 값을 만난다. 계약 문서와 코드가 어긋나 있고 code-summary.md는 "PR에서 확인"이라고만 적었다. | contract-summary.md의 C3에 `OPENED_ELSEWHERE`와 그때 하객 앱이 할 일(다시 연결하지 않음)을 반영한다. 반영 전에는 팀 규칙대로 다른 한 사람이 이 공유 접점 변경을 승인하고 U2에 알린다. | New |
| R-03 | Minor | units/u1-first-slice/server/http/origin.ts > `clientIpOf`, server/identity/throttle-repository.ts | `Fly-Client-IP`가 없거나 IP가 아니면 모두 `'unknown'` 한 키로 묶여 분당 30건 한도를 함께 쓴다. Fly 앞단 뒤에서는 항상 헤더가 오지만, 프록시를 거치지 않는 경로가 생기면 한 요청자가 모든 하객의 등록을 막을 수 있다. 헤더는 Fly 앞단만 거친다는 전제에 기대고 있는데 코드에는 그 전제가 적혀 있지 않다. | `'unknown'` 키는 한도를 따로(더 넉넉히 또는 요청별로) 두거나, 전제를 주석과 `docs/setup/u1-infra-setup.md`에 적는다. | New |
| R-04 | Minor | units/u1-first-slice/server/http/guest-routes.ts > `noStore`, GET /garden | HTML 응답에 `Content-Security-Policy`와 `X-Frame-Options`(또는 `frame-ancestors`)가 없다. 닉네임은 `<` 치환과 글자 렌더링으로 막혀 있어 지금 당장 뚫리는 곳은 없다. 다만 방어가 한 겹뿐이다. | 인프라 설계 이후 운영 전에 기본 CSP와 `frame-ancestors 'none'`을 더할지 정한다. 이번 판에서 미룰 경우 그 사실을 적는다. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/code-generation/traceability.json > AC1.1.4, BR7.5 (Deferred), code-summary.md "돌리지 못한 확인" | 이 조각이 노리는 "두 기기가 같은 정원에서 서로 움직이는 모습" 확인은 실기기에서도 실제 Neon Postgres에서도 돌리지 않았다. 아바타 에셋(CHR-001~006)이 승인되지 않아 정원 화면은 "정원 준비 중" 상태이고, 테스트는 PGlite와 Node 안의 WebSocket으로만 했다. 66개 OK는 자동 테스트 기준이다. 이 승인이 곧 워킹 스켈레톤 통과는 아니다. | 승인 문구에 "자동 테스트 224개 통과, 실기기·실DB 확인은 Batch 02 에셋 승인 뒤"라고 남긴다. Build and Test에서 `node dist/migrate.js`와 Q6 점검표를 끝내는 담당을 정한다. | New |
| R-06 | Minor | units/u1-first-slice/tests/client/entry-screen.test.tsx:69, shell.test.tsx:32,109 | `getByTestId(...)` 뒤에 `toBeTruthy()`만 쓴 단언이 세 곳 있다. `getBy`가 없으면 이미 던지므로 쓸모는 있지만 표시 내용은 확인하지 않는다. 항상 통과하는 테스트는 아니다. | 가능하면 텍스트나 속성을 확인하는 단언으로 바꾼다. 막을 사유는 아니다. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx vitest run shared/contracts units/u1-first-slice` | PASS, 33개 파일 224개 테스트 | code-summary.md의 숫자와 같다. `.skip`, `.only`, `.todo`나 `any` 사용은 찾지 못했다 |
| `npx tsc -p tsconfig.json --noEmit` | PASS, 출력 없음 | 서버·도메인·테스트 쪽 strict 타입 검사 통과. 클라이언트용 tsconfig는 따로 돌리지 않았다 |
| `npx eslint .` | PASS, 출력 없음 | 린트 통과 |
| traceability.json 대상 경로 확인 | OK 66개 대상 파일이 모두 존재, Deferred 2·N/A 2 | 요약의 66/2/2 주장은 사실이다 |
| 규칙 대조 | `0.0.0.0`은 Dockerfile과 fly 설정 `[env]`에만 있고 프로그램 기본값은 `127.0.0.1`. 비밀값 이름은 클라이언트 코드에서 찾지 못했다. 쿠키는 `HttpOnly; Secure; SameSite=Lax`이고 원본 비밀은 해시로만 저장한다. WebSocket은 출처 검사 뒤 인증하고 쿠키로만 받는다. 정적 경로는 경로 탈출과 허용 확장자를 막는다. 정원 50명 한도(`GARDEN_FULL`)는 rules.md가 U2 몫으로 정해 두어 미구현이 맞다 | 보안 경계와 프로젝트 규칙은 코드가 지킨다 |

### Summary

도메인 규칙, 신원 저장, 접속 허브, 접근 권한 코드는 승인된 설계와 맞고, 224개 테스트와 타입·린트 검사가 통과하며 요약과 추적표 주장도 사실로 확인됐다. 병합 전에 풀어야 할 것은 `build/` 무시 규칙이 빌드 필수 파일을 가려 새 저장소에서 빌드가 깨지는 문제와, 승인된 C3 계약에 없는 `OPENED_ELSEWHERE` 추가를 계약 문서에 맞추는 일이다. 실기기와 실DB 확인은 아직 이뤄지지 않았다.
