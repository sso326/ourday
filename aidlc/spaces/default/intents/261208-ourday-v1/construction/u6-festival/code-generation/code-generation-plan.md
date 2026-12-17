# U6 Festival 코드 생성 계획

## Summary

- Builds: Festival 켜고 끄기와 모드 탭(US6.1, US7.1), 하객 Festival 화면(US6.2), 예식장 큰 화면(US6.3), 결혼식 전 시험 점검표(US6.4), Batch 04 에셋 생성과 검수 페이지. 그 앞에 다른 한 사람의 확인을 받는 계약·U1 PR을 둔다
- Touches: 계약·U1 PR은 `shared/contracts/guest-app-slots.ts`, `shared/contracts/garden-realtime.ts`(설명), `units/u1-first-slice/client/garden/`, `units/u1-first-slice/server/presence/`. 에셋 PR은 `scripts/assets/`(새 `lib/avatar-kit.mjs`, 새 생성 스크립트 2개), `assets/pixel/`·`assets/editorial/festival/`(새 그림), `docs/asset-review/batch-04/`. U6 작업은 `units/u6-festival/`(새 폴더), `apps/web` 조립 몇 줄과 큰 화면 페이지 입구, `package.json`(`test:u6`), `accessibility-checklist.md`
- Tests: 약 195개. 계약·U1 PR에 약 20개(overlay 값, 큰 그림 그리기, 큰 화면 방식, 경로별 역할), U6에 약 175개(계약·수용 기준 테스트를 구현 전에 먼저, 층마다 단위 테스트, 실시간 테스트, 접근 권한 테스트, 화면 테스트, 번들·에셋 검사). 에셋 PR은 승인된 CHR 파일이 그대로인지 git으로 확인한다

## 기준

- 테스트 순서(Testing Contract, custom): 스토리의 Given/When/Then 수용 기준과 Unit 사이 공유 접점(계약)의 테스트는 구현 전에 먼저 쓴다. Unit 안쪽 코드는 한 층을 구현한 뒤 그 층의 단위 테스트를 써서 돌린다.
- 테스트 전략은 Standard다. 컴포넌트마다 5~8개, 주요 경계에는 통합 테스트를 둔다. 전체 커버리지 숫자 하한은 없다(team.md Testing Posture). 이미 있는 U1~U5 테스트는 계속 통과해야 한다.
- 언어와 도구는 U1~U5와 같다. TypeScript 엄격 모드, Fastify, zod, React, Vite, Phaser, Vitest, 테스트 데이터베이스는 PGlite다. 새 패키지는 더하지 않는다.
- U6은 저장하지 않는다(entities.md). 새 테이블, 열, 데이터 구조 변경 파일이 없다. 큰 화면 연결 상태(VenueLink)만 서버 메모리에 둔다(인프라 설계).
- U6 코드는 다른 Unit 폴더의 코드를 가져다 쓰지 않는다(team.md Way of Working). 하객 확인(C1), 정원 상태 읽기와 모드 바꾸기(C2), 실시간 확인 등록(C3), 화면 자리(C4), 관리 탭(C5), 관리자 확인(C6), 메시지 읽기(C8), 사진 읽기(C9)는 계약 모양으로만 받는다. 데이터베이스 접근 모양, 시계, 로그, 출처 확인은 U6 안에 같은 모양으로 따로 둔다. Unit끼리 잇는 일은 `apps/web` 조립 코드만 한다.
- 그림은 카탈로그에서 approved인 것만 쓴다(project.md Forbidden). U6 코드는 Batch 04 에셋 ID를 직접 쓰지 않고, 그림 역할마다 빈 자리표(`festival-art-slots.ts`)를 둔다. 빈 자리는 그리지 않고 Paper 판과 글자로 대신한다(BR2.5, 인프라 설계 cicd-pipeline "세 번에 나눠 들어간다"). 승인된 ID는 두 사람이 승인한 뒤 승인 PR에서 채운다.
- 환경 판단은 `FLY_APP_NAME`이 `ourday-preview`면 preview, 다른 값이면 production, 없으면 `NODE_ENV`가 `production`이 아닐 때만 development다(인프라 설계 [Q1] B, BR5.2). 준비 상태는 서버 시작 때 승인 에셋 목록을 1초 간격 3번까지 읽고, 끝내 못 읽으면 production만 막는다(인프라 설계 Deployment).
- 서버는 `127.0.0.1`에만 바인드한다(NFR6). 테스트 서버도 같다. 로그에 메시지 본문, 닉네임, 사진 주소, 관리자 쿠키를 넣지 않는다(monitoring-design.md).
- 에셋 생성 스크립트는 지금 스크립트들처럼 의존성 없이 Node로 PNG·SVG를 쓰고, 다시 실행해도 결과가 같다. 에셋 생성과 승인은 따로 한다. AI가 만든 에셋도 자동으로 승인되지 않는다(project.md Asset Management Rules).

## 세 부분과 멈춤 지점

1. **계약·U1 PR(Step 1~5)**: `main`에서 갈라진 작은 브랜치 `contract/u6-festival`에서 한다. 공유 폴더와 U1 폴더를 바꾸므로 PR을 쓰지 않은 다른 한 사람이 확인한 뒤 squash 병합한다(기능 설계 "공유 계약과 다른 폴더에 필요한 변경" 1~5).
2. **Batch 04 에셋 PR(Step 6~11)**: `main`에서 갈라진 작은 브랜치 `assets/batch-04`에서 한다. Unit 폴더 밖이라 다른 한 사람이 확인한 뒤 squash 병합한다. 화풍 시안을 두 사람이 고르는 Step 9에서 한 번 멈추고, 검수 페이지를 올린 Step 10에서 다시 멈춘다. 카탈로그 승인 등록(Step 11)은 두 사람이 승인했을 때만 한다.
3. **U6 Unit 작업(Step 12~25)**: 계약·U1 PR이 `main`에 병합된 뒤 `u6/festival` 브랜치를 `main` 위로 맞춘다. 병합은 `aidlc unit publish` → 리드가 `main` 작업 폴더에서 `aidlc unit pin` → `aidlc unit land`로 일반 병합한다. 공통 파일(`apps/web`, 점검표)이 섞여 있으므로 다른 한 사람이 확인한 뒤 land한다(team.md).

Step 5에서 멈추고 계약·U1 PR이 병합됐다는 말을 들은 뒤에 Step 12부터 이어 간다. 에셋 PR(2)은 계약 PR과 따로 진행할 수 있고 U6 작업(3)은 에셋 승인을 기다리지 않는다. PR에서 계약 모양이 바뀌면 Step 12 이후를 맞춰 고친다. 이 계획을 고치는 일이므로 그때 알린다.

## 다른 한 사람에게 미리 알릴 것

- 계약·U1 PR이 바꾸는 파일: `shared/contracts/guest-app-slots.ts`(overlay가 `{ gardenState }`를 받음, 큰 그림 그리기 `showLargeSprite` 더하기), `shared/contracts/garden-realtime.ts`(C3 따라잡기 설명에 큰 화면 예외 한 줄), `units/u1-first-slice/client/garden/GardenScreen.tsx`·`garden-scene.ts`·`viewport.ts`(큰 화면 방식, 큰 그림 그리기), `units/u1-first-slice/client/realtime/garden-connection.ts`(연결 주소 선택), `units/u1-first-slice/server/presence/garden-socket.ts`·`authorizers.ts`(`/admin/ws/garden` 경로와 경로별 역할), U1 테스트 몇 파일, U5 `functional-design/rules.md` 한 줄.
- 에셋 PR이 바꾸는 파일: `scripts/assets/generate-avatar-starter-kit.mjs`(그리기 코드를 `lib/avatar-kit.mjs`로 옮김, 결과는 그대로), 새 `scripts/assets/lib/avatar-kit.mjs`, 새 `scripts/assets/generate-festival-kit.mjs`, 새 `scripts/assets/generate-festival-editorial.mjs`, 새 그림 파일, `docs/asset-review/batch-04/`.
- U6 작업이 바꾸는 공유 파일: `apps/web/server/compose.ts`, `apps/web/server/main.ts`(큰 화면 페이지 경로), `apps/web/vite.config.ts`(큰 화면 입구), 새 `apps/web/venue.html`과 `apps/web/venue/main.tsx`, `apps/web/client/main.tsx`, `apps/web/admin/main.tsx`, `package.json`(`test:u6`), `accessibility-checklist.md`(Festival 항목).
- 새 에셋 ID 제안(두 사람이 정한다): GAR-009 두 사람의 매화 피는 단계, GAR-010 매화 꽃잎(흩날림, 길 위), CHR-008 신부, CHR-009 신랑. FES-001~003은 가이드에 있는 ID를 쓴다.

## 단계 — 1부: 계약·U1 PR

### Step 1: 브랜치와 테스트 실행 확인
- [x] `main`이 `origin/main`과 같은지 보고(`git fetch origin`, `git status`), `main`에서 `git switch -c contract/u6-festival`로 브랜치를 만든다. 작업 폴더에 이미 있는 바뀐 파일(AI-DLC 기록 문서)은 건드리지 않고 커밋에도 넣지 않는다.
- [x] `npm run test:u1`, `npm run test:u4`가 지금 통과하는지 확인해 바꾸기 전 기준으로 삼는다.
- 스토리: 전체(테스트 실행 기반)

### Step 2: 공유 계약과 U1 변경 테스트 먼저 쓰기 (구현 전, 실패 상태로 둔다)
- [x] `units/u1-first-slice/tests/contracts/c4-overlay-state.test.ts`: 등록한 overlay가 `gardenState`를 받고 모드가 바뀌면 새 값으로 다시 그려짐, 값을 쓰지 않는 기존 overlay(U4 꽃 층)는 그대로 그려짐. 근거: 기능 설계 변경 3.
- [x] `units/u1-first-slice/tests/contracts/c4-large-sprite.test.ts`: `showLargeSprite`가 승인된 그림의 한 프레임(예: 96x96, 32x48)을 칸의 아래 가운데에 맞춰 그림, 승인되지 않은 그림이면 false를 돌려주고 그리지 않음, 같은 key로 다시 부르면 바꿔 그림, `remove`·`clear`로 지워짐. 근거: 기능 설계 "Batch 04 에셋"(매화 96x96, 아바타 32x48).
- [x] `units/u1-first-slice/tests/garden/venue-mode.test.ts`: 큰 화면 방식이면 카메라 고정, 36x18 전체가 들어가는 가장 큰 정수 배율, 내 아바타 없음, 누름으로 걷지 않음, 다른 하객 아바타는 그려짐, 실시간 구독 등록 자리가 하객 앱과 같은 모양으로 열림. 근거: 기능 설계 변경 1, BR3.3.
- [x] `units/u1-first-slice/tests/presence/venue-path.test.ts`: `/admin/ws/garden`은 venue 확인만, `/ws/garden`은 guest 확인만 거침, 하객 쿠키로 `/admin/ws/garden`에 붙으면 거절, venue 확인으로 `/ws/garden`에 붙으면 거절, 출처 확인은 두 경로가 같음, venue 연결은 정원 인원과 C10에 세지 않음, venue는 아무것도 보내지 못함(ROLE_CAN_SEND). 근거: 기능 설계 변경 2, BR3.2.
- 스토리: US6.2, US6.3

### Step 3: 계약 변경과 U1 구현
- [x] `shared/contracts/guest-app-slots.ts`: `GardenOverlayProps { gardenState: GardenState }`를 더하고 `GardenLayerRegistration.overlay`를 `ComponentType<GardenOverlayProps>`로 바꾼다(값을 받지 않는 컴포넌트도 그대로 맞음). `GardenLayerHost.showLargeSprite(key, tile, asset, frame, size: { width, height })`를 더한다. 그림의 아래 가운데가 칸의 아래 가운데에 오고, 승인되지 않은 그림이면 false다. 변경 기록 주석을 단다.
- [x] `shared/contracts/garden-realtime.ts`: C3 따라잡기 설명에 "큰 화면(venue)은 액자 한 바퀴가 끝날 때마다 정원 상태를 다시 읽는다"를 예외로 적는다(모양은 바꾸지 않는다).
- [x] `units/u1-first-slice/client/garden/garden-scene.ts`: LayerHost에 `showLargeSprite`를 구현한다. 그림 크기별로 sprite sheet를 따로 불러오고(같은 에셋을 같은 크기로는 한 번만), 깊이는 그 칸에 선 아바타 바로 뒤다. 매화처럼 GAR-008 위에 덮는 그림은 같은 칸의 GAR-008보다 앞에 그려진다.
- [x] `units/u1-first-slice/client/garden/GardenScreen.tsx`: overlay에 `gardenState`를 넘긴다. 큰 화면 방식 선택지(`variant: 'guest' | 'venue'`)를 더한다. `viewport.ts`에 전체 보기 배율 계산을 더한다.
- [x] `units/u1-first-slice/client/realtime/garden-connection.ts`: 연결 주소를 받을 수 있게 한다(기본 `/ws/garden`, 큰 화면은 `/admin/ws/garden`).
- [x] 큰 화면 방식 정원을 띄우는 입구 함수(`mountVenueGarden(container, { layers, subscriptions })`)를 U1 `client/index.tsx`에서 내보낸다. 정원 그림 층과 실시간 구독은 하객 앱과 같은 등록 모양으로 받는다.
- [x] `units/u1-first-slice/server/presence/garden-socket.ts`·`authorizers.ts`: `/admin/ws/garden` 경로를 더하고, 경로마다 받는 역할 목록을 둔다(`/ws/garden`은 guest, `/admin/ws/garden`은 venue). venue 확인은 C3 `registerChannelAuthorizer`로 등록된 것만 쓴다. 공유 계약 모양은 바꾸지 않는다.
- [x] `aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md`의 "U6 액자 한 바퀴는 5분보다 짧아야 한다" 줄 끝에 "U6 BR1.3에서 최대 36개 x 8초 = 288초로 지킨다"를 덧붙인다(기능 설계 변경 5).
- [x] Step 2 테스트를 통과시킨다.
- 스토리: US6.2, US6.3

### Step 4: 계약·U1 PR 검사
- [x] 바꾼 파일에 `npx prettier --write`를 돌린다.
- [x] `npm run lint`, `npm run typecheck`, `npm run test:u1`, `npm run test:u2`, `npm run test:u3`, `npm run test:u4`, `npm run test:u5`, `npm run build`를 돌려 모두 통과하는지 본다. CI 작업 흐름 파일이 아직 없어 손으로 돌린다(인프라 설계 cicd-pipeline.md Assumptions).
- 스토리: 전체

### Step 5: 커밋과 멈춤 (계약·U1 PR 확인 기다리기)
- [x] Step 1~4에서 바꾼 파일만 골라 `contract/u6-festival`에 커밋한다. 메시지는 `feat: add overlay garden state, large sprites and the venue garden mode (U6 contract)`처럼 영어로 쓴다(team.md Code Style).
- [x] 브랜치를 올리고 PR을 여는 일은 사람이 하라고 할 때 한다. PR을 쓰지 않은 다른 한 사람이 확인하고 squash 병합할 때까지 멈춘다.
- 스토리: 전체

## 단계 — 2부: Batch 04 에셋 PR

### Step 6: 브랜치와 기준 확인
- [x] `main`에서 `git switch -c assets/batch-04`로 브랜치를 만든다(계약 PR과 따로 간다).
- [x] `git status --porcelain assets/`가 비어 있는지 본다. 승인된 그림 파일은 저장소에 커밋돼 있으므로, 뒤에서 생성기를 다시 돌린 뒤 이 명령이 다시 비어 있으면 한 바이트도 바뀌지 않은 것이다.
- 스토리: US6.2(그림)

### Step 7: 아바타 그리기 코드를 `lib/avatar-kit.mjs`로 옮기기
- [x] `scripts/assets/generate-avatar-starter-kit.mjs`의 몸체·머리·옷·얼굴 그리기 함수, 팔레트, 32x48 프레임 배치, PNG 쓰기를 `scripts/assets/lib/avatar-kit.mjs`로 옮기고 내보낸다. 원래 스크립트는 옮긴 함수를 가져다 같은 순서로 같은 파일을 쓴다. 그리기 내용은 고치지 않는다.
- [x] `node scripts/assets/generate-avatar-starter-kit.mjs`를 다시 돌린 뒤 `git diff --quiet assets/`가 0으로 끝나는지(저장소 내용과 같은지) 본다. 이 저장소는 `core.autocrlf=true`라 생성기가 LF로 쓴 JSON이 `git status`에는 바뀜으로 보일 수 있으므로, 판정은 내용 비교로 한다(2026-12-16 두 사람 결정). 내용이 하나라도 다르면 승인된 CHR-001~007을 바꾼 것이므로 멈추고 알린다(project.md Asset Management Rules). 같으면 그 결과를 PR 설명에 적고, 줄바꿈만 다른 작업 파일은 `git checkout --`으로 되돌린다.
- 스토리: US6.2

### Step 8: 픽셀 에셋 생성 (매화 3단계, 꽃잎, 신랑·신부)
- [x] `scripts/assets/generate-festival-kit.mjs`를 새로 쓴다. `lib/garden-concept.mjs`의 팔레트와 GAR-008을 그린 가지 그리기를 함께 써서 같은 나무로 보이게 한다.
  - 매화 피는 단계(제안 GAR-009): 96x96 세 칸(봉오리, 반개, 만개)을 가로로 이은 288x96 한 장. 가지 모양은 GAR-008과 같고 꽃만 늘어난다. 바닥 그림자도 GAR-008과 같다. → `assets/pixel/garden/landmarks/couple-plum-bloom.png`
  - 매화 꽃잎(제안 GAR-010): 흩날리는 꽃잎 조각(16x16 네 칸, 회전 모습) `assets/pixel/garden/overlays/plum-petals-falling.png`, 길(GAR-002) 위에 쌓인 꽃잎(32x32 네 칸, 길 타일 위에 얹는 투명 배경) `assets/pixel/garden/overlays/plum-petals-path.png`.
  - 신부(제안 CHR-008): `lib/avatar-kit.mjs`의 몸체(피부 2)와 승인된 bun-black 머리를 그대로 쓰고 아이보리 드레스, 긴 베일, 부케를 더한다. 32x48, CHR-005와 같은 프레임 배치. → `assets/pixel/characters/couple/bride.png`
  - 신랑(제안 CHR-009): 피부 2, 짙은 갈색에 살짝 가르마를 탄 짧은 머리, 짙은 남색 턱시도, 흰 넥타이. 같은 몸체와 프레임. → `assets/pixel/characters/couple/groom.png`
- [x] 스크립트를 두 번 돌려 결과 파일이 같은지 본다(다시 실행해도 같은 결과).
- [x] 검수용 확대 그림(정원 배율 3x·4x, 매화 세 단계를 이어 붙인 피는 장면 미리보기, 신랑·신부를 하객 아바타 옆에 세운 그림, 길 위 꽃잎을 GAR-002 위에 얹은 그림)을 `docs/asset-review/batch-04/`에 쓴다.
- 스토리: US6.2, US6.3

### Step 9: FES-002 화풍 시안 세 장과 멈춤 (두 사람이 고르기)
- [x] `scripts/assets/generate-festival-editorial.mjs`를 새로 쓴다. SVG로 FES-002(메시지 배경) 시안 세 장을 만든다: 선화 매화 가지, 종이 오려 붙이기, 물자국 매화 테두리. 가운데 글자 자리는 비워 Paper 바탕에서 글자가 읽히게 한다(가이드 Batch 04 기준 1·3). → `docs/asset-review/batch-04/drafts/fes-002-{line,papercut,watermark}.svg`
- [x] 시안 세 장을 휴대폰 세로와 큰 화면 가로에 메시지 예시를 얹어 보는 비교 페이지를 `docs/asset-review/batch-04/index.html`에 먼저 만든다.
- [x] 시안을 커밋하고, 두 사람이 화풍 하나를 고를 때까지 멈춘다. 고른 화풍과 날짜를 README에 적는다.
- 스토리: US6.2, US6.3

### Step 10: FES-001~003 만들기, 검수 페이지와 멈춤 (두 사람 승인 기다리기)
- [x] 검수 수정(2026-12-16 두 사람 요청): 신부 피부색을 2에서 1(`#FBE3D0` 계열)로 바꾼다. 신랑의 가르마 탄 앞머리 끝을 이마 가운데 쪽으로 모이게 다듬는다. 32x48에서 그렇게 읽히지 않으면 바가지머리로 바꾼다. 두 모양을 검수 페이지에 나란히 보이고, 고른 쪽을 README에 적는다. 검수 그림도 다시 만든다.
- [x] 신랑 그림(제안 CHR-009)에 왼쪽 가슴의 작은 매화 부토니에르를 더한다. 흰 넥타이는 그대로 둔다. `.impeccable/surfaces/garden-avatar.md`의 "턱시도와 부토니에르"와 맞춘 것이다(2026-12-16 두 사람 결정). 검수 그림도 다시 만든다.
- [x] 고른 화풍으로 FES-001(환영 알림 배경, 반응형), FES-002(메시지 배경, 휴대폰 세로와 큰 화면 가로), FES-003(사진 액자 2종, 크기 가변)을 SVG로 만든다. → `assets/editorial/festival/fes-001-welcome.svg`, `fes-002-message-{mobile,landscape}.svg`, `fes-003-frame-{a,b}.svg`
- [x] `docs/asset-review/batch-04/README.md`: Batch 01~03과 같은 양식(상태, 근거, 승인, 검수 페이지, 생성 명령, 이번 범위 결정 표, 만든 파일 표, 규격, 확인할 점). 상태는 "검수 대기"로 둔다.
- [x] `docs/asset-review/batch-04/index.html`: 모든 새 그림을 실제 배율로 보이고, 정원 안 G12 모습(만개 매화, 길 위 꽃잎, 신랑·신부), 피는 장면 재생과 동작 줄이기 모습, 큰 화면 가로 모습, 메시지와 사진을 얹은 FES-002·003을 보인다. 저장소에서 바로 열어도 보이게 그림을 페이지 안에 넣는다.
- [x] 카탈로그(`assets/asset-catalog.json`)에는 아직 올리지 않는다.
- [x] 바꾼 파일만 골라 커밋한다(`feat: add the Batch 04 festival assets for review`). 브랜치를 올리고 PR을 여는 일은 사람이 하라고 할 때 한다. 두 사람이 검수 페이지로 확인할 때까지 멈춘다.
- 스토리: US6.2, US6.3

### Step 11: 승인된 에셋만 카탈로그에 올리기 (두 사람이 승인했을 때만)
- [x] 두 사람이 승인한 에셋만 `assets/asset-catalog.json`에 `status: approved`로 올린다. ID, 이름, 분류, 경로, 파일 목록, 크기와 배치, source(AI-generated), creator, license, usage, 승인 날짜를 Batch 03 항목과 같은 양식으로 적는다. README 상태를 "승인"으로 바꾼다.
- [x] U6의 그림 자리표(`units/u6-festival/client/festival-art-slots.ts`)에 승인된 ID를 채운다. U6이 아직 `main`에 없으면 U6 작업 안에서, 이미 들어갔으면 작은 브랜치로 한다. 승인되지 않은 것은 빈 자리로 둔다.
- [x] 승인이 이 작업이 끝날 때까지 나지 않으면 이 Step은 하지 않은 것으로 code-summary에 적는다.
- 스토리: US6.2, US6.3, US6.4

## 단계 — 3부: U6 Unit 작업

### Step 12: 브랜치와 테스트 실행 준비
- [x] 계약·U1 PR이 병합된 `main`을 받고(`git fetch origin`, `git switch main`, `git pull --ff-only`), `git switch u6/festival` 뒤 `git merge --ff-only main`으로 맞춘다(U6 브랜치에는 아직 코드 커밋이 없다). AI-DLC 기록 문서는 커밋에 넣지 않는다.
- [x] `package.json`에 `"test:u6": "vitest run units/u6-festival"`를 더한다. `vitest.config.ts`는 이미 `units/*/tests/**`를 node와 jsdom으로 나눠 돌리므로 바꾸지 않는다.
- [x] `npx vitest run units/u6-festival --passWithNoTests`가 도는지 확인한다.
- [x] `units/u6-festival/tests/support/`: PGlite 데이터베이스(모든 Unit의 데이터 구조 변경 적용), 수동 시계, U1~U6을 조립한 테스트 서버(`apps/web/server/compose.ts`를 그대로 씀, `127.0.0.1`), 하객 등록 도우미, 관리자 로그인 도우미, 하객·큰 화면 웹소켓 도우미, 로그를 잡는 도우미, U5 메모리 저장소(사진 승인 상태 만들기), 승인 에셋 목록 흉내(FES 있음·없음·못 읽음), 환경 값 바꾸기 도우미(`FLY_APP_NAME`, `NODE_ENV`). 다른 Unit의 테스트 도우미는 가져오지 않는다.
- 스토리: 전체

### Step 13: 계약 테스트 먼저 쓰기 (구현 전, 실패 상태로 둔다)
- [x] `tests/contracts/c8-c9-frame.test.ts`: 액자 답에 숨긴 메시지(C8 message null)와 대기·거절 사진이 없음, 답에 guestId가 없음, 필요한 값만(BR1.1, BR7.3, AC6.2.2). Festival이 아니면 빈 목록(BR1.2). C9가 STORAGE_UNAVAILABLE이면 메시지만으로 답하고 photosUnavailable이 참, C8 실패면 INTERNAL(BR1.7).
- [x] `tests/contracts/c2-start.test.ts`: 시작 API가 준비 상태 확인 뒤 C2 changeMode(adminId, festival)를 부르고 그 결과를 돌려줌, U3 규칙이 거절하면 MODE_TRANSITION_NOT_ALLOWED를 그대로 돌려줌(BR5.3).
- [x] `tests/contracts/c3-venue-authorizer.test.ts`: U6이 venue 확인을 C3에 한 번 등록하고, 관리자 쿠키면 venue, 하객 쿠키나 쿠키 없음이면 거절(BR3.2).
- [x] `tests/contracts/c4-c5-pieces.test.ts`: U6이 정원 그림 층 하나(FestivalLayer)와 실시간 구독 하나(FestivalRealtime, messageHidden)를 등록하고 같은 id를 두 번 등록하지 않음, 관리 탭 "모드" 하나를 등록함.
- 스토리: US6.1, US6.2, US6.3

### Step 14: 수용 기준 테스트 먼저 쓰기 (구현 전, Given/When/Then)
- [x] `tests/acceptance/us6-1-festival-switch.test.ts`: AC6.1.1(관리자가 시작하면 정원 상태가 festival), AC6.1.2(두 하객 연결과 큰 화면 연결이 gardenStateChanged를 받음, 자동 테스트는 받음까지 보고 10초는 손 점검), AC6.1.3(끈 뒤 꽃과 메시지가 그대로), AC6.1.4(하객과 로그인 없는 요청은 시작 API에서 거절).
- [x] `tests/acceptance/us6-2-guest-festival.test.ts`: AC6.2.1(festival이 되면 Festival 층이 환영 알림 다음 액자를 보임), AC6.2.2(숨긴 메시지와 승인 전 사진이 액자에 없음), AC6.2.3(동작 줄이기면 피는 장면·꽃잎 흩날림·넘김 움직임 없음), AC6.2.4(넣을 것이 없으면 빈 액자를 그리지 않음).
- [x] `tests/acceptance/us6-3-venue.test.ts`: AC6.3.2(로그인 없이 `/admin/venue`를 열면 로그인 화면으로 보냄), AC6.3.3(큰 화면 액자에서 숨긴 메시지가 바로 빠짐). AC6.3.1(가로 화면 모습)은 손 점검이다.
- [x] `tests/acceptance/us7-1-memory.test.ts`: AC7.1.1~AC7.1.3(조건이 되면 Memory 버튼이 열리고, 안 되면 이유와 함께 막히고, 하객·로그인 없는 요청은 거절). U3 API로 바꾸는 부분은 U3 규칙을 그대로 쓴다.
- [x] AC6.4.1~AC6.4.3(리허설 기록, 청첩장만으로 확인)은 손 점검이므로 점검표 항목(Step 24)으로 확인한다.
- 스토리: US6.1, US6.2, US6.3, US7.1, US6.4

### Step 15: 도메인 규칙 층과 단위 테스트 (순수 함수, 서버와 화면이 함께 씀)
- [x] `units/u6-festival/domain/festival-limits.ts`: 36개, 8초, 30초 하한, 4분 다시 읽기, 8초 남은 사진 건너뛰기, 2초 누르기, 5초 취소, 10초 다시 읽기, 30초 살아 있음 알림, 60초 연결 판단(BR1.3~BR1.5, BR3.7, BR4.2, BR4.3, BR4.7).
- [x] `domain/frame-round.ts`: 바퀴 만들기(기능 설계 W3 의사 코드). 안 보인 것부터, 메시지와 사진 번갈아, 사진이 떨어지면 다시 섞어 반복하되 바로 앞과 같은 사진 없음, 바퀴 끝 전에 주소가 끝나는 사진 빼기, 순환이 끝나면 새로 섞기. 섞기는 넘겨받은 난수 함수로 한다(BR1.3, BR1.4).
- [x] `domain/frame-timing.ts`: 다음 읽기 시각(30초 하한과 지난 목록 재사용), 멈춘 뒤 다시 보기 판단, 사진 차례 건너뛰기, 넣을 것이 없을 때 30초 뒤 다시 읽기(BR1.4, BR1.5, BR1.8).
- [x] `domain/readiness.ts`: 환경 판단 표(`FLY_APP_NAME`, `NODE_ENV`)와 준비 상태(production에서 FES-001~003 중 하나라도 미승인이거나 목록을 못 읽으면 막힘, preview·development는 열림)(BR5.1, BR5.2).
- [x] `domain/mode-tab-state.ts`: 모드 탭 버튼 상태(idle, pressing, countdown, requesting, failed)와 오류별 안내, Memory 버튼 조건(normal이고 festivalEndedAt이 있거나 결혼식 다음 날이 지남), 되돌리기 남은 시간(서버 undoableUntil 기준)(BR4.2~BR4.6).
- [x] `domain/venue-view.ts`: 큰 화면 상태(before, festival, thanks)를 모드와 festivalEndedAt으로 정함(BR3.4).
- [x] `domain/festival-scene.ts`: 하객 Festival 층의 차례(환영 알림 한 번 → 액자), 피는 장면 순서(봉오리→반개→만개, 약 2초, 동작 줄이기면 바로 만개, 나중에 들어온 하객은 바로 만개), 그림 자리가 비었을 때 대신할 것(BR2.1, BR2.2, BR2.5, BR2.6).
- [x] `tests/domain/*.test.ts`: 규칙 파일마다 5~8개. 36개 상한, 번갈아 넣기, 사진 반복과 같은 사진 연달아 없음, 다음 바퀴가 안 보인 것부터, 만료 임박 사진 제외, 30초 하한, 4분 다시 읽기, 환경 표 전부(preview, 다른 앱 이름, 앱 이름 없음과 NODE_ENV 세 경우), 준비 상태(FES 하나 빠짐, 목록 못 읽음), 모드 탭 전환표 전부, Memory 버튼 조건 경계(결혼식 다음 날 0시), 큰 화면 상태 표, 매화 단계 하나라도 비면 피는 장면 없이 만개만(만개도 비면 평소 모습).
- 스토리: US6.1, US6.2, US6.3, US7.1

### Step 16: 서버 서비스 층과 단위 테스트
- [x] `server/clock.ts`, `server/logger.ts`: U6 안에서 쓰는 시계와 로그 모양(U5와 같은 모양, 가져오지 않음).
- [x] `server/readiness-loader.ts`: 서버 시작 때 승인 에셋 목록을 읽어 준비 상태를 정한다. 못 읽으면 1초 간격 3번 다시 시도하고, 그래도 안 되면 catalogReadFailed로 두고 서버는 띄운다. `festival.readiness`(environment, missingAssets, catalogReadFailed)를 남긴다(project.md Mandated, 인프라 설계).
- [x] `server/frame-service.ts`: C2로 모드 확인 → festival이 아니면 빈 목록 → C8 숨기지 않은 메시지, C9 승인된 사진 → 필요한 값만 담은 FramePool. 큰 화면용은 festivalEndedAt을 더한다. C9 실패면 사진 없이 답하고 `festival.photos_unavailable`, C8 실패면 INTERNAL과 `festival.frame_failed`(BR1.1, BR1.2, BR1.7, BR7.3).
- [x] `server/venue-link.ts`: 마지막 살아 있음 알림 시각을 메모리에 두고 60초 안이면 연결됨. 바뀔 때만 `festival.venue_link`를 남긴다(BR3.7, monitoring-design.md).
- [x] `server/start-service.ts`: 준비 상태 확인 → C2 changeMode(adminId, festival). 결과를 `festival.start`(adminId, result)로 남긴다(BR5.3).
- [x] `tests/services/*.test.ts`: 서비스마다 5~8개. 목록 읽기 재시도 횟수와 간격(수동 시계), 끝내 실패해도 서버가 뜨고 production만 막힘, 액자 답 모양과 빈 목록, C9·C8 실패, 큰 화면 답의 festivalEndedAt, 연결 판단 60초 경계와 기록이 바뀔 때만 남음, 시작 거절 이유별 결과와 로그, 로그에 메시지 본문·닉네임·주소 없음.
- 스토리: US6.1, US6.2, US6.3

### Step 17: API 층과 접근 권한 테스트
- [x] `server/http/festival-routes.ts`: `GET /api/festival/frame`(C1 하객 확인 먼저). `server/http/festival-admin-routes.ts`: `GET /admin/api/venue/frame`, `POST /admin/api/venue/heartbeat`, `GET /admin/api/festival/status`, `POST /admin/api/festival/start`. 관리 API는 다른 일보다 먼저 C6 requireAdmin을 부르고, 쓰기는 출처 확인까지 한다(BR7.1, BR7.2). 응답은 `Result` 모양, `cache-control: no-store`.
- [x] `server/http/venue-page.ts`: `GET /admin/venue`는 requireAdmin을 통과하면 큰 화면 페이지(빌드된 `venue.html`)를 주고, 실패하면 관리자 로그인 화면으로 보낸다(BR3.1).
- [x] `server/http/origin.ts`, `server/http/reply.ts`: 허용된 출처 확인과 오류 코드→HTTP 상태(FESTIVAL_NOT_READY 409, MODE_TRANSITION_NOT_ALLOWED 409)(U5와 같은 규칙, U6 안에 따로 둔다).
- [x] `tests/access/festival-access.test.ts`: 시작 API, 큰 화면 API, 상태 API, `/admin/venue`, `/admin/ws/garden`을 하객 쿠키로·로그인 없이·끝난 세션으로·다른 출처에서 부르면 거절(AC6.1.4, AC6.3.2, AC7.1.2), 하객 접근 정보 없이 하객 액자 거절(BR7.1), production 환경에서 FES 미승인이면 FESTIVAL_NOT_READY, preview에서는 시작됨.
- [x] `tests/http/routes.test.ts`: 정상 응답 모양, 살아 있음 알림 뒤 상태 API가 connected, 잘못된 요청 본문은 INVALID_INPUT.
- 스토리: US6.1, US6.2, US6.3, US7.1

### Step 18: 서버 조립과 실시간 테스트
- [x] `units/u6-festival/server/u6-server-module.ts`: U6의 서버 조각 하나. C1·C2·C3·C6·C8·C9와 승인 에셋 목록 읽기, 환경 값을 받아 venue 확인 등록, 하객·관리 API와 큰 화면 페이지 등록, 닫기를 준다.
- [x] `apps/web/server/compose.ts`: U5 다음에 U6을 만들고 U1의 C1·C3 등록, U3의 C2·C6, U4의 C8, U5의 C9를 넘긴다. 규칙은 넣지 않는다. `apps/web/server/main.ts`: `FLY_APP_NAME`과 `NODE_ENV`를 읽어 넘기고 큰 화면 페이지 파일 위치를 넘긴다.
- [x] `tests/realtime/festival-broadcast.test.ts`: 하객 두 명과 큰 화면이 연결한 채 시작·끝내기·되돌리기를 하면 셋 모두 gardenStateChanged를 받음, 큰 화면은 정원 인원에 세지 않음, 두 하객은 그동안에도 서로의 움직임을 받음(BR2.1, BR3.2, AC6.1.2, team.md 실시간 테스트).
- [x] `tests/realtime/venue-catch-up.test.ts`: 큰 화면 연결이 끊긴 동안 Festival을 끝내도, 다시 붙거나 바퀴 끝 읽기에서 thanks로 맞춰짐(BR3.5, BR3.6, FR9.6). messageHidden이 오면 하객 액자와 큰 화면 액자에서 그 메시지가 빠짐(BR1.6, AC6.3.3).
- [x] `tests/access/readiness-composed.test.ts`: 승인 에셋 목록을 못 읽게 조립해도 서버가 뜨고 정원 입장과 움직임이 되며, production이면 시작만 막힘(project.md Mandated).
- 스토리: US6.1, US6.2, US6.3

### Step 19: 그림 자리표와 하객 Festival 화면 조각, 화면 테스트
- [x] `units/u6-festival/client/festival-art-slots.ts`: 그림 역할(매화 봉오리·반개·만개, 흩날리는 꽃잎, 길 위 꽃잎, 신부, 신랑, 환영 배경, 메시지 배경 세로·가로, 사진 액자)마다 에셋 ID와 프레임을 두는 자리표. 처음에는 모두 비어 있다. FES-001~003도 승인 전에는 넣지 않는다.
- [x] `client/festival-api.ts`(액자 읽기), `client/frame-store.ts`(바퀴, 8초 넘김, 멈춤·밀어 넘기기, 다음 읽기, messageHidden 빼기), `client/CelebrationFrame.tsx`(메시지 카드와 사진 카드, FES-002·003 자리가 비면 Paper 판), `client/WelcomeToast.tsx`("지금 두 사람의 매화가 피었어요" 한 번, FES-001 자리), `client/PetalsOverlay.tsx`(흩날리는 꽃잎, 동작 줄이기면 없음), `client/FestivalLayer.tsx`(정원 그림 층: attach에서 매화 단계를 GAR-008 칸 위에 `showLargeSprite`로, 길 위 꽃잎을 길 칸에 `showSprite`로, 신랑·신부를 G12 자리에 `showLargeSprite`로 그림. 자리가 비면 그리지 않음. overlay에서 Festival 칩, 환영 알림, 액자, 꽃잎. 끝나면 모두 지우고 평소 모습으로), `client/festival-realtime.ts`(messageHidden, 따라잡기 때 다시 읽기), `client/copy.ts`(문구는 기능 설계·frontend-components.md·목업 G12 그대로), `client/festival.css`(Paper, 동작 줄이기), `client/register-guest-pieces.ts`(C4에 층과 구독 등록). 누를 수 있는 요소에 `data-testid`를 둔다.
- [x] 신랑·신부 자리는 `.impeccable/surfaces/garden-avatar.md` O-5와 목업 G12를 따른다. 정해진 칸이 없으면 매화 나무 바로 앞 좌우 두 칸으로 하고 결정과 확인할 점에 적는다.
- [x] `apps/web/client/main.tsx`에 `registerU6GuestPieces(slots)` 한 줄을 더한다(조립만).
- [x] `tests/client/*.test.tsx`: Festival이 되면 칩과 환영 알림 한 번, 그다음 액자, 끝나면 모두 사라짐(AC6.2.1, AC6.1.3), 자리표가 비면 매화·꽃잎·신랑·신부를 그리지 않고 Paper 판으로 액자를 보임, 자리를 채운 테스트에서는 해당 그림을 그림, 동작 줄이기에서 피는 장면·꽃잎·넘김 움직임 없음(AC6.2.3), 넣을 것이 없으면 액자 없음(AC6.2.4), 멈춤·밀어 넘기기, 8초 넘김(가짜 시계), messageHidden으로 빠짐, 하객 확인 실패면 숨음.
- 스토리: US6.2

### Step 20: 관리 화면 모드 탭과 화면 테스트
- [x] `client/admin/HoldToConfirmButton.tsx`(2초 누르기 막대, 손 떼면 안내, 5초 카운트다운과 가장 큰 취소, 화면 떠나면 취소), `client/admin/ModeTab.tsx`(A6: 모드와 접속 수, 준비 상태와 빠진 그림 ID, 큰 화면 연결, Festival 시작·끝내기, 되돌리기 남은 시간, Memory Garden 전환과 경고, 큰 화면 열기, 10초 다시 읽기, 오류 한 줄), `client/admin/festival-admin-api.ts`(U6 API와 U3 API `/admin/api/garden/mode`, `/admin/api/garden/mode/undo`, `/admin/api/summary`), `client/admin/mode-tab.ts`(C5 탭 등록 값, id `mode`), `client/admin/mode-tab.css`.
- [x] `apps/web/admin/main.tsx`의 탭 목록에 모드 탭 하나를 더한다(조립만).
- [x] `tests/client/admin/*.test.tsx`: 2초 전에 손 떼면 시작 안 함, 5초 안 취소, 화면 떠남 취소, 5초 지나면 시작 API를 한 번 부름, 준비 상태 막힘이면 시작 비활성과 빠진 ID 표시, 끝내기는 준비 상태와 상관없이 됨(BR4.8), 되돌리기 남은 시간과 지난 뒤 안내, Memory 버튼 조건과 경고, 오류별 한 줄 안내 뒤 다시 읽기, 큰 화면 연결됨·끊김 표시, 세션이 끝나면 로그인 안내.
- 스토리: US6.1, US7.1

### Step 21: 큰 화면 페이지와 화면 테스트
- [x] `apps/web/venue.html`과 `apps/web/venue/main.tsx`: 큰 화면 입구. U1의 `mountVenueGarden`에 U4 꽃 층(큰 화면에서는 누름 없음)과 U6 FestivalLayer의 그림 부분, VenueOverlay와 그 실시간 구독을 넘긴다(조립만). `apps/web/vite.config.ts`의 입구 목록에 `venue.html`을 더한다.
- [x] `units/u6-festival/client/venue/VenueOverlay.tsx`(before "곧 두 사람의 매화가 핍니다", festival 축하 액자, thanks "와 주셔서 고맙습니다", 연결이 끊겨도 지금 화면 유지), `client/venue/venue-store.ts`(바퀴 끝마다 큰 화면 액자 읽기로 모드와 festivalEndedAt 맞추기, gardenStateChanged와 messageHidden 받기, 30초 살아 있음 알림), `client/venue/register-venue-pieces.ts`.
- [x] `tests/client/venue/*.test.tsx`: 처음 상태 세 가지, festival→normal에서 festivalEndedAt 있으면 thanks·없으면 before, thanks에서 다시 시작하면 festival, memory로 바뀌면 thanks, 알림을 놓쳐도 바퀴 끝 읽기로 맞춤, 연결이 끊겨도 마지막 화면 유지, 30초마다 살아 있음 알림, 로그인이 풀리면 로그인 화면 안내.
- 스토리: US6.3

### Step 22: 번들과 에셋 검사
- [x] `tests/build/bundles.test.ts`: 하객 화면 진입이 가져오는 파일 안에 모드 탭(`client/admin/`)과 큰 화면(`client/venue/`), U6 서버 코드가 없음. 관리 화면과 큰 화면 진입에도 서버 코드와 비밀값 이름이 없음(project.md Forbidden, 인프라 설계 cicd-pipeline 지킴 검사).
- [x] `tests/build/assets.test.ts`: U6 코드와 그림 자리표에 있는 에셋 ID가 모두 카탈로그에서 approved임(빈 자리는 통과), U6 코드 어디에도 자리표 밖에서 에셋 ID를 쓰지 않음(project.md Forbidden, team.md Code Style).
- 스토리: US6.2, US6.3, NFR2, NFR3

### Step 23: 큰 화면 페이지가 관리 경로에서만 열리는지 빌드 확인
- [x] `npm run build` 뒤 빌드 결과에 `venue.html`이 있고, 서버가 `/admin/venue` 밖의 공개 경로(`/venue.html` 등)로 그 파일을 주지 않는지 `tests/http/venue-static.test.ts`로 확인한다(BR3.1). 빌드가 필요한 테스트라 `unit-test-instructions.md`에 순서를 적는다.
- 스토리: US6.3

### Step 24: 점검표와 문서
- [x] `accessibility-checklist.md`의 공개 전 점검표에 Festival 항목을 덧붙인다: 4개 브라우저와 큰 화면으로 켜기·끄기·다시 켜기가 10초 안에 바뀜, 끈 뒤 꽃 그대로, 동작 줄이기, 빈 액자 없음, 큰 화면 가로, 큰 화면 끊김 뒤 다시 붙음, 운영 준비 상태 확인, Tigris 읽기 횟수 적기, 2027-02-15까지 리허설 기록, 2027-02-20까지 청첩장만으로 예식 정보 확인, 결혼식 주간 문제는 배포 없이 끄기(BR6.1~BR6.3, AC6.4.1~AC6.4.3, 인프라 설계 cicd-pipeline 7단계).
- [x] `units/u6-festival/README.md`: 폴더 구조, 그림 자리표 채우는 법(승인 뒤에만), 환경 판단, 준비 상태, 큰 화면 여는 법, 로그 사건 이름.
- 스토리: US6.4, US6.1~US6.3

### Step 25: 마무리 검사와 커밋
- [x] 바꾼 파일에 `npx prettier --write`를 돌린다.
- [x] `npm run lint`, `npm run typecheck`, `npm run test:u6`, `npm run test:u1`, `npm run test:u2`, `npm run test:u3`, `npm run test:u4`, `npm run test:u5`, `npm run build`를 돌려 모두 통과하는지 본다.
- [x] 바꾼 파일만 골라 `u6/festival`에 커밋한다(영어 메시지). 브랜치를 올리고 PR을 여는 일은 사람이 하라고 할 때 한다.
- 스토리: 전체

## 단계 — 4부: 설계와 어긋난 두 곳 고치기 (2026-12-17 두 사람 결정, U6 마무리 전)

3부에서 두 곳이 설계와 다르게 됐다. 길 위 꽃잎(GAR-010 `plum-petals-path.png`)은 C4 `showSprite`가 파일이 여러 개인 에셋에서 파일을 고르지 못해 그리지 못했다. 큰 화면에는 U4 꽃 층이 없다. U4 꽃 읽기가 하객 쿠키만 받기 때문이다. 둘 다 U6 폴더 밖을 고쳐야 하므로 작은 브랜치 하나로 먼저 고치고, 다른 한 사람이 확인해 squash 병합한 뒤 U6에 잇는다.

### Step 26: 후속 계약 브랜치에서 테스트 먼저 쓰기
- [x] `main`에서 `contract/u6-festival-followup` 브랜치를 만든다. AI-DLC 기록 문서는 커밋에 넣지 않는다.
- [x] C4 테스트: 정원 그림 등록에서 파일이 여러 개인 에셋의 파일 하나를 고를 수 있다(예: `showSprite`/`showLargeSprite`에 선택 값 `file`). 값을 주지 않으면 지금처럼 동작한다. 카탈로그 `files`에 없는 파일이면 그리지 않고 오류를 남긴다. 승인되지 않은 에셋은 지금처럼 거절한다.
- [x] U4 테스트: 관리자 쿠키(venue)로 큰 화면이 꽃 목록을 읽을 수 있다(예: `/admin/api/...` 아래 읽기 전용, C6 requireAdmin 먼저). 하객 쿠키나 로그인 없음은 거절한다. 숨긴 메시지 본문과 하객 id는 답에 없다(하객 화면과 같은 규칙). 큰 화면 꽃 층은 누름이 없다.
- 스토리: US6.2, US6.3

### Step 27: 후속 계약 구현과 PR 검사
- [x] 공유 계약(`shared/contracts/guest-app-slots.ts` 등)에 더하는 방향으로만 바꾼다. 기존 호출은 그대로 돈다. U1 정원 그림에 파일 고르기를 구현한다.
- [x] U4에 큰 화면 꽃 읽기와 큰 화면용 꽃 층 선택지를 더한다. 큰 화면에서 꽃이 바뀔 때 받는 실시간 알림이 이미 `/admin/ws/garden`으로 오는지 확인하고, 안 오면 그 경로에도 보낸다.
- [x] lint, typecheck, build, `test:u1`~`test:u6`이 모두 통과한다. 바꾼 파일만 커밋하고 멈춘다. 브랜치를 올리고 PR을 여는 일은 사람이 하라고 할 때 한다. PR을 쓰지 않은 다른 한 사람이 확인하고 squash 병합할 때까지 기다린다.
- 스토리: US6.2, US6.3

### Step 28: U6에 잇기
- [x] 병합된 `main`을 `u6/festival`에 일반 merge로 받는다(Unit 브랜치라 squash하지 않는다).
- [x] U6 `FestivalLayer`가 길 칸에 GAR-010 `plum-petals-path.png`를 그리고, 큰 화면 페이지(`apps/web/venue/main.tsx`)가 U4 꽃 층을 끼운다. 테스트를 더하고 README의 후속 작업 메모를 지운다.
- [x] lint, typecheck, build, `test:u1`~`test:u6`이 모두 통과한다. 바꾼 파일만 `u6/festival`에 커밋한다.
- 스토리: US6.2, US6.3

## 스토리와 단계

| 스토리 | 단계 |
|---|---|
| US6.1 Festival 켜고 끄기 | 13, 14, 15, 16, 17, 18, 20 |
| US6.2 하객 Festival 화면 | 2, 3, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 22 |
| US6.3 예식장 큰 화면 | 2, 3, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 21, 22, 23 |
| US7.1 Memory Garden으로 바꾸기 | 14, 15, 17, 20 |
| US6.4 결혼식 전 시험 | 11, 14, 24 |

## 결정과 확인할 점

- 매화 96x96과 신랑·신부 32x48은 C4에 `showLargeSprite`를 더해 그린다(기능 설계가 코드 생성에 맡긴 선택). 칸마다 나눠 그리면 그림 경계가 어긋나고 깊이 정렬이 칸마다 갈리기 때문이다. C4 변경이라 계약·U1 PR에서 다른 한 사람이 확인한다.
- 흩날리는 꽃잎은 정원 그림 위의 overlay(HTML)로 그리고, 길 위 꽃잎은 길 칸마다 `showSprite`로 그린다. 끄면 둘 다 지운다(목업 G12 "매화는 Festival 전 모습으로 돌아간다").
- FES-001~003은 화면(HTML) 안에 들어가므로 UI-001처럼 SVG로 만든다. 픽셀 그림(매화, 꽃잎, 아바타)은 PNG다.
- 새 에셋 ID(GAR-009, GAR-010, CHR-008, CHR-009)는 제안이다. 두 사람이 Step 10 검수 때 정한다.
- 큰 화면 페이지는 관리 화면과 다른 입구(`venue.html`)로 둔다. 관리 화면 번들에 Phaser 정원을 넣지 않고, 큰 화면은 관리자 쿠키가 가는 `/admin/venue`에서만 열기 위해서다.
- 그림 승인(Step 11)이 이 작업 중에 나지 않으면 U6은 그림 없이 병합된다. 운영에서는 FES-001~003 승인과 다음 배포 전까지 시작이 막힌다(BR5.1). 미리보기에서는 그림 없이 시험할 수 있다.
- CI 작업 흐름 파일(`.github/workflows/`)은 아직 없다. U6도 CI 파일을 만들지 않고 검사 명령은 Step 4, Step 25와 `unit-test-instructions.md`에 둔다.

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
