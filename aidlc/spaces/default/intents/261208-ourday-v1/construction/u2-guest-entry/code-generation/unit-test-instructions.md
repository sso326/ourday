# U2 하객 입장 완성 단위 테스트 안내

## 테스트 도구와 설정

- 도구: Vitest. 설정 파일은 저장소 루트의 `vitest.config.ts`이고 이 Unit은 바꾸지 않는다.
  - `node` 묶음: `units/u2-guest-entry/tests/**/*.test.ts`(단, `tests/client/**` 제외)
  - `client` 묶음(jsdom): `units/u2-guest-entry/tests/client/**/*.test.{ts,tsx}`
- 데이터베이스: 테스트마다 메모리 안 Postgres(PGlite)를 새로 띄우고 U1, U3, U2의 데이터 구조 변경을 순서대로 적용한다(`units/u2-guest-entry/tests/support/test-db.ts`). Neon이나 바깥 데이터베이스에는 붙지 않는다.
- 서버: 실시간·접근 권한 테스트는 조립된 서버를 `127.0.0.1`의 빈 포트에 띄운다(NFR6, `tests/support/test-server.ts`).
- 비밀값: 테스트용 `RECOVERY_HASH_SECRET`과 `CLIENT_IP_HASH_SECRET`은 `tests/support/fixtures.ts`의 고정된 가짜 값(32바이트 이상)을 쓴다. 실제 값은 쓰지 않는다.

## 이 Unit의 테스트 실행

저장소 루트에서 그대로 실행한다. 먼저 의존 패키지를 한 번 설치한다.

```
npm ci
```

이 Unit의 테스트만 돌린다:

```
npx vitest run units/u2-guest-entry
```

같은 명령을 `package.json`의 `test:u2`로도 둔다(Step 2):

```
npm run test:u2
```

U2가 U1 폴더를 고치므로 U1 테스트도 이 Unit의 확인에 함께 돌린다(U1 단위 명령, 기존 스크립트):

```
npm run test:u1
```

## 시험 범위 (Standard)

컴포넌트마다 5~8개, 핵심 경계에는 통합 테스트를 둔다. 팀 Testing Posture의 네 가지 자동 테스트를 모두 포함한다.

| 묶음 | 파일 | 대략 개수 |
|---|---|---|
| 공유 접점 | `tests/contracts/c1-recovery-credential.test.ts`, `tests/contracts/c3-garden-full.test.ts` | 10 |
| 스토리 수용 | `tests/acceptance/us2-4-*.test.ts`, `us2-5-*`, `us2-6-*`, `us3-4-*`, `tests/client/us1-2-*.test.tsx`, `us1-3-*`, `us1-4-*`, `us3-3-*` | 24 |
| 도메인 단위 | `tests/domain/recovery-code.test.ts`, `lockout.test.ts`, `stored-code.test.ts`, `connection-status.test.ts` | 24 |
| 저장소 | `tests/repositories/lockout-repository.test.ts`, `tests/db/migrations.test.ts` | 8 |
| 서비스·접근 권한 | `tests/services/recovery-service.test.ts`, `tests/access/recovery-access.test.ts` | 12 |
| 실시간 | `tests/realtime/last-seat.test.ts`, `tests/realtime/reconnect.test.ts` | 3 |
| 화면 단위 | `tests/client/my-info.test.tsx`, `recovery-entry.test.tsx`, `garden-full.test.tsx` | 12 |
| 번들 | `tests/build/guest-bundle.test.ts` | 1 |

각 테스트 파일은 정상 경우와 실패·경계 경우를 둘 이상 다룬다(construction.md Testing Standards). 항상 통과하는 테스트는 쓰지 않는다.

## 시험 순서 (팀 Testing Contract, custom)

1. 공유 접점 테스트(Step 3)와 스토리 수용 테스트(Step 4)를 구현 전에 쓰고 실패하는 것을 확인한다.
2. 그 뒤 한 층씩 구현하고(데이터 구조 → U1 변경 → 도메인 → 저장소 → 서비스·HTTP → 조립 → 화면), 각 층을 구현한 뒤 그 층의 단위 테스트를 써서 돌린다.
3. 마지막에 이 Unit의 테스트와 U1·U3 테스트를 모두 돌린다.

## 커버리지 목표

- 팀 Testing Posture는 전체 커버리지 숫자 하한을 두지 않는다(team.md 결정 Q8). 저장소 설정에도 커버리지 하한이 없다(`vitest.config.ts` 주석).
- 대신 공유 접점(C1 복구 코드, C3 인원 제한)과 도메인 로직(코드 정리, 잠금, 저장한 코드 보이기, 연결 상태)과 접근 권한은 반드시 테스트가 있다.
- 기존 U1·U3 테스트는 계속 통과해야 한다.

## 흉내 내기(mock)와 대역

- 시각은 `tests/support/manual-clock.ts`의 수동 시계로 움직인다. 10분 잠금, 30초 끊김, 30초 재시도는 실제로 기다리지 않는다.
- 하객 앱의 웹소켓은 U1의 `ConnectionOptions.createSocket` 대역으로 바꿔 끊김과 다시 연결을 만든다.
- 브라우저 저장 공간은 jsdom의 저장 공간을 쓰고, 저장 실패는 대역으로 예외를 던져 만든다.
- 계약(C1, C3)은 흉내 내지 않고 조립된 실제 U1 코드를 쓴다. 계약 테스트가 실제 구현을 확인해야 하기 때문이다.

## 테스트 데이터

- 하객은 테스트마다 U1 등록 경로로 새로 만든다. 닉네임은 테스트 안에서만 쓰는 가짜 이름이다.
- 테스트가 끝나면 PGlite를 닫아 데이터가 남지 않는다.
- 실제 하객 정보나 운영 데이터는 쓰지 않는다.
