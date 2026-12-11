## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-11T08:01:46Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | units/u3-admin-core/server/access/admin-access.ts > login (LOGIN_THROTTLE_POLICY) and units/u3-admin-core/domain/login-throttle.ts | 로그인 잠금이 로그인 아이디 키 하나만 기준이라, 아이디를 아는 사람이 15분마다 실패 5번만 보내면 두 관리자 계정을 계속 잠글 수 있다. 풀 방법은 서버 머신에서 `unlock` 명령을 실행하는 것뿐이다. 결혼식 주간이나 청첩장 발송 기간에 이 일이 생기면 Festival을 켜고 끄지 못한다. 설계(BR1.2)가 정한 동작이라 구현 결함은 아니다. | 이 위험을 두 사람이 알고 승인하도록 운영 문서에 적는다. 결혼식 주간 전에 `unlock` 절차를 한 번 연습해 둔다. 원하면 IP 기준 제한을 추가하는 안을 후속 Unit 후보로 남긴다. | New |
| R-02 | Minor | units/u3-admin-core/server/http/admin-routes.ts > POST /admin/api/login (onRequest: checkOrigin만 있음) | 로그인 요청은 인증 전에도 매번 scrypt(N=2^15, 약 32MiB)를 한 번 돌린다. 존재하지 않는 아이디도 더미 해시와 비교하기 때문이다. 아이디마다 잠금 행이 따로 생기므로, 아무 아이디나 넣어 요청을 많이 보내면 하객 정원을 같이 서빙하는 단일 머신의 CPU와 메모리를 쓰고 `admin_login_throttle` 행도 일일 정리 전까지 쌓인다. Origin 검사는 브라우저 CSRF만 막고 스크립트 호출은 막지 못한다. | 로그인 경로에 전체 동시 요청 상한이나 프로세스 단위 속도 제한을 둔다. 또는 이 위험을 수용한다고 기록한다. 이 규모(하객 수십 명)에서는 후자도 합리적이다. | New |
| R-03 | Minor | units/u3-admin-core/tests/build/admin-bundle.test.ts | 번들 분리 시험은 소스의 정적 import 그래프를 따라가며 서버 코드와 비밀 이름 유무를 본다. 실제 `vite build` 산출물(`dist/public`)은 열어보지 않는다. 동적 import나 번들러가 끌어오는 모듈은 이 시험이 놓칠 수 있다. 소스 그래프 검사로는 BR5.5를 충분히 보이지만, 산출물 검사가 한 번 더 있으면 확실하다. | 빌드 후 `dist/public/assets/admin-*.js`에 `DATABASE_URL`, `CLIENT_IP_HASH_SECRET`, `process.env` 같은 문자열이 없는지, 게스트 번들에 U3 코드가 없는지 확인하는 검사를 CI나 배포 점검표에 추가한다. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/code-generation/traceability.json > coverage (AC6.1.1~AC8.2.4) | 수용 기준 14개가 시험 파일 4개 전체에 연결돼 있고 시험 이름 단위로는 연결돼 있지 않다. 시험 이름에는 AC ID가 들어 있어 실제로는 추적할 수 있지만, 한 기준을 덮는 시험이 사라져도 이 파일로는 알 수 없다. | AC마다 시험 이름(`it(...)`)까지 적도록 `target`을 좁히거나, ID가 이름에 있는지 검사하는 점검을 둔다. 지금 막을 사안은 아니다. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| npm run lint | PASS (오류 0) | 통과 |
| npm run typecheck | PASS (서버와 클라이언트 tsconfig 모두) | `publish`와 `undoModeChange` 추가, `requestedOn: string \| null` 확장이 계약 사용처와 어긋나지 않는다. |
| npx vitest run units/u3-admin-core | PASS: 36개 파일 223개 시험 | AC6.1.x, AC7.1.x, AC8.1.x, AC8.2.x 시험이 실제 U1 구성 위에서 돌아가며 단언이 구체적이다. 예를 들어 비관리자와 하객 쿠키로 모든 관리 API가 403 `NOT_ADMIN`을 받는지 보고, 거절 뒤 상태 불변도 확인한다. 항상 통과하는 시험은 보지 못했다. |
| npm run test:u1 | PASS: 33개 파일 235개 시험 | 계약 변경과 U1 수정(`PresenceHub.publish`, `broadcast`가 보낸 수를 반환)이 U1을 깨뜨리지 않았다. |

### Summary

관리자 경계는 단단하다. 쓰기 API는 Origin 검사와 `requireAdmin`을 본문 읽기 전에 훅에서 하고, 쿠키는 HttpOnly·Secure·SameSite=Lax·Path=/admin이다. 세션 비밀은 256비트 난수로 SHA-256 해시만 저장하며, 비밀번호는 salt가 있는 scrypt와 `timingSafeEqual`로 비교하고, 없는 계정도 더미 해시와 비교한다. 모드 전환(BR2.x, BR3.x)은 `SELECT ... FOR UPDATE`, 버전 증가, 직렬 큐로 처리된다. 삭제는 기록으로 이어 재개하고 같은 대상은 열린 기록 하나만 허용한다. 저장소는 계획한 5개 표에서 벗어나지 않았고 U1 표를 건드리지 않았다. 공유 계약 변경은 추가형이며 U1 시험이 그대로 통과한다. 남은 것은 모두 Minor로, 로그인 잠금과 인증 전 scrypt 비용에 대한 운영 위험, 번들 검사 깊이, 추적 파일의 정밀도다. 승인을 막을 만한 문제는 찾지 못했다.
