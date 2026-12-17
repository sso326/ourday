## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-15T11:53:00Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/infrastructure-design/cicd-pipeline.md > "세 번에 나눠 들어간다" 마지막 항목과 "단계와 막는 조건" 3단계 | "U6 Unit 작업(3)은 에셋 승인(2b)을 기다리지 않는다"고 하면서, 3단계 지킴 검사는 화면 코드가 가리키는 Batch 04 에셋 ID가 카탈로그에 approved일 때만 통과시킨다. 승인 전 ID를 가리키는 PR 3은 이 검사에서 막히므로 두 문장이 함께 성립하지 않는다. 승인 전에도 병합 가능하다는 근거(BR2.5 대체 그림)와 team.md의 승인 에셋 검사가 부딪친다. | 둘 중 하나로 정한다. (a) 승인 전 ID는 코드가 목록에서 조회해 쓰는 방식이라 검사 대상이 아니라고 적거나, (b) PR 3이 2b 승인을 기다린다고 바꾼다. 검사가 정적 참조만 보는지 목록 조회까지 보는지도 한 줄로 밝힌다. | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/infrastructure-design/cicd-pipeline.md > 병합 표 3행(U6 Unit 작업), 누가 확인 열 | `aidlc unit land`로 들어가는 PR 3에 `apps/web` 조립 코드와 `accessibility-checklist.md`(공통 파일)가 섞여 있는데 확인 방식이 "진용에게 미리 알린다"뿐이다. team.md는 공유·공통 설정을 건드리는 PR은 다른 한 사람이 확인한 뒤 병합하라고 한다. 알림은 확인이 아니고, Unit 병합 절차(publish→pin→land)에는 확인 단계가 없다. 1행의 "진용 확인"은 작성자가 누구든 진용으로 고정되어, 진용이 쓰면 자기 확인이 된다. | PR 3의 `apps/web`·점검표 부분은 다른 한 사람이 확인한 뒤 `unit land`를 한다고 적는다. 확인자는 "작성자가 아닌 쪽"으로 바꾼다. 두 몫을 작은 squash PR로 떼어내는 방법도 있다. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/infrastructure-design/infrastructure-specification.md > Deployment 표 "준비 상태" | "정해진 횟수만 다시 시도"하는 목록은 이미지 안에 구워 넣은 파일이라 다시 읽어도 결과가 거의 같다. 횟수와 간격도 적혀 있지 않다. 목록을 못 읽을 때 preview·development에서 시작이 열리는지 막히는지도 없다(BR5.1은 그 환경에서 늘 시작 가능). 운영에서는 닫힌 채로 시작되므로 결혼식 당일 시작이 막히면 배포 외에 풀 방법이 없다. | 재시도 횟수와 간격(예: 3회, 1초)을 적는다. 읽기 실패 시 환경별 동작을 BR5.1 문구와 맞춘다. 당일 막혔을 때의 대처(배포 멈춤 기간 예외 배포)를 한 줄 더한다. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/infrastructure-design/cicd-pipeline.md > 비밀값 절 "CI는 … development" | 환경 판단은 [Q1] B와 BR5.2를 따르고 `NODE_ENV` 대체도 안전한 쪽(production)으로 틀려서 맞다. 다만 Dockerfile이 이미지에 `NODE_ENV=production`을 넣으므로, CI나 각자 컴퓨터에서 그 이미지를 `FLY_APP_NAME` 없이 돌리면 development가 아니라 production으로 판단된다. "CI는 development"는 이미지가 아닌 소스 실행에만 맞다. | 해당 문장에 "이미지로 돌리면 production"을 덧붙이고, 이미지 스모크 테스트가 있으면 `FLY_APP_NAME`을 넣게 한다. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/infrastructure-design/cicd-pipeline.md > 단계 9(운영 확인) | 운영에서 Festival을 한 번 켜고 끄는 확인(W6)은 실제 하객이 정원에 있는 시기(2027-01-01~)에 하객 화면을 바꾼다. 시점과 하객에게 영향이 없는 시간대 기준이 없다. | 확인 시점(예: 새벽)과 짧게 끝낸다는 기준을 적거나, 2027-01 청첩장 발송 기간을 피한다고 적는다. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/infrastructure-design/cicd-pipeline.md > "되돌리기" 표 | U6 Unit은 일반 병합 커밋으로 들어가는데 Unit 병합을 되돌리는 방법이 없다. 이미지 재배포만 있고 코드 되돌리기는 계약·U1 PR(1) 행만 있다. 그 행의 "U6이 아직 들어가지 않았어야 한다"는 제한 때문에, U6 병합 뒤에 PR 1만 되돌리는 길은 비어 있다. | 병합 커밋 되돌리기(`-m 1`)를 쓸지, 이미지 재배포로만 대응할지 한 줄로 정한다. | New |
| R-07 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/infrastructure-design/monitoring-design.md > Metrics & KPIs, SLIs / SLOs | "액자 읽기 실패 0건" SLO와 "1건이라도 있으면 본다"는 임계값은 알람이 없는 v1에서 Fly 기록 화면을 사람이 열어야만 확인된다. Fly 기록은 오래 보관되지 않아 `festival.readiness`도 배포 직후에 보지 않으면 놓친다. 모드 탭이 상황판 역할이라는 설명은 `frame_failed`에는 맞지 않는다. | 모드 탭이나 배포 확인(6, 9단계)에서 이 기록을 보는 시점을 정하거나, `festival.readiness` 값을 모드 탭에도 보인다고 적는다. 알람이 없다는 원칙은 유지한다. | New |
| R-08 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/infrastructure-design/infrastructure-specification.md > 비용 표 Tigris 행 | 수천~1만 회 읽기라는 추정은 서명된 주소 10분 구간, 사진 수, 하객 수 가정에 의존하는 [assumption]이다. 합계 약 9,000원은 U5 값을 그대로 가져왔고, 여유는 크므로 NFR4를 위협하지는 않는다. | 리허설에서 실측한다는 항목을 단계 7의 점검에 포함한다(이미 가정으로 적혀 있으므로 체크리스트에 옮기는 정도). | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 직접 확인(`fly.toml`, `fly.preview.toml`, `photo-storage-config.ts`, U1 명세) | 앱 이름 `ourday-prod`, `ourday-preview`와 `[env]`에 환경 값 없음, `NODE_ENV=production` 공통이 문서 설명과 일치한다. U1은 WebSocket 통과를 이미 명시한다 | [Q1] B(FLY_APP_NAME)를 문서가 그대로 따른다. `/admin/ws/garden`도 같은 프록시와 포트를 쓰므로 설계상 문제가 없고, 6단계 "큰 화면 연결됨" 확인이 가정을 검증한다 |
| traceability.json 대조 | NFR1~NFR7 일곱 개 모두 행이 있고, NFR5·NFR7이 N/A이며 이유가 적혀 있다 | NFR 정의(requirements)와 맞는다. NFR7 N/A는 U6이 기록을 저장하지 않아 타당하다 |
| 설계 문서 길이 | 코드 조각이 없고 15줄 제한을 넘는 부분이 없다 | 설계 수준을 지킨다 |

### Summary

환경 판단(FLY_APP_NAME, NODE_ENV 대체, 모르면 production), 준비 상태, `/admin/ws/garden`, 비용, 되돌리기는 기능 설계와 맞고 구현 가능한 수준이다. 반영이 필요한 것은 PR 3이 에셋 승인을 기다리는지에 관한 모순(3단계 지킴 검사)과 공통 파일 확인 절차 두 가지(Major 2건)이며, 나머지는 Minor다.
