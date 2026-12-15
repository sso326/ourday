<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-14T07:40:00Z — 계획을 계약 PR(Step 1~8)과 U4 Unit 작업(Step 9~20) 두 부분으로 나누고 Step 8에서 멈추게 했다. 기능 설계 [Q3] A가 "진용 확인 뒤 U4 코드를 시작한다"고 정했기 때문이다. 빌드는 계약 PR 병합 뒤 Step 9부터 이어 간다.
- 2026-12-14T07:40:00Z — 하객 API 주소를 `GET /api/flowers`, `POST /api/flowers`, `POST /api/flowers/mine/message`로 정했다(기능 설계가 코드 생성에 맡김).
- 2026-12-14T09:45:00Z — 테스트용 관리자 계정은 U3 계정 명령(`createAdminAccount`)으로 만든다(unit-test-instructions "U3 계정 명령"). U4 테스트의 `tests/support/admin-account-command.ts` 한 곳만 U3 폴더를 다시 내보내고 eslint 예외 이유를 적었다. U4 코드는 U3을 가져오지 않는다.
- 2026-12-14T09:45:00Z — 테스트 서버는 실제 `assets/asset-catalog.json`을 읽는다(아바타가 이미 승인돼 있어 따로 테스트 카탈로그를 두지 않는다).
- 2026-12-14T10:30:00Z — 닉네임은 저장하지 않고 C1 getGuest로 읽되 메모리에 붙잡아 둔다. 심을 때 받은 프로필로 채우고, 그 하객을 지울 때 함께 지운다. 읽을 때마다 Neon을 깨우지 않으려는 것이고, 하객이 없으면(NOT_FOUND) 빈 이름으로 둔다.
- 2026-12-14T10:30:00Z — 같은 글로 다시 "저장"하면 바뀐 줄이 없으므로 저장도, 쓰기 횟수도, messageUpdated도 없이 성공으로 답한다(BR3.6 "실제로 저장됐으면").
- 2026-12-14T10:30:00Z — 하객용 꽃 읽기에서 모드를 읽지 못하면 오류 대신 `writable: false`로 답한다. 꽃 목록 읽기는 계속 되게 하려는 것이다.
- 2026-12-14T10:30:00Z — 차례 처리 키: 심기는 `guest:<id>`, 메시지 쓰기는 `guest:<id>` 다음 `flower:<id>`, 숨기기·다시 보이기는 `flower:<id>`, 하객 삭제는 `guest:<id>` 다음 `flower:<id>`. 늘 같은 순서로 잡아 서로 기다리다 멈추는 일이 없다.
- 2026-12-14T10:30:00Z — 관리 메시지 탭 order와 기록 수 칸 order를 40으로 정했다(하객 탭 30 다음, C7 단계 order와 같음). 기록 수 칸 id는 `flowers-messages`, 이름은 `꽃·메시지`.
- 2026-12-14T10:30:00Z — HTTP 상태: SPOT_TAKEN·MESSAGE_HIDDEN·FLOWERS_FULL·MODE_CLOSED 409, TOO_MANY_WRITES 429, 하객 확인 실패 401, NOT_ADMIN 403·SESSION_EXPIRED 401(U3과 같음), FORBIDDEN_ORIGIN 403, 입력 오류 400, 없는 자리·메시지 404, NO_FLOWER 404. 화면은 상태가 아니라 오류 코드로 판단한다.
- 2026-12-15T01:20:00Z — 메시지 고치기는 따로 시트를 두지 않고 `flower-plant` 시트를 `{ edit: true }`로 연다(frontend-components.md, c4-pieces 테스트의 "시트 두 개"). 앞 세션이 남긴 `flower-message` 시트 id는 지웠다.
- 2026-12-15T01:20:00Z — INT-001이 승인되지 않으면 버튼과 층뿐 아니라 시트와 구독도 등록하지 않는다. 꽃을 그리지 않으면 카드를 열 길도 없기 때문이다(BR7.1 "꽃 그림도 그리지 않는다").
- 2026-12-15T01:20:00Z — "꽃 심기"를 누르면 카메라를 빈 자리 가운데 매화 나무에 가장 가까운 자리로 옮긴다. W2 2는 "내 아바타에서 가장 가까운 자리"라고 했지만 C4가 아바타 위치를 주지 않는다.
- 2026-12-15T01:20:00Z — 꽃 카드 꼬리는 INT-002의 `tail-down.svg`를 쓴다. 카드가 아래 시트 안에 있어 꽃 옆에 뜨지 않으므로 방향을 고르지 않는다.
- 2026-12-15T01:20:00Z — 관리 탭에서 다시 보이기가 실패했을 때의 문구는 설계에 없어 "다시 보이게 하지 못했어요. 다시 시도해 주세요"를 제안(Proposed)으로 넣었다. 관리 탭 스타일은 `client/admin/messages-tab.css`에 따로 두어 관리 화면이 하객 화면 CSS를 싣지 않게 했다.
- 2026-12-15T03:05:00Z — Step 21: 시작 때 다시 읽기는 새 파일 `server/records/flower-start.ts`에 두었다. 한 번만 읽는 `loadFlowerStore`는 그대로 두고, 자리 맞춰 보기와 `flowers.loaded`는 `storeFromRows`로 떼어 두 길이 함께 쓴다. 그래서 기존 시작 테스트는 고치지 않았다.
- 2026-12-15T03:05:00Z — Step 21: 바꿀 수 있는 시간은 `wait`(읽기 사이 기다림)와 `readDeadline`(한 번 읽기 시간 제한) 두 함수로 받는다. 기다림과 시간 제한이 둘 다 2초라 한 함수로는 테스트에서 둘을 가를 수 없다. 2초를 넘긴 읽기의 code는 `TIMEOUT`이다.
- 2026-12-15T03:05:00Z — Step 21: `flowers.load_retry`의 attempt는 이제 할 읽기의 번호(2, 3)이고 code는 바로 앞 읽기가 실패한 이유(`INTERNAL` 또는 `TIMEOUT`)다. 수준은 warn이다. `flowers.disabled`는 error로 attempts 3과 마지막 code를 남긴다.
- 2026-12-15T03:05:00Z — Step 21: 꺼진 서버의 API는 지금의 라우트를 그대로 쓰고 서비스 자리에 FLOWERS_UNAVAILABLE만 답하는 대역(`server/records/flowers-off.ts`)을 끼웠다. 확인 순서는 하객·관리자 확인 → 쓰기의 출처 확인 → 요청 몸통 검사 → 503이다. 몸통이 잘못된 요청은 503이 아니라 지금처럼 400이다.
- 2026-12-15T03:05:00Z — Step 21: `U4ServerModule`에 `flowers: 'on' | 'off'`를 더했다. 테스트와 조립 쪽에서 상태를 볼 수 있게 하려는 것이다. `compose.ts`는 계획대로 주석 한 줄만 고쳤다. C7 삭제 단계는 새 파일 대신 `createDeletionStep`이 `store: null`을 받으면 저장소에서만 지우게 했다.
- 2026-12-15T03:05:00Z — Step 21: 꽃 버튼 입력 `loadState`는 선택 값으로 두었다(없으면 `ready`). 기존 호출 모양을 지키려는 것이고, 하나뿐인 호출 곳 `register-guest-pieces.ts`는 늘 넘긴다. "꽃을 불러오면 심을 수 있어요"는 "내 꽃 보기"보다는 뒤, 가득 참과 연결 끊김보다는 앞에서 판단한다. 목록을 받기 전에는 가득 참도 알 수 없기 때문이다.
- 2026-12-15T03:05:00Z — Step 21: FLOWERS_UNAVAILABLE 하객 문구가 실제로 쓰이도록 `PlantFlowerSheet`의 칸 아래 오류 목록에 넣었다. 메시지 탭은 목록 읽기가 FLOWERS_UNAVAILABLE이면 "지금은 메시지를 불러올 수 없어요"와 함께 기존 "다시 불러오기" 버튼을 둔다(W9 2처럼 서버를 다시 시작한 뒤 바로 읽을 수 있게). 숨기기·다시 보이기가 그 오류를 받으면 같은 문구를 보인다.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-14T08:10:00Z — 계약 PR 커밋 2bf81e2. C4 계약 테스트를 `tests/contracts/`에서 `tests/client/c4-slot-extensions.test.tsx`로 옮겼다(Node 타입 검사가 DOM을 빼므로). C4에 계획 목록에 없던 선택 필드 `onPress`, `overlay`, `detach`를 더했다. C8 함수는 C5와 맞춰 Promise로 두었다. 진용이 PR에서 정한다.
- 2026-12-14T09:30:00Z — 계약 PR이 U2 병합과 충돌해 진용이 맞추는 동안 2부를 먼저 시작한다(소정 결정, 메시지 39ce774c). 2부는 `contract/u4-garden-layer` 위의 로컬 브랜치 `u4/flowers-messages`에서 하고, 병합 뒤 Step 20에서 `main` 위로 옮긴다.
- 2026-12-14T09:30:00Z — U2가 `main`에 `0003_u2_guest_entry.sql`을 넣어 U4 데이터 구조 변경 파일 번호를 `0004`로 바꿨다.
- 2026-12-14T07:40:00Z — MessageWrite 테이블을 만들지 않고 메모리에만 둔다(인프라 설계 [Q1] A). 기능 설계 entities.md의 `stored: true`와 다르다. Unit 끝 승인 때 함께 본다.
- 2026-12-15T01:40:00Z — U4를 조립에 넣으면서 U3 테스트 7개가 실패한다. U3 테스트가 "U4가 아직 없는 서버"를 전제로 짜여 있어서다(admin-bundle의 "다른 Unit 없음", us8-2 삭제 단계 목록과 가짜 `records.flowers-messages` 등록, migrations의 버전 목록, admin-routes의 stepsSkipped와 기록 수 칸). 계획 범위(U4 폴더와 조립 몇 줄) 밖이라 U3 테스트는 고치지 않았다. U2도 조립에 들어갈 때 U3 테스트를 맞췄으니(origin/main) 같은 방식으로 U3 담당이 맞출지 사람이 정한다. Step 20 검사 칸은 열어 두었다.
- 2026-12-15T01:40:00Z — AC4.4.3 줄바꿈 스타일은 화면 테스트에서는 클래스만 확인하고, CSS 규칙(pre-wrap, overflow-wrap: anywhere)은 `tests/build/styles.test.ts`에서 파일을 읽어 확인한다. jsdom이 가져온 스타일시트를 적용하지 않기 때문이다.
- 2026-12-15T01:45:00Z — 계약 PR은 origin/main에 ad129f2(#17)로 병합됐다. 그러나 작업 폴더의 `aidlc-state.md`가 수정된 채라 `git rebase`가 돌지 않는다. stash·되돌리기가 금지돼 Step 20의 rebase 칸은 열어 두었다. rebase 때 `compose.ts`, `client/main.tsx`, `migrations.ts`, `vite.config.ts`, `package.json`이 U2와 겹치고, U4 `tests/support/test-server.ts`에 `recoveryHashSecret`을 넘겨야 한다.
- 2026-12-15T02:00:00Z — rebase는 조율자가 직접 했다(사람 결정 Q2). U4 브랜치는 main(ad129f2) 위의 커밋 하나 36748bc다. 겹친 다섯 파일(`package.json`, `apps/web/server/migrations.ts`, `apps/web/vite.config.ts`, `apps/web/client/main.tsx`, `apps/web/server/compose.ts`)은 U2와 U4를 둘 다 넣는 쪽으로 풀었다. 다시 확인한 결과 고칠 곳은 없었다. 조립 순서는 U1, U3, U4이고 U2는 U1 다음이다. 마이그레이션은 0001, 0002, 0003, 0004 순서다. U2 서버 모듈에는 close가 없어서 닫는 순서에서 빠져도 된다.
- 2026-12-15T02:00:00Z — U3 테스트 7개를 U4가 조립된 서버에 맞게 고쳤다(사람 결정 Q1). U3 폴더를 바꾸므로 진용 검토가 필요하다. admin-bundle은 다른 Unit 파일을 U4 `client/admin/*`과 `client/copy.ts`까지만 허용한다. 서버 코드 없음과 비밀값 이름 없음 검사는 그대로 둔다. us8-2는 실제 단계 목록에 `records.flowers-messages`를 넣었다. 건너뛴 단계는 `photos.photos` 하나로 줄였고, 가짜로 등록하는 것도 사진 단계만 남겼다. 두 단계를 순서대로 건너뛰는지는 C7 계약 테스트가 계속 확인한다. migrations에는 0004를 넣었다. admin-routes는 stepsSkipped를 `['photos.photos']`로 바꾸고 U4의 실제 칸 `flowers-messages`(꽃·메시지, 0)를 기대값에 넣었다. U4 test-server에는 시험용 `recoveryHashSecret`을 넘긴다.
- 2026-12-15T02:00:00Z — rebase 뒤 U2 테스트 하나가 실패한다(`units/u2-guest-entry/tests/db/migrations.test.ts` "applied after U1 and U3"). 적용된 마이그레이션 목록에 U4의 0004가 더해져서다. U2 폴더는 사람 결정 범위 밖이라 고치지 않았다. 그래서 Step 20 칸 두 개는 열어 두었고 커밋도 하지 않았다.
- 2026-12-15T02:20:00Z — 사람이 U2 테스트도 고치라고 결정했다(2026-12-15). `units/u2-guest-entry/tests/db/migrations.test.ts`의 적용 순서 기대 목록 끝에 `0004_u4_flowers_messages`만 더했다. U2 폴더를 바꾸므로 진용 확인이 필요하다. prettier를 돌리면서 같은 파일의 INSERT 한 줄이 줄바꿈만 바뀌었다. 검사가 모두 통과해서 Step 20 칸 두 개를 체크하고 커밋했다.
- 2026-12-15T03:05:00Z — Step 21 칸은 체크하지 않았다. 조율자가 계획, `code-summary.md`, `traceability.json`, `unit-test-instructions.md`는 보고를 받은 뒤 직접 고친다고 해서다.
- 2026-12-15T03:05:00Z — Step 21: 계획의 "꺼진 서버의 HTTP" 테스트를 두 파일로 나눴다. `tests/http/flowers-off.test.ts`는 U4 서버 조각에 계약 대역을 붙여 즉시 타이머로 돌린다. `tests/access/flowers-off-composed.test.ts`는 실제 `compose.ts` 조립에서 다른 Unit이 그대로 뜨는지, 실제 C1·C6 확인 뒤 503인지, U3 하객 목록과 하객 삭제가 되는지 본다.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-15T01:30:00Z — C4 시트 제목은 시트마다 하나라 메시지 고치기에도 틀 제목이 "꽃 심기"로 나온다. 본문 위에 "메시지 고치기"를 한 줄 보여 보완했다. 제목을 params로 바꾸려면 C4 계약을 고쳐야 한다.
- 2026-12-15T01:30:00Z — 꽃이 자라는 0.4초 움직임은 시트 미리보기 그림(FlowerPicture)에만 있다. 정원에 새 꽃이 나타날 때의 움직임은 C4 정원 층 host에 그런 기능이 없어 넣지 못했다(동작 줄이기에서는 어차피 바로 보인다).
- 2026-12-15T03:05:00Z — Step 21: `compose.ts`는 시작 타이머를 넘기지 않으므로(주석 한 줄만 고치는 범위) 조립 서버 테스트는 실제로 1초와 2초를 기다린다(파일 하나에 한 번, 약 3초). 다른 Unit이 그대로 뜨는지를 진짜 조립으로 확인하는 값으로 받아들였다. 다른 꺼짐 테스트는 모두 즉시 타이머다.
- 2026-12-15T03:05:00Z — Step 21: 기본 타이머로 읽기가 2초 안에 끝나도 시간 제한 타이머는 2초 뒤 혼자 끝난다. 결과는 버려지고 서버 동작에는 영향이 없어서 지우는 장치를 따로 두지 않았다.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-14T07:40:00Z — 데이터 구조 변경 파일 번호 0003을 U4가 쓴다. U2가 데이터 구조를 바꾸면 진용과 번호를 맞춰야 한다. (09:30 해결: U2가 0003을 써서 U4는 0004)
- 2026-12-14T07:40:00Z — C4 확장의 정확한 모양은 계약 PR에서 진용과 정한다. 바뀌면 Step 9 이후를 그에 맞춘다.
