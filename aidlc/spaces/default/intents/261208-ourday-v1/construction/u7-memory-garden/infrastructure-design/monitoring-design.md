# U7 Memory Garden 모니터링 설계

v1에는 운영 모니터링·알람과 장애 대응 런북을 두지 않는다(team.md Deployment). U7도 U1~U6처럼 돈 들지 않는 서버 기록과 Fly·Neon 기본 화면을 쓴다. U7에서 놓치면 안 되는 것은 하나뿐이다. 2028-02-28~03-06 사이에 모두 지우기를 실행하고 끝났는지 확인하는 것이다. 이것은 알람이 아니라 관리 화면 "기록 보관" 탭, 공개 전 점검표, 두 사람의 캘린더로 챙긴다. 기록에는 닉네임, 메시지, 사진 주소, 관리자 쿠키를 남기지 않는다(기능 설계 BR5.2).

- 기능 설계: `aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/functional-spec.md`
- 컴포넌트: `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`(DataRetention)
- 계약: `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`(C7)
- 인프라: `infrastructure-specification.md`(이 Unit)

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| 모두 지우기 시작 | 서버 기록 `retention.delete_all.start`(adminId, deletionId) | 2028-02-28~03-06 사이 한 번 | 누가 언제 시작했는지 남는다 |
| 모두 지우기 단계 끝 | 서버 기록 `retention.delete_all.step`(deletionId, stepId, removed) | 단계 네 개가 모두 나와야 한다 | 어디까지 지웠는지 탭 밖에서도 확인한다 |
| 모두 지우기 실패 | 서버 기록 `retention.delete_all.failed`(deletionId, stepId, code), 수준 error | 1건이라도 있으면 탭에서 다시 실행한다 | 멈춘 단계부터 이어 간다(기능 설계 BR4.4) |
| 모두 지우기 끝 | 서버 기록 `retention.delete_all.done`(deletionId, completedAt, stepsSkipped) | stepsSkipped가 비어 있어야 한다 | 사진 저장소가 꺼져 사진 단계가 빠지면 끝나도 덜 지운 것이다 |
| 기한 전 거절 | 서버 기록 `retention.delete_all.refused`(code RETENTION_NOT_REACHED) | 기한 전에는 나올 수 있다. 시험 말고 나오면 살펴본다 | 기한 전에는 아무것도 지우지 않는다(AC7.3.3) |
| 기한 뒤 410 | 서버 기록 `retention.ended_request`(path 앞부분만, 수) | 숫자만 본다 | 작별 화면으로 넘어간 뒤에도 오는 하객 요청 수 |
| 머신 깨어남 | Fly 대시보드 머신 시작 횟수 | Memory Garden 뒤 하루 몇 번 | 비용 가정([Q1] B) 확인 |

## Alerts

사람을 깨우는 알람은 없다(team.md Deployment). U1의 메일 알림(머신 반복 재시작, 청구 금액, Neon 한도)을 그대로 쓴다. U7은 알람 대신 날짜로 챙긴다.

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| (U1 그대로) 머신 반복 재시작 | Fly가 보내는 메일 | 높음 | 두 사람 메일 |
| 캘린더 "OUR DAY 기록 모두 지우기" | 2028-02-28 오전, 2028-03-03 다시 | 높음 | 두 사람 캘린더. 공개 전 점검표에서 등록했는지 확인한다(기능 설계 BR5.3) |
| 기록 보관 탭 "기한이 지났어요" | 한국 날짜가 2028-03-06을 넘었는데 끝나지 않음 | 높음 | 관리 화면을 연 관리자(기능 설계 BR4.8) |
| 기록 보관 탭 "지우지 못한 기록이 있어요" | 끝났지만 stepsSkipped가 있음 | 높음 | 관리 화면을 연 관리자. 사진 저장소 설정을 고치고 다시 실행한다 |

## SLIs / SLOs

한 번 하는 일이라 30일 단위 값 대신 날짜와 결과로 잰다.

| SLI | SLO target | Measurement window |
|---|---|---|
| 보관 기한부터 모두 지우기가 끝날 때까지 | 7일 이하(2028-03-06까지, NFR7) | 2028-02-28~03-06 |
| 지운 뒤 남은 하객 기록과 사진 파일 | 0개(AC7.3.2) | 끝난 날 확인. Neon 표 수와 Tigris `photos/` 목록 |
| 기한 전에 지운 기록 | 0개(AC7.3.3) | 자동 테스트(매 PR) |
| Memory Garden 전환이 하객 화면에 반영되는 시간 | 10초 안(AC7.1.1) | 미리보기 확인과 전환 당일 |

## Logs & Tracing

- 기록은 Fly 로그(U1과 같은 한 줄 JSON)에 남긴다. 따로 모으는 도구는 두지 않는다.
- 지우기 기록에는 deletionId, stepId, 수, 시각, adminId만 넣는다. 하객 ID 목록도 넣지 않는다.
- 추적 도구는 두지 않는다. 지우기 한 번의 흐름은 deletionId로 이어 본다.
- 대시보드는 따로 만들지 않는다. "기록 보관" 탭이 지우기 상황판이다.

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/rules.md`: BR4.1~BR4.8, BR5.2, BR5.3
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/infrastructure-design/monitoring-design.md`: 표 형식, 알람 범위
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: NFR7
- `aidlc/spaces/default/memory/team.md`: Deployment(모니터링·알람 범위 밖)

## Assumptions & Open Questions

- [assumption] Fly 로그 보관 기간은 짧다. 지우기 결과는 로그가 아니라 U3 DeletionRecord가 남긴다.
- [assumption] 2028년까지 두 사람의 Fly, Neon, Tigris 계정과 결제 수단이 살아 있다. 계정이 만료되면 지우기 전에 데이터가 남는 위험이 있어 연 1회 점검표에 넣는다.
