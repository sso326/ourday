# U3 관리자 기본 인프라 명세

U3은 새 서버나 새 바깥 서비스를 두지 않는다. U1이 만든 Fly 앱(`ourday-prod`, `ourday-preview`), Neon Postgres, 도메인을 그대로 쓰고(U1 infrastructure-specification Shared Infrastructure) 그 위에 관리 화면 경로, 테이블 다섯 개, 서버 안 정리 작업, 계정 명령을 더한다. 이 문서는 그 차이만 적는다.

이 문서는 설계다. 실제 설정 파일, 테이블 정의, 명령 스크립트는 코드 생성에서 계획 승인을 받고 쓴다.

## 왜 새 인프라가 없나

| 검토한 방식 | 결과 | 이유 |
|---|---|---|
| 같은 Fly 앱, 같은 도메인의 `/admin` 경로 | 채택 | 기능 설계 [Q3] A가 정했다. 관리 쿠키가 같은 주소에 묶이고(BR1.3) 출처 확인도 U1의 `ALLOWED_ORIGINS`를 그대로 쓴다(BR1.5). 비용이 늘지 않는다 |
| 관리 화면만 따로 Fly 앱이나 하위 도메인 | 기각 | [Q3]에서 고르지 않았다. 인증서와 앱이 하나씩 늘고, 정원 상태를 두 앱이 나눠 가져야 한다 |
| 바깥 인증 서비스(관리형 로그인) | 기각 | 기능 설계 [Q1] A(아이디·비밀번호, 해시는 데이터베이스)와 U1 인프라 설계의 "바깥 인증 서비스 없음"을 따른다 |
| 관리자 세션 서명용 비밀값을 새로 둔다 | 기각 | 세션 비밀값은 난수이고 해시만 저장한다(BR1.3). 서명할 것이 없어 새 비밀값이 필요 없다. 비밀값이 늘지 않으면 바꾸고 관리할 것도 늘지 않는다 |

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| 실행 방식 | U1과 같은 Fly 머신 한 대, 같은 프로그램 안에 U3 코드를 더한다 | 모든 Unit이 웹 앱 하나에 들어간다(unit-of-work.md). 정원 설정을 서버 메모리에 들고 있으려면(BR2.7) 머신이 한 대여야 한다. U1이 이미 운영 1대 고정으로 정했다 |
| 관리 화면 주소 | 운영 `https://<도메인>/admin`, 미리보기 `https://preview.<도메인>/admin`. 관리 API는 `/admin/api` 아래 | 기능 설계 [Q3] A, BR1.9 |
| 관리 화면 파일 | 관리 화면은 하객 화면과 다른 번들로 만든다. `/admin`은 관리 번들만, `/garden`은 하객 번들만 받는다 | 하객 휴대폰이 관리 코드를 내려받지 않는다. 관리 화면에는 픽셀 그림이 없어(BR5.5) 정원 엔진도 싣지 않는다 |
| 관리자 쿠키 | 관리자 전용 이름, HttpOnly, Secure, SameSite Lax, Path `/admin`, Domain 없음, 60일 | BR1.3. 하객 쿠키(U1, Path `/`)와 이름이 달라 섞이지 않는다. Domain이 없으므로 미리보기와 운영 관리 세션도 섞이지 않는다 |
| 바인드 주소 | U1과 같다. 프로그램 기본값 `127.0.0.1`, 컨테이너 안에서만 `HOST=0.0.0.0` | NFR6, U1 [Q4] A 승인. U3은 바인드 설정을 바꾸지 않는다 |
| 나가는 길 | U1과 같다. Neon Postgres 하나뿐 | 로그인, 모드 바꾸기, 지우기 모두 서버 안에서 끝난다. 메일이나 문자 같은 바깥 서비스를 부르지 않는다 |
| 데이터 저장 | Neon에 테이블 다섯 개를 더한다(아래 "데이터베이스 안의 경계") | entities.md. 더하는 변경만 한다(team.md Deployment) |
| 서버 안 정리 작업 | 하루에 한 번 끝난 관리자 세션과 오래된 잠금 기록을 지운다(BR1.6). U1의 1분 정리 타이머와 같은 방식으로 프로그램 안 타이머가 돈다 | 운영 머신은 늘 켜 둔다(U1). 미리보기는 멈춰 있으면 정리가 늦어질 뿐 기능에는 상관없다. 이 작업은 데이터베이스가 깨어 있을 때 한 번 몇 줄을 지우는 정도다 |
| 관리자 계정 만들기 | 운영자가 `fly ssh console`로 운영(또는 미리보기) 머신에 들어가 계정 명령을 돌린다. 비밀번호는 화면에 보이지 않게 입력한다 | BR1.7. 운영 `DATABASE_URL`을 각자 컴퓨터로 가져오지 않는다. 명령은 같은 이미지 안에 들어 있다 |
| 미리보기 계정 | 미리보기에는 운영과 다른 비밀번호로 계정 두 개를 따로 만든다 | 미리보기 데이터베이스는 운영과 따로다(U1). 미리보기 비밀번호가 새어도 운영에 들어갈 수 없다 |
| 예식 정보 설정 | `WEDDING_VENUE_NAME`, `INVITATION_URL`, `DELETION_CONTACT`를 Fly 앱 환경 변수로 둔다. 비밀값이 아니므로 `fly.toml`의 `[env]`나 Fly 비밀값 어느 쪽이어도 되고, 운영과 미리보기 값이 다를 수 있어 앱마다 둔다 | 기능 설계 [Q4] A, BR3.3. 지금 `apps/web/server/main.ts`가 이미 이 이름을 읽는다 |
| IaC | U1과 같다. `fly.toml`과 데이터 구조 변경 파일을 저장소에 둔다. U3 때문에 `fly.toml`이 바뀌는 곳은 없다 | 자원이 늘지 않는다 |
| 크기 | U1과 같다(공유 CPU 1개, 512MB) | 관리자 두 명의 요청과 세션 몇 개는 메모리에 거의 영향이 없다. 비밀번호 느린 해시는 로그인 때 한 번, 수백 밀리초 안팎으로 CPU를 쓴다 [assumption: 코드 생성에서 해시 비용을 정할 때 운영 머신에서 잰다] |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| Fly.io 머신 | compute | U1과 같다 | 배포하면 머신이 다시 시작되고 정원 설정을 데이터베이스에서 다시 읽는다(BR2.7). 관리자 세션은 데이터베이스에 있으므로 배포해도 로그인이 풀리지 않는다 |
| Fly 프록시 | load-balancer, TLS 종료 | U1과 같다 | `/admin`도 HTTPS만 받는다 |
| Neon Postgres | database | U1과 같다. U3 테이블 다섯 개를 더한다 | 정원 설정은 시작할 때와 바꿀 때만 읽고 쓴다. 관리 화면을 열어 둔다고 데이터베이스가 계속 깨어 있지는 않다(홈 요약은 열 때만 읽는다. W3) |
| DNS, 인증서 | dns, TLS | U1과 같다 | `/admin`은 경로라서 새 주소나 인증서가 필요 없다 |
| Fly 비밀값 | secrets | 늘지 않는다. U1의 `DATABASE_URL`, `CLIENT_IP_HASH_SECRET`만 쓴다 | U1 인프라 설계는 "U3이 관리자 인증 비밀값을 더한다"고 적었지만 [Q1] A로 그럴 필요가 없어졌다. `.env.example`도 바꾸지 않는다 |
| 캐시, 큐, 검색, CDN | 없음 | — | 정원 설정 하나는 서버 메모리에 둔다(BR2.7). 그 밖에 필요한 곳이 없다 |

### 데이터베이스 안의 경계

| 테이블 | 주인 컴포넌트 | 쓰는 곳 | 규칙 |
|---|---|---|---|
| AdminAccount, AdminSession, AdminLoginThrottle | AdminAccess | U3만 | 다른 Unit은 테이블을 읽지 않고 C6 requireAdmin만 부른다 |
| GardenSettings(한 줄) | GardenOperations | U3만 쓰기, 읽기는 C2 getGardenState | 바꿀 때마다 줄을 잠그고 version을 올린다(BR2.6) |
| DeletionRecord | DataRetention | U3만 | 대상별 끝나지 않은 기록이 하나뿐이도록 유일 제약을 둔다(entities.md, BR4.7) |

- 모두 새 테이블이라 U1 테이블은 건드리지 않는다. 데이터 구조 변경은 U1처럼 Fly 배포의 출시 전 명령으로 돌리고 트랜잭션 하나로 묶는다.
- GardenSettings의 첫 줄은 데이터 구조 변경이 아니라 서버 시작(BR2.7)이 만든다. 그래서 변경 파일을 다시 돌려도 이미 바뀐 모드가 초기화되지 않는다.
- 앱을 직전 버전으로 되돌려도 새 테이블은 남아 있을 뿐 직전 앱이 읽지 않는다. 직전 앱이 U3 이전 버전이면 정원 상태는 다시 고정된 평소 모드로 보인다. 결혼식 주간에는 이 점 때문에 U3 이전 버전으로 되돌리지 않는다(cicd-pipeline.md 되돌리기).

## Shared Infrastructure

U3이 새로 만드는 공유 자원은 없다. U1의 자원을 쓰면서 지킬 경계만 적는다.

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| `/admin` 경로와 `/admin/api` 아래 관리 API | U3 | U4, U5, U6 | 다른 Unit의 관리 API도 `/admin/api` 아래에 두고 C6 requireAdmin을 먼저 부른다(BR1.9). 그래야 관리자 쿠키가 함께 간다 |
| 관리 화면 번들과 탭 자리(C5) | U3 | U4, U5, U6 | 탭 조각은 관리 번들에 들어간다. 하객 번들에는 들어가지 않는다 |
| Neon 데이터베이스 | U1 | U3 | U3 테이블은 U3만 읽고 쓴다 |
| Fly 앱, 도메인, GitHub Actions 작업 흐름 | U1 | U3 | U1 문서의 경계를 따른다. 작업 흐름 파일을 바꾸는 PR은 다른 한 사람이 확인한다 |

## 비용 (NFR4)

| 항목 | 월 예상 변화 | 근거 |
|---|---|---|
| Fly 머신 | 0원 | 같은 머신 안에서 돈다 |
| Neon Postgres | 0원 | 무료 등급 그대로. 테이블 다섯 개는 몇 줄에서 몇백 줄이다. 정원 설정을 메모리에 두어 계산 시간도 거의 늘지 않는다 |
| 바깥 서비스 | 0원 | 메일·문자·인증 서비스를 쓰지 않는다 |
| 합계 | 약 9,000원 그대로 | U1 비용 표와 같다. 월 3만 원 상한 안이다 |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/functional-spec.md`, `rules.md`, `entities.md`: [Q1]~[Q6], BR1.3, BR1.5~BR1.9, BR2.6, BR2.7, BR3.3, BR4.7, BR5.5
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/infrastructure-specification.md`: Deployment, Shared Infrastructure, 비용
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: AdminAccess, GardenOperations, DataRetention, AdminConsole
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C2, C5, C6, C7
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: NFR3, NFR4, NFR6
- `aidlc/spaces/default/memory/team.md`: Deployment, Way of Working
- `apps/web/server/main.ts`: 예식 정보 환경 변수 이름

## Assumptions & Open Questions

- [assumption] 성능·보안·확장·신뢰성·관측 설계(NFR Design) 문서는 이 작업 범위(classic)에 없다. 그 내용은 기능 설계의 규칙과 요구사항 NFR1~NFR7에서 바로 가져왔다.
- [assumption] 이 단계에서는 사람에게 따로 묻지 않았다. U3은 U1이 두 사람의 승인을 받아 정한 서버·데이터베이스·도메인을 그대로 쓰고 남은 선택(관리 경로, 로그인 방식)은 기능 설계 [Q1]·[Q3]에서 이미 정했기 때문이다.
- [assumption] `fly ssh console`로 운영 머신에 들어가 명령을 돌릴 수 있다고 보았다. 코드 생성 전에 Fly 문서로 확인한다. 안 되면 Fly의 일회성 머신으로 같은 이미지의 계정 명령을 돌린다.
- Unresolved: 기능 설계 리뷰가 짚은 두 위험(정원 설정을 메모리에 둘 때 배포가 겹치는 순간, 시작할 때 데이터베이스에 닿지 못하면 서버가 뜨지 않는 점)은 머신 한 대·바로 바꾸기 배포(U1)로 겹침을 없애고 결혼식 주간 배포 멈춤으로 줄인다. 결혼식 당일에는 cicd-pipeline.md의 점검으로 확인한다.
- Unresolved: 데이터 백업(U1 열린 질문). DeletionRecord와 관리자 계정도 같은 덤프에 들어간다. 관리자 비밀번호 해시가 들어 있으므로 덤프 보관 위치를 정할 때 함께 본다.

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-11-003-u3fd
metrics:
  char_in: 6546
  char_out: 6542
  change_rate: 0.1%
  self_check: 6/6
  grade: B
categories:  # before → after (산문 구간 기준, 표 칸은 호출자 지시로 제외)
  C-11 연결어미 뒤 쉼표: 4 → 0
  A-18 관형절 3중+ 중첩: 1 → 1 (보수 강도, 의미 위험으로 보존)
  lexical_diversity 저하: 표의 "U1과 같다" 반복 등 — 표 칸 보존 지시로 손대지 않음
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅ (평서 -다체 유지)
  - S1 잔존 0건: ✅ (산문 구간 기준)
  - 인공 표현 추가 없음: ✅
highlights:
  - id: C-11
    before: "도메인을 그대로 쓰고(U1 infrastructure-specification Shared Infrastructure), 그 위에"
    after: "도메인을 그대로 쓰고(U1 infrastructure-specification Shared Infrastructure) 그 위에"
  - id: C-11
    before: "Fly 배포의 출시 전 명령으로 돌리고, 트랜잭션 하나로 묶는다."
    after: "Fly 배포의 출시 전 명령으로 돌리고 트랜잭션 하나로 묶는다."
  - id: C-11
    before: "도메인을 그대로 쓰고, 남은 선택(관리 경로, 로그인 방식)은"
    after: "도메인을 그대로 쓰고 남은 선택(관리 경로, 로그인 방식)은"
  - id: C-11
    before: "겹침을 없애고, 결혼식 주간 배포 멈춤으로 줄인다."
    after: "겹침을 없애고 결혼식 주간 배포 멈춤으로 줄인다."
residual_findings:
  - C-11 (S1) 표 칸 1건 "어느 쪽이어도 되고, 운영과 미리보기 값이" — 호출자 지시(표 칸 내용 보존)로 제외
  - A-18 (S2) "U1이 두 사람의 승인을 받아 정한 서버·데이터베이스·도메인" — 보수 강도, 분리 시 의미 흔들림 우려로 보존
grade_reason: "B — 산문 S1 0건, 자체검증 6항 통과. 원문이 이미 평이해 변경률 0.1%로 A 구간(10~25%) 밖. 표·ID·제목·경로 원형 보존, -다체 그대로."
-->
