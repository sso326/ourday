## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-11T00:00:00Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/rules.md > BR4.2, BR4.4 (등록되지 않은 단계는 건너뛰고 stepsDone에 넣지 않는다) 및 entities.md > DeletionRecord.completedAt | 등록되지 않은 삭제 단계를 조용히 건너뛰고도 completedAt을 넣어 "지웠어요"로 끝낸다. 꽃·메시지(40)나 사진(50) 단계를 서버 조립에서 빠뜨리거나, 단계가 없는 옛 버전으로 되돌린 상태에서 지우면 신원(90)은 지워지고 꽃·사진은 남는다. 그 뒤에는 하객이 없어 NOT_FOUND(BR4.3)라서 다시 돌릴 방법도 없다. AC8.2.1(꽃·메시지·사진이 저장소에서 사라진다)과 7일 약속(NFR7)을 지켰는지 기록으로 확인할 수 없다. | 건너뛴 단계 id를 DeletionRecord에 남기고(하객을 알아볼 내용은 아니므로 BR4.6과 충돌하지 않는다), A5 지운 기록 목록과 확인 창에 "건너뛴 단계 있음"을 보인다. 또는 운영 배포에서는 DELETION_STEP_ORDER의 네 단계가 모두 등록돼야 서버가 뜨게 하고, 건너뛰기는 아직 Unit이 없는 R1 이전 환경에서만 허용한다고 BR4.2에 적는다. 어느 쪽인지 두 사람이 정한다. | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/functional-spec.md > 공유 계약에 필요한 변경 / 관리 API 표 / BR2.3, BR3.4, BR4.1 | 공유 계약에 필요한 변경 목록이 실제로 필요한 변경보다 적다. (1) 되돌리기는 C2 `GardenStateWriter`에 함수가 없고, BR2.3이 계약에 적힌 `changeMode`의 UNDO_WINDOW_CLOSED를 쓰지 않는다고 했다. 되돌리기를 U3 안의 별도 동작으로 두면 계약 C2의 오류 목록과 어긋난다. (2) `updateWeddingInfo`의 NOT_SUPPORTED와 `runGuestDeletion`의 INVALID_INPUT(BR4.1, BR4.5)은 `guest-deletion.ts`, `garden-state.ts`의 오류 목록에 없다. 이 둘은 rules.md의 Unresolved에만 있고 functional-spec의 변경 목록 네 가지에는 빠졌다. U3 코드를 쓰기 전에 두 사람이 공유 폴더에서 맞춰야 하는데 목록이 불완전하다. | 변경 목록에 되돌리기 함수(또는 changeMode로 되돌리는 방식), NOT_SUPPORTED, INVALID_INPUT을 더해 함께 승인받는다. 되돌리기를 C2 밖에 둘 거면 U6이 그 HTTP API를 부른다는 점과 C2의 UNDO_WINDOW_CLOSED 처리를 계약에 한 줄로 적는다. 승인 전에 Unresolved를 결정으로 바꾸거나, 결정 전에는 코드 생성을 시작하지 않는다고 명시한다. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/rules.md > BR2.5 | 알림이 실패하면 "다시 연결할 때 읽어 맞춘다"로 끝낸다. 연결은 살아 있는데 그 한 번의 전송만 실패한 화면은 다시 연결하지 않아 AC6.1.2(10초 안에 바뀜)를 못 지키고, 그 화면은 다음 모드 변경까지 어긋난 채 남는다. 결혼식 당일 Festival 시작이 일부 휴대폰에 안 닿는 경우다. 서버 메시지 보내는 함수도 아직 C3에 없다. | 전송 실패한 연결은 닫아서 재연결하게 하거나, 하객 화면이 일정 간격으로 C2를 다시 읽게 하는 안을 U1과 합의해 적는다. 어느 쪽도 아니면 위험을 받아들인다고 기록한다. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/rules.md > BR1.2, BR1.3 및 entities.md > AdminLoginThrottle | 아이디 단위 잠금이라 아이디를 아는 누구든 15분마다 실패를 넣어 두 관리자를 계속 잠글 수 있다. 세션 60일이 이미 열려 있으면 영향이 작지만, 세션이 끝났거나 새 기기에서는 결혼식 당일 Festival 시작이 막힌다. 또 세션은 쓸 때 늘리지 않는 60일이라 2026-12-29 이전에 로그인하면 결혼식 전에 끝난다. 없는 아이디마다 AdminLoginThrottle 행이 생기는데 입력 길이 상한도 적혀 있지 않아 행이 한없이 쌓일 수 있다. | 결혼식 전 점검표에 "당일 아침 이전에 한 번 새로 로그인해 둔다"를 넣는다. 입력 아이디 길이 상한(예: 64자)을 BR1.1에 적고 없는 아이디 기록의 총 개수 상한이나 짧은 보관을 둔다. 잠금 서비스거부는 받아들일 위험으로 기록한다. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/rules.md > BR2.3, BR2.2 | Festival을 시작하고 1분 안에 끝내기를 누르면 되돌리기가 아니라 끝내기로 처리해 festivalEndedAt이 생긴다. 잘못 눌러 시작과 끝내기를 이어 누르기만 해도 Memory Garden 전환 조건(festivalEndedAt 있음)이 열린다. Memory 전환은 되돌릴 수 없는데 이 조건은 Festival을 제대로 치렀는지를 말해 주지 않는다. BR2.2도 memory로 바꿀 때 undoSnapshot을 함께 비운다는 말이 없다(undoableUntil만 비움). | Festival이 실제로 열려 있던 시간(예: 1분 이상)을 festivalEndedAt 조건에 더하거나, 되돌리기로 풀린 시작·끝내기는 festivalEndedAt을 남기지 않는다고 정한다. BR2.2에 undoSnapshot도 비운다고 적는다. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/rules.md > BR2.7 | 서버가 GardenSettings를 메모리에 읽어 두고 "서버가 한 대라서 맞다"고 했다. 미리보기는 auto_stop이라 깨어나고 잠드는 일이 잦고, 운영도 배포 중 새 머신이 뜨는 짧은 시간에는 두 머신이 같은 설정을 보게 될 수 있다. 그 사이 한쪽이 바꾼 모드를 다른 쪽이 모른다. 시작할 때 저장소에 닿지 못하면 서버를 띄우지 않으므로, 잠든 Neon이 안 깨면 결혼식 당일 재시작이 반복될 수도 있다. | 머신이 하나뿐이라는 가정이 깨지는 경우(배포 겹침, 확장)를 BR2.7에 적고, 바꿀 때 저장소 값을 기준으로 판단하고 캐시는 읽기에만 쓴다고 정하면 안전하다. 시작 시 재시도 횟수는 U1 인프라 설계의 한 번 다시 시도와 맞춘다. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| traceability.json 구조 검사 (python json + 정규식) | PASS: 유효한 JSON, upstream_ids 14개와 coverage 14개가 일치하고 모두 OK이며 target의 BR ID가 모두 rules.md에 있다(rules.md의 BR ID 36개) | AC 매핑은 막힘 없이 이어진다 |
| entities.md, rules.md의 yaml 파싱 | 실행하지 못함: 환경에 python yaml 모듈이 없다 | 사람이 읽으며 확인했고 구조 오류는 보이지 않았다. 도구 검사는 못 했다 |
| 계약 대조(shared/contracts/*.ts) | gardenStateChanged 페이로드(modeChangedAt 필수)와 BR2.7 기본값, C7 단계 order 값(10/40/50/90)은 맞다. requestedOn의 null 허용, C2 되돌리기, NOT_SUPPORTED, INVALID_INPUT은 계약에 없다 | 위 두 번째 Major와 연결된다 |

### Summary

U3 기능 설계는 로그인·관리자 확인·모드·삭제 규칙이 스토리 수용 기준(AC6.1.x, AC7.1.x, AC8.1.x, AC8.2.x)에 빠짐없이 이어져 있고 구현 방향이 분명하다. 승인 전에 두 가지를 정해야 한다. 하나는 등록되지 않은 삭제 단계를 건너뛴 채 "지웠다"고 끝내는 문제이고, 다른 하나는 공유 계약 변경 목록의 빠진 항목(되돌리기, NOT_SUPPORTED, INVALID_INPUT)이다.
