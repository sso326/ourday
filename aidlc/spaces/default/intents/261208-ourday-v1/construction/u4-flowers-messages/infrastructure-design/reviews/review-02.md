## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-15T02:40:06Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/infrastructure-design/infrastructure-specification.md > 메모리 목록과 데이터베이스를 맞추는 규칙 (시작할 때 Neon에 닿지 못하면 시작 실패) | 꽃 목록을 읽지 못하면 서버가 뜨지 않게 해 두었다. 그러면 Neon 무료 한도(월 100 CU-시간)를 넘겨 계산이 멈춘 날이나 Neon 장애가 난 날에 배포나 재시작이 겹치면 꽃 기능만이 아니라 정원 전체(입장, 실시간, 청첩장 링크)가 내려간다. U1은 Fly가 다시 시작해 주는 것에 기대지만 한도 소진이나 장애는 재시작으로 풀리지 않는다. 결혼식 주간 같은 배포 멈춤 기간에도 Fly가 머신을 재시작할 수 있다. 모니터링 문서에도 이 반복 재시작을 알아차리는 수단이 U1의 메일 알림뿐이다. | 시작할 때 Neon 읽기를 제한된 횟수로 다시 시도하는 규칙을 적고, 그래도 실패했을 때 꽃 기능만 끄고 나머지는 뜨게 할지, 아니면 지금처럼 전체를 실패로 둘지를 두 사람이 의도적으로 고르게 한다. 고른 쪽을 근거와 함께 명세에 남기고, 한도 소진 시나리오를 운영 확인 점검표에 한 줄 더한다. | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/infrastructure-design/cicd-pipeline.md > 되돌리기 (U4 이전 버전으로 되돌릴 때) | U4 이전 버전으로 되돌리면 그 앱에는 C7 삭제 단계 `records.flowers-messages`가 없다. 그 사이에 하객을 지우면 꽃과 메시지는 테이블에 그대로 남고, 외래 키도 없어서 아무도 알아차리지 못한 채 U4를 다시 올리는 순간 지운 하객의 꽃과 글이 되살아난다. 문서는 "피한다"고만 적고 삭제를 막는 장치가 없다. 개인정보 삭제 약속(AC8.2.1)과 맞부딪히는 경우다. | 되돌리기 표에 "U4 이전 버전으로 되돌린 동안에는 하객 삭제를 하지 않는다"를 명시하거나, U4를 다시 올릴 때 하객 테이블에 없는 guestId의 꽃·메시지를 정리하는 시작 단계를 둔다. 둘 중 무엇을 택할지 정한다. | Unresolved |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/infrastructure-design/infrastructure-specification.md > Deployment (같은 메시지의 차례), Assumptions & Open Questions | 꽃마다 차례대로 처리하는 규칙이 인프라 명세에만 있고 기능 설계 rules.md의 BR3.6, BR4.2에는 없다(명세도 이를 인정한다). 코드 생성은 rules.md를 먼저 읽으므로 이 차례가 구현에서 빠질 수 있고, 그러면 숨긴 뒤 본문이 든 messageUpdated가 나가는 일이 다시 생긴다. 접근 권한 테스트에 이 경합 항목이 있는 점은 확인했다. | 코드 생성 계획에 이 차례 규칙을 BR3.6·BR4.2에 되돌려 적는 일을 넣고, Unit 끝 승인 전에 반영 여부를 본다. | Resolved (reviewer) |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/infrastructure-design/cicd-pipeline.md > Assumptions & Open Questions | `.github/workflows/`가 아직 없어 단계표의 자동 검사, 에셋 검사, 하객 번들 검사가 모두 존재하지 않는 도구를 전제로 한다. 그 전에는 각자 컴퓨터에서 돌려 PR에 적는 약속이 유일한 방어선인데, 하객 번들에 관리 코드가 섞이는 일은 약속만으로 놓치기 쉽다. | 첫 U4 PR이 병합되기 전에 작업 흐름 파일이 있는지 확인하고, 없으면 하객 번들 검사(관리 API 경로 문자열 검색)만이라도 로컬 스크립트로 저장소에 둔다. | Unresolved |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/infrastructure-design/monitoring-design.md > Alerts, Metrics (flowers.store_failed 등) | 저장 실패, 알림 실패, 자리 맞춰 보기 실패 같은 신호가 모두 서버 기록으로만 남고 누가 언제 보는지는 배포 직후와 하루 한 번 손 확인뿐이다. 청첩장 발송 기간에는 배포를 멈추므로 이 기간의 저장 실패는 하루 한 번 점검 항목에 들어 있지 않다. | 청첩장 발송 기간 점검표(하루 한 번)에 `flowers.store_failed`, `flowers.broadcast_failed`가 있었는지 Fly 로그에서 검색하는 한 줄을 더한다. | Unresolved |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/infrastructure-design/infrastructure-specification.md > 메모리 목록과 데이터베이스를 맞추는 규칙 (꽃 기능이 꺼진 동안 C8·C5는 INTERNAL) | 명세는 U1이 따라잡기에 C8을 쓴다고 적었다(Shared Infrastructure). 꽃 기능이 꺼지면 C8이 INTERNAL로 답하는데, U1이 이 오류를 꽃만 비우고 넘기는지, 정원 입장이나 따라잡기 전체를 실패시키는지는 U4 문서 어디에도 없다. "꽃 기능만 끈다"는 선택의 전제가 확인되지 않은 채다. | 코드 생성 때 U1 따라잡기가 C8 INTERNAL을 받아도 입장과 실시간이 이어지는지 접점 테스트 한 줄을 더하고, 아니라면 U1 쪽 처리를 계약 변경으로 두 사람이 정한다. | New |

> R-01 Reviewer note: 명세의 "메모리 목록과 데이터베이스를 맞추는 규칙"에 세 번 읽기(2초씩, 사이 1초·2초, 최대 9초)와 실패 시 꽃 기능만 끄고 뜨는 동작(BR1.6)이 적혀 있다. 9초는 `fly.toml`의 grace_period 10s 안에 든다. rules.md BR1.6에도 같은 규칙이 있다. U3도 시작 때 Neon을 읽으므로 완전한 Neon 중단은 여전히 서버를 세운다는 한계도 명세에 적혔다. 모니터링의 `flowers.disabled` 확인 항목이 복구 절차(Neon 확인 뒤 머신 재시작)를 준다. 두 사람이 고른 방향이 근거와 함께 남았다.

> R-02 Reviewer note: cicd-pipeline.md 되돌리기 표 "U4 이전 버전으로 되돌릴 때" 행은 그대로다. 되돌린 동안 하객을 지우면 꽃·메시지가 남고(외래 키 없음), U4를 다시 올리면 되살아난다. "피한다"는 문장뿐이고 하객 삭제를 막거나 다시 올릴 때 정리하는 장치가 없다. AC8.2.1과 부딪힐 수 있다.

> R-03 Reviewer note: rules.md BR3.6(247행), BR4.2(275행), BR4.3(288행), 하객 삭제(357행)에 꽃 단위 차례와 "하객 단위 먼저, 꽃 단위 나중" 잠금 순서까지 적혔다. 구현에서 빠질 위험이 해소됐다.

> R-04 Reviewer note: cicd-pipeline.md Assumptions는 `.github/workflows/`가 없다는 문장 그대로다. 하객 번들에 관리 코드가 섞이는지 보는 검사는 여전히 존재하지 않는 도구에 기대고 있다.

> R-05 Reviewer note: monitoring-design.md의 청첩장 발송 첫날 점검 행은 관리 홈 꽃 수와 숨길 메시지만 본다. `flowers.store_failed`, `flowers.broadcast_failed`를 로그에서 찾는 항목이 없다.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| aidlc engine sensor-traceability (infrastructure-design) | pass: true, gaps 0, orphans 0, missing_from_table 0, invalid_entries 0, invalid_targets 0 | 추적성 파일은 문제없다. |

### Summary

R-01(시작 때 다시 읽기와 꽃 기능만 끄기)과 R-03(꽃 단위 차례)은 고쳐졌고 `fly.toml`의 grace_period 10s와 9초 계산도 맞다. 남은 Major는 R-02 하나(≤2)라 READY이며, 사람이 승인 전에 되돌리기 중 하객 삭제를 어떻게 다룰지 정하는 것이 좋다.
