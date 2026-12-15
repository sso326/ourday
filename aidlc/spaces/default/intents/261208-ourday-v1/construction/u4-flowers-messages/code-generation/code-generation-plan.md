# U4 꽃·메시지 코드 생성 계획

## Summary

- Builds: 꽃 심기와 꽃 자리(US4.1·US4.2), 메시지 쓰기·보기·숨기기(US4.3~US4.5), 하객 삭제 단계(US8.2의 U4 몫), 그 앞에 진용 확인을 받는 계약 PR(공유 정원 지도, C4 화면 자리 확장과 U1 구현, C8 파일, 매화 나무 GAR-008 정리)
- Touches: 계약 PR은 `shared/contracts/`(새 파일 2개, `guest-app-slots.ts` 더하기, `garden-realtime.ts` 설명), `units/u1-first-slice/`(하객 앱 뼈대, 정원 화면, 지도), `assets/asset-catalog.json`의 GAR-008 설명. U4 작업은 `units/u4-flowers-messages/`(새 폴더)와 `apps/web` 조립 몇 줄, `package.json` 스크립트 한 줄
- Tests: 약 200개. 계약 PR에 약 35개(공유 지도, C4 확장, C8 모양), U4에 약 165개(계약·수용 기준 테스트를 구현 전에 먼저, 층마다 단위 테스트, 두 하객 실시간 테스트, 접근 권한 테스트, 화면 테스트)

## 기준

- 테스트 순서(Testing Contract, custom): 스토리의 Given/When/Then 수용 기준과 Unit 사이 공유 접점(계약)의 테스트는 구현 전에 먼저 쓴다. Unit 안쪽 코드는 한 층을 구현한 뒤 그 층의 단위 테스트를 써서 돌린다.
- 테스트 전략은 Standard다. 컴포넌트마다 5~8개, 주요 경계에는 통합 테스트를 둔다. 전체 커버리지 숫자 하한은 없다(team.md Testing Posture). 이미 있는 U1·U3 테스트는 계속 통과해야 한다.
- 언어와 도구는 U1·U3과 같다. TypeScript 엄격 모드, Fastify, zod, React, Phaser, Vite, Vitest, 테스트 데이터베이스는 PGlite다. 새 패키지는 더하지 않는다. 글자 묶음 세기는 브라우저와 Node에 내장된 `Intl.Segmenter`를 쓴다.
- U4 코드는 U1·U3 폴더의 코드를 가져다 쓰지 않는다(team.md Way of Working). 하객 확인(C1), 정원 상태(C2), 실시간 발행(C3), 화면 자리(C4), 관리 탭과 기록 수(C5), 관리자 확인(C6), 삭제 단계(C7)는 계약 모양으로만 받는다. 데이터베이스 접근 모양과 시계는 U3처럼 U4 안에 같은 모양으로 따로 둔다. Unit끼리 잇는 일은 `apps/web` 조립 코드만 한다.
- 그림은 카탈로그에서 approved인 것만 쓴다. 꽃 INT-001, 말풍선 꼬리 INT-002, 상태 아이콘 UI-001, 매화 나무 GAR-008(모두 Batch 03 승인). 승인이 빠지면 그림을 그리지 않고 버튼도 등록하지 않는다(BR7.1, BR7.2).
- 서버는 `127.0.0.1`에만 바인드한다(NFR6). 테스트 서버도 같다. 비밀값은 늘지 않는다. 메시지 본문은 로그에 남기지 않는다(인프라 설계 monitoring-design.md).
- 인프라 설계를 따른다. 꽃·메시지 목록은 서버가 시작할 때 Neon에서 한 번 읽어 메모리에 둔다. 쓰기는 Neon 저장 → 메모리 → 알림 순서다. 한 꽃에 대한 고치기·숨기기·다시 보이기·삭제는 꽃마다 차례로 처리한다. 쓰기 횟수(1분 5번)는 메모리에만 둔다.

## 두 부분과 멈춤 지점

이 계획은 두 부분으로 나뉘고 그 사이에 멈춤 지점이 있다.

1. **계약 PR(Step 1~8)**: `main`에서 갈라진 작은 브랜치 `contract/u4-garden-layer`에서 한다. 공유 폴더와 U1 폴더를 바꾸므로 진용이 확인한 뒤 squash 병합한다(team.md Way of Working, 기능 설계 [Q3]·[Q4]·[Q5]). 진용이 U2를 동시에 만들고 있으므로 PR을 열기 전에 바뀌는 파일 목록을 알린다(아래 "진용에게 미리 알릴 것").
2. **U4 Unit 작업(Step 9~20)**: 계약 PR이 `main`에 병합된 뒤 `main`에서 시작한다. `units/u4-flowers-messages/`와 `apps/web` 조립 몇 줄만 바꾼다. 병합은 `aidlc unit publish` → `aidlc unit pin` → `aidlc unit land`로 한다.

Step 8에서 만드는 일을 멈추고 계약 PR이 병합됐다는 말을 들은 뒤에 Step 9부터 이어 간다. 진용이 PR에서 계약 모양을 바꾸면, 바뀐 모양에 맞춰 Step 9 이후를 고친다. 이 계획을 고치는 일이므로 그때 알린다.

**바뀐 순서(2026-12-14 소정 결정)**: 계약 PR이 U2 병합과 충돌해 진용이 맞추는 동안 2부를 먼저 시작한다. 2부는 `contract/u4-garden-layer` 위에 쌓은 로컬 브랜치 `u4/flowers-messages`에서 하고 커밋도 그 브랜치에 한다. 계약 PR이 병합되면 Step 20에서 U4 커밋을 `main` 위로 옮기고, 계약 모양이나 U2와 겹친 조립 줄이 바뀌었으면 맞춘 뒤 검사를 다시 돌린다. 그 사이 U4는 `units/u4-flowers-messages/`와 조립 몇 줄만 바꾸고 공유 계약과 U1 폴더는 건드리지 않는다.

## 진용에게 미리 알릴 것

계약 PR을 열기 전과 U4 작업을 시작하기 전에 알린다. U2와 겹칠 수 있는 곳은 굵게 적었다.

- 계약 PR이 바꾸는 파일:
  - `shared/contracts/garden-map.ts`(새 파일), `shared/contracts/garden-records-read.ts`(새 파일), `shared/contracts/guest-app-slots.ts`(필드와 함수 더하기만), `shared/contracts/garden-realtime.ts`(메시지 길이 설명만)
  - **`units/u1-first-slice/client/shell/slots.ts`, `shell/GuestAppShell.tsx`, `garden/GardenScreen.tsx`**, `garden/viewport.ts`, `garden/garden-scene.ts`, `domain/garden-map.ts`. U2가 다시 연결과 상태 칩을 이 근처에서 만들 수 있으니 서로 고치는 곳이 겹치는지 먼저 맞춘다.
  - `assets/asset-catalog.json`의 GAR-008 `notes` 한 문장
  - 기록 문서 `contract-summary.md`와 `components.md`의 "메시지 길이 미정" 문구(60자로)
- U4 작업이 바꾸는 공유 파일: `apps/web/server/compose.ts`, `apps/web/server/migrations.ts`, `apps/web/vite.config.ts`(데이터 구조 변경 폴더 목록), `apps/web/client/main.tsx`, `apps/web/admin/main.tsx`, `package.json`(`test:u4` 한 줄).
- **데이터 구조 변경 파일 번호**: U4는 `0004`를 쓴다. U2가 `main`에 `0003_u2_guest_entry.sql`을 넣었기 때문이다(2026-12-14 확인). 빌드가 모든 Unit의 파일을 한 폴더에 모아 이름순으로 적용하므로 번호가 겹치면 안 된다.

## 단계 — 1부: 계약 PR

### Step 1: 브랜치와 테스트 실행 확인
- [x] `main`이 `origin/main`과 같은지 보고(`git fetch origin`, `git status`), `git switch -c contract/u4-garden-layer`로 브랜치를 만든다. 작업 폴더에 이미 있는 바뀐 파일(AI-DLC 기록 문서)은 건드리지 않고 이 브랜치 커밋에도 넣지 않는다.
- [x] `npm run test:u1`과 `npx vitest run units/u3-admin-core`가 지금 통과하는지 확인해 바꾸기 전 기준으로 삼는다.
- 스토리: 전체(테스트 실행 기반)

### Step 2: 공유 계약 테스트 먼저 쓰기 (구현 전, 실패 상태로 둔다)
- [x] `shared/contracts/garden-map.test.ts`: 지도가 36x18, 범례에 없는 글자 거절, 매화 나무 밑동(M)이 (17,9), 아치 입구(A)가 하나, coveredTiles 계산(매화 나무 3x3은 밑동 위 두 줄과 양옆, 나무 2x2는 밑동 줄 바로 윗줄, 아치 3x3은 기둥 위 두 줄), 지금 지도에서 덮인 풀밭이 14칸이고 덮이지 않은 풀밭 '.'이 380칸(360칸 이상), 걸을 수 있는 칸은 지금과 같음. 근거: BR1.1, BR1.5, entities.md GardenMap.
- [x] `shared/contracts/garden-records-read.test.ts`: `visibleFlowerSchema`가 C8 모양(flowerId, spotId, tileX, tileY, nickname, plantedAt, message 또는 null)을 받고 모르는 필드를 걷어냄, `FLOWER_SPOT_COUNT`가 360. 근거: contract-summary.md C8.
- [x] `units/u1-first-slice/tests/contracts/c4-slot-extensions.test.ts`: 정원 층·실시간 구독을 같은 id로 두 번 등록하면 DUPLICATE_ID, `openSheet(id, params)`가 시트에 params를 넘김, 행동 모음 버튼의 이름과 누를 수 없음 바꾸기, 승인되지 않은 그림 ID의 `assetUrl`은 없음, 아무것도 등록하지 않은 하객 앱이 지금과 같은 화면. 근거: 기능 설계 "공유 계약과 다른 폴더에 필요한 변경" 2·3번, [Q3].
- 스토리: US4.1, US4.3, US4.4(화면 자리), US8.2(C8)

### Step 3: 정원 지도를 공유 계약으로 옮기기 ([Q4] A)
- [x] `shared/contracts/garden-map.ts`(새 파일): `units/u1-first-slice/domain/garden-map.ts`의 지도 줄 그림, 범례, `parseGardenMap`, `isWalkable`, `tileCenter`, `tileOf`, `tileKey`, `neighbours`, `reachableTiles`를 옮기고 `plumTrunk`(M 칸)과 `coveredTiles`(키 큰 그림이 덮는 칸 목록)를 더한다. 덮는 칸 계산은 U1 정원 화면이 그림을 놓는 자리(매화 나무 `(px-32, py-64)`, 나무 한 줄 위, 아치 기둥 위 두 줄)와 같은 규칙으로 한다.
- [x] `units/u1-first-slice/domain/garden-map.ts`: 공유 파일을 다시 내보내는 얇은 파일로 바꾼다. U1의 다른 파일과 테스트는 고치지 않아도 되게 이름을 그대로 둔다. "Until GAR-008" 같은 옛 주석을 정리한다([Q5] A).
- [x] Step 2의 `garden-map.test.ts`를 통과시키고 `npm run test:u1`이 그대로 통과하는지 본다.
- 스토리: US4.1(AC4.1.4)

### Step 4: C8 계약 파일 새로 두기
- [x] `shared/contracts/garden-records-read.ts`(주인 U4): `VisibleFlower` 타입과 zod 모양, `GardenRecordsReader { listVisibleFlowers(); countRecordsByGuest(guestIds); countFlowers() }`, `FLOWER_SPOT_COUNT = 360`, 숨긴 메시지는 null이라는 규칙과 메시지 `text`가 보이는 글자 1~60자라는 설명. contract-summary.md C8 그대로다.
- [x] `shared/contracts/garden-realtime.ts`: flowerPlanted·messageUpdated·messageShown의 `text`가 1~60자라는 설명 주석만 더한다. 모양과 검사는 바꾸지 않는다.
- [x] 기록 문서 `inception/contract-design/contract-summary.md`(C3, C8, 열린 질문 표의 R-03 줄)와 `inception/domain-design/components.md`의 "메시지 길이 미정" 문구를 "1~60자(2026-12-14 두 사람 합의, U4 기능 설계 Q1·Q6)"로 고친다. 기능 설계가 Unresolved로 남긴 항목이라 진용이 PR에서 받을지 정한다.
- 스토리: US4.3, US4.4, US8.2

### Step 5: C4 화면 자리 확장 계약 ([Q3] A, 더하기만)
- [x] `shared/contracts/guest-app-slots.ts`에 아래를 더한다. 이름과 세부 모양은 PR에서 진용과 정한다(기능 설계 [assumption]).
  - 정원 그림 층: `registerGardenLayer({ id, attach(host) })`. host는 타일에 승인된 그림(그림 ID와 칸 번호)·점선 고리·더하기 표시·이름판을 놓고 지우기, 카메라를 타일로 옮기기를 준다. `attach`는 타일 누름 처리 함수를 돌려준다. 이 함수는 누름을 처리했는지와 아바타 걷기를 이어 할지를 돌려준다.
  - 실시간 구독: `registerRealtimeSubscription({ id, types, onMessage, onCatchUp })`. `types`는 C3 서버 메시지 종류에서 고른다. `onCatchUp`은 다시 연결(첫 연결 뒤의 ready)과 앱 화면이 다시 보일 때 불린다(C3 따라잡기 규칙).
  - 시트에 값 넘기기: `openSheet(id, params?)`, `SheetProps.params`, 시트 등록의 선택 `title`.
  - 지금 하객과 연결 상태: `getSession()`(guestId, 연결 상태)과 바뀜 구독.
  - 행동 모음 버튼: `updateActionDockButton(id, { label?, disabled?, note? })`, 등록에 그림 한 칸만 쓰는 선택 `iconFrame`(칸 번호, 칸 크기).
  - 승인된 그림 주소: `assetUrl(id, file?)`. 카탈로그에서 approved가 아니면 없음.
- 스토리: US4.1, US4.2, US4.3, US4.4

### Step 6: U1 쪽 구현과 GAR-008 정리
- [x] `units/u1-first-slice/client/shell/slots.ts`: 새 등록 함수, `openSheet`, 세션 값, 버튼 바꾸기, `assetUrl`(boot의 승인된 그림 목록에서).
- [x] `client/shell/GuestAppShell.tsx`: 열린 시트에 params와 title을 넘김, 버튼의 바뀐 이름·누를 수 없음·안내 글, `iconFrame`이면 그림 한 칸만 보임(CSS 배경 위치, 32x32).
- [x] `client/garden/viewport.ts`, `garden-scene.ts`: 정원 층 host를 Phaser로 구현한다(그림은 승인된 것만 불러옴, 아래 칸이 앞에 오도록 깊이, 고리와 더하기와 이름판은 글자 객체와 도형으로, 카메라 옮기기, 타일 누름을 층에 먼저 넘김). 매화 나무를 GAR-008로만 그리고 GAR-004 대신 그리기와 "승인 전" 주석을 지운다([Q5] A).
- [x] `client/garden/GardenScreen.tsx`: 정원이 준비되면 층을 붙이고 화면을 떠날 때 뗀다, 서버 메시지를 등록된 구독에 종류별로 넘김, 두 번째 ready부터와 `visibilitychange`(다시 보임) 때 `onCatchUp`을 부름, 연결 상태를 세션 값으로 알림. 층이나 구독 조각에서 오류가 나도 정원은 계속 돈다.
- [x] `assets/asset-catalog.json`: GAR-008 `notes`의 "the renderer still does until it switches to GAR-008"를 렌더러가 GAR-008을 그린다는 문장으로 바꾼다(그림과 승인 상태는 그대로).
- [x] U1 테스트(`units/u1-first-slice/tests/client/`)에 더하기: 층 붙이기·떼기, 구독에 메시지 넘기기와 따라잡기 신호, 시트 params, 버튼 바꾸기, 조각 오류에도 정원 유지. Step 2의 c4 계약 테스트를 통과시킨다.
- 스토리: US4.1, US4.2, US4.3, US4.4

### Step 7: 계약 PR 검사
- [x] 바꾼 파일에 `npx prettier --write`를 돌린다.
- [x] `npm run lint`, `npm run typecheck`, `npm run test:u1`, `npx vitest run units/u3-admin-core`, `npm run build`를 돌려 모두 통과하는지 본다. CI 작업 흐름 파일이 아직 없어 PR마다 손으로 돌린다(인프라 설계 cicd-pipeline.md).
- 스토리: 전체

### Step 8: 커밋과 멈춤 (계약 PR 확인 기다리기)
- [x] Step 1~7에서 바꾼 파일만 골라 `contract/u4-garden-layer`에 커밋한다. 메시지는 `feat: share the garden map and extend C4 for garden layers (U4 contract)`처럼 영어로 쓴다(team.md Code Style).
- [x] 사람이 하라고 해서 계약 PR(`contract/u4-garden-layer`, GitHub PR #17)을 올렸다(2026-12-14). U2 병합과 겹친 부분은 진용이 맞췄고, 계약 PR은 `main`에 squash 병합됐다(`ad129f2`). 이 칸은 계약 PR 이야기이고 U4 Unit 브랜치(`u4/flowers-messages`)와는 다르다. U4 커밋을 병합된 `main` 위로 옮긴 일은 Step 20에서 했다(위 "바뀐 순서").
- 스토리: 전체

## 단계 — 2부: U4 Unit 작업 (계약 브랜치 위에서 먼저 시작)

### Step 9: 테스트 실행 준비
- [x] `contract/u4-garden-layer`에서 `git switch -c u4/flowers-messages`로 로컬 브랜치를 만든다. 작업 폴더의 AI-DLC 기록 문서는 건드리지 않고 커밋에도 넣지 않는다. 2부의 커밋은 이 브랜치에만 하고 올리지 않는다.
- [x] `package.json`에 `"test:u4": "vitest run units/u4-flowers-messages"`를 더한다. `vitest.config.ts`는 이미 `units/*/tests/**`를 node와 jsdom으로 나눠 돌리므로 바꾸지 않는다.
- [x] `npx vitest run units/u4-flowers-messages --passWithNoTests`가 도는지 확인한다.
- [x] `units/u4-flowers-messages/tests/support/`: PGlite 데이터베이스(모든 Unit의 데이터 구조 변경 적용), 수동 시계, U1+U3+U4를 조립한 테스트 서버(`apps/web/server/compose.ts`를 그대로 씀, `127.0.0.1`), 하객 등록 도우미, 관리자 계정 도우미, 웹소켓 하객 도우미, 로그를 잡는 도우미. 다른 Unit의 테스트 도우미는 가져오지 않는다.
- 스토리: 전체

### Step 10: 계약 테스트 먼저 쓰기 (구현 전, 실패 상태로 둔다)
- [x] `tests/contracts/c8-records-read.test.ts`: listVisibleFlowers가 C8 모양이고 숨긴 메시지는 null, countRecordsByGuest가 꽃+메시지를 숨긴 것까지 셈(없는 하객 0), countFlowers가 `{ planted, spots: 360 }`(BR4.4, BR5.2, BR5.3).
- [x] `tests/contracts/c7-deletion-step.test.ts`: `records.flowers-messages`가 order 40으로 등록됨, deleteOne이 그 하객의 꽃·메시지를 지우고 removed를 돌려줌, 다시 부르면 removed 0, deleteAll, 지운 자리에 다른 하객이 심을 수 있음(BR6.1, BR6.2).
- [x] `tests/contracts/c5-record-count.test.ts`: 기록 수 칸 `꽃·메시지` 등록, 관리자 하객 목록에 수가 나옴(BR5.2).
- [x] `tests/contracts/c3-messages.test.ts`: U4가 내는 flowerPlanted·messageUpdated·messageHidden·messageShown이 C3 모양이고 messageHidden에 본문이 없음(BR2.7, BR3.6, BR4.2, BR4.3).
- [x] `tests/contracts/c4-pieces.test.ts`: U4가 행동 모음 버튼, 시트 두 개, 정원 층, 실시간 구독을 등록하고 같은 id를 두 번 등록하지 않음, INT-001이 승인되지 않았으면 버튼과 층을 등록하지 않음(BR7.1).
- 스토리: US4.1~US4.5, US8.2

### Step 11: 수용 기준 테스트 먼저 쓰기 (구현 전, Given/When/Then)
- [x] `tests/acceptance/us4-1-plant.test.ts`: AC4.1.1(꽃 심기 시작 때 빈 자리 표시 대상), AC4.1.2(심으면 다른 하객이 2초 안에 flowerPlanted), AC4.1.3(두 번째 심기는 새 꽃 없이 첫 꽃을 alreadyPlanted로), AC4.1.4(자리 360개).
- [x] `tests/acceptance/us4-2-spot-conflict.test.ts`: AC4.2.1(같은 자리 동시 두 요청 중 하나만 성공, 나머지 SPOT_TAKEN), AC4.2.2(SPOT_TAKEN 뒤 다른 자리에 심기), AC4.2.3(360송이면 FLOWERS_FULL).
- [x] `tests/acceptance/us4-3-message.test.ts`: AC4.3.1(메시지와 함께 심기), AC4.3.2(60자 저장, 61자 MESSAGE_TOO_LONG, 공백만 MESSAGE_BLANK), AC4.3.3(고치면 messageUpdated), AC4.3.4(남의 ID를 실어도 자기 꽃에만), AC4.3.5(1분 6번째 TOO_MANY_WRITES).
- [x] `tests/acceptance/us4-4-view.test.ts`: AC4.4.1~AC4.4.3은 화면 규칙이라 Step 17 화면 테스트에서 확인하고, 여기서는 서버가 `<script>`가 든 글과 이모지·줄바꿈을 글자 그대로 저장하고 돌려주는지 본다.
- [x] `tests/acceptance/us4-5-hide.test.ts`: AC4.5.1(숨기면 하객 읽기에서 사라지고 messageHidden), AC4.5.2(숨긴 본문이 하객 읽기·C8·실시간·글쓴이 응답 어디에도 없음, 숨기기와 고치기가 동시에 들어와도 숨긴 뒤 본문이 실린 messageUpdated 없음), AC4.5.3(다시 보이기와 messageShown), AC4.5.4(하객·로그인 없음·끝난 세션 거절).
- [x] `tests/acceptance/us8-2-deletion.test.ts`: AC8.2.1(U3 하객 삭제 뒤 그 하객의 꽃·메시지가 저장소, 하객 읽기, C8, 관리 메시지 목록에서 사라짐, 이미 열린 화면은 따라잡을 때 사라짐), U3 삭제 기록의 stepsSkipped에 `records.flowers-messages`가 없음.
- 스토리: US4.1~US4.5, US8.2

### Step 12: 데이터 구조 변경 (더하기만, 트랜잭션 하나)
- [x] `units/u4-flowers-messages/server/db/migrations/0004_u4_flowers_messages.sql`에 테이블 두 개를 만든다.
  - `flower`(Flower): `flower_id` 기본키(entities.md flowerId), `guest_id` not null 유일(BR2.3 한 사람 한 송이), `spot_id` not null 유일(BR2.4 한 자리 한 송이, 동시 심기의 판정), `planted_at` timestamptz not null(entities.md plantedAt, BR7.3 심은 날).
  - `flower_message`(FlowerMessage): `message_id` 기본키, `flower_id` not null 유일이고 `flower(flower_id)` 참조, 꽃을 지우면 함께 지움(FR6.1 꽃 하나에 메시지 하나, entities.md "꽃을 지우면 메시지도 함께"), `text` not null(BR3.1), `hidden` boolean not null 기본 false, `hidden_at` timestamptz, `hidden_by` text(BR4.2, BR4.3), `created_at`·`updated_at` timestamptz not null(BR4.5 순서). hidden이 거짓이면 hidden_at과 hidden_by가 비어 있어야 한다는 검사 제약(entities.md FlowerMessage 제약).
  - `guest_id`와 `hidden_by`에는 다른 Unit 테이블을 가리키는 외래 키를 두지 않는다(인프라 설계 "데이터베이스 안의 경계").
  - MessageWrite는 테이블을 만들지 않는다. 인프라 설계 [Q1] A로 메모리에만 둔다.
- [x] `apps/web/server/migrations.ts`와 `apps/web/vite.config.ts`의 데이터 구조 변경 폴더 목록에 U4 폴더를 더한다.
- [x] `tests/db/migrations.test.ts`: 두 테이블이 생김, 다시 돌려도 바뀌지 않음, 같은 guest_id 두 줄 거절, 같은 spot_id 두 줄 거절, 같은 꽃의 메시지 두 줄 거절, 꽃을 지우면 메시지도 지워짐, hidden이 거짓인데 hidden_at이 있으면 거절, U1·U3 테이블은 그대로.
- 스토리: US4.1(flower), US4.3·US4.5(flower_message), US8.2

### Step 13: 도메인 규칙 층과 단위 테스트 (순수 함수, 서버와 화면이 함께 씀)
- [x] `units/u4-flowers-messages/domain/flower-spots.ts`: 공유 지도에서 꽃 자리 360개 계산(BR1.1: 덮이지 않은 '.' 칸, 정수 제곱 거리, 같으면 y·x 순서, 후보가 360보다 적으면 오류), 자리 종류(BR1.2), 비어 있는 자리 가운데 fillOrder가 작은 24개(BR1.4), 저장된 spotId 맞춰 보기(BR1.5).
- [x] `domain/message-text.ts`: 줄바꿈 정리, NFC, 앞뒤 공백, 탭을 공백으로, 제어 문자 판단, `Intl.Segmenter`로 보이는 글자 세기, 1~60자 판정(BR3.1).
- [x] `domain/write-limit.ts`: 하객별 최근 쓰기 시각으로 60초 안 5번 판단과 기록, 오래된 시각 버리기(BR3.3).
- [x] `domain/planted-day.ts`: 한국 시간 날짜로 결혼식(2027-02-27) 기준 "D-n에 심음", "D-day에 심음", "D+n에 심음"(BR7.3).
- [x] `domain/flower-button.ts`: 꽃 버튼 상태(없음, 꽃 심기, 내 꽃 보기, 가득 참, 연결 끊김)(BR7.1, BR2.5).
- [x] `tests/domain/*.test.ts`: 380 후보와 360 자리, 덮인 칸 제외, 거리 같을 때 순서, 359칸 지도면 오류, 붙은 두 자리 종류 다름, 빈 자리 24개, 60자·61자 경계(합친 이모지 가족·피부색, 국기, 한글 자모 조합, `\r\n`), 공백만, 제어 문자, 5번째 통과·6번째 거절·60초 뒤 다시, D-n의 전날·당일·다음 날과 한국 시간 자정 경계.
- 스토리: US4.1, US4.2, US4.3, US4.4

### Step 14: 저장소 층과 단위 테스트
- [x] `server/db/queryable.ts`, `server/clock.ts`, `server/logger.ts`: U4 안에서 쓰는 데이터베이스 접근 모양, 시계, 로그 모양(U1·U3과 같은 모양, 가져오지 않음).
- [x] `server/records/flower-repository.ts`: 전체 읽기(시작 때), 꽃과 메시지를 트랜잭션 하나로 저장(유일 제약 위반을 SPOT_TAKEN과 이미 심음으로 나눔), 메시지 붙이기, "hidden이 거짓일 때만" 조건을 건 고치기(바뀐 줄 수를 돌려줌), 숨기기·다시 보이기, 하객 하나 지우기, 모두 지우기.
- [x] `tests/repositories/flower-repository.test.ts`: 정상 저장, 같은 자리 동시 저장 두 개 중 하나만, 같은 하객 동시 저장 두 개 중 하나만, 숨김일 때 고치기는 0줄, 지우기 멱등, 저장 실패가 오류 결과로 돌아옴.
- 스토리: US4.1, US4.2, US4.3, US4.5, US8.2

### Step 15: 서비스 층과 단위 테스트
- [x] `server/records/flower-store.ts`: 메모리 꽃 목록. 시작 때 한 번 읽고 BR1.5를 확인한다. 저장이 성공한 뒤에만 바꾼다. 하객용 목록은 숨긴 메시지를 null로 만든다(BR4.4). 시작 때 Neon에 닿지 못하거나 자리가 맞지 않으면 시작하지 않는다(인프라 설계, BR1.5).
- [x] `server/records/keyed-queue.ts`: 키마다 하나씩 차례로 처리하는 대기열. 꽃 하나(고치기·숨기기·다시 보이기·삭제)와 하객 하나(쓰기 횟수 확인과 기록)에 쓴다(인프라 설계 "같은 메시지의 차례", BR3.3).
- [x] `server/records/flower-service.ts`: 꽃 심기(W2 순서: 하객 확인 → 모드 → 이미 심음 → 360송이 → 자리 → 메시지 검사·쓰기 횟수 → 저장 → 메모리 → flowerPlanted), 내 메시지 쓰기(W4 순서, 조건부 저장, 바뀌었을 때만 messageUpdated), 하객용 목록(BR5.1). 발행이 실패해도 쓰기는 성공으로 답하고 `flowers.broadcast_failed`를 남긴다.
- [x] `server/records/moderation-service.ts`: 관리 메시지 목록(최근 쓴 것부터, 닉네임은 C1 getGuest), 숨기기(이미 숨김이면 바꾸지 않음, 본문 없는 messageHidden), 다시 보이기(messageShown)(BR4.2, BR4.3, BR4.5).
- [x] `server/records/records-read.ts`(C8), `server/records/deletion-step.ts`(C7 order 40, 저장 성공 뒤 메모리와 쓰기 시각 지우기), `server/records/record-count.ts`(C5 기록 수).
- [x] 로그는 monitoring-design.md의 사건 이름만 쓰고 메시지 본문과 닉네임을 넣지 않는다(flowers.loaded, flowers.spot_mismatch, flowers.planted, flowers.spot_taken, flowers.full, messages.rejected, messages.hidden, messages.shown, flowers.broadcast_failed, flowers.store_failed).
- [x] `tests/services/*.test.ts`: 서비스마다 5~8개. 심기 순서별 거절, 메시지 검사 실패면 꽃도 안 심음, 발행 실패에도 성공, 숨기기와 고치기를 같은 꽃에 동시에 넣어도 숨긴 뒤 본문이 실린 messageUpdated 없음, 같은 하객 동시 쓰기 여러 개가 함께 5번을 넘지 못함, 저장 실패면 메모리는 그대로이고 `flowers.store_failed`가 남음, 시작 때 자리 불일치면 시작 실패, 로그에 본문 없음.
- 스토리: US4.1~US4.5, US8.2

### Step 16: API 층과 접근 권한 테스트
- [x] `server/http/flower-routes.ts`: `GET /api/flowers`(꽃 목록, 내 flowerId, 쓰기 받는지), `POST /api/flowers`(꽃 심기, `{ spotId, message? }`), `POST /api/flowers/mine/message`(내 메시지 쓰기, `{ text }`). 하객 확인(C1)을 먼저 하고 쓰기는 출처 확인까지 한다. 요청 몸통의 guestId·flowerId·messageId는 읽지 않는다(BR3.2). 응답은 `Result` 모양, `cache-control: no-store`, 요청 본문 크기 제한.
- [x] `server/http/message-admin-routes.ts`: `GET /admin/api/messages`, `POST /admin/api/messages/:messageId/hide`, `POST /admin/api/messages/:messageId/show`. 다른 일보다 먼저 C6 requireAdmin을 부르고 쓰기는 출처 확인까지 한다(BR4.1).
- [x] `server/http/origin.ts`: 허용된 출처 확인(U1·U3과 같은 규칙, U4 안에 따로 둔다).
- [x] `tests/access/flower-access.test.ts`: 하객 쓰기 API를 쿠키 없이·끝난 접근 정보로·다른 출처에서 부르면 거절, memory 모드 쓰기는 MODE_CLOSED(FR10.2), 남의 flowerId를 실은 쓰기도 자기 꽃에만(AC4.3.4), 관리 API를 하객 쿠키로·로그인 없이·끝난 세션으로·다른 출처에서 부르면 거절(AC4.5.4, AC8.1.3), 숨긴 본문이 하객 응답 어디에도 없음(AC4.5.2).
- [x] `tests/http/routes.test.ts`: 정상 응답 모양, 잘못된 입력, 없는 messageId는 MESSAGE_NOT_FOUND, 본문 크기 제한, alreadyPlanted 응답.
- 스토리: US4.1~US4.5

### Step 17: 화면 조각과 화면 테스트
- [x] `units/u4-flowers-messages/client/`: `flower-store.ts`(꽃 목록 상태, 따라잡기 때 통째로 바꿈, 실시간 메시지 반영), `flowers-api.ts`, `FlowerLayer`(C4 정원 층: 꽃 그림 INT-001, 내 꽃 점선 고리와 "내 꽃" 이름판, 빈 자리 24개 표시, 누름 처리, 화면 밖 `PlantedFlowerList`), 꽃 버튼 등록과 상태 바꾸기(BR7.1), `PlantFlowerSheet`와 `MessageField`(G9, 글자 수 늘 보임, 61자째는 들어가지 않음, 심는 중, 오류 문구별 처리), `FlowerCard`(G10, 이름·메시지·심은 날, 내 꽃이면 고치기, INT-002 꼬리는 승인됐을 때만), `copy.ts`(문구는 기능 설계와 mockups 그대로), `flowers.css`(Paper 카드, 긴 글 줄바꿈, 동작 줄이기), `register-guest-pieces.ts`(C4에 등록하는 함수 하나). 메시지는 글자 노드로만 넣는다(BR3.5). 누를 수 있는 요소에 `data-testid`를 둔다.
- [x] 관리 화면 조각: `client/admin/MessagesTab.tsx`(목록, "숨김" 칩, 펼치기, "숨긴 것만" 거르기, 빈 목록 문구), `UndoToast.tsx`("숨겼어요 [되돌리기]" 5초), `messages-tab.ts`(C5 탭 등록 값, id `messages`).
- [x] `apps/web/client/main.tsx`에 `registerU4GuestPieces(slots)` 한 줄, `apps/web/admin/main.tsx`의 탭 목록에 메시지 탭 하나를 더한다(조립만).
- [x] `tests/client/*.test.tsx`: `<script>`가 든 메시지가 글자로만 보임(AC4.4.1), 이모지·줄바꿈 유지(AC4.4.2), 띄어쓰기 없는 60자 줄바꿈 스타일(AC4.4.3), 버튼 세 가지 이름과 가득 참·연결 끊김, 시트의 글자 수와 61자째 막힘, SPOT_TAKEN 뒤 빈 자리 표시로 돌아가고 메시지 남김, alreadyPlanted면 카드 열기, 숨김 알림이 열린 카드에서 메시지를 지움, 따라잡기 때 지운 하객 꽃이 사라짐, memory로 바뀌면 버튼이 내려가고 시트가 닫힘, 관리 탭의 숨기기·되돌리기·다시 보이기·세션 끝남.
- 스토리: US4.1~US4.5

### Step 18: 서버 조립과 실시간 테스트
- [x] `units/u4-flowers-messages/server/u4-server-module.ts`: U4의 서버 조각 하나. C1·C2·C3·C6을 받아 시작 때 꽃 목록을 읽고(실패면 시작 안 함), C8, C7 단계, C5 기록 수, 하객·관리 API 등록, 닫기를 준다.
- [x] `apps/web/server/compose.ts`: U3 다음에 U4를 만들고 U1의 C1·C3, U3의 C2·C6을 넘긴다. U4 삭제 단계를 U3 삭제 등록에 등록하고 기록 수 칸을 U3에 등록한다. `deletion.steps_registered` 로그에 `records.flowers-messages`가 함께 나온다. 규칙은 넣지 않는다.
- [x] `tests/realtime/flowers-broadcast.test.ts`: 하객 두 명이 연결한 채로 한 명이 심으면 다른 한 명이 2초 안에 flowerPlanted를 받음, 메시지 고치기·숨기기·다시 보이기 알림, 같은 자리 동시 심기 하나만 성공, 연결이 끊겼다 다시 붙은 뒤 꽃 목록 읽기로 놓친 꽃과 지운 하객의 꽃이 맞춰짐.
- 스토리: US4.1, US4.2, US4.3, US4.5, US8.2

### Step 19: 번들 검사
- [x] `tests/build/bundles.test.ts`: 하객 화면 진입이 가져오는 파일 안에 U4 관리 탭(`client/admin/`)과 서버 코드가 없음, 관리 화면 진입이 가져오는 파일 안에 U4 서버 코드와 비밀값 이름이 없음.
- 스토리: US4.5, NFR2

### Step 20: 문서와 마무리
- [x] `units/u4-flowers-messages/README.md`: 폴더 구조, 다른 Unit이 C8을 쓰는 법, 메모리 목록과 차례 처리 규칙, 로그 사건 이름.
- [x] 바꾼 파일에 `npx prettier --write`를 돌린다.
- [x] `npm run lint`, `npm run typecheck`, `npx vitest run units/u4-flowers-messages`, `npm run test:u1`, `npx vitest run units/u3-admin-core`, `npm run build`를 돌려 모두 통과하는지 본다.
- [x] 바꾼 파일만 골라 `u4/flowers-messages`에 커밋한다(영어 메시지).
- [x] 계약 PR이 병합된 뒤: `git fetch origin`, `git switch main`, `git pull --ff-only`로 `main`을 맞추고 `git rebase --onto main contract/u4-garden-layer u4/flowers-messages`로 U4 커밋을 옮긴다. 진용이 PR에서 계약 모양을 바꿨으면 U4 코드를 맞추고, U2와 겹친 조립 줄(`compose.ts`, `client/main.tsx`, `migrations.ts`, `vite.config.ts`, `package.json`)을 맞춘 뒤 위 검사와 `npx vitest run units/u2-guest-entry`를 다시 돌린다. 병합 전이면 이 칸은 열어 두고 사람에게 알린다.
- 스토리: 전체

## 단계 — 고친 뒤 더한 일 (2026-12-15 Unit 끝 승인에서 요청)

두 사람이 Unit 끝 승인에서 고치기를 골랐다. 기능 설계(BR1.6, BR3.3, BR3.6, BR4.2, BR7.1, W9)와 인프라 설계(서버 시작 다시 읽기, 꽃 기능 꺼짐)를 먼저 고쳤고, 아래는 그 설계를 코드에 옮기는 일이다. 바꾸는 곳은 `units/u4-flowers-messages/` 안뿐이다. 공유 계약과 다른 Unit 폴더는 건드리지 않는다.

### Step 21: 시작 때 꽃 목록을 못 읽으면 꽃 기능만 끄기 (BR1.6)
- [x] `server/records/flower-store.ts`(또는 같은 폴더의 새 파일): 시작 때 목록 읽기를 한 번에 2초까지 기다리고, 실패하면 1초, 그다음 2초를 쉬고 다시 읽어 모두 세 번 읽는다. 다시 읽을 때 `flowers.load_retry`(attempt, code), 끝내 못 읽으면 `flowers.disabled`(attempts, code, 수준 error)를 남긴다. 기다림과 시계는 테스트에서 바꿀 수 있게 받는다. 자리 맞춰 보기 실패(BR1.5)는 지금처럼 시작 실패다.
- [x] `server/u4-server-module.ts`: 세 번 다 실패하면 "꺼짐"으로 조립한다. 하객·관리 API는 지금처럼 하객·관리자 확인과 출처 확인을 먼저 하고 FLOWERS_UNAVAILABLE(retryable true)로 답한다. C8 세 함수와 C5 기록 수는 INTERNAL(retryable true), C7 삭제 단계는 메모리 목록 없이 저장소에서만 지운다. 실시간 알림은 보내지 않는다. `server/http/reply.ts`에 FLOWERS_UNAVAILABLE → 503을 더한다. `apps/web/server/compose.ts`의 "U4 reads every flower at start; a failure stops start-up." 주석을 고친다.
- [x] 화면: `domain/flower-button.ts`에 "목록을 아직 받지 못함" 입력을 더해 꽃이 없는 하객의 "꽃 심기"를 누를 수 없게 하고 "꽃을 불러오면 심을 수 있어요"를 보인다(연결 끊김보다 먼저). `client/register-guest-pieces.ts`가 `loadState`를 넘긴다. `client/copy.ts`에 FLOWERS_UNAVAILABLE 문구("지금은 꽃을 불러올 수 없어요. 잠시 뒤 다시 해 주세요")와 메시지 탭 문구("지금은 메시지를 불러올 수 없어요")를 더한다.
- [x] 테스트: 서버 시작(가짜 저장소로 한두 번 실패 뒤 성공하면 평소대로, 세 번 다 실패하면 꺼짐, 2초를 넘는 읽기는 실패로 침, 자리 맞춰 보기 실패는 여전히 시작 실패, 기다림 순서 1초·2초), 꺼진 서버의 HTTP(하객 확인 없이는 401, 확인 뒤 503 FLOWERS_UNAVAILABLE, 관리 API도 같음), 꺼진 C8·C5가 INTERNAL, 꺼진 삭제 단계가 저장소의 꽃·메시지를 지움, 꽃 버튼의 새 상태, 메시지 탭의 새 문구.
- [x] `units/u4-flowers-messages/README.md`에 꽃 기능 꺼짐과 새 로그 사건 이름을 적는다.
- [x] 바꾼 파일에 `npx prettier --write`, 그다음 `npm run lint`, `npm run typecheck`, `npm run test:u4`, `npm run test:u1`, `npm run test:u2`, `npm run test:u3`, `npm run build`를 돌려 모두 통과하는지 본다. 바꾼 파일만 골라 `u4/flowers-messages`에 커밋한다(영어 메시지).
- 스토리: US4.1, US4.5, US8.2

## 스토리와 단계

| 스토리 | 단계 |
|---|---|
| US4.1 꽃 한 송이 심기 | 2, 3, 5, 6, 10, 11, 12, 13, 14, 15, 16, 17, 18, 21 |
| US4.2 자리가 겹치거나 다 찼을 때 안내 | 5, 6, 11, 13, 14, 15, 17, 18 |
| US4.3 내 꽃에 메시지 붙이기 | 2, 4, 5, 6, 10, 11, 12, 13, 14, 15, 16, 17, 18 |
| US4.4 메시지를 안전하게 보기 | 4, 5, 6, 11, 13, 17 |
| US4.5 부적절한 메시지 숨기기 | 10, 11, 12, 14, 15, 16, 17, 18, 19, 21 |
| US8.2 요청 받은 하객 기록 지우기(U4 단계) | 2, 4, 10, 11, 12, 14, 15, 18, 21 |

## 결정과 확인할 점

- 계약 PR(Step 1~8)은 기능 설계가 정한 "공유 계약과 다른 폴더에 필요한 변경" 1~5번 그대로다. 진용이 확인한 뒤 squash 병합한다([Q3] A). 원래는 병합 전에 U4 코드를 시작하지 않기로 했으나, 2026-12-14 소정이 계약 브랜치 위에서 먼저 시작하기로 바꿨다(위 "바뀐 순서").
- C4 확장의 정확한 함수 이름과 모양은 PR에서 진용과 정한다. Step 5는 무엇이 필요한지와 제안하는 모양만 적었다.
- 인프라 설계에 따라 MessageWrite는 저장하지 않고 메모리에만 둔다. Unit 끝 승인에서 두 사람이 고치기를 골라, 이 내용과 "꽃마다 차례로 처리" 규칙을 기능 설계 entities.md와 rules.md(BR3.3, BR3.6, BR4.2, BR4.3)에 옮겼다(2026-12-15). 시작 때 Neon에 닿지 못하면 시작하지 않던 것은 Step 21에서 "몇 번 다시 읽고 꽃 기능만 끄기"(BR1.6)로 바꾼다. U3도 시작 때 Neon을 읽으므로 Neon이 완전히 멈추면 서버는 여전히 뜨지 않는다(인프라 설계의 한계). U4 이전 버전으로 되돌린 동안의 하객 삭제(인프라 검토 지적)는 이번 고치기에 들지 않았다.
- 지금 C8을 부르는 다른 Unit 코드는 없다(U1·U2·U3에서 찾아봄). 꽃 기능이 꺼졌을 때 C8이 INTERNAL을 돌려주는 것은 계약 그대로이고, 앞으로 C8을 쓰는 Unit(U6 등)은 그 오류에서 꽃만 빼고 보여야 한다.
- 하객 API 주소는 `GET /api/flowers`, `POST /api/flowers`, `POST /api/flowers/mine/message`로 정한다(기능 설계가 코드 생성에 맡겼다).
- CI 작업 흐름 파일(`.github/workflows/`)은 저장소에 아직 없다. U4는 CI 파일을 만들지 않고 검사 명령은 Step 7, Step 20과 `unit-test-instructions.md`에 둔다.
- 꽃이 자라는 움직임은 0.4초로 하고 동작 줄이기 설정이면 바로 보인다(기능 설계 [assumption], mockups G9).

## Testing Contract

```json
{
  "version": 1,
  "methodology": "custom",
  "source": "team",
  "ordering": "스토리의 Given/When/Then 수용 기준과 Unit 사이 공유 접점(계약)의 테스트는 해당 Unit 구현 전에 먼저 쓰고 각 Unit 안쪽 코드는 한 층을 구현한 뒤 그 층의 단위 테스트를 써서 돌린다.",
  "scope": "classic",
  "test_strategy": "standard",
  "project_type": "greenfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: custom\n- **Methodology evidence**: 두 사람은 테스트 시점을 섞어 쓰기로 했다(결정 Q7). 스토리 수용 기준과 Unit 사이 공유 접점은 Unit을 동시에 만들기 전에 고정돼야 하므로 구현 전에 테스트를 쓴다. project.md의 \"구현 전 사용자 스토리별 수용 기준 정의\"와 Inception 규칙의 Given/When/Then 형식도 같은 방향이다. Unit 안쪽 코드는 주 10~20시간 일정(DL-14)에 맞춰 구현 뒤에 테스트를 쓴다. 두 흐름이 섞이므로 `custom`이다.\n- **Ordering**: 스토리의 Given/When/Then 수용 기준과 Unit 사이 공유 접점(계약)의 테스트는 해당 Unit 구현 전에 먼저 쓰고 각 Unit 안쪽 코드는 한 층을 구현한 뒤 그 층의 단위 테스트를 써서 돌린다.\n- 전체 커버리지에 숫자 하한은 두지 않는다. 대신 공유 접점과 도메인 로직(입력 검증, 권한, 정원 상태 계산)은 반드시 테스트를 둔다. 이미 있는 테스트는 늘 통과 상태로 둔다. (결정 Q8)\n- 자동 테스트는 네 가지다. 공유 접점 테스트, 도메인 로직 단위 테스트, 두 클라이언트가 서로의 움직임을 받는 실시간 테스트, 접근 권한 테스트. (결정 Q10)\n- 공개 전마다 Q6 기기 목록(iPhone Safari·카카오톡, Android Chrome·카카오톡)으로 손으로 점검한다. 모바일 브라우저를 먼저 검증한다. (결정 Q6, Q10, Source-derived: project.md)\n- 하객 접근 권한과 데이터 접근 제어를 테스트한다. 다른 하객의 기록을 고치거나, 숨겨진 메시지나 승인 전 사진을 보는 일이 없어야 한다. (Source-derived: project.md, DL-11, DL-20)\n- 실시간 움직임과 사진 업로드는 실패 상황까지 테스트한다. 연결이 끊겼다 다시 붙는 경우, 업로드 실패, 너무 큰 파일 같은 경우다. (Source-derived: project.md. 재연결은 결정 Q9)\n- v1에서는 부하 테스트를 하지 않는다. 재연결은 부하 테스트가 아니라 기능 실패 상황으로 확인한다. `tests/README.md`와 `docs/DEVELOPMENT_ROADMAP.md` M3의 부하 테스트 문구는 나중에 이 결정에 맞춘다. (결정 Q9)\n- 테스트는 PR마다 자동으로 돌린다. 테스트가 실패한 PR은 병합하지 않는다. GitHub이 막지 않으므로 두 사람의 약속으로 지킨다. (결정 Q16, Q20)\n- 이 작업의 테스트 전략은 Standard다. 위 항목은 그 위에 더할 뿐 줄이지 않는다. (Source-derived: aidlc-state.md)\n- 테스트 도구는 기술 스택을 정한 뒤 고른다. (Unresolved)"
    },
    {
      "layer": "project",
      "text": "- 구현 전 사용자 스토리별 수용 기준을 정의한다.\n- 모바일 브라우저 환경을 우선 검증한다.\n- 게스트 접근 권한과 데이터 접근 제어를 검증한다.\n- 사진 업로드 및 실시간 상호작용은 실패 상황까지 테스트한다.\n- 결혼식 당일 네트워크·서버 장애에 대비한 대체 운영 방안을 검토한다.\n- 구체적인 테스트 전략과 자동화 범위는 Inception에서 결정한다."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "custom",
    "runner_step": "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
      "Custom ordering - 스토리의 Given/When/Then 수용 기준과 Unit 사이 공유 접점(계약)의 테스트는 해당 Unit 구현 전에 먼저 쓰고 각 Unit 안쪽 코드는 한 층을 구현한 뒤 그 층의 단위 테스트를 써서 돌린다.",
      "Implementation and tests - preserve that exact ordering; do not convert it to layer-local TDD.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:6235d3e34dbd7d1defd1c36a0cb5ce6ea4dc4d1de85c8937f548f4e19d789264",
  "contract_sha256": "sha256:3cbaa676bdc149b7b44d848d7a7907a3536165003803963253832be4a7d34fc0"
}
```
