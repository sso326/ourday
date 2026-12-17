# U6 Festival 인프라 명세

U6은 U1이 만든 Fly 앱(`ourday-prod`, `ourday-preview`)과 Neon Postgres를 그대로 쓴다. 새 바깥 서비스, 새 테이블, 새 비밀값은 없다. U6 서버 코드는 같은 프로그램 안에 들어가고, 큰 화면 연결 상태만 서버 메모리에 둔다. 액자 내용은 U4(C8)와 U5(C9)가 이미 가진 데이터를 읽는다. 이 문서는 U1과 달라지는 것만 적는다.

설계 문서라서 실제 설정 파일과 코드는 코드 생성 단계에서 계획 승인을 받고 쓴다.

- 기능 설계: `aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/functional-spec.md`
- 컴포넌트: `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`(GardenOperations, GuestApp, AdminConsole, VenueScreen)
- 계약: `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`(C2, C3, C5, C6, C8, C9)
- 이번 단계 답: `infrastructure-design-questions.md` [Q1]

## 왜 이렇게 정했나

| 검토한 방식 | 결과 | 이유 |
|---|---|---|
| 같은 Fly 머신 한 대, 같은 프로그램, 저장 없음 | 채택 | 모든 Unit이 웹 앱 하나에 들어간다(unit-of-work.md). 큰 화면 연결 상태(VenueLink)는 서버가 한 대라서 메모리에 둬도 맞다 |
| 큰 화면 연결 상태를 Neon에 저장 | 기각 | 30초마다 쓰면 Neon이 잠들지 못해 계산 시간 한도에 닿는다. 서버가 다시 켜져도 30초 안에 다시 채워지므로 저장할 이유가 없다 |
| 환경을 새 설정값(`OURDAY_ENV`)으로 가르기 | 기각([Q1] B) | 두 사람이 Fly 앱 이름으로 가르기로 했다. 설정 파일과 비밀값이 늘지 않는다 |
| 큰 화면을 별도 앱이나 별도 주소로 띄우기 | 기각 | 관리자 쿠키(`Path=/admin`)와 같은 주소여야 관리자 확인이 된다(기능 설계 BR3.1, BR3.2). 같은 앱의 `/admin/venue`로 둔다 |

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| 실행 방식 | U1과 같은 Fly 머신 한 대(도쿄, 공유 CPU 1개, 512MB), 같은 프로그램 안에 U6 코드를 넣는다 | 크기를 바꿀 만한 처리가 없다. 액자 읽기는 C8·C9 질의 두 번이고 답은 100KB 안팎이다(아래 "부하") |
| 네트워크 | U1과 같다. Fly 프록시가 TLS를 끝내고 머신의 8080으로 보낸다. 새로 여는 포트는 없다 | 새 주소는 같은 앱 안의 경로뿐이다 |
| 새 경로 | 하객 `GET /api/festival/frame`. 관리 `GET /admin/venue`(큰 화면 페이지), `GET /admin/api/venue/frame`, `POST /admin/api/venue/heartbeat`, `GET /admin/api/festival/status`, `POST /admin/api/festival/start`. 실시간 `/admin/ws/garden`(U1에 더하는 경로) | 기능 설계 U6 API. 관리 쪽은 `/admin` 아래라 관리자 쿠키가 함께 간다(U3 BR1.3, BR1.9) |
| 실시간 연결 | `/admin/ws/garden`은 `/ws/garden`과 같은 연결 처리기를 쓰고 받는 역할만 venue로 다르다. 출처 확인(`ALLOWED_ORIGINS`)은 같다 | 기능 설계 변경 2. Fly 프록시는 경로와 상관없이 실시간 연결을 넘긴다 [assumption: 미리보기에서 확인] |
| 데이터 저장 | 새 테이블 없음. 데이터 구조 변경 없음 | entities.md: U6은 저장하지 않는다. 되돌리기(직전 버전 다시 배포)에 데이터 걱정이 없다 |
| 메모리 상태 | VenueLink(마지막 살아 있음 알림 시각) 하나. 서버가 다시 켜지면 비고, 큰 화면이 30초 안에 다시 채운다 | BR3.7 |
| 환경 판단 | `FLY_APP_NAME`이 `ourday-preview`면 preview, 다른 값이면 production. 없으면 `NODE_ENV`가 `production`이 아닐 때만 development | [Q1] B, 기능 설계 BR5.2. Fly는 머신마다 앱 이름을 넣어 준다 [assumption: Fly 문서로 확인] |
| 준비 상태 | 서버가 시작할 때 배포에 실린 승인 에셋 목록(빌드 때 카탈로그에서 approved만 복사한 목록)에서 FES-001~003을 찾는다. 목록 파일을 읽지 못하면 1초 간격으로 3번 다시 시도한다. 그래도 안 되면 production에서는 "준비 안 됨"으로 두고(시작 막힘), preview와 development에서는 준비 상태와 상관없이 시작할 수 있다. 어느 경우든 서버는 띄운다 | 기능 설계 BR5.1. project.md Mandated(한 Unit이 자기 데이터를 못 읽으면 그 기능만 끄고 서버는 띄운다). 목록은 이미지에 실려 있어 다시 읽어도 결과가 같을 가능성이 크다. 재시도는 일시적인 파일 읽기 실패만 덮고, 실제 대처는 이미지 다시 배포다(cicd-pipeline 되돌리기). 막히는 것은 운영의 Festival 시작뿐이고 정원 입장과 움직임은 그대로다 |
| 바인드 주소 | U1과 같다. 프로그램 기본값 `127.0.0.1`, 컨테이너 안에서만 `HOST=0.0.0.0` | NFR6. U6은 바인드 설정을 바꾸지 않는다 |
| IaC | U1과 같다. `fly.toml`과 `fly.preview.toml`은 바뀌지 않는다 | [Q1] B라서 새 환경 변수가 없다 |
| 환경 | 미리보기와 운영. 각자 컴퓨터와 CI는 development라 Festival을 언제나 켤 수 있다 | 테스트가 FES 승인 없이 돈다. 운영 판단은 테스트에서 `FLY_APP_NAME`을 넣어 확인한다 |
| 에셋 | Batch 04 에셋(매화 3단계, 꽃잎, 신랑·신부, FES-001~003)은 다른 승인 에셋과 같이 빌드 때 approved만 컨테이너에 실린다 | 기능 설계 "Batch 04 에셋". 에셋을 만드는 스크립트는 각자 컴퓨터에서 돌리며 배포되지 않는다 |

### 부하

| 항목 | 값 | 근거 |
|---|---|---|
| 하객 액자 읽기 | 하객 한 명이 바퀴마다 한 번. 바퀴가 길면 약 288초, 짧아도 30초에 한 번 이하. 하객 50명이면 초당 0.2~1.7번 | BR1.4. 정원 인원 상한 50명(U2) |
| 큰 화면 | 바퀴마다 액자 읽기 한 번, 30초마다 살아 있음 알림 한 번 | BR3.5, BR3.7 |
| 읽기 한 번의 일 | C2(메모리), C8 질의 한 번(최대 360줄), C9 질의 한 번과 서명된 주소 만들기 | C8은 꽃 자리 수가 상한이고 C9 상한은 U5가 질의에서 둔다 |
| 답 크기 | 메시지 360개 x 약 200B + 사진 목록. 100KB 안팎 | 압축하면 더 작다 |
| 사진 받기 | 하객 브라우저가 Tigris에서 바로 받는다. 같은 10분 구간 안에서는 주소가 같아 브라우저가 다시 받지 않는다 | U5 BR5.3. Fly 머신을 거치지 않는다 |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| Fly.io 머신 | compute | U1과 같다 | 배포하면 머신이 다시 시작된다. 하객 화면과 큰 화면은 다시 연결하고 따라잡는다(BR3.6). 결혼식 주간은 배포 멈춤 기간이다(team.md) |
| Fly 프록시 | load-balancer, TLS 종료 | U1과 같다 | `/admin/ws/garden` 실시간 연결도 통과한다 |
| Neon Postgres | database | U1과 같다. U6 테이블 없음 | Festival 동안 액자 읽기로 깨어 있는다. Festival은 한 시간 안팎이라 계산 시간 한도에 영향이 작다 |
| Tigris | object storage | U5와 같다. U6은 직접 부르지 않는다 | 액자 사진은 C9가 준 서명된 주소로 하객 브라우저가 받는다 |
| Fly 비밀값 | secrets | 더하는 것 없음 | U6은 새 비밀값을 쓰지 않는다. `FLY_APP_NAME`은 Fly가 넣는 비밀이 아닌 값이다 |

## Shared Infrastructure

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| Fly 앱 `ourday-prod`, `ourday-preview` | U1 | U2~U7 | 같은 프로그램 안. Unit끼리는 계약(C1~C10)으로만 부른다 |
| 정원 실시간 연결(`/ws/garden`, `/admin/ws/garden`) | U1 | U3·U4(보내기), U6(venue 확인 등록, 받기) | 경로마다 받는 역할을 U1이 나눈다. venue는 아무것도 보내지 못한다(C3 ROLE_CAN_SEND) |
| Neon 데이터베이스 | U1 | U2~U7 | U6은 테이블이 없다. C8·C9 함수로만 U4·U5 데이터를 읽는다 |
| Tigris 사진 버킷 | U5 | U6(C9 서명된 주소로 읽기만) | U6 서버는 버킷 접속값을 쓰지 않는다 |
| 승인 에셋 목록 | 빌드 단계(U1) | U6(준비 상태, Festival 그림) | approved만 실린다(FR13.1) |

## 비용

| 항목 | U6이 바꾸는 것 | 근거 |
|---|---|---|
| Fly 머신(운영, 미리보기) | 없음 | 크기와 켜 두는 방식 그대로 |
| Neon | 없음(무료 등급 안) | 새 테이블이 없고, 늘어나는 읽기는 Festival 한 시간 안팎뿐이다 |
| Tigris | 없음(무료 한도 안) | 액자 사진 받기가 늘지만 같은 구간 주소는 브라우저가 다시 받지 않는다. 하객 50명이 한 시간 동안 받아도 수천~1만 회로 월 무료 읽기 10만 회 안이다 [assumption] |
| 합계 | U5 인프라 설계의 월 합계(약 9,000원) 그대로 | 월 3만 원 이하(NFR4, project.md Mandated) |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/functional-spec.md`: U6 API, 흐름, 공유 계약 변경, Batch 04 에셋
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/rules.md`: BR1.4, BR3.1~BR3.7, BR5.1~BR5.3
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: GardenOperations, VenueScreen, 외부 의존(실시간 메시지 서비스, 에셋 카탈로그)
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C3 채널 역할, C8, C9
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/infrastructure-specification.md`: Fly 앱, 머신 크기, 도메인, 허용 출처
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/infrastructure-design/infrastructure-specification.md`: Tigris, 서명된 주소, 비용 표
- `fly.toml`, `fly.preview.toml`: 두 앱의 설정이 같고 `[env]`에 환경 구분 값이 없음
- `infrastructure-design-questions.md` [Q1]

## Assumptions & Open Questions

- [assumption] Fly는 머신에 `FLY_APP_NAME`을 넣어 준다. 코드 생성 전에 Fly 문서로 확인한다.
- [assumption] Fly 프록시는 `/admin/ws/garden` 실시간 연결을 `/ws/garden`과 똑같이 넘긴다. 미리보기 배포 뒤 확인한다.
- [assumption] Tigris 읽기 횟수는 리허설에서 Fly 대시보드로 확인한다.
- 이번 단계에서 열린 질문은 없다.
