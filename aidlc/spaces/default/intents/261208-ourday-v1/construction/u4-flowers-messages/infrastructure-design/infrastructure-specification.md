# U4 꽃·메시지 인프라 명세

U4는 새 서버나 바깥 서비스를 두지 않는다. U1이 만든 Fly 앱(`ourday-prod`, `ourday-preview`)과 Neon Postgres를 그대로 쓰고 그 위에 테이블 두 개, 서버 메모리 안의 꽃 목록, 하객 API와 관리 API 경로를 더한다. 이 문서는 그 차이만 적는다.

이 문서는 설계다. 실제 설정 파일, 테이블 정의, 코드는 코드 생성에서 계획 승인을 받고 쓴다.

## 왜 새 인프라가 없나

| 검토한 방식 | 결과 | 이유 |
|---|---|---|
| 같은 Fly 머신, 같은 프로그램 안에 U4 코드를 더하고 꽃 목록을 서버 메모리에 둔다 | 채택 | [Q1] A. 하객의 읽기와 따라잡기가 데이터베이스를 깨우지 않는다. 운영 머신이 한 대라 메모리 목록이 하나뿐이다(U1) |
| 꽃 목록을 매번 Neon에서 읽는다 | 기각 | [Q1]에서 고르지 않았다. 하객이 앱을 오갈 때마다 Neon이 깨어나 월 100 CU-시간 한도에 가까워진다(`docs/setup/u1-infra-setup.md`) |
| 메모리 캐시 서비스(Redis 등)를 따로 둔다 | 기각 | 머신이 한 대라 나눠 가질 상대가 없다. 비용과 관리할 것만 는다 |
| 실시간 알림을 바깥 메시지 서비스로 보낸다 | 기각 | U1이 정한 대로 같은 프로그램의 WebSocket으로 보낸다. 꽃 알림은 하루 수백 건 안쪽이다 |

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| 실행 방식 | U1과 같은 Fly 머신 한 대, 같은 프로그램 안에 U4 코드를 더한다 | 모든 Unit이 웹 앱 하나에 들어간다(unit-of-work.md). 꽃 목록을 메모리에 두려면 머신이 한 대여야 한다([Q1] A). U1이 이미 운영 1대 고정으로 정했다 |
| 꽃 목록 | 서버가 시작할 때 Neon에서 꽃·메시지 전체(많아야 360줄)를 한 번 읽어 메모리에 둔다. 하객용 읽기, C8 세 함수, 관리 메시지 목록은 모두 메모리에서 답한다 | [Q1] A. 목록 전체가 수십 KB 안쪽이다. 시작할 때 BR1.5(심은 꽃 자리 맞춰 보기)도 같은 읽기로 한다 |
| 쓰기 순서 | 쓰기는 Neon에 먼저 저장하고, 저장이 성공하면 메모리를 바꾸고, 그다음 실시간 알림을 보낸다. 저장이 실패하면 메모리를 바꾸지 않는다 | 메모리가 데이터베이스보다 앞서지 않게 한다. 서버를 다시 시작해도 데이터베이스가 기준이다 |
| 같은 메시지의 차례 | 한 메시지(꽃)에 대한 고치기, 숨기기, 다시 보이기, 삭제는 프로그램 안에서 꽃마다 하나씩 차례로 처리한다. 저장, 메모리 바꾸기, 알림 보내기가 끝나야 다음 요청을 처리한다 | 숨기기와 고치기가 겹칠 때 숨긴 뒤 본문이 담긴 messageUpdated가 늦게 나가는 일(기능 설계 2차 검토 지적)을 막는다. 머신이 한 대라 프로그램 안의 차례로 충분하다 |
| 쓰기 횟수(1분 5번) | 서버 메모리에 하객마다 최근 쓰기 시각만 둔다. 데이터베이스에 저장하지 않는다. 같은 하객의 확인과 기록은 프로그램 안에서 한 번에 한다 | [Q1] A. 서버를 다시 시작하면 0부터 다시 센다. 기능 설계 entities.md의 MessageWrite는 저장하지 않는 데이터로 바뀐다(그 문서의 [assumption]이 이 단계에서 바꿀 수 있다고 적었다) |
| 하객 API 주소 | 하객 쪽은 `/api/flowers` 아래, 관리 쪽은 `/admin/api/messages` 아래 | 기능 설계 U4 API. 관리 API를 `/admin/api` 아래 두어야 관리자 쿠키가 함께 간다(U3 BR1.9) |
| 바인드 주소 | U1과 같다. 프로그램 기본값 `127.0.0.1`, 컨테이너 안에서만 `HOST=0.0.0.0` | NFR6. U4는 바인드 설정을 바꾸지 않는다 |
| 나가는 길 | U1과 같다. Neon Postgres 하나뿐 | 꽃·메시지 기능은 바깥 서비스를 부르지 않는다 |
| 데이터 저장 | Neon에 테이블 두 개를 더한다(아래 "데이터베이스 안의 경계") | entities.md. 더하는 변경만 한다(team.md Deployment) |
| 그림 파일 | INT-001, INT-002, UI-001은 U1이 하던 대로 하객 번들과 함께 같은 서버에서 내려준다. 승인된 그림만 빌드에 실린다 | 카탈로그 승인 규칙(project.md). 새 저장소가 필요 없다 |
| IaC | U1과 같다. `fly.toml`과 데이터 구조 변경 파일을 저장소에 둔다. U4 때문에 `fly.toml`이 바뀌는 곳은 없다 | 자원이 늘지 않는다 |
| 크기 | U1과 같다(공유 CPU 1개, 512MB) | 꽃 목록 수십 KB, 하객별 쓰기 시각 몇백 개는 메모리에 거의 영향이 없다 |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| Fly.io 머신 | compute | U1과 같다 | 배포하면 머신이 다시 시작되고 꽃 목록을 Neon에서 다시 읽는다. 쓰기 횟수는 이때 초기화된다 |
| Fly 프록시 | load-balancer, TLS 종료 | U1과 같다 | WebSocket으로 꽃 알림이 나간다 |
| Neon Postgres | database | U1과 같다. U4 테이블 두 개를 더한다 | 시작할 때 한 번 읽고, 그 뒤에는 꽃 심기·메시지 쓰기·숨기기·삭제 때만 깨운다 |
| DNS, 인증서 | dns, TLS | U1과 같다 | 새 주소가 필요 없다 |
| Fly 비밀값 | secrets | 늘지 않는다 | U1의 `DATABASE_URL`, `CLIENT_IP_HASH_SECRET`만 쓴다. `.env.example`도 바꾸지 않는다 |
| 캐시, 큐, 검색, CDN | 없음 | — | 꽃 목록은 프로그램 메모리에 둔다. 그 밖에 필요한 곳이 없다 |

### 데이터베이스 안의 경계

| 테이블 | 주인 컴포넌트 | 쓰는 곳 | 규칙 |
|---|---|---|---|
| Flower | GardenRecords | U4만 | guestId와 spotId에 각각 유일 제약을 둔다(BR2.3, BR2.4). 동시 심기의 판정은 이 제약이 한다 |
| FlowerMessage | GardenRecords | U4만 | flowerId에 유일 제약. 고치기는 "hidden이 거짓일 때만" 조건을 건 저장으로 한다(BR3.4). 꽃을 지우면 함께 지운다 |

- 다른 Unit은 테이블을 읽지 않고 C8 세 함수만 부른다. U6 큰 화면도 C8을 부르므로 메모리에서 답한다.
- 모두 새 테이블이라 U1·U3 테이블은 건드리지 않는다. 데이터 구조 변경은 U1처럼 Fly 배포의 출시 전 명령으로 돌리고 트랜잭션 하나로 묶는다.
- 하객 테이블(U1)을 가리키는 외래 키는 두지 않는다. 하객 삭제는 C7 단계 순서로 하고(U4는 order 40) 다른 Unit의 테이블에 묶이면 삭제 순서와 되돌리기가 서로 얽힌다.
- 앱을 직전 버전으로 되돌려도 새 테이블은 남아 있을 뿐 직전 앱이 읽지 않는다. 다시 올리면 남은 꽃을 그대로 읽는다.

### 메모리 목록과 데이터베이스를 맞추는 규칙

| 일 | 데이터베이스 | 메모리 | 알림 |
|---|---|---|---|
| 서버 시작 | 꽃·메시지 전체 읽기. 실패하면 아래 횟수만큼 다시 읽기(BR1.6) | 읽었으면 목록 만들기, BR1.5 확인. 끝내 못 읽으면 목록 없이 꽃 기능 꺼짐 | 없음 |
| 꽃 심기 | 꽃(과 메시지) 저장 | 저장 성공 뒤 더하기 | flowerPlanted |
| 메시지 쓰기·고치기 | 조건부 저장 | 바뀐 줄이 있을 때만 바꾸기 | 바뀐 줄이 있을 때만 messageUpdated |
| 숨기기·다시 보이기 | hidden과 시각 저장 | 저장 성공 뒤 바꾸기 | messageHidden / messageShown |
| 하객 한 명 지우기(C7) | 그 하객의 메시지·꽃 지우기 | 저장 성공 뒤 그 꽃 빼기, 쓰기 시각 지우기 | 없음([Q2] B, 따라잡기 때 사라짐) |
| 모두 지우기(C7) | 두 테이블 비우기 | 목록과 쓰기 시각 비우기 | 없음 |
| 꽃 기능이 꺼진 동안의 삭제(C7) | 그 하객의(또는 모든) 메시지·꽃 지우기 | 목록이 없으므로 바꿀 것 없음 | 없음 |

- 데이터베이스 저장이 실패하면 메모리를 바꾸지 않고 INTERNAL(retryable true)로 답한다. 그래서 메모리에는 저장된 것만 있다.
- 시작할 때 꽃 목록을 읽지 못하면 다시 읽는다(BR1.6). 한 번 읽기는 2초까지 기다리고, 실패하면 1초, 그다음 2초를 쉬고 다시 읽어 모두 세 번 읽는다. 가장 오래 걸려도 9초(2 + 1 + 2 + 2 + 2)로 Fly 상태 확인이 시작되는 10초(`fly.toml` grace_period) 안에 끝난다. 그래서 다시 읽느라 서버 전체가 상태 확인에 걸리지 않는다.
- 세 번 다 실패하면 꽃 기능만 끈 채 서버를 띄운다. 빈 목록으로 답하지 않는다. 빈 목록으로 뜨면 하객 화면에서 꽃이 모두 사라진 것처럼 보이고 그 상태에서 심은 꽃이 자리 충돌로 실패하기 때문이다. 꺼진 동안 하객·관리 API는 FLOWERS_UNAVAILABLE(HTTP 503, retryable true), C8과 C5 기록 수는 INTERNAL로 답하고, C7 삭제 단계는 Neon에서 바로 지운다.
- 꺼진 꽃 기능은 서버를 다시 시작해야 켜진다. Neon이 돌아온 뒤 Fly에서 머신을 다시 시작한다(monitoring-design의 확인 항목).
- 자리 맞춰 보기 실패(BR1.5)는 다시 읽어도 같으므로 지금처럼 시작을 실패로 둔다.
- 한계: U3도 서버 시작 때 Neon에서 정원 설정을 읽는다(U3 정원 상태). 그래서 Neon이 완전히 멈춰 있으면 U4에 닿기 전에 서버 시작이 실패한다. 이 변경이 막는 것은 U4 때문에 서버가 뜨지 못하는 경우다. U3가 먼저 읽은 뒤 Neon이 잠깐 끊긴 경우, U4 테이블만 읽지 못하는 경우(쿼리 시간 초과, 테이블 문제)가 여기에 든다. U3 쪽 시작 처리는 U3 폴더라 이 Unit에서 바꾸지 않는다.

## Shared Infrastructure

U4가 새로 만드는 공유 자원은 공유 계약 파일뿐이다. 나머지는 U1·U3 자원을 쓰면서 지킬 경계다.

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| C8 `garden-records-read` 계약 | U4 | U6, U1(따라잡기 C8 사용) | 다른 Unit은 U4 테이블과 메모리 목록에 손대지 않고 C8 세 함수만 부른다 |
| 공유 정원 지도(coveredTiles 포함) | 공유 계약(U4가 계약 PR에서 U1 폴더에서 옮김) | U1, U4 | 지도를 바꾸는 PR은 다른 한 사람이 확인한다. 바꾸면 꽃 자리가 다시 계산되므로 BR1.5 테스트를 함께 돌린다 |
| `/admin/api/messages` 관리 API와 메시지 탭 | U4 | U3(틀) | C6 requireAdmin을 먼저 부른다. 탭 조각은 관리 번들에만 들어간다 |
| Neon 데이터베이스, Fly 앱, GitHub Actions 작업 흐름 | U1 | U4 | U1 문서의 경계를 따른다. 작업 흐름 파일을 바꾸는 PR은 다른 한 사람이 확인한다 |

## 비용 (NFR4)

| 항목 | 월 예상 변화 | 근거 |
|---|---|---|
| Fly 머신 | 0원 | 같은 머신 안에서 돈다. 메모리 증가는 수십 KB다 |
| Neon Postgres | 0원 | 무료 등급 그대로. 테이블 두 개는 많아야 720줄이다. 읽기를 메모리에서 하므로 계산 시간은 쓰기 때만 는다. 하객 한 명이 꽃 한 송이와 메시지 몇 번이라 하루 수백 번 안쪽이다 |
| 바깥 서비스 | 0원 | 없다 |
| 합계 | 약 9,000원 그대로 | U1 비용 표와 같다. 월 3만 원 상한 안이다 |

## Sources

- `functional-design/functional-spec.md`, `rules.md`, `entities.md`(이 Unit): BR1.1, BR1.5, BR1.6, BR2.3, BR2.4, BR3.3, BR3.4, BR4.4, BR5.1, BR6.1, BR6.2, W7, W8, U4 API
- `infrastructure-design-questions.md`(이 Unit): [Q1]
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/infrastructure-specification.md`: Deployment, Shared Infrastructure, 비용
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/infrastructure-design/infrastructure-specification.md`: `/admin` 경계, 관리 번들
- `docs/setup/u1-infra-setup.md`: Neon 무료 한도와 잠들기
- `fly.toml`: 상태 확인 grace_period 10초
- `units/u3-admin-core/server/garden/garden-operations.ts`: U3가 시작 때 정원 설정을 읽는다(한계 확인용으로만 읽음)
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: GardenRecords
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C3, C7, C8
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: NFR2, NFR3, NFR4, NFR6
- `aidlc/spaces/default/memory/team.md`: Deployment, Way of Working

## Assumptions & Open Questions

- [assumption] 성능·보안·확장·신뢰성·관측 설계(NFR Design) 문서는 이 작업 범위(classic)에 없다. 그 내용은 기능 설계의 규칙과 요구사항 NFR1~NFR7에서 바로 가져왔다.
- [assumption] 운영 머신은 결혼식까지 한 대다(U1). 머신을 늘리면 메모리 목록, 꽃마다의 차례, 쓰기 횟수가 머신마다 따로 생기므로 이 설계를 다시 해야 한다.
- 기능 설계 2차 검토가 짚은 알림 순서 문제는 위 "같은 메시지의 차례"로 닫는다. 기능 설계 rules.md의 BR3.3·BR3.6·BR4.2·BR4.3에도 같은 차례를 적었다(2026-12-15).
- [assumption] 다시 읽는 횟수와 간격(2초씩 세 번, 사이 1초·2초)은 제안(Proposed)이다. 배포 때는 출시 전 명령(데이터 구조 변경)이 먼저 Neon을 깨우므로 보통 첫 읽기에 성공한다고 보았다. 실제 시간은 미리보기 배포 기록으로 확인한다.
- Unresolved: Neon이 완전히 멈췄을 때 U3도 서버를 띄우지 못하는 문제(위 한계). U3 담당과 두 사람이 따로 정한다.
- Unresolved: 데이터 백업(U1 열린 질문). 꽃과 메시지도 같은 덤프에 들어간다. 메시지에는 하객이 쓴 글이 있으므로 덤프 보관 위치를 정할 때 함께 본다.
