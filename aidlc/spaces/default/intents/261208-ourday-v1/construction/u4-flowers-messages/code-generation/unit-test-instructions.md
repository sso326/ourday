# U4 꽃·메시지 단위 테스트 안내

## 테스트 도구와 설정

- 도구는 U1·U3과 같은 Vitest다. 설정 파일은 저장소 루트의 `vitest.config.ts` 하나이고 U4 때문에 바꾸지 않는다.
  - `node` 프로젝트: `shared/contracts/**/*.test.ts`, `units/*/tests/**/*.test.ts`(화면 테스트 제외)
  - `client` 프로젝트(jsdom): `units/*/tests/client/**/*.test.{ts,tsx}`
- 데이터베이스는 메모리 안에서 도는 PGlite(`@electric-sql/pglite`)다. 테스트마다 새 데이터베이스를 만들고 모든 Unit의 데이터 구조 변경(U1, U3, U4)을 적용한다. 바깥 Postgres, Neon, 네트워크는 필요 없다.
- 테스트 서버는 `apps/web/server/compose.ts`로 U1+U3+U4를 조립하고 `127.0.0.1`에만 바인드한다.
- 화면 테스트는 `@testing-library/react`와 `@testing-library/user-event`를 쓴다. Phaser는 불러오지 않는다. 정원 층은 C4 host를 흉내 낸 가짜로 확인한다.
- 준비물은 `npm ci` 한 번이다. 새 패키지는 더하지 않는다.

## 1부: 계약 PR 테스트 돌리기 (Step 1~8)

모든 명령은 저장소 루트에서 적힌 그대로 돌린다.

공유 계약 테스트(정원 지도, C8 모양):

```bash
npx vitest run shared/contracts/garden-map.test.ts shared/contracts/garden-records-read.test.ts
```

C4 확장 계약 테스트:

```bash
npx vitest run units/u1-first-slice/tests/contracts/c4-slot-extensions.test.ts
```

U1 테스트 전체(공유 계약 포함, 계약 PR이 U1 폴더를 바꾸므로 반드시 돌린다):

```bash
npm run test:u1
```

U3 테스트가 그대로 통과하는지(공유 계약을 읽는 다른 Unit):

```bash
npx vitest run units/u3-admin-core
```

## 2부: U4 테스트 돌리기 (Step 9~20)

첫 테스트를 쓰기 전 러너 확인(Step 9, 테스트 파일이 없어도 성공):

```bash
npx vitest run units/u4-flowers-messages --passWithNoTests
```

U4 테스트 전체(node와 client 두 프로젝트):

```bash
npx vitest run units/u4-flowers-messages
```

같은 명령을 스크립트로(Step 9에서 더함):

```bash
npm run test:u4
```

공유 계약 테스트만(구현 전에 먼저 쓰는 테스트, Step 10):

```bash
npx vitest run units/u4-flowers-messages/tests/contracts
```

수용 기준 테스트만(구현 전에 먼저 쓰는 테스트, Step 11):

```bash
npx vitest run units/u4-flowers-messages/tests/acceptance
```

도메인 규칙 테스트만(Step 13):

```bash
npx vitest run units/u4-flowers-messages/tests/domain
```

실시간 테스트만(두 하객, Step 18):

```bash
npx vitest run units/u4-flowers-messages/tests/realtime
```

화면 테스트만(jsdom, Step 17):

```bash
npx vitest run --project client units/u4-flowers-messages/tests/client
```

U4가 `apps/web` 조립을 바꾸므로 U1·U3 테스트도 따로 본다:

```bash
npm run test:u1
```

```bash
npx vitest run units/u3-admin-core
```

## 테스트 묶음

| 폴더 | 종류 | 대략 수 | 먼저 쓰나 |
|---|---|---|---|
| `shared/contracts/garden-map.test.ts` | 공유 지도 계약 | 10 | 구현 전(Step 2) |
| `shared/contracts/garden-records-read.test.ts` | C8 모양 | 5 | 구현 전(Step 2) |
| `units/u1-first-slice/tests/contracts/c4-slot-extensions.test.ts` | C4 확장 계약 | 8 | 구현 전(Step 2) |
| `units/u1-first-slice/tests/client/`(더하는 것) | U1 하객 앱 뼈대·정원 화면 | 12 | 구현 뒤(Step 6) |
| `units/u4-flowers-messages/tests/contracts/` | C3, C4, C5, C7, C8 | 25 | 구현 전(Step 10) |
| `units/u4-flowers-messages/tests/acceptance/` | US4.1~US4.5, US8.2 Given/When/Then | 30 | 구현 전(Step 11) |
| `units/u4-flowers-messages/tests/db/` | 데이터 구조 변경 | 8 | 구현 뒤(Step 12) |
| `units/u4-flowers-messages/tests/domain/` | 꽃 자리, 메시지 글자, 쓰기 횟수, D-n, 버튼 상태 | 35 | 구현 뒤(Step 13) |
| `units/u4-flowers-messages/tests/repositories/` | 저장소 | 7 | 구현 뒤(Step 14) |
| `units/u4-flowers-messages/tests/services/` | 서비스 | 25 | 구현 뒤(Step 15) |
| `units/u4-flowers-messages/tests/access/`, `tests/http/` | 접근 권한, API | 15 | 구현 뒤(Step 16) |
| `units/u4-flowers-messages/tests/client/` | 화면 조각(jsdom) | 20 | 구현 뒤(Step 17) |
| `units/u4-flowers-messages/tests/realtime/` | 두 하객 실시간 | 5 | 구현 뒤(Step 18) |
| `units/u4-flowers-messages/tests/build/` | 번들 검사 | 2 | 구현 뒤(Step 19) |

team.md의 네 가지 자동 테스트가 모두 들어 있다. 공유 접점(contracts), 도메인 로직(domain), 두 클라이언트 실시간(realtime), 접근 권한(access)이다.

## 기대 커버리지

- 전체 커버리지 숫자 하한은 두지 않는다(team.md Testing Posture, 결정 Q8). `vitest.config.ts`에도 커버리지 기준값이 없다. 이 Unit 실행에서 커버리지 기준값 때문에 실패하는 명령은 없다.
- 대신 반드시 테스트가 있어야 하는 곳: 공유 접점(C3·C4·C5·C7·C8과 공유 지도), 도메인 로직(꽃 자리 계산, 메시지 글자 판정, 쓰기 횟수, D-n), 권한(하객 확인, 자기 꽃만, 관리자 확인, 숨긴 본문 차단).
- 이미 있는 U1·U3 테스트는 늘 통과해야 한다.

## 흉내 내기 지침

- 데이터베이스는 흉내 내지 않고 PGlite를 쓴다. 동시 심기와 조건부 저장은 실제 제약으로 확인해야 하기 때문이다.
- 저장 실패는 저장소 함수 하나를 실패하는 가짜로 바꿔 만든다(`flowers.store_failed`, 메모리 그대로 확인).
- 발행 실패는 C3 `publish`를 오류 결과를 돌려주는 가짜로 바꿔 만든다(`flowers.broadcast_failed`, 쓰기는 성공).
- 시간은 수동 시계로 움직인다(60초 쓰기 제한, D-n 경계). 실제로 기다리지 않는다.
- 동시 요청은 `Promise.all`로 같은 순간에 넣는다.
- 화면 테스트의 서버 호출은 `flowers-api.ts`를 가짜로 바꾸고 실시간 메시지와 따라잡기 신호는 C4 구독 등록에서 받은 함수를 직접 부른다.
- 다른 Unit의 테스트 도우미 파일을 가져오지 않는다. U4 `tests/support/`에 따로 둔다.

## 테스트 데이터

- 하객과 관리자는 테스트 안에서 계약 함수(C1 등록, U3 계정 명령)로 만들고 테스트가 끝나면 데이터베이스째 버린다. 테스트 비밀번호는 테스트 안에서만 만든다.
- 그림 카탈로그는 `assets/asset-catalog.json`을 그대로 읽는다. 승인 빠짐(INT-001, INT-002) 경우는 테스트 안에서 상태만 바꾼 사본을 만든다.
- 360송이 가득 참은 저장소에 꽃 360줄을 직접 넣어 만든다.
- 메시지 경계값(합친 이모지, 국기, 한글 자모 조합, `\r\n`, 제어 문자)은 `tests/domain/` 안에 상수로 둔다.

## 손 점검 (자동 테스트 밖, 공개 전)

team.md에 따라 공개 전에 iPhone(Safari, 카카오톡 앱 안 브라우저)과 Android(Chrome, 카카오톡 앱 안 브라우저)로 미리보기 주소를 열어 꽃 심기, 자리 충돌 안내, 꽃 카드, 매화 나무(GAR-008)와 꽃 자리 순서를 확인한다. 이 Unit의 코드 생성 단계에서는 돌리지 않는다.
