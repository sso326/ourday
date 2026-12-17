## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-15T11:30:33Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/rules.md > BR1.4 (also entities.md > FrameRound.items 설명, functional-spec.md > W3 의사 코드) | "한 바퀴는 288초를 넘지 않으므로 바퀴 시작 때 받은 사진 주소가 끝까지 열린다"는 보장이 성립하지 않는다. U5 BR5.3은 받은 주소가 읽은 시각 기준 5분 넘게 남는다고만 약속한다. 그런데 BR1.4는 지난 읽기에서 30초가 안 지났으면 지난 목록으로 바퀴를 만든다. 이 경우 바퀴는 읽기 30초 뒤에 시작해 288초를 돌므로 읽기 기준 318초가 걸리고, 최악의 경우 주소는 300초 직후 만료된다. 바퀴 끝 약 18초(2~3장)의 사진이 열리지 않는다. 멈춤 뒤 4분 안에 다시 보기를 눌러 이어 가는 경우도 같다. BR1.7이 실패한 사진을 건너뛰어 화면이 깨지지는 않지만, 큰 화면에서 마지막 사진 차례가 조용히 사라진다. | 불변식을 항목별 `urlExpiresAt` 기준으로 바꾼다. 예를 들어 사진 차례 직전에 `urlExpiresAt`이 지금부터 8초 안이면 목록을 먼저 다시 읽거나(30초 하한 예외), 바퀴 길이를 30개(240초)로 줄여 30초 대기분을 흡수한다. BR1.4 문구, 테스트 항목("주소가 끝난 사진 빼기"), U5 문서에 덧붙일 문구(변경 5)를 같이 고친다. | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/frontend-components.md > VenueOverlay (also functional-spec.md > 화면 조각 표 FestivalRealtime, 변경 3; rules.md > BR1.6, BR3.4, BR3.5) | 큰 화면 쪽 실시간 처리 담당이 비어 있다. (1) `FestivalRealtime`(messageHidden 구독)은 하객 앱 조각으로만 적혀 있고, VenueOverlay와 VenuePage에는 messageHidden과 gardenStateChanged를 누가 구독하는지 없다. AC6.3.3의 직접 근거가 큰 화면 쪽에서 비어 있다. (2) 변경 3은 하객 overlay에만 `{ gardenState }`를 넘긴다. (3) 계약상 `gardenStateChanged` 페이로드(shared/contracts/garden-realtime.ts)에는 `festivalEndedAt`이 없다. 그래서 festival이 normal로 바뀌어도 큰 화면은 "곧 두 사람의 매화가 핍니다"와 "와 주셔서 고맙습니다"를 실시간 알림만으로 고를 수 없다. BR3.5의 다시 읽기를 기다리는 동안(최대 30초, 바퀴 도중이면 최대 약 5분) 결혼식이 끝난 화면이 "곧 핍니다"를 보일 수 있다. | 큰 화면이 같은 슬롯(C4 registerRealtimeSubscription)으로 `messageHidden`과 `gardenStateChanged`를 구독하는 조각을 명시한다. `gardenStateChanged`를 받으면 즉시 큰 화면 액자 읽기를 다시 해서 mode와 `festivalEndedAt`을 맞추도록 BR3.5 트리거에 넣는다(30초 하한 예외). 다시 연결될 때 현재 바퀴를 버리고 새 바퀴를 만든다는 것도 큰 화면에 적는다. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/functional-spec.md > 상태 전환 > 축하 액자(FrameRound) 상태도 (also rules.md > BR1.4, BR7.1) | `paused`와 `loading`에서 `hidden`으로 가는 길이 없다(Festival이 멈춤 중이나 읽는 중에 끝나는 경우). 첫 읽기가 실패한 경우(지난 목록이 없어 BR1.4의 "지난 목록으로"를 쓸 수 없음)와 NOT_AUTHORIZED가 온 경우, 읽기 답의 mode가 festival이 아닐 때의 전환도 정의가 없다. | `paused`, `loading`에서 Festival 끝 → `hidden`을 더하고, 읽기 답 mode가 festival이 아니면 어느 상태에서든 `hidden`으로 간다고 적는다. 첫 읽기 실패는 `waiting`으로 보내 30초 뒤 다시 읽는다고 정한다. NOT_AUTHORIZED는 층을 접고 U1 입장 흐름에 맡긴다고 적는다. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/functional-spec.md > W3 5단계 (also rules.md > BR1.4, BR1.3, functional-spec.md > 바퀴 만들기 의사 코드) | W3 5단계는 30초가 안 지났으면 "기다린다"고 하고 BR1.4는 "지난 목록으로 바퀴를 만든다"고 한다. 짧은 목록(예: 3개, 24초)에서 빈 구간이 생기는지, 같은 목록을 다시 도는지 정해지지 않았다. 의사 코드에서 메시지가 남은 채 사진이 떨어지면 `photoRefill`을 새로 섞어 직전 사진이 바로 이어 나올 수 있다. | W3 5단계를 BR1.4 문구로 통일하고 짧은 목록의 동작(같은 목록을 이어서 돌림)을 한 줄 적는다. refill 첫 사진이 직전 사진과 같으면 건너뛴다는 한 줄을 더한다(사진이 한 장뿐이면 예외). | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/rules.md > BR1.6 (also frontend-components.md > FestivalRealtime) | 액자 갱신은 `messageHidden`만 구독한다. 계약이 발행하는 `messageUpdated`(고친 메시지)는 다루지 않아 고치기 전 글이 최대 한 바퀴(약 5분) 남을 수 있다. 하객 삭제(FR11.3)나 사진 내림은 실시간 알림이 없고, 하객 삭제 뒤 15분 유효한 주소가 남는다는 점은 적혀 있지 않다. | `messageUpdated`를 구독해 남은 차례의 본문을 바꾸는 한 줄을 BR1.6에 더한다. 하객 삭제와 사진 내림이 최대 한 바퀴(약 5분) 늦게 반영된다는 점을 Assumptions에 적고 두 사람이 받아들였는지 확인한다. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/functional-spec.md > W2 3단계 (also 상태 전환 > 큰 화면 상태도, rules.md > BR3.4) | W2는 "시작 취소였다면 before"라고 하지만 BR3.4는 `festivalEndedAt` 유무로 고른다. U3 BR2.1은 Festival 시작이 `festivalEndedAt`을 건드리지 않는다고 하므로, 끝낸 뒤 다시 시작했다가 1분 안에 취소하면 `festivalEndedAt`이 남아 thanks가 나오고 W2와 어긋난다. 상태도에도 memory 진입(어느 상태에서든 thanks)과 before에서 thanks로 가는 길이 빠져 있다. | W2의 "시작 취소였다면 before"를 BR3.4 기준(`festivalEndedAt` 유무)으로 고치고 그 예외를 한 줄 적는다. 상태도에 memory 진입을 더한다. | New |
| R-07 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/rules.md > BR6.1 (also traceability.json > AC6.4.1, AC6.1.4, AC7.1.2) | AC6.4.1은 "켜기·끄기·다시 켜기"를 요구하지만 BR6.1 점검 목록에 다시 켜기(끈 뒤 되돌리기, 이후 재시작)가 없다. AC6.1.4와 AC7.1.2의 접근 권한 테스트는 시작 API만 다루고, 끝내기·되돌리기·Memory 전환의 거절은 U3 API에 맡겨진다. 이 의존이 traceability에는 AC7.1.2에만 적혀 있고 AC6.1.4에는 없다. | BR6.1 점검 목록에 "끈 뒤 되돌리기, 다시 켜기"를 넣는다. traceability의 AC6.1.4 행에 끝내기와 되돌리기는 U3 BR1.9가 보장한다는 메모를 더하고, 모드 탭이 U3 API를 올바르게 부르는지 보는 테스트 한 줄을 더한다. | New |
| R-08 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/functional-spec.md > 공유 계약과 다른 폴더에 필요한 변경 2 (also rules.md > BR5.1, BR5.2, functional-spec.md > Assumptions & Open Questions) | (1) `registerChannelAuthorizer`는 역할만 알고 경로를 모른다. 변경 2는 U1 안에서 경로별로 나눈다고만 적어, shared/contracts/garden-realtime.ts를 고치는지 U1 내부에서 끝나는지 불분명하다. (2) 준비 상태가 `assets/asset-catalog.json`을 서버가 실행 중에 읽는지 배포 때 고정되는지 정해지지 않았다. 승인 직후 다시 배포해야 시작이 열리는지가 달라진다. (3) BR5.1 검사는 U6 시작 API에만 있어 U3 API로 직접 시작하면 운영에서 FR13.2를 우회한다. 가정으로 적혀 있으나 U3에 시작 전 확인 훅을 두는 대안은 검토되지 않았다. | (1) 변경 2에 계약 파일 수정 여부를 명시한다. (2) 준비 상태가 카탈로그를 읽는 시점을 한 줄 정한다(권장: 읽을 때마다). (3) 가정에 대안 한 줄과 두 사람 결정 필요 표시를 더한다. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| (none listed for this stage) | not run | 이 단계 정의에 검증 도구가 없어 실행하지 않았다. traceability.json의 AC 17개 행은 대상 BR이 모두 존재함을 직접 확인했다. |

### Summary

Major 2건(사진 주소 유효 시간 불변식, 큰 화면 실시간 구독 담당 공백)이 있지만 Critical은 없고 Major가 2건 이하라 READY다. Q1~Q8 결정은 설계에 반영돼  있고, 두 Major는 승인 전에 문서에 한 줄씩 보강하기를 권한다.

### Sources

- aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/functional-spec.md
- aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/rules.md
- aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/entities.md
- aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/frontend-components.md
- aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/traceability.json
- aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/functional-design-questions.md
- aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/rules.md
- aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md
- aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md
- aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md
- shared/contracts/garden-realtime.ts, shared/contracts/garden-state.ts, shared/contracts/guest-app-slots.ts, shared/contracts/photos-read.ts
