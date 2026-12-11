## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-11T08:31:49Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/rules.md > BR4.2, BR4.4 (등록되지 않은 단계는 건너뛰고 stepsDone에 넣지 않는다) 및 entities.md > DeletionRecord.completedAt | 등록되지 않은 삭제 단계를 조용히 건너뛰고도 completedAt을 넣어 "지웠어요"로 끝낸다. 꽃·메시지(40)나 사진(50) 단계를 서버 조립에서 빠뜨리거나, 단계가 없는 옛 버전으로 되돌린 상태에서 지우면 신원(90)은 지워지고 꽃·사진은 남는다. 그 뒤에는 하객이 없어 NOT_FOUND(BR4.3)라서 다시 돌릴 방법도 없다. AC8.2.1(꽃·메시지·사진이 저장소에서 사라진다)과 7일 약속(NFR7)을 지켰는지 기록으로 확인할 수 없다. | 건너뛴 단계 id를 DeletionRecord에 남기고(하객을 알아볼 내용은 아니므로 BR4.6과 충돌하지 않는다), A5 지운 기록 목록과 확인 창에 "건너뛴 단계 있음"을 보인다. 또는 운영 배포에서는 DELETION_STEP_ORDER의 네 단계가 모두 등록돼야 서버가 뜨게 하고, 건너뛰기는 아직 Unit이 없는 R1 이전 환경에서만 허용한다고 BR4.2에 적는다. 어느 쪽인지 두 사람이 정한다. | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/functional-spec.md > 공유 계약에 필요한 변경 / 관리 API 표 / BR2.3, BR3.4, BR4.1 | 공유 계약에 필요한 변경 목록이 실제로 필요한 변경보다 적다. (1) 되돌리기는 C2 `GardenStateWriter`에 함수가 없고, BR2.3이 계약에 적힌 `changeMode`의 UNDO_WINDOW_CLOSED를 쓰지 않는다고 했다. 되돌리기를 U3 안의 별도 동작으로 두면 계약 C2의 오류 목록과 어긋난다. (2) `updateWeddingInfo`의 NOT_SUPPORTED와 `runGuestDeletion`의 INVALID_INPUT(BR4.1, BR4.5)은 `guest-deletion.ts`, `garden-state.ts`의 오류 목록에 없다. 이 둘은 rules.md의 Unresolved에만 있고 functional-spec의 변경 목록 네 가지에는 빠졌다. U3 코드를 쓰기 전에 두 사람이 공유 폴더에서 맞춰야 하는데 목록이 불완전하다. | 변경 목록에 되돌리기 함수(또는 changeMode로 되돌리는 방식), NOT_SUPPORTED, INVALID_INPUT을 더해 함께 승인받는다. 되돌리기를 C2 밖에 둘 거면 U6이 그 HTTP API를 부른다는 점과 C2의 UNDO_WINDOW_CLOSED 처리를 계약에 한 줄로 적는다. 승인 전에 Unresolved를 결정으로 바꾸거나, 결정 전에는 코드 생성을 시작하지 않는다고 명시한다. | Unresolved |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/rules.md > BR2.5 | 알림이 실패하면 "다시 연결할 때 읽어 맞춘다"로 끝낸다. 연결은 살아 있는데 그 한 번의 전송만 실패한 화면은 다시 연결하지 않아 AC6.1.2(10초 안에 바뀜)를 못 지키고, 그 화면은 다음 모드 변경까지 어긋난 채 남는다. 결혼식 당일 Festival 시작이 일부 휴대폰에 안 닿는 경우다. 서버 메시지 보내는 함수도 아직 C3에 없다. | 전송 실패한 연결은 닫아서 재연결하게 하거나, 하객 화면이 일정 간격으로 C2를 다시 읽게 하는 안을 U1과 합의해 적는다. 어느 쪽도 아니면 위험을 받아들인다고 기록한다. | Unresolved |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/rules.md > BR1.2, BR1.3 및 entities.md > AdminLoginThrottle | 아이디 단위 잠금이라 아이디를 아는 누구든 15분마다 실패를 넣어 두 관리자를 계속 잠글 수 있다. 세션 60일이 이미 열려 있으면 영향이 작지만, 세션이 끝났거나 새 기기에서는 결혼식 당일 Festival 시작이 막힌다. 또 세션은 쓸 때 늘리지 않는 60일이라 2026-12-29 이전에 로그인하면 결혼식 전에 끝난다. 없는 아이디마다 AdminLoginThrottle 행이 생기는데 입력 길이 상한도 적혀 있지 않아 행이 한없이 쌓일 수 있다. | 결혼식 전 점검표에 "당일 아침 이전에 한 번 새로 로그인해 둔다"를 넣는다. 입력 아이디 길이 상한(예: 64자)을 BR1.1에 적고 없는 아이디 기록의 총 개수 상한이나 짧은 보관을 둔다. 잠금 서비스거부는 받아들일 위험으로 기록한다. | Unresolved |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/rules.md > BR2.3, BR2.2 | Festival을 시작하고 1분 안에 끝내기를 누르면 되돌리기가 아니라 끝내기로 처리해 festivalEndedAt이 생긴다. 잘못 눌러 시작과 끝내기를 이어 누르기만 해도 Memory Garden 전환 조건(festivalEndedAt 있음)이 열린다. Memory 전환은 되돌릴 수 없는데 이 조건은 Festival을 제대로 치렀는지를 말해 주지 않는다. BR2.2도 memory로 바꿀 때 undoSnapshot을 함께 비운다는 말이 없다(undoableUntil만 비움). | Festival이 실제로 열려 있던 시간(예: 1분 이상)을 festivalEndedAt 조건에 더하거나, 되돌리기로 풀린 시작·끝내기는 festivalEndedAt을 남기지 않는다고 정한다. BR2.2에 undoSnapshot도 비운다고 적는다. | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/rules.md > BR2.7 | 서버가 GardenSettings를 메모리에 읽어 두고 "서버가 한 대라서 맞다"고 했다. 미리보기는 auto_stop이라 깨어나고 잠드는 일이 잦고, 운영도 배포 중 새 머신이 뜨는 짧은 시간에는 두 머신이 같은 설정을 보게 될 수 있다. 그 사이 한쪽이 바꾼 모드를 다른 쪽이 모른다. 시작할 때 저장소에 닿지 못하면 서버를 띄우지 않으므로, 잠든 Neon이 안 깨면 결혼식 당일 재시작이 반복될 수도 있다. | 머신이 하나뿐이라는 가정이 깨지는 경우(배포 겹침, 확장)를 BR2.7에 적고, 바꿀 때 저장소 값을 기준으로 판단하고 캐시는 읽기에만 쓴다고 정하면 안전하다. 시작 시 재시도 횟수는 U1 인프라 설계의 한 번 다시 시도와 맞춘다. | Unresolved |
| R-07 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/rules.md > BR1.2 잠금 기록 1,000줄 상한 및 BR1.1 동시 비교 2개 | 1,000줄을 넘기면 잠긴 줄도 구분하지 않고 lastFailedAt이 가장 오래된 것부터 지운다. 없는 아이디 1,000개를 보내면 실제 관리자 아이디의 잠금이 풀린다. 또 느린 비교 두 칸을 계속 채우면 관리자가 LOGIN_BUSY만 받는다. LOGIN_BUSY는 실패로 세지 않으니 공격이 막히지도 않는다. 비밀번호가 12자 이상이라 실제 위험은 작다. 다만 이번에 넣은 상한이 잠금을 우회하는 길이 됐다. | 지울 때 잠기지 않은 줄을 먼저 지우고 잠긴 줄은 맨 나중에 지운다고 적는다. 비교 두 칸이 막히면 로그인이 안 될 수 있다는 점은 받아들일 위험으로 기록한다. 세션이 60일이라 이미 로그인한 관리자는 영향이 없다. | New |
| R-08 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/rules.md > BR4.2, BR4.4 및 entities.md > DeletionRecord.completedAt, frontend-components.md > DeleteGuestDialog 성공 문구 | 건너뛴 단계가 있어도 completedAt을 넣고 끝낸다. 그 뒤에는 하객이 없어 NOT_FOUND(BR4.3)라서, 나중에 그 단계가 등록돼도 지울 방법이 없다. 성공 문구도 "아직 저장하는 곳이 없어 건너뛰었어요"로 고정돼 있다. 운영에서 조립이 빠져서 건너뛴 경우에는 데이터가 실제로 남아 있는데 문구가 거짓이 된다. R1 초기에는 U4·U5가 없어 데이터가 없으니 이 문구가 맞다. | 문구를 "이 종류는 지우지 못했어요. 두 사람이 확인해 주세요"처럼 데이터가 없다고 단정하지 않게 바꾼다. 또는 U4·U5가 배포된 뒤에는 건너뛴 단계가 하나라도 있으면 서버가 뜨지 않게 하는 시점을 정한다. | New |
| R-09 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/functional-spec.md > 공유 계약에 필요한 변경 및 U3 관리 API 표 | 관리 API 표는 지우기 응답에 stepsSkipped를 더한다고 하지만 C7 `RunGuestDeletion`의 결과 모양에는 이 필드가 없다. 응답이 U3 안에서만 쓰이는지, 계약을 넓히는지 정해져 있지 않다. U7이 scope all을 부르면 건너뛴 단계를 받지 못한다. | 결과 모양에 `stepsSkipped`를 더하는 변경을 계약 변경 목록에 넣거나, U3 관리 API 응답에서만 DeletionRecord를 읽어 채운다고 적는다. | New |

> R-01 Reviewer note: BR4.2가 등록되지 않은 단계 id를 stepsSkipped에 남기고, entities.md DeletionRecord에 필드가 생겼다. 지우기 응답, 지운 기록 목록(DeletionHistory 칩), 성공 문구가 건너뛴 단계를 보인다. 테스트 목록에도 들어 있다. 남은 보완점은 아래 새 항목에 적었다.

> R-02 Reviewer note: 작업 폴더의 `shared/contracts/garden-state.ts`에는 이미 `undoModeChange`와 NOT_SUPPORTED가 있고 `guest-deletion.ts`에는 `requestedOn: string \| null`이 있다. 그런데 functional-spec.md "공유 계약에 필요한 변경"은 여전히 네 가지뿐이다. 되돌리기 함수, NOT_SUPPORTED, INVALID_INPUT이 빠졌다. 이번에 더한 stepsSkipped도 C7 결과 모양(`{ deletionId, stepsDone }`)에 없다. rules.md는 이 오류 코드를 Unresolved로만 적어 두었다. 승인 문서와 실제 계약 변경이 어긋난다.

> R-03 Reviewer note: BR2.5는 바뀐 것이 없다. 전송이 한 번 실패하면 연결이 살아 있는 화면은 다시 읽지 않는다.

> R-04 Reviewer note: 아이디 64자 상한과 1,000줄 상한은 들어갔다. 하지만 세션 60일이 결혼식 전에 끝나는 문제를 막는 점검표 항목과, 잠금 서비스거부를 받아들일 위험으로 적는 일은 아직 없다. 상한 방식에서 생기는 새 허점은 아래에 적었다.

> R-05 Reviewer note: BR2.3이 시작 1분 안의 끝내기를 시작 취소로 처리하고 festivalEndedAt을 만들지 않는다. BR2.2는 undoSnapshot도 비운다. 상태 표와 테스트 목록(59초·61초, 시작 취소 뒤 Memory 거절)도 맞춰져 있다.

> R-06 Reviewer note: BR2.7에 "서버가 한 대라서 맞다"가 그대로 있다. 배포 중 두 머신이 겹칠 때의 기준이 없다.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 검증 도구(스테이지 정의에 없음) | 실행 안 함 | 정의에 나열된 도구가 없다. rules.md, entities.md, functional-spec.md, frontend-components.md를 대조하고 `shared/contracts/guest-deletion.ts`, `garden-state.ts`를 확인했다. |

### Summary

세 가지 게이트 변경은 서로 모순 없이 네 문서에 반영됐다. 건너뛴 단계 기록(R-01)과 시작 취소(R-05)는 해결됐다. 남은 Major는 R-02 하나다. 계약 변경 목록이 이미 바뀐 공유 계약과 새 stepsSkipped 필드를 따라가지 못해, 승인 전에 목록을 고쳐야 한다. 나머지는 Minor라서 READY로 본다.
