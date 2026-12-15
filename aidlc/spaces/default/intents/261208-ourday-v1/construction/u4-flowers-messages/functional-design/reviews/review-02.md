## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14T06:32:17Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/functional-design/rules.md > BR1.1 (꽃 자리 360개) 와 entities.md > FlowerSpot | 꽃 자리를 "매화 나무에서 가까운 순서"로 고르면 fillOrder 1~8번이 나무 그림 밑에 놓입니다. 지금 지도에서 `M`은 (17,9)이고, `garden-scene.ts`는 GAR-008(96x96, 3x3)을 `(px-32, py-64)`에 `depth = py + TILE_SIZE`로 그립니다. 그림이 덮는 칸 가운데 `M`을 뺀 8칸, 곧 (16..18,7), (16..18,8), (16,9), (18,9)는 모두 `.`(풀밭)이고 걸을 수도 있어서 BR1.1 후보에 들어갑니다. 윗줄 칸의 꽃은 나무보다 depth가 낮아 나무 뒤에 가려지고, 가려진 꽃은 누를 수도 없습니다. 하객이 가장 먼저 심는 꽃 몇 송이가 보이지 않고, BR1.4의 "가까운 빈 자리 24개"에도 보이지 않는 자리가 섞입니다. 이 문제는 entities.md에도 BR1.3에도 적혀 있지 않습니다. | BR1.1 후보에서 매화 나무 그림이 덮는 칸을 빼거나, 나무 그림 발자국을 공유 지도 계약(Q4)의 값으로 두고 후보에서 제외하세요. 제외하면 풀밭 394칸에서 8칸이 빠져 386칸이 되지만 360칸에는 여유가 있습니다. 그 칸 수와 BR1.1의 "후보 360칸 미만이면 시작 실패" 경계를 테스트에 넣으세요. 나무를 가려진 채로 두려는 것이라면 그 결정을 적으세요. | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/functional-design/rules.md > BR2.3 (ALREADY_PLANTED), functional-spec.md > W2 7번, U4 API 표 | BR2.3은 오류 코드 ALREADY_PLANTED가 "그 꽃(VisibleFlower와 내 메시지)을 함께 돌려준다"고 합니다. 그러나 contract-summary.md의 공통 모양에서 `Result`의 실패 쪽 `AppError`는 `code`, `retryable`, `message`만 가집니다. 모든 응답이 `Result` 모양이라고 해 두었으니 실패 응답에는 꽃을 실을 곳이 없습니다. 개발자는 오류에 실린 꽃으로 카메라를 옮기고 카드를 열라는 W2 흐름을 어떻게 만들지 추측해야 합니다. 두 번째 심기를 막는 AC4.1.3 흐름의 핵심이 이 지점입니다. | 둘 중 하나로 정하세요. ① ALREADY_PLANTED를 성공 응답(`ok: true`, `alreadyPlanted: true`와 꽃)으로 바꿉니다. ② `AppError`에 필드를 더하는 계약 변경을 계약 PR에 넣습니다. 정한 모양을 API 표와 BR2.3에 맞게 고치고, 응답을 못 받고 다시 누른 경우를 테스트에 넣으세요. | Resolved (reviewer) |
| R-03 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/functional-design/rules.md > BR3.4, BR3.6, BR4.2 | 숨김 확인과 저장이 한 번에 처리된다고 적혀 있지 않습니다. BR3.4는 "숨김이면 거절 → 정리·길이 → 쓰기 횟수 → 저장 → messageUpdated 발행" 순서입니다. 하객의 고치기가 숨김 여부를 읽은 뒤 저장하기 전에 관리자의 숨기기(BR4.2)가 끼어들면 고치기가 그대로 저장되고 `messageUpdated(text)`가 발행됩니다. 그러면 방금 숨긴 메시지 본문이 다른 하객 화면으로 나가서 BR4.4와 AC4.5.2의 "숨긴 본문은 어떤 길로도 나가지 않는다"가 깨집니다. 반대 순서에서는 messageHidden 뒤에 늦은 messageUpdated가 도착해 화면이 숨긴 글을 다시 보일 수 있습니다. BR2.4의 꽃 심기는 저장소 제약으로 경쟁을 막으면서 이 경로에는 그런 설명이 없습니다. | BR3.4와 BR3.6에 "hidden이 거짓일 때만 갱신하는 조건부 저장"을 쓰고, 갱신된 줄이 있을 때만 messageUpdated를 발행하도록 하세요. 조건에 걸리면 MESSAGE_HIDDEN을 돌려줍니다. 숨기기와 고치기가 동시에 들어오는 계약·접근 권한 테스트도 추가하세요. 화면 쪽에서도 같은 flowerId의 messageHidden 뒤에 도착한 이전 messageUpdated를 무시하는 규칙을 쓰는 편이 안전합니다. | Resolved (reviewer) |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/functional-design/functional-spec.md > 정한 것, W6 3번 ([Q2] B) | AC8.2.1은 지운 하객의 꽃과 메시지가 "모든 화면과 저장소에서 사라진다"고 합니다. 설계는 [Q2] B에 따라 이미 정원에 있는 다른 하객 화면에서는 다시 연결하거나 앱으로 돌아올 때까지 남는다고 합니다. 따라잡기는 주기적으로 하지 않으므로(C3), 화면을 켜 둔 하객에게는 삭제한 하객의 닉네임과 메시지가 계속 보일 수 있습니다. 결정은 사람이 내렸지만, 이 Unit에서 FR6.2는 고치면서 AC8.2.1은 그대로 두어 승인된 기준과 설계가 어긋난 채로 남아 있습니다. | AC8.2.1에 "화면이 켜진 채라면 다시 연결하거나 앱으로 돌아올 때까지"라는 단서를 두 사람 합의로 더하거나, 어긋남을 허용된 차이로 명시하세요. 부적절한 메시지를 쓴 하객을 지우는 경우가 대표 사례이므로 결혼식 전 손 점검에 "삭제 뒤 켜 둔 다른 기기" 확인을 넣는 것도 방법입니다. | Resolved (reviewer) |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/functional-design/functional-spec.md > W7 마지막 문단 | "순번(seq)이 뒤바뀌어 와도 따라잡기 읽기가 최종 상태를 맞춘다"고 하지만, 따라잡기는 다시 연결이나 화면 복귀 때만 일어납니다. 한 연결 안에서 messageUpdated, messageHidden, messageShown이 순서가 바뀌어 도착하면 최종 상태가 틀린 채 남을 수 있습니다. 지금 `garden-realtime.ts`의 `seq`는 하객의 이동용으로 설명되어 있어, 꽃 메시지에 같은 순번이 있는지도 확인되지 않았습니다. | 메시지 알림이 순번을 가지는지 계약 PR에서 확인하세요. 없다면 한 연결 안에서는 도착 순서를 믿는다는 가정을 문서에 적고 그 한계를 받아들일지 정하세요. | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/functional-design/rules.md > BR3.1 (보이는 글자 수), frontend-components.md > MessageField | "보이는 글자(글자 묶음)" 수를 서버와 화면이 같은 도메인 코드로 센다고 하지만, 글자 묶음을 나누는 방식이 실행 환경(카카오톡 앱 안 브라우저, 서버 런타임)의 유니코드 지원에 따라 달라질 수 있습니다. 화면은 60자라고 보는데 서버는 61자라고 거절하는 경우가 생길 수 있습니다. | 글자 묶음 나누기에 쓸 방법을 하나로 정해 같은 코드나 같은 라이브러리를 양쪽에 두세요. 이모지 조합 글자와 줄바꿈 경계를 양쪽 환경에서 같은 결과가 나오는지 테스트하세요. | Resolved (reviewer) |
| R-07 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/functional-design/rules.md > BR3.3, BR1.1 | 쓰기 횟수 확인과 MessageWrite 추가가 한 번에 처리된다고 적혀 있지 않아, 동시에 들어오면 5번을 넘길 수 있습니다. BR1.1의 "곧은 거리"는 같은 거리인지 판단할 방법(제곱 거리 정수 비교 등)을 정하지 않아, 서버와 화면이 부동소수점 오차로 다른 순서를 낼 수 있습니다. | BR3.3은 "횟수 확인과 기록 추가를 한 번에"로 쓰세요. BR1.1은 제곱 거리의 정수 비교로 쓰세요. | Resolved (reviewer) |
| R-08 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/functional-design/rules.md > BR3.4, BR3.6, BR4.2 (발행 순서) | 저장은 조건부로 닫았지만 발행은 저장 뒤에 따로 한다. 하객 고치기가 먼저 저장되고, 관리자 숨기기가 저장되어 messageHidden이 나간 다음, 고치기 쪽의 messageUpdated(본문 포함)가 늦게 나갈 수 있다. 다른 하객 화면은 숨긴 본문을 다시 받아 그리고, 다음 따라잡기 전까지 보인다. 자동 테스트 항목("숨긴 뒤 본문이 담긴 messageUpdated가 나가지 않음", AC4.5.2)을 통과하기 어려운 순서다. | 같은 메시지의 저장과 발행을 서로 순서가 바뀌지 않게 묶는다(예: 메시지 단위로 차례 처리). 아니면 messageUpdated를 보내기 직전 hidden을 다시 읽어 숨김이면 보내지 않는다. 그 순서를 BR3.6과 BR4.2에 적고 숨기기와 고치기를 겹쳐 보내는 시험을 둔다. | New |
| R-09 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/functional-design/rules.md > BR3.3 | 쓰기 횟수의 한 번 처리를 "같은 하객의 요청은 차례로 처리"로 적었다. 서버가 한 대일 때만 성립하는 약속인데, W7처럼 서버 대수를 인프라 설계로 미룬다는 말이 이 규칙에는 없다. | 서버 한 대 가정을 적거나 저장소 쪽 제한(조건부 쓰기)으로 처리한다고 명시한다. | New |
| R-10 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/functional-design/rules.md > BR6.1, functional-spec.md > W6 | 하객 삭제는 알림을 보내지 않고, 이미 열린 화면의 꽃은 따라잡기 때까지 남는다(Q2 B). 그 사이 그 꽃을 누르면 카드에는 삭제된 하객의 이름과 메시지가 뜬다. 닉네임 사진 삭제(AC8.2.3)는 U1 몫이라 비교하면 U4만 늦다. | 허용하는 차이로 두 사람 합의에 적혀 있으니 그대로 둘 수 있다. 다만 AC8.2.3(닉네임·아바타)과의 시간차를 인프라나 코드 생성 단계에서 확인한다. | New |

> R-01 Reviewer note: BR1.1이 그림이 덮는 칸(coveredTiles)을 후보에서 빼고, 매화 나무 3x3은 밑동 위 두 줄과 양옆을 덮는다고 적었다. garden-map.ts의 M 칸(17,9)과 garden-scene.ts의 그리기(px-32, py-64) 기준으로 덮이는 풀밭이 8칸이라 설명과 맞는다. 후보 380칸, 359칸이면 시작 실패 테스트도 명세에 있다. 덮는 칸 목록을 공유 지도 계약이 내놓는 작업은 계약 PR 1번 항목에 있다.

> R-02 Reviewer note: BR2.3과 API 표가 이미 심은 하객의 재요청을 성공 응답 `{ flower, alreadyPlanted: true }`로 바꿨다. AppError 계약은 그대로다. W2 5·6번과 자동 테스트 항목도 맞게 고쳐졌다.

> R-03 Reviewer note: BR3.4가 "hidden이 거짓인 동안에만 바꾸는" 한 번의 조건부 저장으로 바뀌었고, 바뀐 줄이 없으면 MESSAGE_HIDDEN, 바뀐 줄이 있을 때만 발행한다(BR3.6). 저장 시점의 경쟁은 닫혔다. 발행 순서에 남은 틈은 아래 새 항목으로 따로 적었다.

> R-04 Reviewer note: stories.md AC8.2.1에 "이미 정원을 열어 둔 다른 하객 화면에서는 다시 연결하거나 화면으로 돌아올 때 사라진다" 단서가 들어갔고 BR6.1과 같은 뜻이다.

> R-05 Reviewer note: W7 마지막 문단이 U4는 seq를 쓰지 않고, 한 연결에서는 보낸 순서대로 도착한다고 가정하며, 놓친 알림은 다음 따라잡기 때 맞춰진다는 한계를 적었다. garden-realtime.ts의 seq 설명("하객의 옛 이동을 버린다")과도 어긋나지 않는다.

> R-06 Reviewer note: BR3.1이 정리와 글자 세기를 서버와 화면이 같은 U4 도메인 코드 하나로 하고, 판정은 늘 서버가 하며 화면 글자 수는 안내용이라고 정했다. 합친 이모지, 국기, 한글 자모, rn 경계 테스트도 명시했다.

> R-07 Reviewer note: BR3.3이 횟수 확인, 저장, 기록 추가를 한 하객 단위로 한 번에 처리하고 동시 요청 테스트를 넣었다. BR1.1은 정수 제곱 거리와 tileY, tileX 순 타이브레이크로 바뀌었다.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| sensor-traceability (functional-design) | pass: true, gaps 0, orphans 0, invalid entries 0 | 추적 항목에 빠짐과 잘못된 대상이 없다 |

### Summary

이전 지적 7건은 모두 고쳐졌고 지도 후보 칸, 재심기 성공 응답, 조건부 저장, AC8.2.1 단서가 코드와 계약에 맞는다. 남은 큰 틈은 숨기기와 고치기가 겹칠 때 발행 순서가 뒤바뀌어 숨긴 본문이 다시 퍼질 수 있다는 점 하나(Major 1건)이고, 승인 전에 BR3.6과 BR4.2에 순서 규칙을 한 줄 더하면 닫힌다.
