# U3 관리자 기본 모니터링 설계

v1에는 운영 모니터링·알람과 장애 대응 런북을 두지 않는다(team.md Deployment). U3도 U1과 같이 돈 들지 않는 서버 기록과 Fly·Neon 기본 화면만 쓴다. 이 문서는 U3이 서버 기록에 더하는 사건과, 결혼식 전에 두 사람이 손으로 확인할 것을 정한다.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| 로그인 실패·잠금 수 | 서버 기록 `admin.login_failed`, `admin.login_locked`, `admin.login_busy` | 두 사람이 로그인하지 않은 시간에 실패가 이어지거나 `admin.login_busy`가 보이면 살펴본다 | 누군가 관리자 비밀번호를 넣어 보거나 로그인 요청을 몰아 보내고 있다는 신호다(BR1.1, BR1.2) |
| 모드 바꾸기 | 서버 기록 `garden.mode_changed`(adminId, from, to), `garden.mode_undone` | 결혼식 전 시험(FR9.6)과 당일에 기대한 바꾸기만 있는지 본다 | 누가 언제 바꿨는지는 GardenSettings에도 남지만 마지막 한 번뿐이다. 기록에는 전부 남는다 |
| 정원 상태 알림 실패 | 서버 기록 `garden.state_broadcast_failed` | 1건이라도 있으면 그 시각 전후의 하객 화면을 본다 | 알림을 놓친 화면은 다시 연결할 때까지 이전 모드에 머문다(BR2.5, 기능 설계 리뷰) |
| 지우기 진행 | 서버 기록 `deletion.started`, `deletion.step_done`, `deletion.step_failed`, `deletion.completed`(deletionId, stepId, stepsSkipped) | `deletion.step_failed`가 있으면 그날 안에 다시 시도한다. U4·U5를 배포한 뒤에도 `deletion.completed`의 stepsSkipped가 비어 있지 않으면 단계 등록이 빠진 것이니 서버 조립을 확인한다(BR4.2) | 요청 받은 날부터 7일 안에 끝내야 한다(NFR7) |
| 끝나지 않은 지우기 | A5 하객 탭의 "지운 기록"(끝나지 않은 줄과 "다시 시도") | 하루 넘게 남아 있으면 안 된다 | 서버 기록을 보지 않아도 관리 화면에서 바로 보인다 |
| 7일 넘김 | DeletionRecord.overSevenDays, A5 "7일 넘김" 칩 | 0건 | NFR7 지킴 여부를 두 날짜로 확인한다(AC8.2.4) |
| 등록된 삭제 단계 | 서버 시작 기록 `deletion.steps_registered`(단계 id 목록) | 배포마다 기대한 목록인지 본다. R1은 `identity.revoke-access`, `identity.delete` 두 개, U4·U5가 들어간 뒤에는 네 개 | 단계가 빠진 채 지우면 꽃·사진이 남는다(기능 설계 리뷰) |

## Alerts

사람을 깨우는 알람은 없다(team.md Deployment). U1의 메일 알림(머신 반복 재시작, 청구 금액, Neon 한도)을 그대로 쓰고 U3이 더하는 알람은 없다.

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| (새 알람 없음) | — | — | — |

대신 아래를 손으로 확인한다.

| 언제 | 누가 | 확인할 것 |
|---|---|---|
| 배포마다(운영 확인 단계) | 배포한 사람 | 휴대폰으로 `/admin`에 로그인되고 모드 칩이 지금 모드를 보인다. 서버 시작 기록의 등록된 삭제 단계 목록이 기대한 대로다 |
| 결혼식 주간 시작(2027-02-20) | 두 사람 각자 | 결혼식 날 쓸 휴대폰으로 다시 로그인한다. 세션은 로그인 뒤 60일이라 2026-12-29 전에 로그인한 세션은 결혼식 전에 끝난다(BR1.3, 기능 설계 리뷰) |
| 결혼식 전날 | 진용 | 관리자 두 계정 모두 잠겨 있지 않은지 본다. 잠겼으면 계정 명령의 잠금 풀기로 푼다(cicd-pipeline.md) |
| 삭제 요청을 받은 날 | 받은 사람 | 그날 A5에서 지우고, "지운 기록"에 끝난 줄이 보이는지 확인한다 |

## SLIs / SLOs

v1에는 자동으로 재는 장치가 없다. CI 테스트와 결혼식 전 시험에서 확인하는 기준이다.

| SLI | SLO target | Measurement window |
|---|---|---|
| 모드를 바꾼 뒤 하객 화면이 바뀌기까지 | 10초 이내(FR9.4) | CI 실시간 테스트는 PR마다, 실기기는 결혼식 전 시험 때 |
| 관리 기능을 관리자 아닌 요청이 부르면 거절 | 100%(AC6.1.4, AC7.1.2, AC8.1.3) | 접근 권한 테스트, PR마다 |
| 삭제 요청 받은 날부터 지운 날까지 | 7일 이하(NFR7) | 지울 때마다 DeletionRecord로 |

## Logs & Tracing

- U1과 같은 형식이다. 한 줄에 하나씩 JSON으로 표준 출력에 남기고 Fly가 모은다. 모든 줄에 `time`, `level`, `event`, `requestId`가 있다.
- 관리자와 관련된 줄에는 `adminId`만 넣는다.
- 남기지 않는 것: 비밀번호, 관리자 세션 비밀값, 쿠키 헤더 전체, 로그인 화면에 입력된 아이디(BR1.10). 입력된 아이디는 비밀번호를 잘못 넣은 것일 수 있다.
- 지우기 기록에는 `deletionId`, `stepId`, `subjectGuestId`만 넣고 닉네임은 넣지 않는다(BR4.6). Fly 기록 보관 기간이 지나면 `subjectGuestId`가 든 줄도 사라진다(U1 monitoring-design의 보관 기간 가정과 같다).
- 분산 추적과 따로 만드는 대시보드는 없다. 관리 화면의 모드 칩, 접속 수, 지운 기록이 두 사람에게 필요한 상태판 역할을 한다.

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/rules.md`: BR1.2, BR1.3, BR1.10, BR2.5, BR4.2, BR4.5, BR4.6
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/functional-spec.md`: W3, W5, W6, 자동 테스트
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/monitoring-design.md`: 기록 형식, 메일 알림
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR9.4, FR9.6, NFR7
- `aidlc/spaces/default/memory/team.md`: Deployment

## Assumptions & Open Questions

- [assumption] 결혼식 주간 재로그인과 전날 잠금 확인은 기능 설계 리뷰가 짚은 위험(60일 고정 세션, 아이디별 잠금)을 운영 점검으로 받은 것이다. 규칙 자체를 바꿀지는 두 사람이 Unit 승인 때 정한다.
- [assumption] 등록된 삭제 단계 목록을 서버 시작 때 기록에 남기는 것은 이번에 처음 정했다. 기능 설계 리뷰가 짚은 "단계가 빠진 채 지우기"를 배포마다 눈으로 잡으려는 것이다.

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-11-004-u3fd
metrics:
  char_in: 3642
  char_out: 3642
  change_rate: 0.0%
  self_check: 6/6
  grade: B
categories:  # before → after
  C-11 연결어미 뒤 쉼표(표 밖): 0 → 0
  I-3 '~것이다' 결말: 2 → 2 (합산 2회 이하 허용 범위, 보존)
  A-5 '~와 관련된': 1 → 1 (단발 사용, 남발 아님, 보존)
  D·H·J 카테고리: 0 → 0
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅
  - S1 잔존 0건: ✅
  - 인공 표현 추가 없음: ✅
highlights:
  - id: (없음)
    before: "(변경 없음)"
    after: "(변경 없음) 원문이 이미 평서 단문 위주라 보수 강도에서 근거 있는 처방 대상이 없었다."
residual_findings: (없음 — I-3 2건, A-5 1건은 룰 임계 미만이라 탐지 대상 아님)
grade_reason: "B — S1 0건, S2 0건, 자체검증 6항 통과. A 기준의 변경률 10~25% 구간에 들지 않은 것(0%)만이 감점 사유이며, 손볼 AI 티가 없어서 생긴 결과다."
-->
