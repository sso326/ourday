## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-11T09:12:44Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | units/u3-admin-core/server/access/admin-access.ts > login (LOGIN_THROTTLE_POLICY) and units/u3-admin-core/domain/login-throttle.ts | 로그인 잠금이 로그인 아이디 키 하나만 기준이라, 아이디를 아는 사람이 15분마다 실패 5번만 보내면 두 관리자 계정을 계속 잠글 수 있다. 풀 방법은 서버 머신에서 `unlock` 명령을 실행하는 것뿐이다. 결혼식 주간이나 청첩장 발송 기간에 이 일이 생기면 Festival을 켜고 끄지 못한다. 설계(BR1.2)가 정한 동작이라 구현 결함은 아니다. | 이 위험을 두 사람이 알고 승인하도록 운영 문서에 적는다. 결혼식 주간 전에 `unlock` 절차를 한 번 연습해 둔다. 원하면 IP 기준 제한을 추가하는 안을 후속 Unit 후보로 남긴다. | Unresolved |
| R-02 | Minor | units/u3-admin-core/server/http/admin-routes.ts > POST /admin/api/login (onRequest: checkOrigin만 있음) | 로그인 요청은 인증 전에도 매번 scrypt(N=2^15, 약 32MiB)를 한 번 돌린다. 존재하지 않는 아이디도 더미 해시와 비교하기 때문이다. 아이디마다 잠금 행이 따로 생기므로, 아무 아이디나 넣어 요청을 많이 보내면 하객 정원을 같이 서빙하는 단일 머신의 CPU와 메모리를 쓰고 `admin_login_throttle` 행도 일일 정리 전까지 쌓인다. Origin 검사는 브라우저 CSRF만 막고 스크립트 호출은 막지 못한다. | 로그인 경로에 전체 동시 요청 상한이나 프로세스 단위 속도 제한을 둔다. 또는 이 위험을 수용한다고 기록한다. 이 규모(하객 수십 명)에서는 후자도 합리적이다. | Resolved (reviewer) |
| R-03 | Minor | units/u3-admin-core/tests/build/admin-bundle.test.ts | 번들 분리 시험은 소스의 정적 import 그래프를 따라가며 서버 코드와 비밀 이름 유무를 본다. 실제 `vite build` 산출물(`dist/public`)은 열어보지 않는다. 동적 import나 번들러가 끌어오는 모듈은 이 시험이 놓칠 수 있다. 소스 그래프 검사로는 BR5.5를 충분히 보이지만, 산출물 검사가 한 번 더 있으면 확실하다. | 빌드 후 `dist/public/assets/admin-*.js`에 `DATABASE_URL`, `CLIENT_IP_HASH_SECRET`, `process.env` 같은 문자열이 없는지, 게스트 번들에 U3 코드가 없는지 확인하는 검사를 CI나 배포 점검표에 추가한다. | Unresolved |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/code-generation/traceability.json > coverage (AC6.1.1~AC8.2.4) | 수용 기준 14개가 시험 파일 4개 전체에 연결돼 있고 시험 이름 단위로는 연결돼 있지 않다. 시험 이름에는 AC ID가 들어 있어 실제로는 추적할 수 있지만, 한 기준을 덮는 시험이 사라져도 이 파일로는 알 수 없다. | AC마다 시험 이름(`it(...)`)까지 적도록 `target`을 좁히거나, ID가 이름에 있는지 검사하는 점검을 둔다. 지금 막을 사안은 아니다. | Unresolved |
| R-05 | Minor | units/u3-admin-core/server/access/login-throttle-repository.ts > trim() | 1,000행 상한을 넘으면 `last_failed_at`이 가장 오래된 행부터 지운다. 이때 잠금이 걸린 행도 지운다. 공격자가 없는 ID 1,000개로 실패를 보내면 실제 관리자 ID의 잠금 행이 밀려나 잠금이 풀리고 실패 횟수도 0이 된다. 매번 scrypt 비교 1,000회가 들고 동시 2개로 제한되므로 비용은 크다. 그래도 5회 실패 잠금이 이 방식으로 우회될 수 있다. | 삭제 대상에서 `locked_until > now`인 행을 제외하거나 잠금이 없는 행부터 지운다. 설계 결정으로 두기로 하면 이 우회를 rules.md BR1.2에 남기고 이 경우를 다루는 테스트를 추가한다. | New |
| R-06 | Minor | units/u3-admin-core/server/access/admin-access.ts > login (comparisons.tryRun) | 동시 비교 2개 제한은 프로세스 전체가 공유한다. 로그인 요청을 계속 보내 슬롯 2개를 차지하면 정상 관리자도 LOGIN_BUSY를 받는다. LOGIN_BUSY는 실패로 세지 않으므로 이 공격은 막을 수단이 없다. 규모가 작은 서비스에서는 받아들일 만하다. 또 첫 요청의 `dummy()` 해시는 게이트 밖에서 만들어진다. | 위험을 인정하고 운영 문서에 한 줄 남긴다. 필요하면 IP 단위 제한을 나중에 붙인다. 코드 변경은 필수가 아니다. | New |

> R-01 Reviewer note: 잠금은 여전히 로그인 ID 키 하나로만 걸린다. 아는 ID로 계속 실패 시도를 보내면 두 관리자 계정을 계속 잠글 수 있고, 풀 방법은 서버 `unlock` 명령뿐이다. 이번 수정은 이 부분을 바꾸지 않았다.

> R-02 Reviewer note: 64자 초과 ID는 throttle 행도 비교도 없이 INVALID_LOGIN으로 끝난다. scrypt 동시 비교는 2개로 제한되고 초과분은 실패로 세지 않는 LOGIN_BUSY(429)를 받는다. throttle 행은 1,000개로 제한된다. `admin-access.ts`와 `login-throttle-repository.ts`에서 확인했고 관련 테스트도 통과했다. 새로 생긴 부작용은 아래에 적었다.

> R-03 Reviewer note: `admin-bundle.test.ts`는 여전히 소스 import 그래프만 검사한다. `vite build` 산출물은 검사하지 않는다.

> R-04 Reviewer note: `traceability.json`은 여전히 인수 기준을 테스트 파일 단위로 연결한다. 테스트 이름 단위로는 연결하지 않는다.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| npm run lint | PASS | 오류 없음 |
| npm run typecheck | PASS | 서버와 클라이언트 모두 통과 |
| npx vitest run units/u3-admin-core | PASS: 36 files, 262 tests | 로그인 제한, 행 상한, Festival 취소, steps_skipped 테스트가 모두 통과했다 |
| npm run test:u1 | PASS: 33 files, 235 tests | U1과의 연동은 그대로 정상이다 |

### Summary

세 가지 변경은 규칙대로 구현되었고 테스트로 확인됐다. 로그인 제한은 비교 전에 걸러지고 BUSY는 실패로 세지 않는다. Festival 취소는 스냅샷 복원으로 `festivalEndedAt`을 건드리지 않는다. `steps_skipped`도 C7 결과 모양을 바꾸지 않고 저장·표시된다. 새로 생긴 문제는 모두 Minor이고 이 중 하나는 행 상한이 잠금 행을 지울 수 있다는 점이다. Critical과 Major가 없으므로 READY다.
