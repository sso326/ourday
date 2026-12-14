# U2 하객 입장 완성 모니터링 설계

v1에서는 운영 모니터링·알람과 장애 대응 런북을 만들지 않는다(team.md Deployment). U2는 U1의 방식(`construction/u1-first-slice/infrastructure-design/monitoring-design.md`)을 그대로 따르고, U2 동작을 볼 수 있는 서버 기록 이름과 남기지 않을 것만 더한다.

근거는 U2 기능 설계(`aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/functional-design/functional-spec.md`, `rules.md`), 컴포넌트 카탈로그(`inception/domain-design/components.md`), 계약(`inception/contract-design/contract-summary.md`)이다.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| 정원이 가득 차서 닫은 연결 수 | 서버 기록 `presence.garden_full` | 결혼식 전 시험이나 청첩장 발송 기간에 한 번이라도 나오면 `MAX_GUESTS`와 머신 크기를 다시 본다 | 50명 상한(FR4.3, BR6.1)이 실제로 걸리는지 본다 |
| 지금 정원 하객 수 | 서버 기록 `presence.joined`, `presence.left`(U1)와 C10 접속 현황 | 45명을 넘는 때가 잦으면 상한을 다시 본다 | 상한 근처인지 미리 안다 |
| 복구 코드 이어 하기 결과 | 서버 기록 `identity.recovery_resumed`, `identity.recovery_rejected`(이유: INVALID_CODE, LOCKED) | `LOCKED`가 하루 몇 번 넘게 나오면 누가 코드를 마구 넣는지 본다 | 잠금(BR5.2)이 제대로 도는지, 공격이 있는지 본다 |
| 복구 코드 발급 수 | 서버 기록 `identity.recovery_issued` | 한 하객이 짧은 시간에 여러 번 받으면 하객 앱의 자동 발급(BR3.4)이 되풀이되는지 본다 | 저장 공간이 막힌 브라우저에서 코드가 계속 바뀌는 일을 잡는다 |
| 정원 불러오기 실패 | 하객 앱이 다시 시도로 돌아왔을 때의 서버 기록은 없다. 실기기 점검으로 본다 | 실기기 4종 점검에서 G8이 맞게 나오는지 | G8(BR1.6)은 서버가 닿지 않을 때 나오는 화면이라 서버 기록으로 셀 수 없다 |

## Alerts

v1에는 사람을 깨우는 알람이 없다. U2가 더하는 알람도 없다. U1의 기본 메일 알림(머신 반복 재시작, 결제 금액, Neon 한도)을 그대로 쓴다.

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| 없음(U1 알림을 그대로 씀) | — | — | — |

청첩장 발송 기간(2027-01-01~01-10)에 하루 한 번 서버 기록을 볼 때 `presence.garden_full`과 `identity.recovery_rejected`(LOCKED)를 함께 본다.

## SLIs / SLOs

자동으로 재는 장치는 없다. 공개 전 점검에서 손으로 확인하는 기준이다.

| SLI | SLO target | Measurement window |
|---|---|---|
| 같은 브라우저로 다시 열면 닉네임 없이 G2로 들어가는 비율 | 실기기 4종 모두 성공 | 공개 전마다(AC2.4.1, NFR1) |
| 카카오톡에서 받은 코드를 Safari에 넣어 같은 하객으로 이어지는 비율 | iPhone과 Android에서 모두 성공 | 공개 전마다(AC2.5.3) |
| 30초 끊었다 되살린 뒤 같은 닉네임으로 다시 보이는 비율 | 실기기 4종 모두 성공 | 공개 전마다(AC3.3.2) |
| 페이지를 연 뒤 네트워크를 끊었을 때 G8이 나오는 비율 | 실기기 4종 모두 성공 | 공개 전마다(AC1.4.1, [Q4] A) |

## Logs & Tracing

- U1과 같다. 한 줄에 하나씩 JSON, 표준 출력, Fly가 모은다. 모든 줄에 `time`, `level`, `event`, `requestId`, 하객과 관련된 줄에는 `guestId`만 넣는다.
- U2 기록 이름: `identity.recovery_issued`, `identity.recovery_resumed`, `identity.recovery_rejected`(이유 코드), `identity.recovery_locked`, `presence.garden_full`.
- 남기지 않는 것(U1 목록에 더함): 복구 코드 원문, 입력한 코드(맞든 틀리든), 잠금용 쿠키 값, lockKey 해시, `RECOVERY_HASH_SECRET`. 틀린 코드도 남기지 않는다. 오타 하나 차이의 진짜 코드일 수 있기 때문이다.
- 분산 추적과 따로 만드는 대시보드는 없다(U1과 같다).

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/functional-design/functional-spec.md`, `rules.md`(BR1.6, BR3.4, BR5.2, BR6.1)
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/monitoring-design.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`, `inception/contract-design/contract-summary.md`(C10)
- `aidlc/spaces/default/memory/team.md`: Deployment

## Assumptions & Open Questions

- [assumption] Fly 기록 보관 기간이 7일 안팎이라는 U1의 가정을 그대로 쓴다.
