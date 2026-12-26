# U2 하객 입장 완성 (u2-guest-entry)

U2는 하객이 정원에 들어오는 길을 마무리한다. 설계 원본은
`aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/`의
기능 설계(`functional-spec.md`, `rules.md`, `entities.md`)와 인프라 설계다.

## 만드는 것

| 묶음 | 내용 | 규칙 |
|---|---|---|
| 다시 옴(G2) | 같은 브라우저로 다시 열면 닉네임 없이 "다시 오셨네요" 화면 | BR1.1 |
| 개인정보 안내 | G1 이름 칸 앞의 안내, 예식 정보·내 정보 시트의 펼침 | BR1.3, BR1.4 |
| 예식 정보(G5) | "청첩장 보기" 버튼과 시트, 기기에 저장한 값 | BR2.1~BR2.5 |
| 불러오기 실패(G8) | 정원 상태 없음, 10초 안에 연결이 안 열림, 화면을 못 그림 | BR1.6 |
| 복구 코드 | 발급(`POST /api/recovery-code`), 지금 코드 번호(`GET /api/recovery-code`), 코드로 이어 하기(`POST /api/recovery`) | BR3, BR4 |
| 잠금 | 잠금용 쿠키(`ourday_lock`) 기준 5번 틀리면 10분 | BR5 |
| 인원 제한(G7) | 하객 50명(`MAX_GUESTS`), 가득 차면 30초마다 다시 | BR6 |
| 다시 연결(G6) | 끊기면 바로 다시 연결 중, 10초마다 시도, 30초 넘으면 G6 | BR7 |

## 폴더

- `domain/`: 순수 함수(코드 정리, 잠금 계산, 저장한 코드 보이기, 연결 상태)
- `server/`: 잠금 저장소, 복구 서비스, HTTP 경로, 서버 모듈, 데이터 구조 변경(`db/migrations/0003_u2_guest_entry.sql`)
- `client/`: 하객 화면 조각과 `register-u2.ts`(C4 자리 등록과 U1에 넘기는 화면 조각)
- `tests/`: 계약, 스토리 수용, 도메인, 저장소, 서비스·접근 권한, 실시간, 화면, 번들 테스트

U2 코드는 다른 Unit 폴더를 가져다 쓰지 않는다. U1이 가진 복구 코드 발급 기능과 C1(`@contracts/guest-identity`)은
`apps/web/server/compose.ts`가 넘겨 주고, 하객 화면 조각은 `apps/web/client/main.tsx`가 U1에 넘겨 준다.
테스트만 `apps/web`의 조립과 데이터 구조 변경 목록을 다시 내보내 쓴다(`tests/support`).

## U1 폴더에서 고친 곳 ([Q5] A, 다른 한 사람 확인 대상)

| 파일 | 고친 것 |
|---|---|
| `units/u1-first-slice/server/identity/secrets.ts` | 복구 코드 만들기(32글자 모음 8자), 키 있는 해시(HMAC-SHA256) |
| `units/u1-first-slice/server/identity/credential-repository.ts` | 복구 코드 발급과 옛 코드 취소를 한 트랜잭션으로, 살아 있는 코드 번호 읽기 |
| `units/u1-first-slice/server/identity/guest-identity.ts` | `issueCredential`/`verifyCredential`의 recovery 종류, U2용 `recoveryCodes` |
| `units/u1-first-slice/server/u1-server-module.ts` | `recoveryHashSecret`(32바이트 이상), `maxGuests` 옵션, `recoveryCodes` 결과 |
| `units/u1-first-slice/server/presence/presence-hub.ts` | 하객 50명 제한, `GARDEN_FULL`, `presence.garden_full` 기록 |
| `units/u1-first-slice/client/GuestApp.tsx` | G8·G2 고르기, 입장 전 화면의 위쪽 버튼, 정원 위 U2 조각 |
| `units/u1-first-slice/client/garden/GardenScreen.tsx` | 다시 연결 제어기, G7, 10초 안에 열리지 않으면 G8 |
| `units/u1-first-slice/client/entry/EntryScreen.tsx` | 개인정보 안내 자리, "코드로 이어 하기" 자리 |
| `units/u1-first-slice/client/index.tsx` | `mountGuestApp`이 U2 조각과 테스트용 대역을 선택 인자로 받음 |

U1 테스트 도구(`tests/support/test-server.ts`, `tests/identity/fixtures.ts`)와 U1 모듈이나
`createGuestIdentity`를 바로 부르는 U1 테스트 세 곳에는 테스트용 `recoveryHashSecret` 값만 더했다.

## 다른 곳에서 고친 곳

| 파일 | 고친 것 |
|---|---|
| `apps/web/server/compose.ts`, `main.ts`, `migrations.ts` | U2 모듈 조립, `RECOVERY_HASH_SECRET`·`MAX_GUESTS`, U2 데이터 구조 변경 폴더 |
| `apps/web/vite.config.ts` | 서버 빌드가 U2의 `0003` 파일도 `dist/migrations`에 복사 (없으면 운영 데이터베이스에 열이 생기지 않는다) |
| `apps/web/client/main.tsx` | `registerU2`를 부르고 U2 조각을 `mountGuestApp`에 넘김. 테스트가 쓰는 `startGuestApp` |
| `units/u3-admin-core/tests/support/test-server.ts` | 테스트용 `recoveryHashSecret` |
| `units/u3-admin-core/tests/db/migrations.test.ts` | 적용된 데이터 구조 변경 목록에 `0003_u2_guest_entry`를 더함 |

## 알려진 한계

- U1의 503 응답은 하객 앱 없이 서버에서 G8 안내(예식 날짜·장소·청첩장 링크와 재시도)를
  그린다. DB를 읽지 않고 시작 때 확인한 예식 설정을 사용한다. 서버 자체에 접근할 수 없는
  완전한 네트워크 장애에서는 이 응답도 받을 수 없다. 앱이 이미 열린 상태의 연결 및 그림
  불러오기 실패는 기존 클라이언트 G8에서 처리한다.
- 상태 칩 글자는 U1 셸의 문구다("다시 연결하는 중", 끊김은 "연결이 끊겼어요"). 칩에 원형 화살표
  아이콘을 그리려면 U1 셸을 고쳐야 해서 이번에는 글자로만 알린다(AC3.3.3은 글자로 충족).
- 운영과 미리보기에 `RECOVERY_HASH_SECRET`(32바이트 이상)을 넣기 전에는 서버가 시작하지 않는다.

## 서버 기록

`identity.recovery_issued`, `identity.recovery_resumed`, `identity.recovery_rejected`(이유 코드),
`identity.recovery_locked`, `presence.garden_full`. 복구 코드 원문, 넣은 코드, 잠금용 쿠키 값,
lockKey, 접근 정보 쿠키 값, `RECOVERY_HASH_SECRET`은 남기지 않는다.

## 테스트

```
npm run test:u2
```

U2가 U1 폴더를 고치므로 `npm run test:u1`도 함께 돌린다.
