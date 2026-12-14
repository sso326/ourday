# U2 하객 입장 완성 코드 요약

승인된 계획(`aidlc/spaces/default/intents/261208-ourday-v1/construction/u2-guest-entry/code-generation/code-generation-plan.md`) 15단계를 모두 만들었다. 커밋과 push는 하지 않았다.

## 만든 것과 고친 것

| 묶음 | 파일 |
|---|---|
| 새 U2 폴더 | `units/u2-guest-entry/` 전체. `domain/`(recovery-code, lockout, stored-code, connection-status), `server/`(데이터 구조 변경 `0003_u2_guest_entry.sql`, lockout-repository, recovery-service, http/recovery-routes, u2-server-module, db/queryable), `client/`(문구, 개인정보 안내, G2, G3, 예식 정보 버튼과 시트, 내 정보, G6, G7, G8, 다시 연결 제어기, 등록), `tests/`(아래), `README.md` |
| 새 공유 파일 | `.env.example`(이름 11개, 값 없음) |
| U1 서버 | `server/identity/secrets.ts`(8자 복구 코드, HMAC 해시), `credential-repository.ts`(발급과 옛 코드 취소를 한 트랜잭션, 살아 있는 코드 번호), `guest-identity.ts`(recovery 종류의 발급과 확인), `u1-server-module.ts`(`recoveryHashSecret`, `maxGuests`, U2가 쓰는 `recoveryCodes`), `presence/presence-hub.ts`(50명 제한, `presence.garden_full`) |
| U1 화면 | `client/GuestApp.tsx`(G2·G8 고르기, 확장 자리), `entry/EntryScreen.tsx`(개인정보 안내와 코드로 이어 하기 자리), `garden/GardenScreen.tsx`(다시 연결, GARDEN_FULL→G7, 10초→G8), `client/index.tsx`(`mountGuestApp`이 확장과 unmount를 받음) |
| U1·U3 테스트 도구 | U1 `tests/support/test-server.ts`, `tests/identity/fixtures.ts`, `guest-identity.test.ts`, `registration-service.test.ts`, `tests/contracts/c1-get-guest-from-request.test.ts`, U3 `tests/support/test-server.ts`(테스트용 `recoveryHashSecret`만), U3 `tests/db/migrations.test.ts`(적용 목록에 `0003_u2_guest_entry` 추가) |
| 조립과 설정 | `apps/web/server/compose.ts`, `main.ts`(`RECOVERY_HASH_SECRET` 필수, `MAX_GUESTS`), `migrations.ts`, `apps/web/vite.config.ts`(U2 데이터 구조 변경 파일을 빌드에 복사), `apps/web/client/main.tsx`(`startGuestApp`), `package.json`(`test:u2`) |

전체 목록은 같은 폴더의 `source-manifest.json`에 있다. 지운 파일은 없다.

## 주요 결정

- 복구 코드는 32글자 모음(0·O·1·I 없음) 8자이고 `RECOVERY_HASH_SECRET`으로 만든 HMAC-SHA256만 저장한다. 잠금 열쇠도 같은 키로 만든 HMAC(잠금용 쿠키 값)이다.
- 정원에 처음 들어올 때 자동 발급은 서버에 살아 있는 코드가 없을 때만 한다. 기능 설계 리뷰의 Major 지적을 반영했다.
- 복구 코드 세 경로는 모두 출처를 확인한다. POST 두 경로는 U1처럼 Origin이 꼭 있어야 한다. GET은 브라우저가 같은 출처 GET에 Origin을 보내지 않으므로, Origin이 허용 목록 밖이거나 `Sec-Fetch-Site`가 same-origin·none이 아닐 때만 거절한다.
- `verifyCredential`의 INTERNAL은 잠금 횟수에 세지 않는다. 잠금 기록 정리는 잠기지 않았고 `updated_at`이 하루 지난 행만 지운다.
- 50명 제한은 U1 정원 접속 처리 안에서 같은 프로세스로 확인과 차지를 한 번에 한다(운영 머신 1대 전제).
- U1은 U2 폴더를 가져다 쓰지 않는다. U2 화면은 `apps/web/client/main.tsx`가 `mountGuestApp`의 확장으로 넘긴다.

## 테스트

| 명령 | 결과 |
|---|---|
| `npm run test:u2` | 24 files, 126 tests 통과(조정자가 다시 돌려 확인) |
| `npm run test:u1` | 33 files, 241 tests 통과(개발 에이전트 보고) |
| `npm run test:u3` | 36 files, 262 tests 통과(개발 에이전트 보고) |
| `npm run typecheck` | 통과(개발 에이전트 보고) |
| `npm run lint` | 통과(개발 에이전트 보고) |

- 묶음: 계약 2파일, 스토리 수용 8파일, 도메인 4파일, 저장소·데이터 구조 2파일, 서비스·접근 권한 2파일, 실시간 2파일, 화면 3파일, 번들 1파일.
- 계약 테스트와 스토리 수용 테스트는 구현 전에 돌려 실패하는 것을 먼저 확인했다(팀 Testing Contract).
- 커버리지 숫자 하한은 없다(team.md Q8). 공유 접점, 도메인 로직, 접근 권한은 모두 테스트가 있다.

### 쓰고 돌리지 않은 테스트

- 없음. 단, GitHub Actions 작업 흐름이 저장소에 아직 없어 PR마다 자동으로 돌지는 않는다. CI 파이프라인 단계에서 연결한다.
- 손 점검(실기기 4종, 글자 크기 200%, AC1.3.3 등)은 자동 테스트가 아니라 공개 전 점검표 항목이다.

## 계획에서 달라진 점

1. `apps/web/vite.config.ts`를 고쳤다(계획 목록 밖). U2 데이터 구조 변경 파일이 빌드 결과에 들어가야 운영 `npm run migrate`가 `updated_at` 열을 만든다.
2. U3 `tests/db/migrations.test.ts`의 기대값을 바꿨다. 계획은 U3 테스트 도구까지만 허용했으므로 다른 한 사람 확인 대상이다.
3. `compose.ts`의 U1 옵션 전달을 Step 11보다 앞(Step 7)에서 넣었다. Step 7 계약 테스트가 조립된 서버로 돌기 때문이다.
4. 계획에 이름이 없던 작은 파일 4개를 더했다: `client/u2-context.ts`, `client/ui/SheetFrame.tsx`, `server/db/queryable.ts`, `tests/client/support/guest-app.tsx`. 새 데이터 모델 요소는 계획의 `recovery_lockout.updated_at` 하나뿐이다.
5. G1·G2에서는 U1 셸이 그려지지 않아 "청첩장 보기"를 U2 조각으로 따로 그렸다. 정원 안에서는 C4 topButton을 쓴다.
6. `mountGuestApp(root, slots, extensions?, seams?)`가 unmount 함수를 돌려주고 `main.tsx`가 `startGuestApp`을 내보낸다.

## 알려진 한계

- U1이 503(정원에 잠시 들어갈 수 없음)으로 답하면 G8이 아니라 U1의 글자 페이지가 나온다. U1 `server/http/guest-routes.ts`는 계획 밖이라 고치지 않았다. BR1.6 a)가 아직 이루어지지 않았다.
- 상태 칩은 U1 셸의 글자("다시 연결하는 중", "연결이 끊겼어요")로만 보인다. 원형 화살표 아이콘은 셸을 고쳐야 해서 넣지 않았다. 글자로 알리므로 AC3.3.3은 지킨다.
- 지금 흐름에서는 등록 뒤에 연결하므로 G7이 뜰 때 이름은 이미 정해져 있다. G7이 화면을 막지 않는 것만 테스트한다.
- Prettier 서식이 맞지 않는 파일이 30개 있다(이 작업에서 만들거나 고친 파일, 주로 줄 폭). 계획에 포맷터 명령이 없어 `prettier --write`를 돌리지 않았다. ESLint는 통과한다.
- `npm run build`는 돌리지 않았다(Build and Test 단계에서 돌린다).
- 배포 전 할 일: Fly 미리보기·운영 앱에 `RECOVERY_HASH_SECRET`(32바이트 이상)을 넣는다. 없으면 서버가 시작하지 않는다.
