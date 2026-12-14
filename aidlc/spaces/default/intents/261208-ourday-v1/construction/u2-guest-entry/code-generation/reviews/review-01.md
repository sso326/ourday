## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14T06:37:34Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | units/u2-guest-entry/server/http/recovery-routes.ts > POST /api/recovery 잠금 쿠키 발급 | 잠금 횟수는 잠금 쿠키 값의 HMAC 하나에만 묶인다. 쿠키가 없거나 형식이 틀리면 서버가 매번 새 토큰을 만들어 주므로, 쿠키를 보내지 않는 공격자는 실패 횟수를 쌓지 않고 계속 시도할 수 있다. 코드는 8자(약 40비트)라서 실제 공격 가능성은 낮지만, "5회 실패 시 10분 잠금"은 쿠키를 지키는 클라이언트에만 적용된다. 이를 확인하는 테스트도 없다. | 설계(BR5.1)가 의도한 한계라면 위협 모델에 "쿠키 없는 시도는 잠기지 않는다"를 적어 두고, 가능하면 소스 IP 기반 속도 제한(U1 등록에 이미 있는 방식)을 복구 경로에도 더하거나, 쿠키 없는 시도를 세는 테스트·메모를 남긴다. | New |
| R-02 | Minor | units/u1-first-slice/server/identity/secrets.ts hashRecoveryCode, units/u2-guest-entry/server/recovery-service.ts lockKeyFor | 복구 코드 해시와 잠금 키 해시가 같은 `RECOVERY_HASH_SECRET`을 용도 구분 없이 쓴다. 입력 공간이 달라(8자 코드 vs 43자 토큰) 지금 당장 충돌 위험은 없지만 키 하나가 두 용도에 걸려 있다. | 해시 입력에 접두어(예: `recovery:`, `lock:`)를 붙이거나 키를 나눈다. 이미 발급된 코드가 없는 지금이 바꾸기 가장 쉽다. | New |
| R-03 | Minor | units/u1-first-slice/server/presence/presence-hub.ts activate (50명 제한) | 제한은 `guests` 맵 크기로 세는데, 연결이 끊긴 하객의 이전 세션은 25초 침묵 한계(SILENCE_LIMIT_MS)가 지나야 빠진다. 새로고침·재연결이 몰리면 짧은 시간 동안 실제 인원보다 많이 세어 다른 하객이 GARDEN_FULL을 받을 수 있다. 같은 하객의 재연결은 `has()`로 제외되어 안전하다. 확인과 자리 차지는 동기 한 단계라 경쟁 조건은 없다. | 허용 가능한 지연이면 그대로 두되, 한계로 문서에 적는다. 결혼식 당일 하객 몰림이 우려되면 끊긴 세션을 더 빨리 정리하는 방법을 검토한다. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/code-generation/code-summary.md > 알려진 한계 / traceability.json BR1.6 | U1이 503을 주면 G8이 아니라 U1 글자 페이지가 나오는데(BR1.6 a 미충족), traceability.json은 BR1.6을 `OK`로 표시한다. 문서끼리 어긋난다. | traceability.json에서 BR1.6을 부분 충족으로 고치거나 한계 항목으로 연결해, 승인하는 사람이 미충족을 알고 판단하게 한다. | New |
| R-05 | Minor | units/u3-admin-core/tests/db/migrations.test.ts, apps/web/vite.config.ts | 계획 목록 밖의 파일 두 개를 고쳤다. 둘 다 U2 데이터 구조 변경 `0003` 때문에 필요한 변경으로 확인되며(U3은 기대 목록에 한 줄 추가, vite는 SQL 파일 복사), code-summary.md가 이를 편차로 밝히고 있다. 팀 규칙상 공유 폴더 변경이므로 다른 한 사람의 확인이 필요하다. | PR에서 진용·신부 중 U2 작성자가 아닌 쪽이 이 두 파일 변경을 확인한다. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx vitest run units/u2-guest-entry` | PASS: 24 files, 126 tests | code-summary.md의 주장과 일치한다. |
| `npm run test:u1` | PASS: 33 files, 241 tests | U1 수정(복구 코드, 50명 제한)이 기존 U1·계약 테스트를 깨지 않았다. |
| U1이 U2를 가져다 쓰는지 grep (`u2-guest-entry`, `@u2`, `units/u2`) | U1·shared에서 일치 없음. 일치는 `apps/web`의 4개 파일뿐 | 팀 규칙(U1은 U2 폴더를 import하지 않음)을 지킨다. 조립은 apps/web이 맡는다. |

### Summary

보안 쪽은 탄탄하다. 복구 코드는 HMAC만 저장하고, 코드·쿠키 값·잠금 키는 로그에 남지 않는다. 쓰기 경로는 Origin을 요구하고, GET은 Origin과 Sec-Fetch-Site를 검사하며, 잠금 쿠키는 HttpOnly·Secure·SameSite=Lax다. 발급과 이전 코드 취소는 한 트랜잭션이고 잠금 증가는 SQL 한 문장이라 동시 요청에서도 정확하다. 50명 제한과 재연결 예외도 맞다. 남은 지적은 모두 Minor이므로 READY다. 쿠키 없는 시도가 잠기지 않는다는 점은 승인 전에 두 사람이 한 번 확인할 만하다.
