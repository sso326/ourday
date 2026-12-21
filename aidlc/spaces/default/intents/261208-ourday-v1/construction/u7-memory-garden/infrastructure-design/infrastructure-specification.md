# U7 Memory Garden 인프라 명세

U7은 U1이 만든 Fly 앱(`ourday-prod`, `ourday-preview`)과 Neon Postgres, U5의 Tigris 사진 버킷을 그대로 쓴다. 새 바깥 서비스, 새 테이블, 새 비밀값은 없다. U7 서버 코드는 같은 프로그램 안에 들어간다. 이 Unit에는 NFR 설계 문서가 없어 기능 설계와 이미 정한 인프라(U1~U6 인프라 명세)를 근거로 삼는다. 이 문서는 U1과 달라지는 것만 적는다.

U7만의 특징은 기간이다. Memory Garden은 결혼식 뒤 2028-02-27까지 열려 있고, 관리자는 2028-02-28~03-06 사이에 모두 지우기를 실행한다(기능 설계 BR4.1, BR4.2, BR4.8). 그래서 운영 서버를 그때까지 싸게 유지하는 방법과, 오래 걸릴 수 있는 지우기를 안전하게 돌리는 방법이 이 문서의 중심이다.

설계 문서라서 실제 설정 파일과 코드는 코드 생성 단계에서 계획 승인을 받고 쓴다.

- 기능 설계: `aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/functional-spec.md`
- 컴포넌트: `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`(DataRetention, GardenOperations, GuestApp, AdminConsole)
- 계약: `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`(C2, C4, C5, C6, C7, E1)
- 이번 단계 답: `infrastructure-design-questions.md` [Q1], [Q2]

## 왜 이렇게 정했나

| 검토한 방식 | 결과 | 이유 |
|---|---|---|
| 같은 Fly 앱, 같은 프로그램, 새 저장 없음 | 채택 | 모든 Unit이 웹 앱 하나에 들어간다(unit-of-work.md). 지운 기록은 U3 DeletionRecord가 이미 담는다 |
| Memory Garden 뒤 운영을 늘 켜 두기 | 기각([Q1] B) | 하객이 가끔 들어오는 기간에 머신 값이 그대로 나간다. 예약 작업이 없어 잠들어도 놓치는 일이 없다 |
| Memory Garden 뒤 운영을 아무도 없으면 멈추게 하기 | 채택([Q1] B) | 미리보기가 이미 이렇게 돈다. 첫 방문자가 몇 초 기다리는 대신 머신 값이 쓴 시간만큼만 나간다 |
| 모두 지우기를 요청 한 번 안에서 끝내기 | 기각([Q2] A) | 사진 파일 수백 개를 지우는 동안 응답이 늦어지거나 서버가 내려가면 "진행 중"과 "멈춤"을 가를 수 없다(기능 설계 검토 R-05) |
| 모두 지우기를 서버 안에서 따로 돌리고 상태를 읽기 | 채택([Q2] A) | 요청은 바로 답하고, 관리 탭이 상태를 읽는다. 각 단계가 다시 돌려도 결과가 같아 중간에 멈춰도 이어 갈 수 있다(U3 규칙 4.3) |
| 예약 작업(Fly 예약 머신, 바깥 크론)으로 자동 지우기 | 기각(기능 설계 Q4 B) | 두 사람이 관리자 실행을 골랐다. 자원과 비밀값이 늘지 않는다 |

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| 실행 방식 | U1과 같은 Fly 머신 한 대(도쿄, 공유 CPU 1개, 512MB), 같은 프로그램 안에 U7 코드를 넣는다 | U7의 일은 화면 조각, 작별 페이지, 지우기 한 번이다. 크기를 바꿀 처리가 없다 |
| 운영 켜 두는 방식(결혼식까지) | 지금처럼 늘 켜 둔다(`auto_stop_machines = "off"`, `min_machines_running = 1`) | 청첩장 발송부터 결혼식까지 실시간 정원이 바로 떠야 한다 |
| 운영 켜 두는 방식(Memory Garden 뒤) | 아무도 없으면 멈춘다(`auto_stop_machines = "stop"`, `min_machines_running = 0`, `auto_start_machines = true`). 결혼식 주간 배포 멈춤(2027-02-20~02-27)이 끝나고 Memory Garden으로 바꾼 뒤 `fly.toml`만 바꾸는 작은 PR로 한 번 배포한다 | [Q1] B. 미리보기 설정과 같다. 요청이 오면 Fly 프록시가 머신을 깨운다 |
| 깨어날 때 | 서버가 시작하며 U3 정원 설정과 U4 꽃 목록을 Neon에서 다시 읽는다. 못 읽으면 정해진 횟수만 다시 시도하고 그 기능만 끈다 | project.md Mandated(시작 때 못 읽으면 그 기능만 끄고 서버는 띄운다). U7이 새로 읽는 것은 없다 |
| 새 경로 | 관리 `GET /admin/api/retention`, `POST /admin/api/retention/delete-all`. 하객 쪽 새 경로 없음 | 기능 설계 U7 API. 관리 쪽은 `/admin` 아래라 관리자 쿠키가 함께 간다(C6) |
| 보관 기한 뒤 요청 거르기 | U7 서버 조각이 `apps/web` 조립에서 하객 경로 앞에 붙는다. 2028-02-27T15:00:00Z 뒤에는 `GET /garden`에 작별 HTML, 하객 API와 `/ws/garden`에 410 RETENTION_ENDED를 준다. `/admin/*`, `/assets/*`(빌드 결과물과 승인된 그림), `/healthz`는 거르지 않는다 | 기능 설계 BR4.5, BR4.6. `/assets/*`를 빼야 관리 탭 번들과 작별 그림이 열린다(기능 설계 검토 R-01). 빌드 결과물에는 개인 정보가 없다 |
| 모두 지우기 실행 | 서버 안 작업 하나로 돈다. `POST .../delete-all`은 요청자 확인과 기한 확인 뒤 작업을 시작하고 202로 바로 답한다. 이미 도는 작업이 있으면 새로 시작하지 않고 202로 같은 상태를 준다 | [Q2] A. 서버 한 대라 작업 표시를 메모리에 둬도 맞다. 실제 진행은 U3 DeletionRecord가 저장소에 남긴다 |
| 진행 상태 | `GET /admin/api/retention`이 메모리의 작업 표시(돌고 있음)와 U3 DeletionRecord(scope all)를 합쳐 phase를 만든다. 끝나지 않은 기록이 있는데 작업이 돌고 있지 않으면 failed(멈춤)다 | 서버가 다시 켜지면 메모리 표시가 사라지므로 "멈춤"으로 보이고, 다시 누르면 남은 단계부터 이어 간다(기능 설계 BR4.4) |
| 지우는 중 머신 멈춤 | 관리 탭이 3초마다 상태를 읽어 요청이 계속 들어오므로 Fly가 머신을 멈추지 않는다. 탭을 닫아 멈추더라도 다음에 열면 "멈춤"으로 보이고 이어 갈 수 있다 | [Q1] B와 [Q2] A를 함께 쓸 때의 틈. 멈춤은 데이터 손상이 아니라 "덜 지움"이다 |
| 데이터 저장 | 새 테이블 없음. 데이터 구조 변경 없음 | entities.md: U7은 저장하지 않는다. 되돌리기(직전 버전 다시 배포)에 데이터 걱정이 없다 |
| 바인드 주소 | U1과 같다. 프로그램 기본값 `127.0.0.1`, 컨테이너 안에서만 `HOST=0.0.0.0` | NFR6. U7은 바인드 설정을 바꾸지 않는다 |
| IaC | U1과 같다. `fly.toml`은 Memory Garden 뒤 켜 두는 방식 세 줄만 바뀐다. `fly.preview.toml`은 그대로다 | [Q1] B |
| 환경 | 미리보기와 운영. 미리보기에서 보관 기한 뒤 동작을 시험할 때는 서버 시각을 바꾸지 않고, 테스트에서 시계를 넣어 확인한다 | 운영 시계를 건드리는 설정을 두지 않는다. 기한 판단은 서버 시각만 쓴다(기능 설계 BR4.1) |
| 에셋 | usage에 memory를 더한 승인 그림과 승인된 MEM 그림만 빌드 때 컨테이너에 실린다 | 기능 설계 BR3.2, BR3.3 |

### 부하

| 항목 | 값 | 근거 |
|---|---|---|
| Memory Garden 기간 하객 | 하루 몇 명 안팎. 정원 입장과 꽃·사진 읽기는 U1·U4·U5 그대로 | 결혼식 뒤라 접속이 적다 [assumption] |
| 깨어나는 데 걸리는 시간 | 몇 초. 그동안 첫 방문자는 빈 화면을 본다 | 미리보기에서 재어 점검표에 적는다 [assumption: 미리보기에서 확인] |
| 모두 지우기 | 한 번. 하객 150명 안팎, 꽃 360송이 이하, 사진 300장 x 파일 2개 = Tigris 지우기 약 600회 | U5 인프라 명세의 사진 수 가정. 단계는 U3이 순서대로 돌린다 |
| 상태 읽기 | 지우는 동안 3초마다 한 번. Neon 질의 한 번 | 지우기가 끝나면 멈춘다 |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| Fly.io 머신 | compute | 결혼식까지 U1과 같다. Memory Garden 뒤 auto_stop stop, min 0 | 깨어날 때 Neon에서 상태를 다시 읽는다 |
| Fly 프록시 | load-balancer, TLS 종료 | U1과 같다. 요청이 오면 멈춘 머신을 깨운다(`auto_start_machines = true`) | 작별 페이지와 410도 같은 머신이 답한다 |
| Neon Postgres | database | U1과 같다. U7 테이블 없음 | 지운 뒤 복원 이력(시점 복원) 기간이 지나야 지운 데이터가 이력에서도 사라진다. 기간은 Neon 설정에서 확인해 점검표에 적는다 [assumption: Neon 설정으로 확인] |
| Tigris | object storage | U5와 같다. U7은 직접 부르지 않는다 | 모두 지우기의 사진 단계(U5)가 `photos/` 아래를 모두 지운다. 버킷 버전 보관이 꺼져 있는지 확인한다 [assumption: U5 설정 확인] |
| Fly 비밀값 | secrets | 더하는 것 없음 | U7은 새 비밀값을 쓰지 않는다 |
| Fly 로그 | logs | U1과 같다 | U7 기록에는 개인 정보가 없다(기능 설계 BR5.2) |

## Shared Infrastructure

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| Fly 앱 `ourday-prod`, `ourday-preview` | U1 | U2~U7 | 같은 프로그램 안. Unit끼리는 계약(C1~C10)으로만 부른다 |
| `fly.toml` 켜 두는 방식 | U1 | U7(Memory Garden 뒤 바꿈) | 공통 설정이라 다른 한 사람이 확인한다(team.md Way of Working) |
| Neon 데이터베이스 | U1 | U2~U7 | U7은 테이블이 없다. 지우기는 C7, 상태는 U3이 내주는 읽기로만 한다 |
| Tigris 사진 버킷 | U5 | U7(C7 사진 단계를 거쳐 지우기만) | U7 서버는 버킷 접속값을 쓰지 않는다 |
| `apps/web` 하객 경로 앞 거르기 | U1(경로 주인) | U7(보관 기한 뒤 거르기) | U7 조각은 시각만 보고 막거나 작별 페이지를 준다. U1 코드는 고치지 않는다 |
| 승인 에셋 목록 | 빌드 단계(U1) | U7(Memory Garden 그림, 작별 그림) | approved만 실린다(FR13.1) |

## 비용

| 항목 | U7이 바꾸는 것 | 근거 |
|---|---|---|
| Fly 머신(운영, 결혼식까지) | 없음 | 크기와 켜 두는 방식 그대로 |
| Fly 머신(운영, Memory Garden 뒤 약 12개월) | 줄어든다. 쓴 시간만큼만 나간다 | [Q1] B. 하루 몇 번 깨어나는 정도라 월 몇백 원 안팎 [assumption: 첫 달 청구액으로 확인] |
| Neon | 없음(무료 등급 안) | 새 테이블이 없다. 머신이 자주 잠들면 Neon도 더 오래 잔다 |
| Tigris | 줄어든다 | 사진을 새로 받지 않고, 지운 뒤에는 저장 0이다 |
| 합계 | 결혼식까지 U5 인프라 설계의 월 합계(약 9,000원) 그대로. Memory Garden 뒤에는 그보다 적다 | 월 3만 원 이하(NFR4, project.md Mandated) |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/functional-spec.md`: U7 API, 흐름 W1~W5, 공유 계약 변경
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/rules.md`: BR3.2, BR3.3, BR4.1~BR4.8, BR5.2
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/reviews/review-01.md`: R-01(기한 뒤 `/assets/*` 막힘), R-05(요청 한 번 안의 지우기)
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: DataRetention
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C6, C7, E1
- `fly.toml`, `fly.preview.toml`: 지금 켜 두는 방식
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/infrastructure-design/infrastructure-specification.md`: 사진 수 가정, 비용표
- `aidlc/spaces/default/memory/team.md`: Deployment(배포 멈춤 기간, 월 3만 원, 모니터링 범위 밖)
- `infrastructure-design-questions.md` [Q1], [Q2]

## Assumptions & Open Questions

- [assumption] 이 Unit의 NFR 설계 문서(performance-design 등)는 classic 작업에서 만들지 않았다. 요구사항의 NFR1~NFR7과 기능 설계를 근거로 삼았다.
- [assumption] 운영 머신이 멈췄다 깨어나도 U3 정원 설정(mode memory)이 Neon에 있으므로 Memory Garden 모습은 그대로다.
- [assumption] 서버가 한 대라 지우기 작업 표시를 메모리에 둔다. 머신이 둘이 되면 같은 기록에 두 작업이 붙을 수 있지만 U3 줄 세우기(규칙 4.7)가 단계를 한 번씩만 돌린다.
- Unresolved: Neon 복원 이력 기간과 Tigris 버전 보관 여부는 코드 생성 전에 각 대시보드에서 확인하고 점검표에 적는다.
- Unresolved: U3 지우기 상태를 읽는 접점(기능 설계 검토 R-02)은 코드 생성 계획에서 정한다. 이 문서의 상태 읽기는 그 접점이 DeletionRecord(scope all)의 stepsDone, stepsSkipped, failedStep, completedAt을 준다고 본다.
