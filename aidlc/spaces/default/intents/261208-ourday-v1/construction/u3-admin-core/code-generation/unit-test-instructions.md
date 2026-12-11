# U3 관리자 기본 단위 테스트 안내

## 테스트 도구와 설정

- 도구는 U1과 같은 Vitest다. 설정 파일은 저장소 루트의 `vitest.config.ts` 하나이고 U3 때문에 바꾸지 않는다.
  - `node` 프로젝트: `units/*/tests/**/*.test.ts`(화면 테스트 제외)
  - `client` 프로젝트(jsdom): `units/*/tests/client/**/*.test.{ts,tsx}`
- 데이터베이스는 메모리 안에서 도는 PGlite(`@electric-sql/pglite`)다. 테스트마다 새 데이터베이스를 만들고 U1·U3 데이터 구조 변경을 모두 적용한다. 바깥 Postgres, Neon, 네트워크는 필요 없다.
- 화면 테스트는 `@testing-library/react`와 `@testing-library/user-event`를 쓴다.
- 준비물은 `npm ci` 한 번이다. 새 패키지는 더하지 않는다.

## U3 테스트 돌리기

모든 명령은 저장소 루트에서 적힌 그대로 돌린다.

U3 테스트 전체(node와 client 두 프로젝트):

```bash
npx vitest run units/u3-admin-core
```

같은 명령을 스크립트로:

```bash
npm run test:u3
```

첫 테스트를 쓰기 전 러너 확인(Step 1, 테스트 파일이 없어도 성공):

```bash
npx vitest run units/u3-admin-core --passWithNoTests
```

공유 계약 테스트만(구현 전에 먼저 쓰는 테스트, Step 3):

```bash
npx vitest run units/u3-admin-core/tests/contracts
```

수용 기준 테스트만(Step 4):

```bash
npx vitest run units/u3-admin-core/tests/acceptance
```

화면 테스트만(jsdom):

```bash
npx vitest run --project client units/u3-admin-core/tests/client
```

U3이 U1 파일 두 개(C3 보내기)를 고치므로, U1 테스트가 계속 통과하는지도 따로 본다:

```bash
npm run test:u1
```

## 테스트 묶음

| 폴더 | 종류 | 대략 수 | 먼저 쓰나 |
|---|---|---|---|
| `tests/contracts/` | 공유 접점: C2, C3 보내기, C5, C6, C7 | 30 | 구현 전 |
| `tests/acceptance/` | US6.1, US7.1, US8.1, US8.2 수용 기준 14개 | 16 | 구현 전 |
| `tests/db/` | 데이터 구조 변경 | 6 | 층 구현 뒤 |
| `tests/repositories/` | 저장소 다섯 개 | 30 | 층 구현 뒤 |
| `tests/domain/` | 로그인 아이디, 잠금, 모드 전환, 요청일, 예식 정보, 탭 순서 | 35 | 층 구현 뒤 |
| `tests/services/` | AdminAccess, GardenOperations, 지우기 실행, 기록 수 칸 | 30 | 층 구현 뒤 |
| `tests/access/`, `tests/http/` | 접근 권한, 관리 API 응답 | 20 | 층 구현 뒤 |
| `tests/commands/` | 계정 명령 | 6 | 층 구현 뒤 |
| `tests/realtime/` | 두 하객 연결이 gardenStateChanged를 받음 | 4 | 조립 뒤 |
| `tests/client/` | A1, A2 틀, A5, 지우기 확인 창 | 25 | 층 구현 뒤 |
| `tests/build/` | 관리 화면 번들 분리 | 2 | 화면 뒤 |

2026-12-11 수정 단계(계획 Step 15~19)에서 더하는 테스트는 다음과 같다. 수용 기준과 C7 계약 테스트는 구현 전에 먼저 고친다(Step 15).

| 폴더 | 더하는 것 | 대략 수 | 먼저 쓰나 |
|---|---|---|---|
| `tests/acceptance/`, `tests/contracts/` | 시작 1분 안 끝내기는 시작 취소, 65자 아이디와 LOGIN_BUSY, 건너뛴 삭제 단계 기록 | 6 | 구현 전 |
| `tests/db/`, `tests/repositories/` | steps_skipped 칸, 잠금 기록 1,000줄 경계 | 4 | 층 구현 뒤 |
| `tests/domain/`, `tests/services/` | 64·65자, 동시 비교 3개, 59·60·61초 끝내기, stepsSkipped 계산 | 8 | 층 구현 뒤 |
| `tests/http/`, `tests/client/` | LOGIN_BUSY 응답과 문구, 지우기 성공 문구, "건너뛴 단계 있음" 칩 | 5 | 층 구현 뒤 |

## 기대하는 커버리지

- 숫자로 정한 커버리지 하한은 없다(team.md Testing Posture, 결정 Q8). `vitest.config.ts`에도 하한이 없다.
- 대신 반드시 테스트할 곳이 정해져 있다. 공유 접점(C2, C3 보내기, C5, C6, C7), 도메인 규칙(입력 검증, 권한, 정원 상태 계산), 실시간 알림, 접근 권한이다.
- Build and Test가 전체 테스트를 돌려 이미 있는 테스트가 계속 통과하는지 본다.

## 흉내 내기와 바꿔 끼우기

- 시계: 서비스와 저장소는 `Clock`을 받는다. 테스트는 수동 시계로 시각을 정확히 옮긴다(되돌리기 59·60·61초, 15분 잠금, 2027-02-27T15:00:00Z, 한국 시간 날짜 경계).
- 삭제 단계: C7 테스트는 성공·실패·예외를 내는 가짜 단계를 등록한다. 수용 기준 테스트는 U1의 진짜 단계 두 개를 쓴다.
- 기록 수 칸: 늦게 답하는 가짜 함수로 5초 시간 초과를 본다. 기다리는 시간은 가짜 타이머로 줄인다.
- 알림: C2 단위 테스트는 보낸 메시지를 모으는 가짜 `publish`를 넘긴다. 실시간 테스트는 진짜 WebSocket 연결 두 개를 쓴다.
- 비밀번호 해시: 단위 테스트는 비용을 낮춘 설정으로 빨리 돈다. 운영 비용 값은 설정 테스트로 따로 확인한다.
- 화면: 관리 API 부르기(`admin-api.ts`)를 가짜로 바꿔 끼워 응답마다 화면을 본다. 실제 네트워크는 쓰지 않는다.

## 테스트 데이터

- 관리자 계정과 비밀번호는 테스트 안에서 만들고 끝나면 데이터베이스와 함께 버린다. 저장소에 실제 비밀번호나 비밀값을 두지 않는다.
- 하객은 U1 등록 API로 만든다. 닉네임은 테스트마다 다르게 둔다.
- 테스트 서버는 `127.0.0.1`의 빈 포트에 띄운다. 허용 출처는 테스트 전용 주소 하나다.
- 각 테스트 파일은 자기 데이터베이스와 서버를 만들고 닫는다. 파일끼리 데이터를 나누지 않는다.
