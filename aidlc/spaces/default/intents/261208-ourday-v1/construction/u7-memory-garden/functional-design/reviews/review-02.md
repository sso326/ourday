## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-21T06:53:51Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/rules.md > BR4.6 (functional-spec.md > W4 3번, U7 API 표 마지막 행) | 2026-12-17 검토 R-01(기한 뒤 `/assets/*`가 410이 되어 관리 화면 번들과 작별 그림이 막힘)은 인프라 설계(`infrastructure-specification.md`)와 코드 계획(`retention-paths.ts`: `/admin/*`, `/assets/*`, `/healthz`는 통과)에서는 고쳐졌다. 하지만 이 기능 설계 문서의 BR4.6은 여전히 "관리 주소(/admin 아래)와 /healthz는 막지 않는다"까지만 적혀 있다. 규칙 원본(rules.md)대로 읽고 만들면 기한이 지난 날부터 기록 보관 탭이 열리지 않는다. 규칙 원본과 뒤 단계 문서가 서로 어긋나 있고, project.md Corrections가 정한 "뒤 단계에서 바뀐 규칙은 기능 설계에 되돌려 적는다"가 아직 지켜지지 않았다(코드 계획 마지막 단계에 "문서 맞춤"이 미완료로 남아 있음). | BR4.6과 functional-spec.md W4·API 표에 통과 목록을 `/admin`과 `/admin/*`, `/assets/*`(빌드 결과물과 승인된 그림), `/healthz`로 맞춰 적는다. 막는 방식이 "하객 경로 목록"인지 "통과 목록 외 전부"인지도 한 가지로 정해 적는다. AC7.3.1 수용 테스트에 "기한 뒤에도 관리 화면이 열리고 모두 지우기가 된다"를 넣는다. | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/entities.md > BulkDeletionStatus, 요약 아래 "U3 관리 API 응답으로만 읽는다" 문장 (functional-spec.md > W5 3~6, 상태 전환 BulkDeletionStatus.phase, BR4.4) | 2026-12-17 검토 R-02·R-05(U3 삭제 상태를 읽는 접점이 계약에 없음, running과 열린 기록을 구분하는 방법이 없음)는 실제 계약 코드 `shared/contracts/guest-deletion.ts`에 `GuestDeletionStatusReader.latestAllDeletion()`과 `GuestDeletionRunView`(deletionId, completedAt, stepsDone, stepsSkipped, failedStep, overSevenDays)가 추가되어 계약 쪽은 풀렸다. 그러나 기능 설계 문서는 아직 옛 서술 그대로다. entities.md는 "U3 관리 API 응답으로만 읽는다"고 하고, spec W5와 BR4.4는 C7 반환값만으로 failedStep, stepsSkipped를 읽는 것처럼 적혀 있으며(C7 반환은 `{deletionId, stepsDone}`뿐), phase `running`을 무엇으로 정하는지 적혀 있지 않다(코드 계획은 서버 메모리 작업 표시와 "열린 기록이 있는데 작업이 없으면 failed"로 정했지만 설계 원본에는 없다). 또한 API가 요청 한 번 안에서 끝나는지(코드 계획은 202와 서버 안 작업) 적혀 있지 않다. 이대로면 설계만 읽는 개발자는 상태 읽기 방법과 running/failed 판정을 추측해야 한다. | entities.md BulkDeletionStatus와 spec W5, BR4.4를 `latestAllDeletion`(C7 상태 읽기, C6 통과 뒤에만 호출) 기준으로 고쳐 쓴다. phase 계산표(기록 없음+기한 전=before, 기록 없음+기한 뒤=open, 열린 기록+서버 작업 있음=running, 열린 기록+작업 없음=failed, completedAt 있음=done)와 POST가 202로 즉시 돌려준다는 점을 함께 적는다. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/entities.md > BulkDeletionStatus.counts, Assumptions 3번 (functional-spec.md > 확인 창) | counts의 하객 수를 "C1 listGuests 수"로 적었다. 그런데 `contract-summary.md`가 정한 U7의 의존은 U1과 C3·C4, U3과 C2·C5·C6·C7, U4와 C8, U5와 C9뿐이라 C1은 U7의 선언된 의존이 아니다. 사진 수도 "U5가 C5에 등록한 하객별 수를 모두 더한다"고만 있어 하객 수만큼 호출하는지 한 번에 읽는지 정해져 있지 않다. 꽃 수는 C8 `countFlowers.planted`로 명확하다. | 하객 수와 사진 수를 얻는 계약(C5 하객별 기록 수 등록분을 U3이 합산해 주는지, 아니면 C1을 의존에 더할지)을 하나로 정하고, 한 번에 읽는 호출 횟수와 상한을 적는다. 정하지 못하면 BR4.3의 "수를 확인하지 못했어요" 경로로 간다는 점을 명시한다. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/rules.md > BR4.6 | 기한이 지난 뒤 이미 열린 정원 연결(WebSocket)을 서버가 닫는지 적혀 있지 않다(2026-12-17 검토 R-03 그대로). 새 요청만 410이고 기존 연결은 접근 막기(순서 10)나 U1 접근 정보 만료 처리에 기대는지 불분명해, 기한과 지우기 사이 최대 7일 동안 하객 이름과 움직임이 열린 연결에 나갈 수 있다. | closesAt 시각에 서버가 열린 연결을 닫는지(타이머 또는 연결 때 확인), 아니면 U1 만료 처리에 맡기는 것을 의도한 허용으로 둘지 BR4.6에 한 줄로 정한다. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/rules.md > BR3.1, entities.md > MemoryGardenView.bloomArt | 만개 그림이 GAR-009의 어느 칸인지와 크기가 규칙에 없다(2026-12-17 검토 R-06 그대로). 카탈로그에는 96 x 96 프레임 3칸(0 봉오리, 1 반 개화, 2 만개)이라고 있고, 계약에는 `showLargeSprite`가 이미 있다. entities.md는 "마지막 칸"이라고만 적어 칸 번호가 문서에 고정되어 있지 않다. 또 GAR-009·010의 usage에 memory를 더하는 카탈로그 변경은 승인 전에는 만개가 그려지지 않아 "바뀐 것"처럼 안 보일 수 있다. | BR3.1에 frame 2, 96 x 96, `showLargeSprite`로 그린다고 적고, 카탈로그 usage 승인이 R4 공개 전 점검표 항목임을 BR5.3에 더한다. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/functional-spec.md > "공유 계약과 다른 폴더에 필요한 변경" | 공유 계약 PR, U1·U4·U5 동작 변경, 카탈로그 승인, `apps/web` 조립이 한 표에 섞여 있고 PR 순서와 확인자가 없다(2026-12-17 검토 R-04). 코드 계획에는 계약 → 그림 → U7 PR 순서가 있으나 설계 원본에는 없고, `guest-deletion.ts`와 U3 `retention/` 변경(상태 읽기)은 이 표에 아예 빠져 있다. | 표에 `shared/contracts/guest-deletion.ts`(GuestDeletionStatusReader)와 U3 구현 항목을 더하고, PR 순서(계약 → U1·U3·U4·U5 → 그림 → U7)와 확인자를 한 줄씩 적는다. U4·U5 기존 수용 테스트 중 바뀌는 것을 짚어 둔다. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| traceability.json 직접 확인 | AC7.1.1~AC7.3.3 아홉 개가 모두 OK, 대상 BR이 rules.md에 존재 | 수용 기준 추적은 완전하다. 위 Major 두 건은 추적표가 잡지 못하는 문서 간 어긋남이다 |
| 랜딩된 계약 코드 대조 (`guest-app-slots.ts`, `guest-deletion.ts`) | `showWholeGarden?`, `showLargeSprite?`, `GuestDeletionStatusReader.latestAllDeletion` 존재. `contract-summary.md` C7 행과 Open question이 이미 닫힘 | 계약은 고쳐졌고 기능 설계 문서가 뒤처져 있다(R-02, R-06) |
| 직전 검토(review-01) 대조 | R-01, R-02, R-05는 인프라 설계·코드 계획·계약에서 해결, 기능 설계 문서에는 미반영. R-03, R-04, R-06은 문서에 그대로 | R-01~R-06으로 재정리 |

### Summary

U7의 구조(새 표 없이 U3·U4·U5 위에 정원 층과 관리 탭을 얹고, 기한 전후와 모드 상태 전환이 맞물리며, 관리자 확인이 먼저고 작별 화면에는 개인 정보가 없음)와 AC7.1.1~AC7.3.3 포함 범위는 건전하며 시크릿, 하객 ID, 승인되지 않은 그림 사용 문제도 보이지 않는다. 다만 직전 검토의 두 Major(기한 뒤 `/assets/*` 차단, U3 삭제 상태 읽기 접점)는 계약과 뒤 단계 문서에서 고쳐졌는데 이 기능 설계 원본에는 되돌려 적히지 않아 규칙 원본(BR4.6, BR4.4, entities.md)이 구현 계획과 어긋나 있다. Major 두 건은 기준(두 건 이하) 안이라 READY이고, 코드 생성 전에 문서를 맞추는 것을 권한다.
