# U1 첫 조각 단위 테스트 안내

## 테스트 도구와 설정

- 실행기: Vitest. 설정 파일은 저장소 루트의 `vitest.config.ts`다(계획 Step 2).
- 환경: `shared/contracts/**`와 `units/u1-first-slice/tests/**`는 node 환경에서 돈다. `units/u1-first-slice/tests/client/**`만 jsdom 환경이다.
- 데이터베이스: PGlite(메모리 안 Postgres). 테스트마다 새 데이터베이스를 만들고 `units/u1-first-slice/server/db/migrations/`를 적용한다. Docker나 바깥 Postgres가 필요 없다.
- 실시간: 테스트가 서버를 `127.0.0.1`의 임의 포트로 띄우고 `ws` 클라이언트로 붙는다. `0.0.0.0`에는 바인드하지 않는다(NFR6).
- 준비: 저장소 루트에서 `npm ci` 한 번. 환경 변수나 비밀값은 필요 없다. 테스트 도우미가 테스트용 `CLIENT_IP_HASH_SECRET`과 `ALLOWED_ORIGINS`를 직접 넣는다.

## 이 Unit의 테스트 돌리기

저장소 루트에서 그대로 실행한다. U1과 U1이 고정한 공유 계약 테스트만 돈다.

```bash
npx vitest run shared/contracts units/u1-first-slice
```

Step 3(계약 테스트)과 Step 4(수용 기준 테스트)를 쓴 직후에는 구현이 없어 이 명령이 실패하는 것이 맞다. 구현이 끝나는 Step 14에서 모두 통과해야 한다.

묶음별로 돌릴 때:

```bash
npx vitest run units/u1-first-slice/tests/contracts
npx vitest run units/u1-first-slice/tests/acceptance
npx vitest run units/u1-first-slice/tests/domain
npx vitest run units/u1-first-slice/tests/repositories units/u1-first-slice/tests/db
npx vitest run units/u1-first-slice/tests/identity
npx vitest run units/u1-first-slice/tests/presence units/u1-first-slice/tests/realtime
npx vitest run units/u1-first-slice/tests/access
npx vitest run units/u1-first-slice/tests/client
npx vitest run units/u1-first-slice/tests/build
```

`units/u1-first-slice/tests/build/`는 저장소 `.gitignore`의 `build/` 줄에 걸리지 않게 예외 처리되어 있어야 한다(Step 15). 새로 받은 저장소에서 이 묶음이 0개로 돌면 그 예외가 빠진 것이다. `git check-ignore units/u1-first-slice/tests/build/approved-assets.test.ts`가 아무것도 출력하지 않으면 정상이다.

## 무엇을 시험하나 (Standard, 구성 요소마다 5~8개)

| 묶음 | 폴더 | 대략 수 | team.md의 네 가지 중 |
|---|---|---|---|
| 공유 계약 C1, C3, C7, C10 | `tests/contracts/` | 12 | 공유 접점 |
| 스토리 수용 기준 | `tests/acceptance/` | 20 | 공유 접점·도메인·실시간·권한에 걸침 |
| 닉네임, 아바타, 지도, 길 찾기, 움직임 검사 | `tests/domain/` | 30 | 도메인 로직 |
| 마이그레이션과 저장소 | `tests/db/`, `tests/repositories/` | 9 | 도메인 로직(동시 닉네임) |
| 하객 신원 서비스와 삭제 단계 | `tests/identity/` | 11 | 도메인 로직, 접근 권한 |
| 실시간 허브와 두 클라이언트 | `tests/presence/`, `tests/realtime/` | 13 | 실시간 |
| 접근 권한(HTTP, 실시간) | `tests/access/` | 9 | 접근 권한 |
| 화면 동작 | `tests/client/` | 10 | 도메인 로직(화면 쪽) |
| 승인 에셋 복사 | `tests/build/` | 3 | 에셋 규칙 |

수는 목표치다. 각 테스트 파일은 정상 경우와 실패·경계 경우를 둘 이상 담는다. 늘 통과하는 테스트는 쓰지 않는다.

## 커버리지

- team.md Testing Posture는 전체 커버리지에 숫자 하한을 두지 않는다. classic 범위도 더하는 하한이 없다. 그래서 커버리지 기준값을 설정 파일에 넣지 않는다.
- 대신 공유 접점과 도메인 로직(입력 검증, 권한, 정원 상태 계산)은 반드시 테스트가 있어야 한다. 위 표의 계약, 도메인, 권한 묶음이 그 몫이다.
- 커버리지를 보고 싶으면 `npx vitest run shared/contracts units/u1-first-slice --coverage`로 본다. 결과로 통과 여부를 정하지 않는다.

## 가짜 객체와 시계

- 시계: 움직임 검사(1초 10번, 걸음 속도)와 25초 무신호 정리는 `vi.useFakeTimers()`와 서버에 넣는 시계 함수로 시험한다. 실제로 25초를 기다리지 않는다.
- 난수: 비밀값과 등록 키는 진짜 난수를 쓴다. 테스트는 값이 아니라 길이, 해시 저장, 응답에 없음을 확인한다.
- 카탈로그: 실제 `assets/asset-catalog.json`에는 승인된 하객 아바타가 없다. 잠김 상태 테스트는 실제 카탈로그를 쓰고, 입장 성공 테스트는 `tests/support/`의 테스트용 카탈로그(승인 상태의 가짜 CHR 항목, 그림 파일 없음)를 쓴다.
- Phaser: jsdom에서 돌지 않으므로 정원 장면 자체는 단위 테스트하지 않는다. 길 찾기, 전송 횟수 제한, 순번 처리처럼 장면 밖으로 뺀 순수 함수를 시험한다. 장면은 실기기 점검표로 확인한다.

## 테스트 데이터

- 데이터베이스는 테스트마다 새로 만들어 서로 섞이지 않는다.
- 닉네임 예시: "민지", "Minji", "minji", 8자 "가나다라마바사아", 이모지 "🌷", 가족 이모지, 폭 없는 공백이 든 문자열, 공백만.
- 동시 등록은 같은 닉네임 요청 두 개를 `Promise.all`로 보내 하나만 성공하는지 본다.

## 이 단계에서 돌리지 않는 것

- 실기기 손 점검(iPhone Safari·카카오톡, Android Chrome·카카오톡, BR7.5): 배포된 미리보기 주소에서 사람이 한다. 하객 아바타 에셋이 승인되기 전에는 입장이 잠겨 있어 통과할 수 없다.
- 부하 테스트: v1에서 하지 않는다(team.md Testing Posture).
