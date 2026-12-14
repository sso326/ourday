## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14T05:14:10Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/infrastructure-design/infrastructure-specification.md > Deployment > 저장소 정리 | 정리 조건("잠김이 풀렸고 실패 횟수가 0인 행, 하루가 지난 행")이 설계가 막으려는 행을 지우지 못한다. 기능 설계 rules.md는 failedCount를 성공하거나 5회 실패로 잠긴 뒤에만 0으로 되돌린다(BR5.2 줄 262, 271). 그래서 잠금용 쿠키 없이 틀린 코드를 한두 번 넣고 떠난 요청이 만든 행은 failedCount가 1~4로 남아 영영 정리 조건에 걸리지 않는다. 표가 끝없이 커지지 않게 한다는 근거가 이 경우에는 성립하지 않는다. | 정리 조건을 "마지막으로 바뀐 지 하루(또는 정해 둔 기간)가 지난 행 중 잠겨 있지 않은 것"으로 바꾼다. 실패 횟수와 관계없이 지우되, 잠긴 행은 풀린 뒤에 지운다. 그 기준을 코드 생성의 시험 항목(도메인 로직: 코드 정리)에도 적는다. | New |
| R-02 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/infrastructure-design/cicd-pipeline.md > 비밀값 / 되돌리기 | `RECOVERY_HASH_SECRET`이 없으면 서버가 시작 때 실패하고 "Fly가 직전 버전을 유지한다"고 되어 있지만, 근거는 U1의 가정 하나뿐이다. 운영은 머신 1대 고정이라 배포 방식(rolling, bluegreen)에 따라 새 버전 확인이 실패해도 기존 머신이 이미 내려갈 수 있다. 이 경로는 점검표에도 없다. 같은 문서가 미리보기 비밀값은 병합 전에 넣는다고 했으므로 운영 쪽 순서만 사람의 약속에 기댄다. | 코드 생성 전에 Fly 배포 전략이 시작 실패 때 이전 머신을 유지하는지 확인해 이 문서에 적는다. 확인되지 않으면 운영 배포 전에 비밀값 설정 여부를 확인하는 항목을 운영 배포 절차에 더한다. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/infrastructure-design/cicd-pipeline.md > 2. U2 테스트 묶음 | 서버가 32바이트 미만 비밀값이면 시작 때 실패하도록 정했는데, PR 검사와 로컬 테스트가 쓸 `RECOVERY_HASH_SECRET` 값을 어디서 어떻게 주는지 적혀 있지 않다. 접근 권한·실시간 시험이 서버를 띄우므로 테스트용 값이 없으면 PR 검사가 시작에서 실패한다. | 테스트 전용 값(실제 비밀값이 아닌 고정 값)을 테스트 설정이나 PR 검사 환경 변수로 준다고 적고, `.env.example`에도 같은 이름을 빈 값으로 더한다. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/infrastructure-design/infrastructure-specification.md > Deployment > 머신 수 / 비용 | 정원 50명 상한은 프로세스 메모리 접속 목록으로 센다고 했고, 이를 지키는 유일한 장치가 "운영 1대 고정"이다. 배포 중 머신 교체 때 새·옛 머신이 잠시 함께 돌면 상한이 두 정원으로 갈라질 수 있다. 이 위험은 명세의 가정 목록에도 없다. | 배포 전략이 옛 머신을 먼저 내리는지(또는 겹침이 생기는지) 확인해 한 줄로 적고, 겹침이 생기면 위험으로 가정 목록에 올린다. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/infrastructure-design/monitoring-design.md > Alerts / Metrics | 알람이 없으므로 `presence.garden_full`과 LOCKED는 하루 한 번 사람이 서버 기록을 봐야 알 수 있다. 그런데 Fly 기록 보관이 7일 안팎이라는 가정이고, 확인 담당자와 방법(어느 명령으로 보는지)이 적혀 있지 않다. 결혼식 주간 배포 멈춤 기간에도 같다. | 확인 담당자와 확인 방법(예: `fly logs` 검색어)을 한 줄 적고, 청첩장 발송 기간 확인 일정을 두 사람 중 누가 맡는지 정한다. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| required-sections | 읽어서 확인: 네 산출물 모두 Sources와 Assumptions & Open Questions를 갖췄다. 실행하지는 않았다(쓰기 명령 금지). | 구조는 갖춰졌다. |
| upstream-coverage | traceability.json이 NFR1~NFR7을 모두 다룬다(NFR5, NFR7은 N/A와 사유). 실행하지는 않았다. | 참조가 닫혀 있다. |
| traceability | 읽기로 확인: NFR1~NFR7 대상 문서가 실제로 존재하고 내용과 맞는다. 실행하지는 않았다. | 문제 없음. |
| linter, type-check | 이 단계 산출물은 문서와 JSON이라 해당 코드가 없어 실행하지 않았다. | 해당 없음. |

### Summary

U2는 U1의 Fly 머신 1대와 Neon을 그대로 쓰고 비밀값 하나만 더하는 가벼운 설계라, 구현에 필요한 내용은 대부분 갖췄고 U1 명세와도 어긋나지 않는다. 가장 눈에 띄는 허점은 RecoveryLockout 정리 조건이 실패 횟수 1~4인 행을 지우지 못한다는 점이고, 나머지는 배포 순서와 테스트 환경에서 확인해 둘 작은 항목이다.
