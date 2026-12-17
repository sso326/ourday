## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-17T04:09:07Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/rules.md > BR1.4 (also entities.md > FrameRound.items 설명, functional-spec.md > W3 의사 코드) | "한 바퀴는 288초를 넘지 않으므로 바퀴 시작 때 받은 사진 주소가 끝까지 열린다"는 보장이 성립하지 않는다. U5 BR5.3은 받은 주소가 읽은 시각 기준 5분 넘게 남는다고만 약속한다. 그런데 BR1.4는 지난 읽기에서 30초가 안 지났으면 지난 목록으로 바퀴를 만든다. 이 경우 바퀴는 읽기 30초 뒤에 시작해 288초를 돌므로 읽기 기준 318초가 걸리고, 최악의 경우 주소는 300초 직후 만료된다. 바퀴 끝 약 18초(2~3장)의 사진이 열리지 않는다. 멈춤 뒤 4분 안에 다시 보기를 눌러 이어 가는 경우도 같다. BR1.7이 실패한 사진을 건너뛰어 화면이 깨지지는 않지만, 큰 화면에서 마지막 사진 차례가 조용히 사라진다. | 불변식을 항목별 `urlExpiresAt` 기준으로 바꾼다. 예를 들어 사진 차례 직전에 `urlExpiresAt`이 지금부터 8초 안이면 목록을 먼저 다시 읽거나(30초 하한 예외), 바퀴 길이를 30개(240초)로 줄여 30초 대기분을 흡수한다. BR1.4 문구, 테스트 항목("주소가 끝난 사진 빼기"), U5 문서에 덧붙일 문구(변경 5)를 같이 고친다. | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/frontend-components.md > VenueOverlay (also functional-spec.md > 화면 조각 표 FestivalRealtime, 변경 3; rules.md > BR1.6, BR3.4, BR3.5) | 큰 화면 쪽 실시간 처리 담당이 비어 있다. (1) `FestivalRealtime`(messageHidden 구독)은 하객 앱 조각으로만 적혀 있고, VenueOverlay와 VenuePage에는 messageHidden과 gardenStateChanged를 누가 구독하는지 없다. AC6.3.3의 직접 근거가 큰 화면 쪽에서 비어 있다. (2) 변경 3은 하객 overlay에만 `{ gardenState }`를 넘긴다. (3) 계약상 `gardenStateChanged` 페이로드(shared/contracts/garden-realtime.ts)에는 `festivalEndedAt`이 없다. 그래서 festival이 normal로 바뀌어도 큰 화면은 "곧 두 사람의 매화가 핍니다"와 "와 주셔서 고맙습니다"를 실시간 알림만으로 고를 수 없다. BR3.5의 다시 읽기를 기다리는 동안(최대 30초, 바퀴 도중이면 최대 약 5분) 결혼식이 끝난 화면이 "곧 핍니다"를 보일 수 있다. | 큰 화면이 같은 슬롯(C4 registerRealtimeSubscription)으로 `messageHidden`과 `gardenStateChanged`를 구독하는 조각을 명시한다. `gardenStateChanged`를 받으면 즉시 큰 화면 액자 읽기를 다시 해서 mode와 `festivalEndedAt`을 맞추도록 BR3.5 트리거에 넣는다(30초 하한 예외). 다시 연결될 때 현재 바퀴를 버리고 새 바퀴를 만든다는 것도 큰 화면에 적는다. | Resolved (reviewer) |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/functional-spec.md > 상태 전환 > 축하 액자(FrameRound) 상태도 (also rules.md > BR1.4, BR7.1) | `paused`와 `loading`에서 `hidden`으로 가는 길이 없다(Festival이 멈춤 중이나 읽는 중에 끝나는 경우). 첫 읽기가 실패한 경우(지난 목록이 없어 BR1.4의 "지난 목록으로"를 쓸 수 없음)와 NOT_AUTHORIZED가 온 경우, 읽기 답의 mode가 festival이 아닐 때의 전환도 정의가 없다. | `paused`, `loading`에서 Festival 끝 → `hidden`을 더하고, 읽기 답 mode가 festival이 아니면 어느 상태에서든 `hidden`으로 간다고 적는다. 첫 읽기 실패는 `waiting`으로 보내 30초 뒤 다시 읽는다고 정한다. NOT_AUTHORIZED는 층을 접고 U1 입장 흐름에 맡긴다고 적는다. | Resolved (reviewer) |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/functional-spec.md > W3 5단계 (also rules.md > BR1.4, BR1.3, functional-spec.md > 바퀴 만들기 의사 코드) | W3 5단계는 30초가 안 지났으면 "기다린다"고 하고 BR1.4는 "지난 목록으로 바퀴를 만든다"고 한다. 짧은 목록(예: 3개, 24초)에서 빈 구간이 생기는지, 같은 목록을 다시 도는지 정해지지 않았다. 의사 코드에서 메시지가 남은 채 사진이 떨어지면 `photoRefill`을 새로 섞어 직전 사진이 바로 이어 나올 수 있다. | W3 5단계를 BR1.4 문구로 통일하고 짧은 목록의 동작(같은 목록을 이어서 돌림)을 한 줄 적는다. refill 첫 사진이 직전 사진과 같으면 건너뛴다는 한 줄을 더한다(사진이 한 장뿐이면 예외). | Resolved (reviewer) |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/rules.md > BR1.6 (also frontend-components.md > FestivalRealtime) | 액자 갱신은 `messageHidden`만 구독한다. 계약이 발행하는 `messageUpdated`(고친 메시지)는 다루지 않아 고치기 전 글이 최대 한 바퀴(약 5분) 남을 수 있다. 하객 삭제(FR11.3)나 사진 내림은 실시간 알림이 없고, 하객 삭제 뒤 15분 유효한 주소가 남는다는 점은 적혀 있지 않다. | `messageUpdated`를 구독해 남은 차례의 본문을 바꾸는 한 줄을 BR1.6에 더한다. 하객 삭제와 사진 내림이 최대 한 바퀴(약 5분) 늦게 반영된다는 점을 Assumptions에 적고 두 사람이 받아들였는지 확인한다. | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/functional-spec.md > W2 3단계 (also 상태 전환 > 큰 화면 상태도, rules.md > BR3.4) | W2는 "시작 취소였다면 before"라고 하지만 BR3.4는 `festivalEndedAt` 유무로 고른다. U3 BR2.1은 Festival 시작이 `festivalEndedAt`을 건드리지 않는다고 하므로, 끝낸 뒤 다시 시작했다가 1분 안에 취소하면 `festivalEndedAt`이 남아 thanks가 나오고 W2와 어긋난다. 상태도에도 memory 진입(어느 상태에서든 thanks)과 before에서 thanks로 가는 길이 빠져 있다. | W2의 "시작 취소였다면 before"를 BR3.4 기준(`festivalEndedAt` 유무)으로 고치고 그 예외를 한 줄 적는다. 상태도에 memory 진입을 더한다. | Resolved (reviewer) |
| R-07 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/rules.md > BR6.1 (also traceability.json > AC6.4.1, AC6.1.4, AC7.1.2) | AC6.4.1은 "켜기·끄기·다시 켜기"를 요구하지만 BR6.1 점검 목록에 다시 켜기(끈 뒤 되돌리기, 이후 재시작)가 없다. AC6.1.4와 AC7.1.2의 접근 권한 테스트는 시작 API만 다루고, 끝내기·되돌리기·Memory 전환의 거절은 U3 API에 맡겨진다. 이 의존이 traceability에는 AC7.1.2에만 적혀 있고 AC6.1.4에는 없다. | BR6.1 점검 목록에 "끈 뒤 되돌리기, 다시 켜기"를 넣는다. traceability의 AC6.1.4 행에 끝내기와 되돌리기는 U3 BR1.9가 보장한다는 메모를 더하고, 모드 탭이 U3 API를 올바르게 부르는지 보는 테스트 한 줄을 더한다. | Resolved (reviewer) |
| R-08 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/functional-spec.md > 공유 계약과 다른 폴더에 필요한 변경 2 (also rules.md > BR5.1, BR5.2, functional-spec.md > Assumptions & Open Questions) | (1) `registerChannelAuthorizer`는 역할만 알고 경로를 모른다. 변경 2는 U1 안에서 경로별로 나눈다고만 적어, shared/contracts/garden-realtime.ts를 고치는지 U1 내부에서 끝나는지 불분명하다. (2) 준비 상태가 `assets/asset-catalog.json`을 서버가 실행 중에 읽는지 배포 때 고정되는지 정해지지 않았다. 승인 직후 다시 배포해야 시작이 열리는지가 달라진다. (3) BR5.1 검사는 U6 시작 API에만 있어 U3 API로 직접 시작하면 운영에서 FR13.2를 우회한다. 가정으로 적혀 있으나 U3에 시작 전 확인 훅을 두는 대안은 검토되지 않았다. | (1) 변경 2에 계약 파일 수정 여부를 명시한다. (2) 준비 상태가 카탈로그를 읽는 시점을 한 줄 정한다(권장: 읽을 때마다). (3) 가정에 대안 한 줄과 두 사람 결정 필요 표시를 더한다. | Resolved (reviewer) |
| R-09 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/functional-spec.md > W3 바퀴 만들기 의사 코드 (also aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/entities.md > FrameRound.items 설명) | 의사 코드에서 `P`만 `valid_until_round_end`로 거르고, 순환을 새로 시작하는 줄(`P = shuffle(pool.photos)`)과 `photoRefill = shuffle(pool.photos)`는 거르지 않는다. 그래서 BR1.4의 "바퀴 끝 예상 시각보다 일찍 만료되는 사진은 넣지 않는다"와 어긋난다(런타임 차례 건너뛰기가 막아 주긴 한다). entities.md는 아직 "36개 x 8초 = 288초로 사진 주소 유효 시간 5분 안에 끝난다"고 무조건 보장하듯 적혀 있어 BR1.4의 "대개"와 다르다. | 의사 코드의 reset·refill 사진에도 같은 만료 걸러내기를 적용하고, entities.md 문구를 BR1.4와 맞춘다(사진 차례마다 `urlExpiresAt`을 다시 본다고 한 줄). | New |
| R-10 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/frontend-components.md > FestivalRealtime | FestivalRealtime 항목에는 messageHidden과 따라잡기만 있고, 하객 앱이 gardenStateChanged를 어떻게 받는지는 "U1이 정원 상태로 넘겨준다"는 한 줄뿐이다. 변경 3(overlay가 `{ gardenState }`를 받음)과 이어지는 점은 functional-spec에만 있다. | FestivalRealtime 또는 FestivalLayer 항목에 변경 3을 참조하는 한 줄을 넣어 하객 쪽 모드 전환 경로를 화면 조각 문서에서도 따라갈 수 있게 한다. | New |

> R-01 Reviewer note: rules.md BR1.4가 항목별 `urlExpiresAt` 기준으로 바뀌었다. 사진 차례마다 남은 시간이 8초보다 짧으면 건너뛰고, 바퀴를 만들 때도 바퀴 끝 예상 시각보다 일찍 만료되는 사진은 뺀다. 4분 넘게 멈췄다 풀면 목록을 다시 읽는다. 288초 보장 문구는 이제 "대개"로 낮췄다. 남은 어긋남은 아래 새 항목(entities.md 문구, 의사 코드)에 따로 적었다.

> R-02 Reviewer note: BR1.6, BR3.4, BR3.5, W4 4단계, frontend-components VenueOverlay에 큰 화면이 실시간 구독 자리로 `gardenStateChanged`와 `messageHidden`을 받는다고 적었다. mode가 normal이 되면 큰 화면 액자 읽기로 `festivalEndedAt`을 얻고, 재연결과 화면 복귀도 BR3.5 트리거에 들어갔다. 구독 담당이 채워졌다.

> R-03 Reviewer note: 액자 상태도에 loading, paused, waiting에서 hidden으로 가는 길이 모두 생겼다. 읽기 실패는 waiting, NOT_AUTHORIZED는 hidden이고 U1·U2가 맡는다고 적었다.

> R-04 Reviewer note: W3 5단계가 BR1.4 문구("지난 목록으로 바퀴를 만든다")와 같아졌다. 사진이 두 장 이상일 때 refill 첫 사진이 직전과 같지 않게 하는 규칙이 BR1.3에 들어갔다.

> R-05 Reviewer note: `messageUpdated`를 구독하지 않는다는 점과, 고침·하객 삭제·사진 내림이 다음 바퀴 읽기(최대 약 5분)에 반영된다는 점이 Assumptions에 적혔다. 두 사람 수용은 게이트에서 확인할 몫이다.

> R-06 Reviewer note: W2 3단계가 BR3.4 기준(`festivalEndedAt` 유무)으로 고쳐졌고, 큰 화면 상태도에 memory 진입과 festival에서 before로 가는 길이 들어갔다.

> R-07 Reviewer note: traceability AC6.1.4와 AC7.1.2 행에 U3 BR1.9 거절 의존이 적혔고, BR6.1 점검 목록에 "다시 켜기"가 들어갔다. 끈 뒤 "되돌리기"는 점검 문구에 따로 없지만 다시 켜기 항목이 같은 경로를 확인한다.

> R-08 Reviewer note: 변경 2가 계약 파일 `garden-realtime.ts`는 바꾸지 않고 U1 안에서 경로별 역할을 나눈다고 명시했다. 준비 상태의 카탈로그는 서버가 시작할 때 배포에 실린 것으로 정한다고 적었다. U3 API 직접 시작으로 FR13.2를 비켜 가는 틈과 그 대안(U3에 확인 추가)이 두 사람이 정할 일로 가정에 적혔다.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 없음 | 해당 없음 | 단계 정의에 검증 도구가 없다. 상호 참조(BR, AC, 계약 ID)는 직접 읽어 확인했다. traceability.json의 AC 17개는 모두 BR에 연결되거나 `N/A`(AC7.1.3, u3-admin-core)로 표시됐다. |

### Summary

이전 Major 두 건(사진 주소 만료 보장, 큰 화면 실시간 담당)은 항목별 만료 검사와 VenueOverlay 구독 명시로 해소됐고, Minor 여섯 건도 모두 반영됐다. 남은 것은 의사 코드와 entities.md 문구를 BR1.4에 맞추는 Minor 두 건이라 구현을 막지 않는다. 개발자가 추가 질문 없이 만들 수 있는 수준이다.
