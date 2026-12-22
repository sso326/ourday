## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-17T07:42:37Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/infrastructure-design/infrastructure-specification.md > Infrastructure Services(Neon, Tigris 행)와 Assumptions & Open Questions | "모두 지우기" 뒤 개인 정보가 정말 없어지는지는 Neon 시점 복원 기간과 Tigris 버전 보관 설정에 달려 있다. 명세는 이 두 값을 "코드 생성 전에 확인"으로 Unresolved에 남겼다. 하객 닉네임, 메시지, 사진이 복원 이력에 남아 있으면 SLO 문구("남은 기록 0개", cicd-pipeline 되돌리기 표의 "어디에도 없다")와 NFR7이 맞지 않는다. 확인 전에는 이 문구가 사실인지 알 수 없다. | 인프라 승인 전에 Neon 이력 보관 기간과 Tigris 버전 보관 여부를 실제로 확인해 수치로 적는다. 이력이 남는 기간이 있으면 "그 기간이 지나야 사라진다"로 SLO 문구를 고치고, 하객에게 알릴 말도 정한다. | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/infrastructure-design/infrastructure-specification.md > Deployment(진행 상태 행), cicd-pipeline.md > 나눠 들어간다 3번 | 진행 상태(running, failed, done, overdue)는 U3 DeletionRecord(scope all)를 읽어야 만들 수 있다. 그런데 그 읽기 접점은 아직 공유 계약 C7에 없고, 두 문서 모두 "코드 생성 계획에서 정한다"며 열어 두었다. 실제 코드도 `units/u3-admin-core/server/retention/deletion-record-repository.ts`가 stepsDone, stepsSkipped, failedStep, completedAt을 가지고 있을 뿐 Unit 밖으로 내주는 읽기는 없다. 이 접점 없이는 "멈춤" 판정, 이어 하기, 기한 초과 안내가 모두 막힌다. U7은 다른 Unit 폴더를 직접 가져다 쓸 수 없다. | 3번 PR(U3 상태 읽기 + C7 필드 추가)을 U7 Unit 작업의 선행 조건으로 못 박고, 계약 모양(필드, 기록이 없을 때의 응답, 서버가 막 켜졌을 때의 응답)을 코드 생성 전에 고정한다. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/infrastructure-design/infrastructure-specification.md > Deployment(지우는 중 머신 멈춤 행) | 지우기 작업은 연결이 아니라서 Fly가 "요청 없음"으로 보고 머신을 멈출 수 있다. 관리 탭이 3초마다 읽는 동안만 안전하다. 탭이 닫히거나 휴대폰이 잠기면 작업이 중간에 끊긴다. 결과는 "덜 지움"이고 이어 하기로 복구된다. 다만 끊긴 사실을 아는 길은 관리자가 탭을 다시 여는 것뿐이다. 점검표의 "두 번 해도 같은 단계에서 멈추면" 절차가 이 경우를 따로 다루지 않는다. | 지우기 날 절차에 "끝났다는 표시가 나올 때까지 탭과 화면을 켜 둔다"를 명시한다. 끝난 뒤 Neon과 Tigris를 직접 확인하는 5번 단계를 필수 서명 항목으로 둔다. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/infrastructure-design/cicd-pipeline.md > 단계와 막는 조건, Assumptions & Open Questions | 표는 "지킴 검사"로 관리 탭 코드가 하객 번들에 없는지, 에셋 ID가 approved인지를 PR마다 자동으로 본다고 한다. 저장소에는 `.github/workflows/`가 없다(확인함). 지금은 각자 컴퓨터에서 돌려 결과를 PR에 적는 약속뿐이고 GitHub 보호 설정도 꺼져 있다. 하객 번들에 관리자 코드가 섞이는 사고를 막는 유일한 장치가 사람의 기억이다. | 지킴 검사 중 번들 검사와 에셋 승인 검사는 한 줄짜리 npm 스크립트로 묶어 PR 템플릿의 체크 항목으로 둔다. 또는 U7 코드 생성 계획에서 실제 워크플로 파일을 만들지 정한다. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/infrastructure-design/cicd-pipeline.md > 나눠 들어간다 7번, monitoring-design.md > Alerts | Memory Garden 뒤 `fly.toml` 설정 바꾸기(7번)에는 알림이 없다. 캘린더 항목은 지우기(2028-02-28, 03-03)에만 있다. 잊으면 약 12개월 동안 머신 값이 그대로 나간다. 절약이 월 몇백 원 수준이라는 추정도 확인된 값이 아니다(첫 달 청구액 확인은 assumption으로 남았다). 비용 3만 원 상한에는 영향이 없다. | 캘린더에 "결혼식 주간 끝난 뒤 fly.toml 바꾸기" 항목을 더하거나 7번을 포기하고 늘 켜 두기로 둔다. 비용은 첫 달 청구서로 확인해 점검표에 적는다. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/infrastructure-design/infrastructure-specification.md > 부하(깨어나는 데 걸리는 시간), Deployment(깨어날 때) | 첫 방문자의 대기 시간은 "몇 초"로만 적혀 있고 기준 수치가 없다. 실제로는 Fly 머신 시작, Neon 컴퓨트 깨우기, 시작 때 정원 설정과 꽃 목록 읽기(정해진 횟수 재시도)가 차례로 쌓인다. Neon이 먼저 잠들어 있으면 재시도 횟수와 간격에 따라 20초를 넘길 수도 있다. 첫 화면이 빈 채로 있어 하객이 링크가 죽었다고 여길 수 있다. | 미리보기에서 완전히 잠든 상태의 첫 응답 시간을 재서 기준(예: 15초 이내)을 점검표에 숫자로 적는다. 하객 쪽 기다림 문구나 자동 재시도를 둘지 U1 화면과 함께 정한다. | New |
| R-07 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/infrastructure-design/monitoring-design.md > Assumptions & Open Questions | 2028년까지 Fly, Neon, Tigris 계정과 결제 수단, 무료 등급 정책이 유지된다는 가정에 "연 1회 점검표에 넣는다"고만 적었다. 그 점검표 항목은 이 문서 어디에도 없다. 이 항목이 지켜지지 않으면 지우기 전에 데이터가 남을 위험이 있고, 그때는 개인 정보가 사업자 쪽에 남는다. | 점검 항목(각 서비스 로그인과 결제 확인, 무료 등급 한도·정책 변경 확인)과 날짜(예: 2027-08, 2028-01)를 문서에 구체적으로 적고 캘린더에 둔다. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `aidlc engine sensor-traceability --stage infrastructure-design` | pass true. gaps, orphans, invalid_entries 모두 비어 있음(findings_count 0) | traceability.json의 연결은 문제가 없다. 위 Major는 추적이 아니라 열린 확인 사항에 관한 것이다. |
| `fly.toml`, `fly.preview.toml` 대조 | 운영은 `auto_stop_machines = "off"`, `min_machines_running = 1`. 미리보기는 `"stop"`, 0 | 명세가 말하는 "바뀌는 세 줄"과 "미리보기와 같은 방식"이 현재 설정과 일치한다. |
| 서버 반복 작업 확인 | U1 접속 정리와 U3 정리 반복은 `unref`된 타이머이거나 DB 정리용 | 머신이 잠들어도 기능이 깨지지 않는다. 잠든 동안 정리가 밀릴 뿐이다. |

### Summary

U7은 새 저장소와 새 비밀값 없이 기존 구성을 재사용하고, 단계마다 다시 돌려도 안전하게 짜서 구조는 건전하다. 승인 전에 확인할 것은 두 가지다. 지운 데이터가 Neon 이력과 Tigris 버전에 남는지 확인하고, 진행 상태를 읽을 U3 접점(C7)을 코드 생성 전에 확정하는 것이다. 나머지는 운영 절차를 보강하는 정도다.
