# U1 첫 조각 모니터링 설계

v1에서는 운영 모니터링·알람과 장애 대응 런북을 만들지 않기로 했다(team.md Deployment). 그래서 이 문서는 두 가지만 정한다. 돈을 들이지 않고 이미 주어지는 것(Fly와 Neon의 기본 화면, 서버 기록)을 어떻게 쓸지, 그리고 서버 기록에 무엇을 남기고 무엇을 남기지 않을지다. 결혼식 당일 대비는 청첩장 서비스로 예식 정보를 보게 하는 것과 Festival을 끄고 켜는 것 두 가지뿐이다.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| 머신 상태 확인 성공 | Fly 상태 확인(`GET /healthz`) | 연속 실패하면 Fly가 머신을 다시 시작한다 | 서버 하나라 멈추면 정원 전체가 멈춘다 |
| 머신 메모리 사용 | Fly 기본 대시보드 | 400MB(512MB의 약 80%)를 넘는 일이 잦으면 크기를 올린다 | 접속 상태를 메모리에 둔다(BR5.11) |
| 동시 접속 하객 수 | 서버 기록 `presence.joined`, `presence.left` | 정원 인원 상한(FR4.3, Unresolved)에 가까워지는지 본다 | 상한을 정할 때 근거로 쓴다 |
| 움직임 전달 시간 | 실시간 테스트(CI)와 실기기 점검 | 2초 이내(FR4.2) | 첫 조각이 보여 줘야 하는 핵심 결과다 |
| 거절된 움직임 수 | 서버 기록 `presence.move_rejected`(이유별) | 정상 이용에서 걸음 속도 거절이 잦으면 BR5.7의 여유값을 늘린다 | BR5.7 여유값은 Proposed다 |
| 등록 실패 수 | 서버 기록 `identity.register_failed`(오류 코드별) | `RATE_LIMITED`, `FORBIDDEN_ORIGIN`이 갑자기 늘면 살펴본다 | 카카오톡 앱 안 브라우저가 출처를 다르게 보낼 가능성을 조기에 잡는다 |
| 바깥으로 나간 데이터 양 | Fly 사용량 화면 | 월 10GB를 넘으면 C3 1초 최대 횟수를 낮출지 본다 | 월 3만 원 상한(NFR4) |
| Neon 사용량 | Neon 콘솔 | 무료 한도의 80% | 한도를 넘으면 데이터베이스가 멈출 수 있다 |

## Alerts

v1에는 사람을 깨우는 알람이 없다. 아래는 서비스가 기본으로 보내는 메일을 받기만 하는 것이다.

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| 머신 반복 재시작 | Fly가 보내는 상태 알림(기본 기능이 있으면) | P3 | 두 사람의 이메일 |
| 결제 금액 | Fly 청구서, 월 1만 5천 원(상한의 절반)을 넘으면 원인을 본다 | P3 | 진용의 이메일 |
| Neon 무료 한도 근접 | Neon 사용량 안내 메일 | P3 | 진용의 이메일 |

청첩장 발송 기간(2027-01-01~01-10)과 결혼식 주간(2027-02-20~02-27)에는 두 사람 중 한 명이 하루 한 번 Fly 대시보드와 서버 기록을 직접 본다.

## SLIs / SLOs

v1에는 이 수치를 자동으로 재는 장치가 없다. 공개 전 점검과 결혼식 전 시험에서 손으로 확인하는 기준이다.

| SLI | SLO target | Measurement window |
|---|---|---|
| 정원 링크를 열어 정원이 뜨는 비율 | 실기기 4종 점검에서 4종 모두 성공 | 공개 전마다(NFR1, X-04) |
| 다른 하객의 움직임이 보이기까지 걸린 시간 | 2초 이내 | CI 실시간 테스트는 PR마다, 실기기는 공개 전마다(FR4.2) |
| 운영 배포 뒤 정원 확인 | 두 기기가 같은 정원에서 서로 보이면 성공. 실패하면 직전 버전으로 되돌린다 | 운영 배포마다(team.md Deployment) |

## Logs & Tracing

- 서버는 한 줄에 하나씩 JSON으로 표준 출력에 기록한다. Fly가 모아서 보여 준다. 보관 기간은 Fly 기본값을 따르고 따로 저장소로 옮기지 않는다.
- 모든 줄에 `time`, `level`, `event`, `requestId`를 넣는다. 하객과 관련된 줄에는 `guestId`만 넣는다.
- 기록에 남기지 않는 것: 접근 정보 비밀값, 쿠키 헤더 전체(BR4.5, BR4.8), 하객 주소 원문(BR4.4), 닉네임, 데이터베이스 접속 주소. 닉네임은 화면에 보이는 개인 정보라 오류를 볼 때도 `guestId`로 찾는다.
- 하객 기록을 지우면(C7) 그 하객의 `guestId`가 남은 기록은 Fly 보관 기간이 지나면서 사라진다. 기록 보관 기간이 삭제 기한 7일(NFR7)보다 길면 코드 생성 전에 다시 본다.
- 분산 추적은 쓰지 않는다. 서버가 하나라 `requestId`로 충분하다.
- 따로 만드는 대시보드는 없다. Fly 기본 대시보드(머신 상태, 메모리, 요청 수)와 Neon 콘솔을 쓴다.

## Sources

- `aidlc/spaces/default/memory/team.md`: Deployment(모니터링 범위, 배포 멈춤 기간, 운영 배포 뒤 확인)
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/rules.md`: BR4.4, BR4.5, BR4.8, BR5.7, BR5.11
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: NFR1, NFR4, NFR7, FR4.2, FR4.3
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/infrastructure-specification.md`

## Assumptions & Open Questions

- [assumption] Fly의 상태 알림 메일과 사용량 화면, Neon의 한도 안내 메일이 기본 기능으로 있다고 보았다. 코드 생성 전에 확인하고, 없으면 하루 한 번 직접 보는 것으로 대신한다.
- [assumption] Fly 기록 보관 기간이 7일 안팎이라고 보았다. 더 길면 하객 삭제(NFR7)와 맞는지 다시 본다.
- Unresolved: 정원 인원 상한(FR4.3). 동시 접속 기록을 보고 정한다.
