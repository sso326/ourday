## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14T05:08:35Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/functional-design/functional-spec.md > W4 복구 코드 처음 보이기와 다시 보기, 2번과 rules.md > BR3.4, BR3.7 | W4 2번은 "기기에 이 하객의 StoredRecoveryCode가 없으면" 복구 코드 받기를 요청한다고 쓴다. 서버가 아는 살아 있는 코드가 이미 있어도 이 요청은 BR3.3에 따라 옛 코드를 조용히 취소한다. BR3.7의 "새 코드를 받으면 전에 받은 코드는 쓸 수 없어요" 확인은 G14의 "새 코드 받기" 버튼에만 걸려 있어 이 자동 경로는 확인 없이 지나간다. 쿠키는 남았는데 기기 저장 공간만 지워진 하객(Safari의 저장 공간 정리, 카카오톡 앱 안 브라우저가 저장을 막거나 지우는 경우)은 정원에 들어올 때마다 새 코드를 받고, 직전에 보고 카카오톡 메모에 적어 둔 코드가 말없이 못 쓰게 된다. 두 사람이 지원 기기로 정한 환경이 정확히 이 경우다. 또 BR3.4의 "처음 아치를 지나" 조건과 W4의 "저장한 값이 없으면" 조건이 서로 달라 G2로 다시 온 하객에게도 시트가 열리는지 모호하다. | 자동 발급 전에 "지금 코드 번호 보기"를 먼저 불러, 서버에 살아 있는 코드가 없을 때(`credentialId` null)만 자동으로 발급한다. 살아 있는 코드가 있는데 기기에 값이 없으면 자동 발급하지 말고 G14의 "이 기기에는 코드가 없어요"와 BR3.7 확인 경로로 안내한다. 처음 참여 직후에만 자동으로 보인다는 조건을 BR3.4와 W4에 같은 말로 적는다. | New |
| R-02 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/functional-design/functional-spec.md > 브라우저와 서버 사이 동작 표, 43번째 줄 | 43번째 줄은 세 동작 모두 다른 사이트에서 온 요청을 FORBIDDEN_ORIGIN으로 거절한다고 쓴다. 그러나 표의 실패 칸에는 "코드로 이어 하기"에만 FORBIDDEN_ORIGIN이 있다. "복구 코드 받기"는 쿠키로 인증되는 상태 변경 요청이고 옛 코드를 취소하므로, 다른 사이트에서 몰래 보낼 수 있으면 하객의 코드를 무효로 만들 수 있다. 어느 쪽이 맞는지 구현자가 추측해야 한다. 또 복구 코드 받기 응답의 `credentialId`는 C1 `issueCredential`의 출력(`secret`, `expiresAt`)에 없는데, 이 값을 어떻게 얻는지 적혀 있지 않다. | 표의 실패 칸에 FORBIDDEN_ORIGIN을 맞춰 넣는다. 특히 복구 코드 받기는 출처 확인 규칙을 BR3.5에 적는다. 발급 직후 U1 코드에 더하는 읽기 함수로 `credentialId`를 얻는지, 발급 함수가 함께 돌려주는지 적는다. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/functional-design/functional-spec.md > W7 4번과 rules.md > BR6.3 | "처음 온 하객은 G7 동안에도 이름 정하기와 모습 고르기를 할 수 있다"고 쓴다. 그러나 S1 상태 기계와 W1 7번에서 G7은 등록을 마치고 연결을 연 뒤(Connecting)에만 닿는다. 등록 전 하객은 연결을 열지 않으므로 G7을 볼 수 없다. 두 설명이 서로 맞지 않아 G7 화면에 등록 UI가 필요한지 알 수 없다. | G7은 등록을 마친 하객만 본다고 고치거나, 등록 전 하객이 G7에 닿는 경로를 S1에 더한다. 문장을 뺀다면 BR6.3도 같이 맞춘다. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/functional-design/traceability.json > coverage AC1.4.1 | AC1.4.1(네트워크가 끊긴 휴대폰으로 링크를 열면 G8)은 BR1.6에 `OK`로 이어져 있다. 그러나 functional-spec.md와 BR1.6은 완전히 끊긴 첫 접속은 G8이 아니라 브라우저 기본 화면이고 AC 문구를 바꿔야 한다고 Unresolved로 적는다. 추적표만 보면 AC가 충족된 것으로 읽힌다. | AC1.4.1 행에 [Q4] A에 따른 수용 기준 문구 변경이 두 사람 확인 대기라는 점을 남기거나, 승인 전에 stories.md의 AC1.4.1 문구를 바꾼다. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/functional-design/rules.md > BR5.1, BR5.2와 entities.md > RecoveryLockout | 잠금 확인은 코드 검증 앞에서, 횟수 올리기는 검증 뒤에서 일어난다. 원자적으로 올린다는 것은 횟수를 잃지 않는다는 뜻일 뿐, 한 요청이 검증을 통과하기 전에 자리를 먼저 잡는다는 뜻이 아니다. 같은 쿠키로 동시에 보낸 요청 여러 개가 모두 잠금 확인을 통과해 5번을 넘겨 시도할 수 있다. 쿠키를 지우면 다시 시도할 수 있다는 한계(BR5.6)는 받아들였지만, 새 쿠키마다 RecoveryLockout 행이 하나씩 생겨 표가 끝없이 커질 수 있고 이를 정리하는 규칙이 없다. 데이터베이스는 무료 한도(U1 인프라 설정)를 쓴다. | 실패 때만 행을 만들고, 검증 전에 시도 한 번을 원자적으로 먼저 센 뒤 성공하면 되돌리는 방식을 고려한다. lockedUntil이 지나고 failedCount가 낮은 행을 지우는 정리 규칙이나 행 수 상한을 적는다. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/functional-design/rules.md > BR6.1과 functional-spec.md > 만드는 것과 나누는 선 | BR6.1은 자리 확인과 차지를 "한 번에" 한다고 쓰지만, 그 한 번이 무엇 안에서 보장되는지(접속 중 상태가 서버 프로세스 메모리인지 데이터베이스인지) 적지 않는다. 호스팅이 둘 이상의 서버 인스턴스로 늘어나면 메모리 기준 센 수가 어긋나 50명을 넘을 수 있다. 이 부분은 U1 코드에 있어 이번 검토에서 열어 보지 않았다. | 센 수의 원본과 원자성이 U1이 고른 단일 프로세스 구조에 기대는지 확인해 적는다. 그렇다면 인스턴스를 하나로 고정한다는 가정을 Assumptions에 더한다. | New |
| R-07 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/functional-design/rules.md > BR4.3와 functional-spec.md > S4 | BR4.3은 INVALID_CREDENTIAL, CREDENTIAL_REVOKED만 INVALID_CODE로 합친다. S4는 만료된 코드도 INVALID_CODE라 하지만 C1 `verifyCredential`의 오류 목록에는 만료 코드가 없다. 또 `verifyCredential`이 INTERNAL을 돌려줄 때 잠금 횟수를 올리는지 정하지 않았다. | 만료와 INTERNAL 처리를 BR4.3에 한 줄로 적는다(INTERNAL은 횟수를 올리지 않는다는 쪽을 권한다). | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| traceability (traceability.json을 직접 읽어 확인) | 실행하지 않음: 엔진 도구가 파일을 쓸 수 있어 쓰지 않았다. 읽어서 확인했다 | stories.md의 U2 스토리 8개 AC 28개가 upstream_ids와 coverage에 모두 있고 reverse의 N/A 9개에 이유가 있다. 다만 AC1.4.1은 위 Minor 참고 |
| required-sections, upstream-coverage, linter, type-check | 실행하지 않음: 이번 단계 산출물은 문서이고 검토 도구가 파일을 쓸 가능성을 피했다 | 읽어서 확인한 범위에서 `## Assumptions & Open Questions`, 관계 그림의 텍스트 대체, 규칙 요약이 있다 |

### Summary

규칙, 엔티티, 흐름, 추적표가 U2 스토리 8개와 계약 C1~C4, C10, E1에 대체로 맞고 구현자가 큰 추측 없이 만들 수 있다. 가장 먼저 짚을 것은 W4의 자동 복구 코드 발급이 기기 저장 공간이 비었을 때마다 이미 받은 코드를 말없이 취소할 수 있다는 점이다. 이 점은 승인 전에 고치기를 권하고, 나머지는 Code Generation에서 바로잡을 수 있는 Minor다.
