# U2 하객 입장 완성 인프라 명세

U2(u2-guest-entry)는 새 서버, 새 데이터베이스, 새 바깥 서비스를 들이지 않는다. 모든 Unit이 웹 앱 하나에 들어가므로(`aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`) U1이 정한 Fly.io 머신 한 대와 Neon Postgres를 그대로 쓴다(`construction/u1-first-slice/infrastructure-design/infrastructure-specification.md`). 이 문서는 U2가 그 위에 더하는 것만 적는다.

근거는 U2 기능 설계(`construction/u2-guest-entry/functional-design/functional-spec.md`, `rules.md`, `entities.md`), 컴포넌트 카탈로그(`inception/domain-design/components.md`의 GuestIdentity, GardenPresence), 계약(`inception/contract-design/contract-summary.md`의 C1, C2, C3, C10, E1)이다.

NFR 설계 단계는 이 작업 범위(classic)에서 건너뛰므로 성능·보안·확장·신뢰성·관측 설계 문서가 없다. 그 내용은 기능 설계 규칙과 요구사항 NFR1~NFR7에서 바로 가져왔다.

이 문서는 설계다. 실제 설정 파일과 코드는 코드 생성에서 계획 승인을 받고 쓴다.

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| 실행 방식 | U1과 같다. 컨테이너 하나, Fly.io 머신 한 대가 웹, API, 실시간 연결을 모두 받는다 | 새 서버를 두지 않는다. U2의 HTTP 동작 세 개(복구 코드 받기, 지금 코드 번호 보기, 코드로 이어 하기)는 같은 프로그램의 새 경로다(functional-spec.md "브라우저와 서버 사이 동작") |
| 머신 수 | U1과 같다. 운영 1대 고정, 자동으로 늘리지 않는다 | 정원 인원 제한(BR6.1)은 프로그램 메모리의 접속 목록으로 센다. 머신이 한 대라 자리 확인과 차지가 한 프로세스 안에서 한 번에 끝나고 50명을 넘지 않는다. 머신이 두 대가 되면 이 보장이 깨지므로 U1의 "운영 1대 고정"을 바꾸지 않는다 |
| 네트워크 | U1과 같다. Fly 프록시(HTTPS, WebSocket) → 컨테이너 8080. 나가는 길은 Neon 하나 | 새 바깥 연결이 없다 |
| 저장소 | U1의 Neon 데이터베이스. 새 테이블과 새 열은 없다. GuestCredential(kind recovery)과 RecoveryLockout은 U1이 이미 만든 표다 | entities.md. 데이터 구조는 더하는 방향으로만 바꾼다(team.md Deployment) |
| 저장소 정리 | RecoveryLockout에서 잠김이 풀렸고 실패 횟수가 0인 행, 마지막으로 바뀐 지 하루가 지난 행을 지운다. 복구 코드 입력 요청을 처리할 때 함께 지운다 | 잠금용 쿠키가 없는 요청마다 새 행이 생길 수 있다(BR5.1). 무료 등급 저장 용량 1GB 안에서 표가 끝없이 커지지 않게 한다. 정리용 예약 작업을 따로 두지 않는다 |
| 쿠키 | U1과 같은 방식. 잠금용 쿠키는 `Domain` 속성 없이 그 주소에만 묶고 `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, 보관 기한까지 유효 | 미리보기와 운영 쿠키가 섞이지 않는다(U1 인프라 명세 쿠키 범위) |
| 허용 출처 | U1의 `ALLOWED_ORIGINS`를 U2의 세 동작에도 쓴다 | functional-spec.md: 다른 사이트에서 온 요청 거절 |
| 설정값 | `MAX_GUESTS`(기본 50). 환경 변수로 바꿀 수 있다. 없거나 1보다 작으면 50을 쓴다 | BR6.4. 실기기 점검이나 결혼식 전 시험에서 낮춰 볼 수 있게 한다 |
| 환경 | 미리보기와 운영 두 개(U1과 같다) | team.md Deployment |
| IaC | U1의 `fly.toml`을 그대로 쓴다. U2는 바꾸지 않는다. 새 비밀값은 Fly 비밀값 설정에만 넣는다 | 아래 Infrastructure Services |
| 크기 | U1과 같다(공유 CPU 1개, 512MB) | U2가 메모리에 더하는 것은 접속 수 하나다. 50명 상한은 U1이 이 크기로 감당한다고 본 범위다 |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| Fly.io 머신 | compute | U1과 같다 | U2는 HTTP 경로 세 개와 정원 접속 처리의 인원 확인을 더한다 |
| Neon Postgres | database | U1과 같다. 연결 풀 주소, TLS 필수 | U2의 쓰기: GuestCredential(복구 코드 발급과 옛 코드 취소를 한 트랜잭션으로), RecoveryLockout(실패 횟수를 한 문장으로 원자적으로 올림, BR5.2) |
| Fly 비밀값 | secrets | 새 비밀값 `RECOVERY_HASH_SECRET` 하나. 운영과 미리보기에 서로 다른 값 | 복구 코드 해시(BR3.2)와 잠금용 쿠키 해시(BR5.1)의 HMAC 키다. U1의 `CLIENT_IP_HASH_SECRET`과 같이 쓰지 않는다. 하나가 새어 바꿀 때 다른 쪽에 영향을 주지 않게 하려는 것이다 |
| 캐시, 큐, 검색, CDN, DNS | 없음 | — | U2의 요청량에는 필요 없다 |

### 비밀값을 바꿀 때

| 비밀값 | 바꾸면 생기는 일 | 그래서 |
|---|---|---|
| `RECOVERY_HASH_SECRET` | 저장된 복구 코드 해시가 모두 맞지 않게 되어, 이미 나눠 준 복구 코드를 모두 쓸 수 없다. 잠금 기록도 새로 시작한다 | 새어 나갔다고 의심될 때만 바꾼다. 바꾼 뒤에는 하객이 내 정보의 "새 코드 받기"로 새 코드를 받아야 한다. 브라우저 접근 정보(쿠키)는 이 키와 상관없으므로 같은 브라우저 재입장은 그대로 된다 |

### 데이터베이스 안의 경계

| 테이블 | 주인 컴포넌트 | U2가 하는 일 | 규칙 |
|---|---|---|---|
| guest_credential | GuestIdentity | kind recovery 행을 넣고, 같은 하객의 옛 recovery 행에 revoked_at을 적고, 키 있는 해시로 찾는다 | U1 폴더의 GuestIdentity 코드 안에서만 쓴다([Q5] A). 다른 컴포넌트는 C1 함수로만 쓴다 |
| recovery_lockout | GuestIdentity | 실패 횟수 올리기, 잠그기, 풀기, 오래된 행 지우기 | 같은 lock_key의 동시 요청도 횟수를 잃지 않게 한 문장으로 올린다 |
| guest | GuestIdentity | 읽기만 한다 | — |

## Shared Infrastructure

U2는 U1이 만든 공유 자원을 쓰기만 하고 새 공유 자원을 만들지 않는다.

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| Fly 앱 `ourday-prod`, `ourday-preview` | U1 | U2 | U2 코드는 같은 프로그램 안에 들어간다. U1 폴더의 두 곳(복구 코드 발급, 정원 인원 제한)을 고치는 PR은 다른 한 사람이 확인한다([Q5] A, team.md Way of Working) |
| Neon 데이터베이스 | U1 | U2 | GuestIdentity 테이블만 쓴다. 새 테이블과 새 열은 없다 |
| Fly 비밀값 | U1 | U2 | U2가 `RECOVERY_HASH_SECRET`을 더하고 `.env.example`에 이름만 더한다 |

## 비용 (NFR4)

| 항목 | 월 예상 | 근거 |
|---|---|---|
| U2가 더하는 비용 | 0원 | 새 머신, 새 서비스, 새 저장소가 없다. 요청 수와 데이터 양이 U1 계산(월 약 9,000원)에 견줘 무시할 만큼 작다 |
| 50명 동시 접속의 연결과 전송량(AC3.4.1) | U1 계산 안 | U1 인프라 명세가 "접속 50명 안팎"을 머신 한 대, 512MB, 월 약 9,000원으로 잡았다. 50명 상한이 그 범위를 넘지 않는다. 결혼식 당일 몰림은 U6 인프라 설계에서 다시 계산한다 |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/functional-design/functional-spec.md`, `rules.md`(BR3.2, BR5.1, BR5.2, BR6.1, BR6.4), `entities.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/functional-design/functional-design-questions.md`: [Q2], [Q5], [Q6]
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: GuestIdentity, GardenPresence
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C1, C3, C10, E1
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/infrastructure-specification.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: NFR1~NFR7, FR4.3
- `aidlc/spaces/default/memory/team.md`: Deployment, Way of Working

## Assumptions & Open Questions

- [assumption] 운영 머신이 한 대라는 U1의 결정이 R1까지 바뀌지 않는다고 보았다. 바뀌면 정원 인원 제한(BR6.1)을 데이터베이스나 다른 공유 저장소로 옮겨야 한다.
- [assumption] RecoveryLockout 행 하나는 100바이트 안팎이다. 정리 규칙이 있으면 무료 등급 저장 용량에 영향이 없다.
- Unresolved: Neon 데이터 백업(U1 인프라 명세 열린 질문)은 U2에서도 그대로다. U2는 데이터 구조를 바꾸지 않으므로 U2 배포가 백업 절차를 새로 요구하지는 않는다.
