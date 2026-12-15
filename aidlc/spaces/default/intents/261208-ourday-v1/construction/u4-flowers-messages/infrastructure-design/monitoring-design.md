# U4 꽃·메시지 모니터링 설계

v1에는 운영 모니터링·알람과 장애 대응 런북을 두지 않는다(team.md Deployment). U4도 U1·U3과 같이 돈 들지 않는 서버 기록과 Fly·Neon 기본 화면만 쓴다. 이 문서는 U4가 서버 기록에 더하는 사건과, 결혼식 전에 두 사람이 손으로 확인할 것을 정한다.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| 꽃 목록 불러오기 | 서버 시작 기록 `flowers.loaded`(flowers, messages, hiddenMessages, spots, candidates) | 배포마다 spots가 360이고 candidates가 360 이상인지, flowers가 직전과 같은지 본다 | 지도나 자리 계산이 바뀌면 여기서 먼저 드러난다(BR1.1). 꽃 수가 줄었으면 목록을 잘못 읽은 것이다 |
| 자리 맞춰 보기 실패 | 서버 시작 기록 `flowers.spot_mismatch`(spotIds) | 0건. 있으면 서버가 뜨지 않는다 | 지도를 바꾼 PR이 이미 심은 꽃의 자리를 없앴다는 뜻이다(BR1.5) |
| 꽃 목록 다시 읽기 | 서버 시작 기록 `flowers.load_retry`(attempt, code) | 가끔 1건은 괜찮다. 배포마다 나오면 Neon이 늦게 깨는지 본다 | 다시 읽어 성공했으면 꽃 기능은 평소대로다(BR1.6) |
| 꽃 기능 꺼짐 | 서버 시작 기록 `flowers.disabled`(attempts, code), 수준 error | 0건. 있으면 Neon이 돌아왔는지 보고 Fly에서 머신을 다시 시작한다 | 꺼진 동안 하객은 꽃 없는 정원을 보고 꽃을 심지 못한다. 저절로 다시 켜지지 않는다(BR1.6) |
| 꽃 심기 | 서버 기록 `flowers.planted`(flowerId, spotId, guestId, hasMessage) | 결혼식 전 시험과 공개 뒤 첫날에 늘어나는지 본다 | 하객이 실제로 심고 있는지 확인한다. 꽃 수 자체는 관리 홈 숫자 요약(C8 countFlowers)으로도 보인다 |
| 자리 충돌, 가득 참 | 서버 기록 `flowers.spot_taken`, `flowers.full` | 자리 충돌이 잦으면 빈 자리 표시(BR1.4)가 늦게 바뀌는지 본다. 가득 참은 1건이라도 있으면 두 사람에게 알린다 | 360송이가 다 찬 것은 기능 설계가 막아 두었지만 두 사람이 알아야 할 일이다 |
| 메시지 쓰기 거절 | 서버 기록 `messages.rejected`(code: MESSAGE_TOO_LONG, MESSAGE_INVALID, TOO_MANY_WRITES, MESSAGE_HIDDEN) | 특정 코드가 몰리면 살펴본다 | 화면 글자 수와 서버 판정이 어긋나면 MESSAGE_TOO_LONG이 늘어난다(BR3.1). TOO_MANY_WRITES가 몰리면 누가 글을 몰아 쓰고 있다는 신호다 |
| 숨기기 | 서버 기록 `messages.hidden`, `messages.shown`(messageId, adminId) | 관리자가 한 일만 있는지 본다 | 누가 언제 숨겼는지는 메시지에 마지막 한 번만 남는다. 기록에는 전부 남는다 |
| 알림 실패 | 서버 기록 `flowers.broadcast_failed`(type, flowerId) | 1건이라도 있으면 그 시각 전후의 하객 화면을 본다 | 알림을 놓친 화면은 다시 연결하거나 화면으로 돌아올 때까지 옛 상태에 머문다(BR2.7, BR3.6) |
| 저장 실패 | 서버 기록 `flowers.store_failed`(operation) | 1건이라도 있으면 그날 안에 원인을 본다 | 저장이 실패하면 메모리도 바뀌지 않아 하객은 "다시 시도해 주세요"를 본다. Neon 한도나 연결 문제일 수 있다 |
| 삭제 단계 등록 | U3 서버 시작 기록 `deletion.steps_registered` | U4가 들어간 뒤에는 `records.flowers-messages`가 목록에 있어야 한다 | 단계가 빠진 채 지우면 꽃과 메시지가 남는다(U3 monitoring-design) |
| Neon 계산 시간 | Neon 콘솔 사용량 | 달 중간에 50 CU-시간을 넘지 않는지 본다 | 꽃 목록을 메모리에 둔 효과([Q1] A)가 실제로 나는지 확인한다. 넘으면 U1의 정리 주기 문제(`docs/setup/u1-infra-setup.md`)부터 본다 |

## Alerts

사람을 깨우는 알람은 없다(team.md Deployment). U1의 메일 알림(머신 반복 재시작, 청구 금액, Neon 한도)을 그대로 쓰고 U4가 더하는 알람은 없다.

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| (새 알람 없음) | — | — | — |

대신 아래를 손으로 확인한다.

| 언제 | 누가 | 확인할 것 |
|---|---|---|
| 배포마다(운영 확인 단계) | 배포한 사람 | 서버 시작 기록의 `flowers.loaded` 숫자가 직전과 맞고 `flowers.disabled`가 없다. 휴대폰으로 정원에 들어가 꽃이 그대로 있다 |
| 정원에 꽃이 안 보이거나 "꽃을 불러오면 심을 수 있어요"만 보일 때 | 본 사람 | 서버 기록에서 `flowers.disabled`를 찾는다. 있으면 Neon 콘솔에서 데이터베이스가 돌아왔는지 보고 Fly에서 머신을 다시 시작한 뒤 `flowers.loaded`를 확인한다 |
| 청첩장 발송 첫날(2027-01-01~) | 두 사람 | 관리 홈의 꽃 수가 늘고, 메시지 탭에 숨길 메시지가 있는지 하루 한 번 본다 |
| 결혼식 주간 시작(2027-02-20) | 신부 | 메시지 탭에서 숨긴 것만 거르기로 숨긴 메시지를 다시 본다. 실수로 숨긴 것이 있으면 다시 보이게 한다 |
| 하객 삭제 뒤 | 지운 사람 | 다른 휴대폰에서 정원을 다시 열어 그 하객의 꽃이 없는지 본다(AC8.2.1 단서) |

## SLIs / SLOs

v1에는 자동으로 재는 장치가 없다. CI 테스트와 결혼식 전 시험에서 확인하는 기준이다.

| SLI | SLO target | Measurement window |
|---|---|---|
| 한 하객이 심은 꽃이 다른 하객 화면에 보이기까지 | 2초 이내(AC4.1.2) | CI 두 클라이언트 실시간 테스트는 PR마다, 실기기는 공개 전 점검 때 |
| 숨긴 메시지 본문이 하객 쪽으로 나간 건수 | 0건(AC4.5.2) | 접근 권한 테스트, PR마다 |
| 남의 꽃 메시지를 고친 건수 | 0건(AC4.3.4) | 접근 권한 테스트, PR마다 |
| 관리 메시지 기능을 관리자 아닌 요청이 부르면 거절 | 100%(AC4.5.4) | 접근 권한 테스트, PR마다 |

## Logs & Tracing

- U1과 같은 형식이다. 한 줄에 하나씩 JSON으로 표준 출력에 남기고 Fly가 모은다. 모든 줄에 `time`, `level`, `event`, `requestId`가 있다.
- 하객과 관련된 줄에는 `guestId`만 넣고 닉네임은 넣지 않는다. 관리자와 관련된 줄에는 `adminId`만 넣는다.
- 남기지 않는 것: 메시지 본문. 거절된 메시지도 길이와 코드만 남긴다. 숨길 만한 글이 서버 기록에 남으면 숨기기로 지울 수 없고 하객 삭제 뒤에도 기록 보관 기간 동안 남기 때문이다.
- 분산 추적과 따로 만드는 대시보드는 없다. 관리 홈의 꽃 수와 메시지 탭이 두 사람에게 필요한 상태판 역할을 한다.

## Sources

- `functional-design/rules.md`(이 Unit): BR1.1, BR1.4, BR1.5, BR2.5, BR2.7, BR3.1, BR3.3, BR3.6, BR4.2, BR4.4
- `functional-design/functional-spec.md`(이 Unit): W6, 자동 테스트
- `infrastructure-specification.md`(이 Unit): 메모리 목록, [Q1] A
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/infrastructure-design/monitoring-design.md`: 기록 형식, 등록된 삭제 단계
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: AC4.1.2, AC4.3.4, AC4.5.2, AC4.5.4, AC8.2.1
- `docs/setup/u1-infra-setup.md`: Neon 계산 시간
- `aidlc/spaces/default/memory/team.md`: Deployment

## Assumptions & Open Questions

- [assumption] 계산 시간 확인 기준 50 CU-시간(한 달 한도의 절반)은 달 중간에 보는 대략의 기준으로 잡은 제안(Proposed)이다.
- [assumption] 메시지 본문을 기록에 남기지 않는 것은 제안(Proposed)이다. 문제 메시지는 관리 메시지 탭에서 보면 되므로 운영에 지장이 없다고 보았다.
