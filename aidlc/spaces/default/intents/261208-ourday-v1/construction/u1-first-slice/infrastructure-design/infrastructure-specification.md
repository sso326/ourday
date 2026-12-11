# U1 첫 조각 인프라 명세

U1 첫 조각을 어디서 어떻게 돌릴지 정한다. 모든 Unit이 웹 앱 하나에 들어가므로(unit-of-work.md) 여기서 정한 서버, 데이터베이스, 도메인을 U2~U7도 그대로 쓴다. 바깥 의존 X-02(호스팅·실시간 서비스)와 X-03의 도메인 부분이 이 문서로 풀린다.

이 문서는 설계다. 실제 설정 파일, 배포 스크립트, 테이블 정의는 코드 생성에서 계획 승인을 받고 쓴다.

## 왜 이렇게 정했나

기능 설계가 세 가지를 정해 두었고, 그래서 선택지가 좁아졌다.

1. 서버가 움직임을 하나하나 검사한다(범위, 갈 수 있는 칸, 1초 10번, 걸음 속도. BR5.4~BR5.7). 실시간 메시지가 우리 코드를 거쳐야 한다.
2. 접근 정보는 화면 코드가 읽을 수 없는 쿠키로만 오가고, 서버가 요청 출처를 확인한다(BR4.8). 실시간 연결이 정원 페이지와 같은 주소에 있으면 쿠키가 그대로 함께 간다.
3. 접속 상태와 위치는 저장하지 않고 서버 메모리에 둔다(BR5.11, ADR-006). 서버가 하나면 나눠 가질 일이 없다.

| 검토한 방식 | 결과 | 이유 |
|---|---|---|
| 서버 하나에 웹, API, 실시간을 함께 둔다 | 채택 ([Q1] A) | 세 조건과 그대로 맞고 관리할 곳이 하나다. 서버가 멈추면 정원 전체가 멈춘다는 약점은 청첩장 서비스로 예식 정보를 보는 대체 경로(FR12.1)로 받는다 |
| 웹·API는 Vercel, 실시간만 따로 서버 | 기각 | 관리할 곳이 둘이고, 쿠키를 함께 보내려면 상위 도메인 쿠키나 1회용 연결 표가 필요하다 |
| Vercel과 Supabase Realtime | 기각 | 브라우저끼리 바로 주고받아 서버가 움직임을 검사할 수 없다. 움직임 검증과 쿠키 방식을 다시 설계해야 한다 |
| AWS WebSocket API, Lambda, DynamoDB | 기각 | 메시지마다 요금이 붙고 접속 상태를 메모리에 둘 수 없다. 두 사람이 유지하기에 구성이 가장 복잡하다 |

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| 실행 방식 | 컨테이너 하나를 Fly.io 머신 한 대로 돌린다. 프로그램 하나가 웹 페이지, API, 실시간 연결(WebSocket)을 모두 받는다 | [Q1] A, [Q5] A. 위 세 조건 |
| 지역 | Fly.io 도쿄(`nrt`) | 한국에서 가깝고 [Q5] A가 고른 곳이다 |
| 머신 수 | 운영 1대 고정. 자동으로 늘리지 않는다. 미리보기 1대 | 접속 상태를 메모리에 두므로 2대가 되면 서로 다른 정원을 보게 된다(BR5.11). 정원 인원 상한(FR4.3, Unresolved)은 머신 한 대로 감당하는 범위다 |
| 켜 둠 | 운영은 늘 켜 둔다(멈춤 끔, 최소 1대). 미리보기는 쓰지 않으면 멈추고 요청이 오면 다시 켜져도 된다 | 하객이 링크를 열었을 때 운영이 깨어나기를 기다리지 않게 한다. 미리보기는 비용을 아낀다 |
| 크기 | 공유 CPU 1개, 메모리 512MB로 시작 | Node.js 프로그램 하나와 접속 50명 안팎의 메모리 상태를 담는 크기다. 실제 사용량을 보고 256MB로 낮출 수 있다 [assumption] |
| 언어·프레임워크 | Node.js 위의 TypeScript 프로그램. 웹 프레임워크(Next.js 후보)와 정원 엔진(Phaser 후보)은 코드 생성 계획에서 두 사람이 승인한다 | 후보 기술은 확정으로 다루지 않는다(project.md Corrections). 어느 쪽이든 실시간 연결을 같은 프로그램이 받을 수 있어야 한다 |
| 들어오는 길 | 하객 브라우저 → Fly 프록시(HTTPS 443, WebSocket 포함) → 컨테이너 내부 포트 8080 | 암호화 연결은 프록시가 끝낸다. 컨테이너에 바깥에서 직접 닿는 길은 없다 |
| 바인드 주소 | 컨테이너 안에서만 `HOST=0.0.0.0`으로 받는다. 프로그램 기본값은 `127.0.0.1`이고 이 값은 환경 변수로만 바꾼다. 각자 컴퓨터의 개발 서버는 `127.0.0.1` 그대로다 | [Q4] A로 두 사람이 승인했다(team.md Deployment의 외부 수신 승인). NFR6은 개발·실행 서버 기준이고 운영 컨테이너는 이 승인으로 예외를 둔다 |
| 나가는 길 | 컨테이너 → Neon Postgres(TLS 필수) 하나뿐이다 | 다른 바깥 서비스를 부르지 않는다 |
| 도메인 | 도메인을 사지 않고 Fly가 무료로 주는 주소를 쓴다. 운영 `https://ourday-prod.fly.dev/garden`, 미리보기 `https://ourday-preview.fly.dev` | 2026-12-11 두 사람이 [Q3]을 A에서 B로 바꿨다. 비용과 할 일이 없고, 결혼식까지 호스팅을 옮길 계획이 없다. 호스팅을 옮기면 청첩장 링크도 바뀐다 |
| 쿠키 범위 | 접근 정보 쿠키는 `Domain` 속성 없이 발급해 그 주소에만 묶는다 | 미리보기와 운영 쿠키가 섞이지 않는다. 실시간 연결이 같은 주소라 쿠키가 함께 간다(BR4.8) |
| 허용 출처 | 운영 `https://ourday-prod.fly.dev`, 미리보기 `https://ourday-preview.fly.dev`. 환경마다 `ALLOWED_ORIGINS` 환경 변수 하나로 둔다 | BR4.8의 출처 확인. 미리보기 출처로 운영에 등록할 수 없다 |
| 데이터 저장 | Neon 관리형 Postgres 무료 등급. 운영과 미리보기는 데이터를 섞지 않는다(따로 브랜치 또는 따로 프로젝트) | [Q2] A, [Q6] A. 미리보기에서 지운 데이터가 운영에 영향을 주지 않는다 |
| 파일 저장소 | U1에는 없다. 사진 저장소는 U5 인프라 설계에서 정한다 | U1은 사진을 다루지 않는다 |
| 환경 | 미리보기와 운영 두 개. 각자 컴퓨터는 개발 환경이다 | team.md Deployment |
| IaC | Fly 앱 설정 파일(`fly.toml`)을 저장소에 두고 환경마다 앱 이름만 바꾼다. Neon과 도메인은 사람이 한 번 손으로 만들고 만든 절차를 `docs/`에 적는다 | 자원이 세 개뿐이라 CDK나 Terraform을 들이는 비용이 더 크다 |
| 배포 단위 | 커밋마다 컨테이너 이미지 하나. 미리보기에서 확인한 같은 이미지를 운영에 올린다 | cicd-pipeline.md |

`fly.toml`의 모양은 대략 아래와 같다. 값은 코드 생성에서 Fly 문서로 다시 확인한다.

```toml
app = "ourday-prod"            # 미리보기는 "ourday-preview"
primary_region = "nrt"
[env]
  HOST = "0.0.0.0"             # [Q4] A 승인. 컨테이너 안에서만
  PORT = "8080"
[deploy]
  release_command = "node dist/migrate.js"   # 더하는 방향의 데이터 구조 변경만
[http_service]
  internal_port = 8080
  force_https = true
  auto_stop_machines = "off"   # 미리보기는 "stop"
  min_machines_running = 1     # 미리보기는 0
```

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| Fly.io 머신 | compute, 실시간 연결 | 도쿄, 공유 CPU 1개, 512MB, 운영 1대 늘 켬, 미리보기 1대 멈춤 허용 | 배포하면 머신이 다시 시작돼 연결이 잠깐 끊긴다. 하객 앱은 다시 연결한다(BR5.9). 배포 멈춤 기간(team.md)에는 꼭 필요한 수정만 올린다 |
| Fly 프록시 | load-balancer, TLS 종료 | HTTPS 강제, WebSocket 통과, 상태 확인 `GET /healthz` | 상태 확인이 실패하면 Fly가 머신을 다시 시작한다 |
| Fly 인증서 | TLS 인증서 | `fly.dev` 주소에는 Fly가 HTTPS를 자동으로 붙인다. `fly certs add`가 필요 없다 | Fly 문서(docs.fly.io/networking/custom-domain, networking/services)로 2026-12-11 확인 |
| Neon Postgres | database | 무료 등급, 아시아 지역 중 도쿄에 가장 가까운 곳, TLS 필수, 연결 풀 주소 사용. 연결 제한 10초, 잠든 뒤 첫 연결 실패 때 한 번 다시 시도 | 쓰지 않으면 잠든다. 깨어나는 동안 첫 등록이 늦을 수 있다. 움직임은 데이터베이스를 거치지 않으므로(BR5.11) 실시간 지연과는 상관없다 |
| DNS | dns | 없음. `fly.dev` 주소는 Fly가 관리한다 | 2026-12-11 [Q3] B로 바뀌어 필요 없어졌다 |
| Fly 비밀값 | secrets | 앱마다 따로 둔다. `DATABASE_URL`, `CLIENT_IP_HASH_SECRET`(BR4.4의 주소 해시용) | 저장소에는 값이 빠진 `.env.example`만 둔다(NFR3, team.md Deployment) |
| 캐시, 큐, 검색, CDN | 없음 | — | U1의 요청량에는 필요 없다. 정적 파일은 Fly 프록시를 거쳐 서버가 직접 보낸다 |

### 데이터베이스 안의 경계

| 테이블 묶음 | 주인 컴포넌트 | 만드는 Unit | 규칙 |
|---|---|---|---|
| Guest, GuestCredential, RecoveryLockout, RegistrationThrottle | GuestIdentity | U1 (U2가 동작을 더함) | 다른 컴포넌트는 테이블을 직접 읽지 않고 C1 함수로만 쓴다 |
| 정원 상태, 꽃·메시지, 사진, 삭제 기록 | GardenOperations 등 각 주인 | U3~U7 | 각 Unit 인프라 설계에서 더한다 |

데이터 구조 변경은 더하는 방향으로만 한다(team.md Deployment 되돌리기). 열이나 테이블을 지우는 변경은 앱이 더 이상 쓰지 않는다는 것을 운영에서 확인한 다음 배포에서 따로 한다.

### 요청 주소 해시(BR4.4)

등록 횟수 제한에 쓰는 하객 주소는 Fly 프록시가 붙이는 `Fly-Client-IP` 헤더에서만 읽는다. 브라우저가 보낼 수 있는 `X-Forwarded-For`는 믿지 않는다. 헤더가 없으면 `unknown` 한 칸으로 센다. 주소 원문은 저장하지 않고 `CLIENT_IP_HASH_SECRET`으로 해시한 값만 RegistrationThrottle에 남긴다. 설계 리뷰 1회차의 작은 지적(주소 출처) 가운데 출처 부분을 여기서 정한다.

## Shared Infrastructure

모든 Unit이 웹 앱 하나에 들어가므로 아래 자원을 U1이 만들고 다른 Unit이 함께 쓴다.

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| Fly 앱 `ourday-prod`, `ourday-preview` | U1 | U2~U7 | 같은 프로그램 안에 각 Unit의 코드가 들어간다. Unit끼리는 공유 접점(C1~C10)으로만 부른다(team.md Way of Working) |
| Neon 데이터베이스(운영·미리보기) | U1 | U2~U7 | 테이블은 주인 컴포넌트만 직접 읽고 쓴다. 데이터 구조 변경은 더하는 방향만 |
| 도메인, DNS, 인증서 | U1 | U2~U7, 청첩장 서비스의 정원 링크(E1) | `/garden`은 U1, 관리 화면 경로는 U3, 큰 화면 경로는 U6이 정한다 |
| Fly 비밀값 | U1 | U3(관리자 인증), U5(파일 저장소) | 새 비밀값을 더하는 Unit이 `.env.example`에 이름만 더한다. 값은 Fly에만 둔다 |
| GitHub Actions 작업 흐름 | U1 | U2~U7 | 각 Unit은 자기 테스트를 같은 검사 단계에 더한다. 작업 흐름 파일을 바꾸는 PR은 다른 한 사람이 확인한다(team.md Way of Working) |

## 비용 (NFR4)

| 항목 | 월 예상 | 근거 |
|---|---|---|
| Fly 운영 머신(512MB, 늘 켬) | 약 5,000원 | 공유 CPU 최소 머신 요금 [assumption: 코드 생성 전 가격표로 확인] |
| Fly 미리보기 머신(멈춤 허용) | 1,000원 이하 | 확인할 때만 켜진다 [assumption] |
| Fly 바깥으로 나가는 데이터 | 1,000원 안팎 | 움직임 메시지는 100바이트 안팎이다. 평소에는 동시 접속이 적어 월 몇 GB 수준이다 [assumption]. 결혼식 당일 몰림은 U6 인프라 설계에서 다시 계산한다(C3 열린 질문) |
| Neon Postgres | 0원 | 무료 등급([Q6] A). 무료 한도(저장 용량, 계산 시간)는 코드 생성 전에 확인한다 |
| 도메인 | 약 1,700원 | 연 2만 원 안팎을 12로 나눴다([Q3] A) |
| 합계 | 약 9,000원 | 월 3만 원 상한의 3분의 1 안팎이다. 남는 여유는 U5 파일 저장소와 U6 결혼식 당일 몰림에 쓴다 |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/infrastructure-design-questions.md`: [Q1]~[Q6]
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/functional-spec.md`, `rules.md`(BR4.4, BR4.8, BR5.4~BR5.11), `entities.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: GuestIdentity, GardenPresence, ADR-006, ADR-008
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C1, C3, E1, 열린 질문
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`: 배포 단위
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: NFR1~NFR7, FR12.1
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/delivery-planning/external-dependency-map.md`: X-02, X-03
- `aidlc/spaces/default/memory/team.md`: Deployment, Way of Working

## Assumptions & Open Questions

- [assumption] 이 단계에서는 Fly.io와 Neon 공식 문서를 조회하지 못했다. 설정 이름(`fly.toml` 항목, `Fly-Client-IP` 헤더, 인증서 자동 갱신), 지역 이름, 요금, 무료 한도는 일반적으로 알려진 값으로 적었다. 코드 생성 계획을 승인하기 전에 공식 문서로 확인하고, 다르면 이 문서를 고친다.
- [assumption] 성능·보안·확장·신뢰성·관측 설계(NFR Design) 문서가 이 작업에는 없다. 그 내용은 기능 설계의 규칙과 요구사항 NFR1~NFR7에서 바로 가져왔다.
- Resolved 2026-12-11: 도메인은 사지 않고 Fly 무료 주소를 쓴다([Q3] B, X-03).
- Unresolved: 웹 프레임워크와 정원 엔진(Next.js, Phaser 후보). 코드 생성 계획에서 두 사람이 승인한다.
- Unresolved: 데이터 백업. Neon 무료 등급의 복원 가능 기간을 확인한 뒤, 모자라면 데이터 구조를 바꾸는 운영 배포 전마다 손으로 덤프를 받는 절차를 더한다. 덤프에는 닉네임이 들어 있으므로 저장 위치와 보관 기간을 두 사람이 정한다.
- 기각한 대안은 위 "왜 이렇게 정했나" 표에 있다.
