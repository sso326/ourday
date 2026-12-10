## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-10T04:45:49Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md > C1 `listGuests`, C8, C9 | components.md 54행은 관리자가 "하객 목록과 하객별 기록 수"를 본다고 적었다. 그런데 `listGuests`는 `GuestProfile[]`만 돌려주고, 하객별 꽃·메시지·사진 수를 알려 주는 함수는 C8·C9 어디에도 없다. 기록 수의 주인은 U4·U5인데 이 둘은 U3에 기대므로 U3이 U4·U5를 부를 수도 없다. 계약 표와 의존 15개 안에서는 이 화면을 만들 길이 없다. | 기록 수를 주지 않기로 하고 components.md와 화면 요구를 고치거나, `countGuestRecords(guestId)` 같은 함수를 C8·C9에 더하고 U3이 아닌 쪽(예: U7의 삭제 화면)이 합쳐서 보여 주게 해 의존 방향을 지킨다. | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md > C3 channels.garden, operations.receiveGarden | 누가 `garden` 채널을 구독할 수 있는지 적혀 있지 않다. 보내는 쪽(`presenceMove`)만 `getGuestFromRequest`로 확인한다고 되어 있다. 큰 화면(U6)은 관리자 로그인 기기에서만 열려야 하는데(FR9.3) 구독 때 C6 `requireAdmin`을 쓰는지도 없다. 구독 확인이 없으면 접근 정보 없는 사람이 닉네임·위치·꽃 메시지 본문을 받을 수 있어 NFR2의 "자기 기록만" 취지가 흔들린다. 접근 정보가 취소된 하객의 연결을 끊는 방법(C7 order 10 "연결 끊기")과 연결이 끊길 때 쓰는 신호도 C3에 없다. | C3에 구독 조건(하객은 `getGuestFromRequest` 통과, 큰 화면은 `requireAdmin` 통과), 연결 때와 접근 정보 취소 때의 거절·끊김 신호를 더한다. 이는 U1 첫 조각에서 정해야 하는 모양이다. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md > C7 `runGuestDeletion`, rules | 규칙은 "같은 deletionId로 다시 실행하면 남은 단계부터 이어 간다"고 하지만 `runGuestDeletion`의 `in`에는 `deletionId`가 없다. 재실행이 어떤 기록을 이어 가는지 정할 수 없다. 또 `deleteAll`이 필요한 `identity.revoke-access`, `identity.delete` 단계의 `does` 문구는 "그 하객의"로만 적혀 있어 `all` 범위에서 무엇을 하는지 불분명하다. R-01(접근 정보 먼저 취소)은 order 10으로, R-04(모두 지우기)는 `deleteAll`로 닫힌다. | `in`에 선택값 `deletionId`를 더하거나 `(scope, guestId, requestedOn)`을 재개 키로 적는다. 각 단계의 `does`에 `all`일 때 동작을 한 줄씩 적는다. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md > C3 gardenStateChanged 외 messages | 하객 삭제 뒤 이미 열려 있는 다른 화면에서 그 하객의 꽃·메시지를 없애는 메시지가 없다(`flowerRemoved` 등). 하객이 쓴 메시지를 지우는 FR6.5 경로도 마찬가지다. 따라잡기가 다시 연결·화면 복귀 때만 일어나므로 삭제된 내용이 한동안 화면에 남는다. 또 FR4.3(50명 한도)을 넘은 입장을 어떻게 거절하는지 신호나 오류 코드가 없다. | 삭제용 메시지나 "화면에서 지우기는 다음 따라잡기까지 늦어도 된다"는 결정을 적는다. 정원이 가득 찼을 때의 거절 코드(예: `GARDEN_FULL`)를 C3 또는 C10에 더한다. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md > C3 components.messages, Envelope | 각 메시지의 `payload`는 `Position`만 `$ref`이고 나머지는 `{ guestId: GuestId, ... }` 줄임 표기다. `Envelope`를 어느 메시지가 쓰는지도 적혀 있지 않다. `seq`를 "서버가 매긴다"면서 하객이 보내는 `presenceMove`에 "순번이 작은 것을 버린다"를 적용하는 방법도 모호하다. 계약 테스트를 쓰려면 실제 전송 모양이 하나여야 한다. | 모든 메시지 payload를 JSON Schema로 풀어 쓰고 봉투와 `payload`의 관계를 한 줄로 못 박는다. `seq` 규칙을 서버가 보내는 메시지에만 적용하도록 고친다. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md > Contract ownership rules | "필드를 더하는 변경은 주인 Unit 담당자가 한다"고 되어 있어, team.md가 말하는 "공유 접점을 바꿀 때는 두 사람이 합의한다"(Way of Working Q4)와 조금 어긋난다. 공유 폴더 PR을 다른 한 사람이 확인한다는 점은 맞다. 또 C2·C7처럼 모양과 값의 주인이 둘로 나뉜 계약에서 계약 테스트를 누가 쓰는지 정해져 있지 않다. | 필드 추가도 상대 확인이나 합의를 거친다고 적거나 team.md의 "바꿀 때"가 필드 추가를 뜻하지 않는다고 분명히 한다. 두 주인 계약은 모양 테스트는 U1, 규칙 테스트는 U3이 쓴다고 적는다. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 의존 15개 대조 | PASS | yaml의 depends_on 15개 모두 요약의 연결 줄에서 계약 하나 이상에 매핑됨 |
| 연결 지점 9개 대조 | PASS | C1~C9와 매핑됨. C10과 E1은 연결 지점 표 밖이지만 근거가 있음 |
| Contracts 표 열 | PASS | `# / Provider Unit / Consumer / Mechanism / Owner` 일치 |
| 숨긴 메시지·승인 전 사진 | PASS | C3 `messageHidden`에 `text` 없음, C8·C9가 숨김·승인 전 항목을 제외함 |
| 관리자 확인 | PASS(조건부) | 변경 함수는 모두 `adminId`와 `NOT_ADMIN`을 가짐. 단, 채널 구독 확인은 위 Major 참고 |
| 시한·한도 반영 | PASS | FR4.2(2초), FR4.5(30초), FR4.7(좌표·횟수), FR9.4(10초), FR4.3(50, 거절 코드만 없음), FR4.6 반영 |
| NFR3 비밀값 | PASS | 브라우저로 가는 계약에 서비스 권한 키 없음. `issueCredential.secret`은 하객 복구 코드이며 한 번만 나옴 |
| Open questions의 Blocks 열 | PASS | 8건 모두 Unit 지정됨 |

### Summary

계약 구조는 의존·연결 지점과 대부분 맞고 숨김·승인 전 데이터가 실시간 메시지에 실리지 않으며 R-01과 R-04도 C7에서 닫힌다. 다만 관리자 목록의 하객별 기록 수를 만들 계약이 없고 실시간 채널 구독 확인이 빠져 있어, 승인 전에 두 사람이 이 둘을 정하거나 후속 설계에 맡길지 판단해야 한다.
