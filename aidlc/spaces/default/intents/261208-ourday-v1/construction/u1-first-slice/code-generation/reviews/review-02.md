## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-11T03:15:54Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | .gitignore > `build/` 줄, apps/web/build/copy-approved-assets.ts, units/u1-first-slice/tests/build/approved-assets.test.ts | `.gitignore`의 `build/` 줄이 파일 두 개를 가린다. 하나는 `apps/web/vite.config.ts`가 import하는 빌드 필수 파일이다. 지금 커밋하면 새로 받은 저장소와 PR CI에서 `npm run build`가 실패한다. 로컬에서만 통과하는 상태다. 에셋 승인 규칙(GAR-001~007만 복사)을 지키는 코드와 그 테스트도 저장소에 남지 않는다. code-summary.md가 열린 항목으로 적었지만 해결되지 않았다. | 병합 전에 정한다. `.gitignore`에 `!apps/web/build/`와 `!units/**/tests/build/` 예외를 넣거나 폴더 이름을 바꾼다. 두 파일이 `git status`에 나타나는지 확인한다. `.vitest/`도 같이 `.gitignore`에 넣을지 정한다. | Resolved (reviewer) |
| R-02 | Major | shared/contracts/garden-realtime.ts > `SESSION_CLOSED_REASONS`(`OPENED_ELSEWHERE` 추가), inception/contract-design/contract-summary.md C3 `sessionClosed` | 승인된 contract-summary의 C3 `sessionClosed` reason은 `CREDENTIAL_REVOKED \| GARDEN_FULL \| NOT_AUTHORIZED` 세 가지인데 코드는 `OPENED_ELSEWHERE`를 더했다. 서버(presence-hub)는 이 값을 실제로 보낸다. U2의 하객 앱이 reason 목록으로 화면을 가르면 모르는 값을 만난다. 계약 문서와 코드가 어긋나 있고 code-summary.md는 "PR에서 확인"이라고만 적었다. | contract-summary.md의 C3에 `OPENED_ELSEWHERE`와 그때 하객 앱이 할 일(다시 연결하지 않음)을 반영한다. 반영 전에는 팀 규칙대로 다른 한 사람이 이 공유 접점 변경을 승인하고 U2에 알린다. | Resolved (reviewer) |
| R-03 | Minor | units/u1-first-slice/server/http/origin.ts > `clientIpOf`, server/identity/throttle-repository.ts | `Fly-Client-IP`가 없거나 IP가 아니면 모두 `'unknown'` 한 키로 묶여 분당 30건 한도를 함께 쓴다. Fly 앞단 뒤에서는 항상 헤더가 오지만, 프록시를 거치지 않는 경로가 생기면 한 요청자가 모든 하객의 등록을 막을 수 있다. 헤더는 Fly 앞단만 거친다는 전제에 기대고 있는데 코드에는 그 전제가 적혀 있지 않다. | `'unknown'` 키는 한도를 따로(더 넉넉히 또는 요청별로) 두거나, 전제를 주석과 `docs/setup/u1-infra-setup.md`에 적는다. | Unresolved |
| R-04 | Minor | units/u1-first-slice/server/http/guest-routes.ts > `noStore`, GET /garden | HTML 응답에 `Content-Security-Policy`와 `X-Frame-Options`(또는 `frame-ancestors`)가 없다. 닉네임은 `<` 치환과 글자 렌더링으로 막혀 있어 지금 당장 뚫리는 곳은 없다. 다만 방어가 한 겹뿐이다. | 인프라 설계 이후 운영 전에 기본 CSP와 `frame-ancestors 'none'`을 더할지 정한다. 이번 판에서 미룰 경우 그 사실을 적는다. | Unresolved |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/code-generation/traceability.json > AC1.1.4, BR7.5 (Deferred), code-summary.md "돌리지 못한 확인" | 이 조각이 노리는 "두 기기가 같은 정원에서 서로 움직이는 모습" 확인은 실기기에서도 실제 Neon Postgres에서도 돌리지 않았다. 아바타 에셋(CHR-001~006)이 승인되지 않아 정원 화면은 "정원 준비 중" 상태이고, 테스트는 PGlite와 Node 안의 WebSocket으로만 했다. 66개 OK는 자동 테스트 기준이다. 이 승인이 곧 워킹 스켈레톤 통과는 아니다. | 승인 문구에 "자동 테스트 224개 통과, 실기기·실DB 확인은 Batch 02 에셋 승인 뒤"라고 남긴다. Build and Test에서 `node dist/migrate.js`와 Q6 점검표를 끝내는 담당을 정한다. | Unresolved |
| R-06 | Minor | units/u1-first-slice/tests/client/entry-screen.test.tsx:69, shell.test.tsx:32,109 | `getByTestId(...)` 뒤에 `toBeTruthy()`만 쓴 단언이 세 곳 있다. `getBy`가 없으면 이미 던지므로 쓸모는 있지만 표시 내용은 확인하지 않는다. 항상 통과하는 테스트는 아니다. | 가능하면 텍스트나 속성을 확인하는 단언으로 바꾼다. 막을 사유는 아니다. | Unresolved |
| R-07 | Minor | contract-summary.md C3 `sessionClosed` 및 `garden-channel-access` 규칙 | C3은 두 사람이 합의해 바꾸는 공유 접점이다. 이번에 `OPENED_ELSEWHERE`를 더한 변경이 문서에 반영됐지만, 두 사람이 함께 승인했다는 기록은 이 산출물 안에서 확인되지 않는다. 팀 규칙은 공유 접점을 건드리는 PR을 다른 한 사람이 확인한 뒤 병합하도록 정한다. | 병합할 PR 설명에 C3 변경(reason 한 값 추가)을 적고, 다른 한 사람의 확인을 받은 뒤 병합한다. | New |

> R-01 Reviewer note: `.gitignore`에 `!apps/web/build/`, `!units/*/tests/build/`, `.vitest/`가 `build/` 바로 아래에 들어갔다. `git check-ignore`가 두 파일에 대해 아무것도 출력하지 않았고(종료 코드 1), `git ls-files --others --exclude-standard`에 `apps/web/build/copy-approved-assets.ts`와 `units/u1-first-slice/tests/build/approved-assets.test.ts`가 둘 다 나타난다. 새 저장소에서도 이 두 파일이 커밋 대상이다. source-manifest.json에 `.gitignore`와 두 경로가 올라 있다.

> R-02 Reviewer note: contract-summary.md C3 `sessionClosed`의 reason이 `CREDENTIAL_REVOKED \| GARDEN_FULL \| NOT_AUTHORIZED \| OPENED_ELSEWHERE`로 바뀌었고, 하객 앱의 동작(안내와 "여기서 다시 열기" 버튼, 자동 재연결 없음)과 `garden-channel-access` 규칙 줄(새 연결이 앞 연결을 닫음, presenceMoved만 보냄)이 적혀 있다. `shared/contracts/garden-realtime.ts`의 `SESSION_CLOSED_REASONS`와 값이 같다.

> R-03 Reviewer note: 변경 요청 범위 밖이라 손대지 않았다. `Fly-Client-IP`가 없을 때 `'unknown'` 한 키로 묶이는 점은 그대로다.

> R-04 Reviewer note: 변경 요청 범위 밖이다. HTML 응답의 CSP와 `frame-ancestors`는 아직 없다.

> R-05 Reviewer note: 변경 요청 범위 밖이다. 실기기와 실 Neon에서의 확인은 아직 이뤄지지 않았고 traceability.json에 Deferred로 남아 있다.

> R-06 Reviewer note: 변경 요청 범위 밖이다. `toBeTruthy()`만 쓰는 단언은 그대로다.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx vitest run shared/contracts units/u1-first-slice` | PASS, 33개 파일 224개 테스트 통과 | code-summary.md의 숫자와 같다. 이전 검토 때와 같은 결과다. |
| `git check-ignore -v apps/web/build/copy-approved-assets.ts units/u1-first-slice/tests/build/approved-assets.test.ts` | 출력 없음(종료 코드 1) | 두 파일 모두 무시되지 않는다. R-01이 해결됐다. |
| `git ls-files --others --exclude-standard` 중 `build/` 경로 | 두 파일 모두 목록에 있음 | 커밋 대상으로 잡힌다. |
| `OPENED_ELSEWHERE` 일치 확인 | contract-summary.md, `garden-realtime.ts`, presence-hub, 테스트 4곳에서 같은 값 | 문서·코드·테스트가 어긋나지 않는다. |

### Summary

Step 15는 요청한 두 가지를 정확히 처리했다. `build/` 무시 규칙이 빌드 필수 파일을 더는 가리지 않고, C3 계약 문서가 코드의 `OPENED_ELSEWHERE`와 맞는다. 테스트 224개가 통과한다. 남은 것은 범위 밖으로 둔 Minor 항목들(R-03~R-06)과 C3 변경에 대한 상대방 확인 한 건이며 병합을 막지 않는다.
