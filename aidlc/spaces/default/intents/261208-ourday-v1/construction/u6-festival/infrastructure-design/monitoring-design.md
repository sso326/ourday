# U6 Festival 모니터링 설계

v1에는 운영 모니터링·알람과 장애 대응 런북을 두지 않는다(team.md Deployment). 결혼식 당일 대비는 두 가지뿐이다. 청첩장 서비스로 예식 정보를 확인하게 하는 것과, Festival을 끄고 다시 켤 수 있게 하는 것이다. U6도 U1~U5처럼 돈 들지 않는 서버 기록과 Fly·Neon 기본 화면을 쓴다. 이 문서는 U6이 서버 기록에 더하는 사건과 두 사람이 손으로 확인할 것을 정한다. 기록에는 메시지 본문, 닉네임, 사진 주소, 관리자 쿠키를 남기지 않는다(U3 BR1.10과 같은 방식).

- 기능 설계: `aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/functional-spec.md`
- 컴포넌트: `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`
- 계약: `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| Festival 시작 | 서버 기록 `festival.start`(adminId, result: ok, FESTIVAL_NOT_READY, MODE_TRANSITION_NOT_ALLOWED) | 결혼식 당일 한 번. FESTIVAL_NOT_READY가 운영에서 나오면 FES 승인이나 배포를 확인한다 | 누가 언제 켰는지 남는다. 끄기·되돌리기·Memory 전환은 U3 기록에 남는다 |
| 준비 상태 | 서버 시작 기록 `festival.readiness`(environment, missingAssets, catalogReadFailed) | 운영 배포 뒤 missingAssets가 비어 있어야 결혼식 날 켤 수 있다 | 환경 판단(BR5.2)과 FES 승인이 맞게 들어갔는지 배포 직후 확인한다 |
| 액자 읽기 실패 | 서버 기록 `festival.frame_failed`(who: guest, venue, code), 수준 error | 1건이라도 있으면 Neon·U4 상태를 본다 | 메시지를 못 읽으면 액자가 지난 목록으로만 돈다(BR1.4, BR1.7) |
| 액자 사진 없이 답함 | 서버 기록 `festival.photos_unavailable`(warn) | Festival 중 계속 나오면 Tigris 상태를 본다 | 액자가 메시지만으로 돈다(BR1.7). U5 `photos.store_failed`와 함께 본다 |
| 큰 화면 연결 | 모드 탭의 "큰 화면 연결됨/끊김"(VenueLink), 서버 기록 `festival.venue_seen`은 남기지 않는다(30초마다라 기록이 넘친다). 끊김이 시작될 때와 다시 붙을 때만 `festival.venue_link`(connected)로 남긴다 | Festival 중 "끊김"이면 예식장 담당자가 큰 화면을 새로 고친다 | 사람이 보는 화면이 곧 감시다(BR3.7) |
| venue 연결 거절 | U1 실시간 연결 기록의 NOT_AUTHORIZED 중 경로 `/admin/ws/garden` | 큰 화면을 연 때 말고 나오면 살펴본다 | 로그인 없이 큰 화면 연결을 시도한 것이다(BR3.2) |
| 서버 메모리 | Fly 대시보드 메모리 그래프 | Festival 리허설에서 하객 기기 여러 대와 큰 화면을 붙인 채 400MB를 넘지 않는다 | 512MB 머신에서 정원, 사진, 액자가 함께 돈다 |

## Alerts

사람을 깨우는 알람은 없다(team.md Deployment). U1의 메일 알림(머신 반복 재시작, 청구 금액, Neon 한도)을 그대로 쓴다. U6이 더하는 알람은 없다. 결혼식 당일에는 모드 탭이 곧 상황판이다.

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| (U1 그대로) 머신 반복 재시작 | Fly가 보내는 메일 | 높음 | 두 사람 메일 |
| 모드 탭 "큰 화면 끊김" | 마지막 살아 있음 알림이 60초를 넘음 | 당일만 중간 | 모드 탭을 보고 있는 관리자 |
| 모드 탭 "운영에서는 시작할 수 없어요" | 운영 준비 상태가 막힘 | 결혼식 전 높음 | 모드 탭을 연 관리자. 배포 직후 확인 항목에 넣는다(cicd-pipeline) |

## SLIs / SLOs

결혼식 하루를 위한 목표라서 30일 단위 값 대신 리허설과 당일 확인으로 잰다.

| SLI | SLO target | Measurement window |
|---|---|---|
| Festival 켜기·끄기가 하객 화면에 반영되는 시간 | 두 기기 모두 10초 안(FR9.4, AC6.1.2) | 리허설(2027-02-15 이전)과 당일, 켜고 끌 때마다 |
| 큰 화면이 모드 변화를 따라잡는 시간 | 실시간 알림을 받으면 10초 안, 놓쳐도 다음 바퀴 끝(약 5분) 안(BR3.5) | 리허설에서 연결을 끊었다 붙여 확인 |
| 액자에 숨긴 메시지·승인 전 사진이 나온 횟수 | 0회(FR9.5) | 자동 테스트(매 PR)와 리허설 |
| 액자 읽기 성공률 | Festival 동안 실패 기록 0건 | 당일 Festival 시간 |

### 언제 기록을 보나

알람이 없으므로 기록을 보는 때를 정해 둔다. Fly 기록 화면은 오래 보관하지 않으므로 그때그때 본다.

| 때 | 볼 것 |
|---|---|
| 운영 배포 직후(cicd-pipeline 9단계) | `festival.readiness`의 environment와 missingAssets |
| 미리보기 리허설과 결혼식 당일, Festival을 끈 직후 | `festival.frame_failed`, `festival.photos_unavailable`, `festival.venue_link` |
| 결혼식 당일 Festival 동안 | 기록 대신 모드 탭(모드, 접속 수, 큰 화면 연결, 시작 가능 여부)을 본다 |

## Logs & Tracing

- 서버 기록은 U1과 같은 한 줄 JSON 기록을 Fly 기록 화면으로 본다. 분산 추적은 쓰지 않는다(서버가 한 대다).
- U6 사건 이름은 `festival.*`로 시작한다. 하객 식별자는 남기지 않고, 관리자는 adminId만 남긴다.
- 대시보드는 따로 만들지 않는다. 결혼식 당일 관리자 휴대폰의 모드 탭(모드, 접속 수, 큰 화면 연결)이 상황판 역할을 한다.

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/functional-spec.md`, `rules.md`: BR1.4, BR1.7, BR3.2, BR3.5, BR3.7, BR5.1, BR5.2
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: VenueScreen "연결이 끊겨도 마지막 화면 유지"
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C3, C8, C9
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/infrastructure-design/monitoring-design.md`: 기록 방식, U1 메일 알림
- `infrastructure-specification.md`

## Assumptions & Open Questions

- [assumption] 큰 화면 연결 상태 기록은 바뀔 때만 남긴다. 30초마다 남기면 Fly 기록 보관량을 금방 채운다.
- 결혼식 당일 누가 모드 탭과 큰 화면을 볼지는 결혼식 운영 계획에서 정한다(기능 설계 Unresolved).
