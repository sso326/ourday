## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-17T06:29:15Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/rules.md > BR4.6 (functional-spec.md > W4, U7 API 표) | 보관 기한 뒤에는 "/admin 아래와 /healthz"만 빼고 하객 쪽 주소를 모두 410으로 막는다고 적혀 있다. 그런데 `apps/web/server/main.ts`는 관리 화면과 하객 화면의 번들, 그리고 승인된 그림 파일을 모두 `/assets/*` 한 경로에서 내준다. 이 문장대로 만들면 기한이 지난 날부터 관리 화면의 자바스크립트와 스타일이 410이 되어 "기록 보관" 탭이 열리지 않는다. 모두 지우기를 눌러야 하는 바로 그때 화면이 깨진다. 작별 화면에 붙일 MEM-002 그림도 같은 경로라 함께 막힌다. | BR4.6에 면제 목록을 정확히 적는다. `/assets/*`는 막지 않거나 관리 화면 번들과 작별 화면 그림만 통과시킨다고 정한다. 막는 방식은 "하객 쪽 주소 목록"으로 할지 "관리·점검·정적 파일 외 전부"로 할지 하나로 정하고, 기한 뒤에도 관리 화면이 열리고 지워지는 흐름을 수용 테스트(AC7.3.2)에 넣는다. | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/entities.md > BulkDeletionStatus, functional-spec.md > W5(3~6), 공유 계약과 다른 폴더에 필요한 변경 표 | 설계는 U7 서버가 "C7 runGuestDeletion"을 부르고 failedStep, stepsSkipped, completedAt으로 phase를 만든다고 적었다. 하지만 공유 계약 `shared/contracts/guest-deletion.ts`의 C7 반환은 `{ deletionId, stepsDone }`뿐이다. stepsSkipped는 U3 내부 `GuestDeletionRunner`가, 기록 읽기는 U3의 `deletionRecords.listRecent`(기록 일부만 가져옴)가 갖고 있고 둘 다 계약 문서에 없다. "U3 관리 API 응답으로만 읽는다"는 문장은 서버 안에서 어떻게 읽는지 정하지 않는다. 지금 적힌 대로면 개발자가 건너뛴 단계 경고(BR4.4)와 running·failed·done 구분을 만들 방법을 추측해야 한다. 확인 창의 사진 수도 "U5가 C5에 등록한 하객별 수를 모두 더한다"고만 적혀 있어 하객 수만큼 호출하는지 정해져 있지 않다. | U7이 쓸 U3 접점을 이름으로 못 박는다. 예를 들어 `GuestDeletionRunner`와 `deletionRecords`를 U3 모듈이 내보내고 contract-summary에 더하거나, 서버 안에서 `/admin/api/deletions`를 부른다고 정한다. scope all 기록을 고르는 방법과 한 번에 가져오는 개수 한도, 사진·꽃·하객 수를 얻는 함수와 호출 횟수도 함께 적는다. `unit-of-work` 의존에서 U7→U3이 C2·C6·C7뿐이라면 이 접점도 의존으로 적는다. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/rules.md > BR4.6, BR4.8 | 기한이 지난 뒤에도 이미 열려 있는 정원 연결(WebSocket)은 서버가 닫지 않는다. 막는 것은 새 요청뿐이고, 연결은 관리자가 접근 막기(순서 10)를 돌릴 때까지 산다. 기한과 지우기 사이 최대 7일 동안 하객 이름과 움직임이 그 연결에 계속 나갈 수 있다. 또 기한이 지난 뒤 지울 때까지 개인 정보는 저장소에 그대로 남는데, 알려 주는 것은 관리자가 탭을 열 때와 점검표·캘린더뿐이다(Q4 B로 이미 정한 방식). | 기한이 되면 서버가 열린 연결을 닫는지(예: closesAt 타이머나 연결 때 확인), 아니면 의도한 허용인지 BR4.6에 한 줄로 정한다. 사람이 잊을 때의 안전장치(예: 관리 화면 첫 화면에 기한 뒤 배너)가 필요한지 두 사람이 게이트에서 판단한다. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/functional-spec.md > 공유 계약과 다른 폴더에 필요한 변경 | U7 하나가 `shared/contracts/guest-app-slots.ts`, U1·U4·U5의 이미 병합된 클라이언트 코드, `apps/web`, 카탈로그, contract-summary를 함께 고친다. team.md는 Unit마다 담당자 한 명, Unit 폴더 밖 변경은 다른 사람 확인을 정했다. 설계는 PR을 나눈다고만 적었고 순서와 담당은 없다. U4·U5 변경은 "내 꽃이 없으면 숨김", "올리기 부분 숨김"처럼 동작 변경이라 그 Unit의 기존 수용 테스트도 바뀐다. | 코드 생성 계획에서 변경을 계약 → U1·U4·U5 → U7 순서의 PR로 나누고 각 PR의 확인자를 적는다. U4·U5의 기존 테스트 중 바뀌는 것을 미리 짚어 둔다. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/functional-spec.md > 상태 전환(BulkDeletionStatus.phase), BR4.4 | 전체 지우기는 C7을 한 번의 요청 안에서 돌린다(사진 파일 삭제 포함). 파일이 많으면 요청이 오래 걸려 프록시 시간 제한에 걸릴 수 있다. 그러면 화면은 실패로 보이지만 서버는 계속 돌고, 서버가 중간에 내려가도 기록이 열린 채로 남는다. 설계의 running은 "상태는 매번 읽어서 만든다"인데 열린 기록과 실행 중인 요청을 구분하는 방법이 없다. | running을 "열린 기록이 있고 요청이 진행 중"으로 볼지, 열린 기록은 모두 failed(다시 실행 가능)로 볼지 정한다. 시간 제한을 넘는 경우 탭이 어떻게 보이는지 BR4.4에 한 줄 더한다. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/rules.md > BR3.1, BR3.3 | 만개 그림은 `showLargeSprite`의 막힌 칸(매화 몸통) 규칙으로 그린다고 가정하는데, GAR-009 한 장의 어느 칸(frame)이 "마지막 만개"인지와 크기(96 x 96) 값은 규칙에 적혀 있지 않다. 기존 그림 usage에 memory를 더하는 카탈로그 변경이 두 사람 승인에 묶여 있는데, 승인 전에는 평소 나무가 그려져 화면이 "바뀐 것"처럼 안 보일 수 있다. | frame 번호와 크기를 BR3.1에 적거나 U6 쪽 값을 그대로 쓴다고 쓴다. 카탈로그 승인이 R4 전에 끝나야 한다는 점을 코드 생성 계획의 첫 단계로 못 박는다. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| sensor-traceability (functional-design) | PASS: gaps, orphans, invalid entries 모두 0 | 스토리·AC와 규칙의 추적은 맞다. 위 Major 두 건은 추적표가 잡지 못하는 접점·경로 문제다. |

### Summary

U7은 새 표 없이 U3·U4·U5 위에 정원 층과 관리 탭을 얹는 구조라 큰 흐름과 상태 전환은 막힘이 없다. 다만 기한 뒤 410 차단 범위가 `/assets/*`를 빠뜨려 관리 화면과 작별 그림을 함께 막고, U3 삭제 상태를 읽는 서버 접점이 공유 계약에 없어서 이 두 가지는 승인 전에 고치는 편이 안전하다. Major가 두 건(기준 이하)이라 판정은 READY이고, 게이트에서 두 사람이 두 건을 반영할지 정하면 된다.
