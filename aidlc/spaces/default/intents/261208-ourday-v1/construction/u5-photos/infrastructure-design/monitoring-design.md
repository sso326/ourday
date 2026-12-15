# U5 사진 모니터링 설계

v1에는 운영 모니터링·알람과 장애 대응 런북을 두지 않는다(team.md Deployment). U5도 U1·U3·U4처럼 돈 들지 않는 서버 기록과 Fly·Neon 기본 화면을 쓰고 여기에 Fly 대시보드의 Tigris 사용량을 더한다. 이 문서는 U5가 서버 기록에 더하는 사건과 두 사람이 손으로 확인할 것을 정한다.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| 사진 올리기 성공 | 서버 기록 `photos.uploaded`(photoId, guestId, bytes, width, height, alreadyUploaded) | 공개 뒤 첫날 늘어나는지 본다 | 하객이 실제로 올리고 있는지 확인한다. 대기 수는 관리 화면 사진 탭에서도 보인다 |
| 올리기 거절 | 서버 기록 `photos.upload_rejected`(code: CONSENT_REQUIRED, TOO_LARGE, INVALID_FORMAT, RATE_LIMITED, UPLOADS_CLOSED, MODE_CLOSED) | 한 코드가 몰리면 살펴본다 | INVALID_FORMAT이 늘면 어떤 브라우저가 HEIC를 그대로 보내고 있다는 뜻일 수 있다([Q2] B). CONSENT_REQUIRED는 화면을 우회한 요청이다 |
| 동시 처리 초과 | 서버 기록 `photos.busy`(waitedMs) | 하루 몇 건은 괜찮다. 계속 나오면 상한(2장)을 다시 본다 | 하객이 "올리지 못했어요"를 본다(BR2.7) |
| 파일 받기 60초 초과 | 서버 기록 `photos.read_timeout`(warn, 받은 바이트 수만) | 가끔은 느린 연결이다. 자주 나오면 60초나 자리 수를 다시 본다 | 그 하객이 "올리지 못했어요"와 "다시 시도"를 본다(BR2.7) |
| 배포 환경의 메모리 저장소 | 서버 기록 `photos.storage_unconfigured`(error, 이유만) | 한 번이라도 나오면 Tigris 비밀값을 넣는다 | 사진 기능이 꺼지고 정원은 그대로다 |
| 저장소 실패 | 서버 기록 `photos.store_failed`(operation: put, sign, delete), 수준 error | 1건이라도 있으면 그날 안에 Tigris 상태를 본다 | 올리기와 사진 모음이 STORAGE_UNAVAILABLE이 된다. 정원 입장과 움직임은 그대로다 |
| 기록 없는 파일 | 서버 기록 `photos.orphan_file`(objectKey) | 0건. 있으면 전체 삭제 때 지워지므로 급하지 않다 | 기록 쓰기와 파일 지우기가 함께 실패한 경우다(BR2.6) |
| 검토 | 서버 기록 `photos.reviewed`(photoId, adminId, from, to) | 관리자가 한 일만 있는지 본다 | Photo에는 마지막 검토만 남는다. 기록에는 전부 남는다 |
| 사진 받기 스위치 | U3 서버 기록(정원 상태 변경)과 `photos.uploads_toggled`(adminId, open) | 바꾼 사람이 두 사람 가운데 하나인지 본다 | 멈춘 것을 잊으면 하객이 계속 "지금은 사진을 받지 않습니다"를 본다 |
| 서버 메모리 | Fly 대시보드 메모리 그래프 | 결혼식 전 시험에서 사진 두 장 동시 올리기 때 400MB를 넘지 않는다 | 512MB 머신에서 정원과 사진 처리가 함께 돈다(infrastructure-specification "사진 처리의 메모리") |
| Tigris 사용량 | Fly 대시보드의 Tigris 사용량(저장, 읽기·쓰기 횟수) | 달 중간에 읽기 5만 회, 쓰기 5천 회를 넘지 않는지 본다 | 무료 한도의 절반이다. 넘어도 요금은 몇백 원이지만 큰 화면이 예상보다 자주 다시 받고 있다는 신호다 |
| 삭제 단계 등록 | U3 서버 시작 기록 `deletion.steps_registered` | U5가 들어간 뒤에는 `photos.photos`가 목록에 있어야 한다 | 단계가 빠진 채 지우면 사진 기록과 파일이 남는다 |

## Alerts

사람을 깨우는 알람은 없다(team.md Deployment). U1의 메일 알림(머신 반복 재시작, 청구 금액, Neon 한도)을 그대로 쓴다. Tigris 요금은 Fly 청구서에 붙으므로 U1의 청구 금액 알림이 함께 받는다. U5가 더하는 알람은 없다.

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| (새 알람 없음) | — | — | — |

대신 아래를 손으로 확인한다.

| 언제 | 누가 | 확인할 것 |
|---|---|---|
| 배포마다(운영 확인 단계) | 배포한 사람 | 사진 시트를 열어 승인 사진이 보이고 서명된 주소가 열린다. 삭제 단계 목록에 `photos.photos`가 있다 |
| 사진이 안 보이거나 "올리지 못했어요"가 이어질 때 | 본 사람 | 서버 기록에서 `photos.store_failed`를 찾는다. 있으면 Fly 대시보드에서 Tigris 상태를 본다 |
| 청첩장 발송 기간(2027-01-01~01-10) | 두 사람 | 하루 한 번 사진 탭의 대기 묶음을 비운다. 사진 받기 스위치가 "받는 중"인지 본다 |
| 결혼식 당일(2027-02-27) | 신부 | 사진 탭을 열어 두고 대기 사진을 승인한다. 큰 화면 액자에 승인 사진이 나오는지 본다(U6) |
| 하객 삭제 뒤 | 지운 사람 | 관리 사진 탭과 다른 휴대폰의 사진 시트에서 그 하객의 사진이 없는지 본다(AC8.2.1) |

## SLIs / SLOs

v1에는 자동으로 재는 장치가 없다. CI 테스트와 결혼식 전 시험에서 확인하는 기준이다.

| SLI | SLO target | Measurement window |
|---|---|---|
| 승인 전·거절 사진의 주소나 ID가 하객 응답·C9에 나간 건수 | 0건(AC5.2.1, AC5.2.3) | 접근 권한 테스트, PR마다 |
| 서명 없이 저장소 주소를 열었을 때 열린 건수 | 0건(AC5.2.4) | 미리보기 배포 뒤 손 확인(버킷 공개 읽기 꺼짐) |
| 같은 uploadKey로 다시 보냈을 때 남은 사진 수 | 1장(AC5.1.4) | 실패 상황 테스트, PR마다 |
| 저장한 사진에 위치 정보가 남은 건수 | 0건(AC5.1.3) | 도메인 테스트, PR마다 |
| 승인한 사진이 열린 사진 시트에 보이기까지 | 30초 이내(BR4.3) | 실기기 점검 때 |
| 관리 사진 기능을 관리자 아닌 요청이 부르면 거절 | 100%(FR11.2) | 접근 권한 테스트, PR마다 |

## Logs & Tracing

- U1과 같은 형식이다. 한 줄에 하나씩 JSON으로 표준 출력에 남기고 Fly가 모은다. 모든 줄에 `time`, `level`, `event`, `requestId`가 있다.
- 하객과 관련된 줄에는 `guestId`만, 관리자와 관련된 줄에는 `adminId`만 넣는다.
- 남기지 않는 것: 닉네임, 올린 파일의 원래 이름, 서명된 주소, 사진 내용(BR9.1). 서명된 주소는 그 자체로 사진을 여는 열쇠라 기록에 남기면 보관 기간 동안 사진이 새어 나갈 수 있다. 저장소 이름(objectKey)은 photoId로 만들므로 남겨도 된다.
- 분산 추적과 따로 만드는 대시보드는 없다. 관리 사진 탭의 묶음별 개수가 두 사람에게 필요한 상태판이 된다.

## Sources

- `functional-design/rules.md`(이 Unit): BR2.3, BR2.6, BR2.7, BR4.3, BR4.5, BR5.1, BR5.3, BR9.1
- `infrastructure-specification.md`(이 Unit): 사진 처리의 메모리, Tigris, 비용
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/infrastructure-design/monitoring-design.md`: 기록 형식, 손 확인 표
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: AC5.1.3, AC5.1.4, AC5.2.1, AC5.2.3, AC5.2.4, AC8.2.1
- `aidlc/spaces/default/memory/team.md`: Deployment

## Assumptions & Open Questions

- [assumption] 메모리 400MB, Tigris 읽기 5만 회·쓰기 5천 회 확인 기준은 대략 잡은 제안(Proposed)이다.
- [assumption] Fly 대시보드에서 Tigris 사용량을 볼 수 있다고 보았다. 안 되면 Tigris 콘솔에서 본다(코드 생성 때 확인).
