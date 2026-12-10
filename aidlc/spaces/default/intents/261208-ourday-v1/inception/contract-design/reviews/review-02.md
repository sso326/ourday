## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-10T05:01:33Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md > C1 `listGuests`, C8, C9 | components.md 54행은 관리자가 "하객 목록과 하객별 기록 수"를 본다고 적었다. 그런데 `listGuests`는 `GuestProfile[]`만 돌려주고, 하객별 꽃·메시지·사진 수를 알려 주는 함수는 C8·C9 어디에도 없다. 기록 수의 주인은 U4·U5인데 이 둘은 U3에 기대므로 U3이 U4·U5를 부를 수도 없다. 계약 표와 의존 15개 안에서는 이 화면을 만들 길이 없다. | 기록 수를 주지 않기로 하고 components.md와 화면 요구를 고치거나, `countGuestRecords(guestId)` 같은 함수를 C8·C9에 더하고 U3이 아닌 쪽(예: U7의 삭제 화면)이 합쳐서 보여 주게 해 의존 방향을 지킨다. | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md > C3 channels.garden, operations.receiveGarden | 누가 `garden` 채널을 구독할 수 있는지 적혀 있지 않다. 보내는 쪽(`presenceMove`)만 `getGuestFromRequest`로 확인한다고 되어 있다. 큰 화면(U6)은 관리자 로그인 기기에서만 열려야 하는데(FR9.3) 구독 때 C6 `requireAdmin`을 쓰는지도 없다. 구독 확인이 없으면 접근 정보 없는 사람이 닉네임·위치·꽃 메시지 본문을 받을 수 있어 NFR2의 "자기 기록만" 취지가 흔들린다. 접근 정보가 취소된 하객의 연결을 끊는 방법(C7 order 10 "연결 끊기")과 연결이 끊길 때 쓰는 신호도 C3에 없다. | C3에 구독 조건(하객은 `getGuestFromRequest` 통과, 큰 화면은 `requireAdmin` 통과), 연결 때와 접근 정보 취소 때의 거절·끊김 신호를 더한다. 이는 U1 첫 조각에서 정해야 하는 모양이다. | Resolved (reviewer) |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md > C7 `runGuestDeletion`, rules | 규칙은 "같은 deletionId로 다시 실행하면 남은 단계부터 이어 간다"고 하지만 `runGuestDeletion`의 `in`에는 `deletionId`가 없다. 재실행이 어떤 기록을 이어 가는지 정할 수 없다. 또 `deleteAll`이 필요한 `identity.revoke-access`, `identity.delete` 단계의 `does` 문구는 "그 하객의"로만 적혀 있어 `all` 범위에서 무엇을 하는지 불분명하다. R-01(접근 정보 먼저 취소)은 order 10으로, R-04(모두 지우기)는 `deleteAll`로 닫힌다. | `in`에 선택값 `deletionId`를 더하거나 `(scope, guestId, requestedOn)`을 재개 키로 적는다. 각 단계의 `does`에 `all`일 때 동작을 한 줄씩 적는다. | Accepted risk |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md > C3 gardenStateChanged 외 messages | 하객 삭제 뒤 이미 열려 있는 다른 화면에서 그 하객의 꽃·메시지를 없애는 메시지가 없다(`flowerRemoved` 등). 하객이 쓴 메시지를 지우는 FR6.5 경로도 마찬가지다. 따라잡기가 다시 연결·화면 복귀 때만 일어나므로 삭제된 내용이 한동안 화면에 남는다. 또 FR4.3(50명 한도)을 넘은 입장을 어떻게 거절하는지 신호나 오류 코드가 없다. | 삭제용 메시지나 "화면에서 지우기는 다음 따라잡기까지 늦어도 된다"는 결정을 적는다. 정원이 가득 찼을 때의 거절 코드(예: `GARDEN_FULL`)를 C3 또는 C10에 더한다. | Accepted risk |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md > C3 components.messages, Envelope | 각 메시지의 `payload`는 `Position`만 `$ref`이고 나머지는 `{ guestId: GuestId, ... }` 줄임 표기다. `Envelope`를 어느 메시지가 쓰는지도 적혀 있지 않다. `seq`를 "서버가 매긴다"면서 하객이 보내는 `presenceMove`에 "순번이 작은 것을 버린다"를 적용하는 방법도 모호하다. 계약 테스트를 쓰려면 실제 전송 모양이 하나여야 한다. | 모든 메시지 payload를 JSON Schema로 풀어 쓰고 봉투와 `payload`의 관계를 한 줄로 못 박는다. `seq` 규칙을 서버가 보내는 메시지에만 적용하도록 고친다. | Accepted risk |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md > Contract ownership rules | "필드를 더하는 변경은 주인 Unit 담당자가 한다"고 되어 있어, team.md가 말하는 "공유 접점을 바꿀 때는 두 사람이 합의한다"(Way of Working Q4)와 조금 어긋난다. 공유 폴더 PR을 다른 한 사람이 확인한다는 점은 맞다. 또 C2·C7처럼 모양과 값의 주인이 둘로 나뉜 계약에서 계약 테스트를 누가 쓰는지 정해져 있지 않다. | 필드 추가도 상대 확인이나 합의를 거친다고 적거나 team.md의 "바꿀 때"가 필드 추가를 뜻하지 않는다고 분명히 한다. 두 주인 계약은 모양 테스트는 U1, 규칙 테스트는 U3이 쓴다고 적는다. | Accepted risk |
| R-07 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md > C3 구독 규칙 rules, `authorizers` | 규칙이 "등록된 확인 함수를 차례로 부르고 처음 통과한 역할로 구독한다"고만 적고 순서는 정하지 않는다. 하객 접근 정보를 가진 기기(두 사람이 하객으로 시험해 본 노트북 등)로 큰 화면을 열면, guest 확인이 먼저 돌 경우 venue가 아니라 guest로 구독된다. 그러면 50명 상한에 들어가고 아바타로 나타난다. 순서는 등록 순서(U1 대 U6 부팅 순서)에 따라 달라진다. | 큰 화면 입장은 venue 확인을 먼저 부르거나 요청 경로로 역할을 정하도록 규칙에 적는다. 관리자 세션이 있는 연결은 guest 수에 넣지 않는다는 문장도 함께 적는다. | New |
| R-08 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md > C3 `disconnectGuest`, `sessionClosed` | 연결을 끊는 경로는 하객 접근 정보 취소 하나(`reason: CREDENTIAL_REVOKED`)뿐이다. 큰 화면(venue)은 관리자 세션이 만료되거나(`SESSION_EXPIRED`) 로그아웃해도 연결이 남아 모든 서버 메시지를 계속 받는다. 큰 화면이 `sessionClosed`를 받으면 어디로 가는지도 없다(하객 앱 이동만 정해져 있다). | venue 연결의 재확인 시점이나 관리자 세션 종료 때 끊는 규칙을 한 줄 더한다. 아니면 큰 화면은 하루짜리 관리자 로그인 동안 유지한다는 가정을 Assumptions에 적는다. 큰 화면의 `sessionClosed` 처리 화면도 U6 Functional Design 메모로 남긴다. | New |
| R-09 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md > C5 `guestRecordCount`, C8 `countRecordsByGuest`, C9 `countPhotosByGuest`, Contracts 표 C8·C9 Consumer | 두 가지가 비어 있다. (1) 등록된 함수 하나가 오류를 돌려주거나 아직 없을 때 A5의 해당 칸을 어떻게 보일지 없다. 등록이 없는 칸은 "보이지 않는다"고만 적혀 있다. (2) Contracts 표에서 C8·C9의 Consumer가 여전히 "U6, U7"이다. 새 소비자는 U3이다. 이 호출은 U3이 등록 함수를 거쳐 부르는 것이라 의존 yaml과는 맞지만, 표만 보면 U3이 U4·U5를 읽는 것으로 오해하기 쉽다. | 칸 하나가 실패하면 그 칸만 "불러오지 못함"으로 보이고 하객 목록은 그대로 보인다고 적는다. C8·C9 행 Consumer 칸에 "U3(C5 등록 경유)"를 더하거나 비고에 등록 방식임을 밝힌다. | New |
| R-10 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md > C3 따라잡기 규칙, C10 `getPresenceSnapshot`, C8 `listVisibleFlowers` | 실시간 채널은 이제 확인을 거치지만, 따라잡을 때 쓰는 읽기 호출은 `in: {}`이고 호출 자격을 계약에서 정하지 않는다. 닉네임과 위치가 담긴 `getPresenceSnapshot`이 대표적이다. C1 note가 하객 쪽 서버 동작은 `getGuestFromRequest`를 먼저 부른다고 해서 하객 경로는 대체로 덮이지만, 큰 화면 경로의 확인 의무는 C6 users 목록에 "큰 화면 열기"로만 간접적으로 있다. 채널 보호가 snapshot 읽기에서 비게 될 여지가 있다. | C10 `getPresenceSnapshot`, C8 `listVisibleFlowers`, C2 `getGardenState` 각각에 호출자 자격을 적는다(하객은 `getGuestFromRequest`, 큰 화면은 `requireAdmin`). 또는 어느 쪽이든 하나를 먼저 통과해야 한다는 규칙 한 줄을 C3 구독 규칙에 더한다. | New |

> R-01 Reviewer note: C5에 `guestRecordCount` 자리(`countByGuest: (guestIds) => Promise<Result<{[guestId]: integer}>>`)가 생겼고, C8 `countRecordsByGuest`와 C9 `countPhotosByGuest`가 같은 모양으로 그 자리에 등록된다. U3은 등록된 함수만 부르고 U4·U5 코드를 부르지 않는다(C5 rules). 의존 방향은 yaml의 `u3-admin-core: depends_on: [u1-first-slice]` 그대로다. 하객 목록은 C1 `listGuests`, 기록 수는 C5 등록 함수에서 오고 A5 화면이 합친다. 하객 목록과 기록 수를 줄 계약이 모두 있으므로 닫힌 것으로 본다. 다만 한 칸이 실패했을 때 화면 동작은 아래 새 지적에 적었다.

> R-01 Earlier decision: Accepted risk

> R-02 Reviewer note: C3에 구독 규칙 블록(`garden-channel-access`)이 생겼다. 구독 전 확인(`ChannelAuthorizer`), 큰 화면용 `venue` 역할(U6이 `requireAdmin`을 감싸 등록), 끊김 신호(`sessionClosed`, `disconnectGuest`)가 모두 있다. U1이 C6을 직접 부르지 않고 U6이 U1에 등록하므로 U1은 U3에 기대지 않는다. U6→U1은 의존 yaml에 이미 있어 새 의존이 생기지 않았다. `venue`의 `canSend`는 빈 목록이다. 하객 연결만 50명 상한에 센다("하객 연결이 50명이면…", FR4.3). venue는 아바타로 나타나지 않는다(`roles.venue.note`). 요청한 세 가지가 모두 닫혔다.

> R-02 Earlier decision: Accepted risk

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| unit-of-work-dependency.md yaml 대조(수동) | 새 호출 방향 4개(U6→U1 인증 등록, U4·U5→U3 기록 수 등록, U1 내부 `disconnectGuest`, U3→U1 `listGuests`)가 모두 기존 의존 15개 안에 있다 | 순환과 새 의존은 없다. U1이 U6을, U3이 U4·U5를 부르지 않는다. 등록을 이어 주는 앱 시작 지점은 모든 Unit을 알게 되는 구성 지점인데, 이는 C7 삭제 단계 등록에서 이미 받아들인 방식과 같다 |
| Contracts 표, yaml 블록, rules 일치(수동) | C3 메시지 10개(`sessionClosed` 포함)가 channels, operations, components에서 서로 맞는다. `GARDEN_FULL`이 reason 목록과 구독 규칙에 같이 있다. 표와 본문의 불일치는 C8·C9 Consumer 칸 하나뿐이다 | 구조상 문제는 없다. 위 세 번째 Minor |

### Summary

R-01과 R-02는 모두 닫혔다. 두 수정 모두 등록 방식이라 의존 yaml의 방향을 깨지 않고 순환도 없다. venue 역할은 보내는 메시지가 없고 50명 상한에도 들어가지 않는다. 남은 것은 역할 판정 순서, venue 연결의 종료 규칙, 칸 하나 실패 때의 화면, 따라잡기 읽기 호출의 자격 문구인 Minor 4건이라 승인을 막지 않는다. `GARDEN_FULL`로 R-04의 "정원 가득 참 거절 코드"는 구독 단계에서 일부 채워졌다. 꽃을 심는 동작이 가득 참일 때의 거절과 삭제된 꽃·메시지를 열린 화면에서 없애는 메시지는 여전히 비어 있다.
