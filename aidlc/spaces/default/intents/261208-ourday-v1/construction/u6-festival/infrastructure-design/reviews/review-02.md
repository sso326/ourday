## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-17T04:09:15Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/infrastructure-design/cicd-pipeline.md > "세 번에 나눠 들어간다" 마지막 항목과 "단계와 막는 조건" 3단계 | "U6 Unit 작업(3)은 에셋 승인(2b)을 기다리지 않는다"고 하면서, 3단계 지킴 검사는 화면 코드가 가리키는 Batch 04 에셋 ID가 카탈로그에 approved일 때만 통과시킨다. 승인 전 ID를 가리키는 PR 3은 이 검사에서 막히므로 두 문장이 함께 성립하지 않는다. 승인 전에도 병합 가능하다는 근거(BR2.5 대체 그림)와 team.md의 승인 에셋 검사가 부딪친다. | 둘 중 하나로 정한다. (a) 승인 전 ID는 코드가 목록에서 조회해 쓰는 방식이라 검사 대상이 아니라고 적거나, (b) PR 3이 2b 승인을 기다린다고 바꾼다. 검사가 정적 참조만 보는지 목록 조회까지 보는지도 한 줄로 밝힌다. | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/infrastructure-design/cicd-pipeline.md > 병합 표 3행(U6 Unit 작업), 누가 확인 열 | `aidlc unit land`로 들어가는 PR 3에 `apps/web` 조립 코드와 `accessibility-checklist.md`(공통 파일)가 섞여 있는데 확인 방식이 "진용에게 미리 알린다"뿐이다. team.md는 공유·공통 설정을 건드리는 PR은 다른 한 사람이 확인한 뒤 병합하라고 한다. 알림은 확인이 아니고, Unit 병합 절차(publish→pin→land)에는 확인 단계가 없다. 1행의 "진용 확인"은 작성자가 누구든 진용으로 고정되어, 진용이 쓰면 자기 확인이 된다. | PR 3의 `apps/web`·점검표 부분은 다른 한 사람이 확인한 뒤 `unit land`를 한다고 적는다. 확인자는 "작성자가 아닌 쪽"으로 바꾼다. 두 몫을 작은 squash PR로 떼어내는 방법도 있다. | Resolved (reviewer) |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/infrastructure-design/infrastructure-specification.md > Deployment 표 "준비 상태" | "정해진 횟수만 다시 시도"하는 목록은 이미지 안에 구워 넣은 파일이라 다시 읽어도 결과가 거의 같다. 횟수와 간격도 적혀 있지 않다. 목록을 못 읽을 때 preview·development에서 시작이 열리는지 막히는지도 없다(BR5.1은 그 환경에서 늘 시작 가능). 운영에서는 닫힌 채로 시작되므로 결혼식 당일 시작이 막히면 배포 외에 풀 방법이 없다. | 재시도 횟수와 간격(예: 3회, 1초)을 적는다. 읽기 실패 시 환경별 동작을 BR5.1 문구와 맞춘다. 당일 막혔을 때의 대처(배포 멈춤 기간 예외 배포)를 한 줄 더한다. | Resolved (reviewer) |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/infrastructure-design/cicd-pipeline.md > 비밀값 절 "CI는 … development" | 환경 판단은 [Q1] B와 BR5.2를 따르고 `NODE_ENV` 대체도 안전한 쪽(production)으로 틀려서 맞다. 다만 Dockerfile이 이미지에 `NODE_ENV=production`을 넣으므로, CI나 각자 컴퓨터에서 그 이미지를 `FLY_APP_NAME` 없이 돌리면 development가 아니라 production으로 판단된다. "CI는 development"는 이미지가 아닌 소스 실행에만 맞다. | 해당 문장에 "이미지로 돌리면 production"을 덧붙이고, 이미지 스모크 테스트가 있으면 `FLY_APP_NAME`을 넣게 한다. | Resolved (reviewer) |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/infrastructure-design/cicd-pipeline.md > 단계 9(운영 확인) | 운영에서 Festival을 한 번 켜고 끄는 확인(W6)은 실제 하객이 정원에 있는 시기(2027-01-01~)에 하객 화면을 바꾼다. 시점과 하객에게 영향이 없는 시간대 기준이 없다. | 확인 시점(예: 새벽)과 짧게 끝낸다는 기준을 적거나, 2027-01 청첩장 발송 기간을 피한다고 적는다. | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/infrastructure-design/cicd-pipeline.md > "되돌리기" 표 | U6 Unit은 일반 병합 커밋으로 들어가는데 Unit 병합을 되돌리는 방법이 없다. 이미지 재배포만 있고 코드 되돌리기는 계약·U1 PR(1) 행만 있다. 그 행의 "U6이 아직 들어가지 않았어야 한다"는 제한 때문에, U6 병합 뒤에 PR 1만 되돌리는 길은 비어 있다. | 병합 커밋 되돌리기(`-m 1`)를 쓸지, 이미지 재배포로만 대응할지 한 줄로 정한다. | Resolved (reviewer) |
| R-07 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/infrastructure-design/monitoring-design.md > Metrics & KPIs, SLIs / SLOs | "액자 읽기 실패 0건" SLO와 "1건이라도 있으면 본다"는 임계값은 알람이 없는 v1에서 Fly 기록 화면을 사람이 열어야만 확인된다. Fly 기록은 오래 보관되지 않아 `festival.readiness`도 배포 직후에 보지 않으면 놓친다. 모드 탭이 상황판 역할이라는 설명은 `frame_failed`에는 맞지 않는다. | 모드 탭이나 배포 확인(6, 9단계)에서 이 기록을 보는 시점을 정하거나, `festival.readiness` 값을 모드 탭에도 보인다고 적는다. 알람이 없다는 원칙은 유지한다. | Resolved (reviewer) |
| R-08 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/infrastructure-design/infrastructure-specification.md > 비용 표 Tigris 행 | 수천~1만 회 읽기라는 추정은 서명된 주소 10분 구간, 사진 수, 하객 수 가정에 의존하는 [assumption]이다. 합계 약 9,000원은 U5 값을 그대로 가져왔고, 여유는 크므로 NFR4를 위협하지는 않는다. | 리허설에서 실측한다는 항목을 단계 7의 점검에 포함한다(이미 가정으로 적혀 있으므로 체크리스트에 옮기는 정도). | Resolved (reviewer) |
| R-09 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/infrastructure-design/cicd-pipeline.md > "세 번에 나눠 들어간다" 표 2b행과 3행 | 2b PR은 "U6의 Festival 그림 자리표에 승인된 ID를 채운다"고 한다. 그런데 `units/u6-festival/`은 3(unit land)이 들어가야 생기고, 3은 2b를 기다리지 않는다고 했다. 표 순서(2b가 3보다 앞)만 보면 2b가 존재하지 않는 폴더를 고치게 된다. | 표나 아래 설명에 "에셋 승인 PR의 카탈로그 부분은 3보다 먼저 들어갈 수 있고, 자리표 채우기는 3이 land된 뒤 따로 한다"는 순서를 한 줄로 적는다. | New |

> R-01 Reviewer note: 병합 표 아래 둘째 줄이 "그림 역할마다 빈 자리표를 두고, 승인된 ID는 2b PR에서 채운다"고 밝혔다. 3단계 지킴 검사 칸에도 "자리표에 있는 에셋 ID가 모두 approved일 때만 통과, 빈 자리는 통과"라고 적어 두 문장이 함께 성립한다.

> R-02 Reviewer note: 3행(U6 Unit 작업) 확인 열이 "`apps/web`과 점검표는 공통 파일이므로 다른 한 사람이 확인한 뒤 land, 확인자와 시각을 PR에 적는다"로 바뀌었다. 1행·2행도 "PR을 쓰지 않은 다른 한 사람"으로 작성자 기준이 됐다.

> R-03 Reviewer note: infrastructure-specification.md 준비 상태 행에 1초 간격 3회 재시도, production은 시작 막힘, preview·development는 시작 가능, 당일 대처가 적혔다. 당일 대처는 cicd-pipeline.md 되돌리기 표의 "시작이 막힘" 행(직전 이미지 재배포, 배포 멈춤 기간의 필수 수정으로 취급)이다.

> R-04 Reviewer note: 비밀값 절에 "이미지는 NODE_ENV=production을 품고 있어 FLY_APP_NAME 없이 돌리면 production, 시험 때는 FLY_APP_NAME=ourday-preview를 넣는다"가 들어갔다.

> R-05 Reviewer note: 단계 9에서 운영 켜기·끄기 시험은 2026-12-31 이전 한 번만 하고, 청첩장 발송 뒤에는 기록과 버튼 상태만 본다고 정했다.

> R-06 Reviewer note: 되돌리기 표에 "U6 병합 뒤 코드를 빼야 함" 행이 생겼다. 이미지 재배포 뒤 `git revert -m 1`을 작은 브랜치로 만들고 다른 한 사람이 확인해 squash 병합한다.

> R-07 Reviewer note: monitoring-design.md가 `festival.readiness`를 6·9단계 배포 확인에서 보는 항목으로 정하고, 막히면 모드 탭이 "운영에서는 시작할 수 없어요"를 보인다고 적었다. 알람 없음 원칙은 그대로다.

> R-08 Reviewer note: 단계 7 점검에 리허설 전후 Fly 대시보드 Tigris 읽기 횟수를 적는 항목이 들어갔다.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| (단계 정의에 나열된 검증 도구 없음) | 해당 없음 | 산출물을 직접 읽어 교차 확인했다. |

### Summary

이전 Major 2건과 Minor 6건이 모두 고쳐졌고, 새 Critical·Major는 찾지 못했다. 남은 것은 에셋 승인 PR과 Unit land의 선후 관계를 한 줄 적는 Minor 1건뿐이라 구현을 시작해도 된다.
