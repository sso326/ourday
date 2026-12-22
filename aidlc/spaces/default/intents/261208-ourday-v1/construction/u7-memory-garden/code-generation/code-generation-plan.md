# U7 Memory Garden 코드 생성 계획

## Summary

- Builds: Memory Garden 하객 화면(US7.1, US7.2: 안내 띠, 만개 매화와 길 꽃잎, 전체 보기·사진 보기·내 꽃 보기), 보관 기한 뒤 작별 화면과 하객 요청 막기, 관리 화면 "기록 보관" 탭과 백그라운드 모두 지우기(US7.3). 그 앞에 다른 한 사람이 확인하는 계약·U1·U3·U4·U5 PR, MEM-001·002 /impeccable 초안과 카탈로그 usage memory PR을 둔다
- Touches: 계약 PR은 `shared/contracts/guest-app-slots.ts`, `shared/contracts/guest-deletion.ts`, `units/u1-first-slice/client/garden/`·`shell/`, `units/u3-admin-core/server/retention/`·`u3-server-module.ts`, `units/u4-flowers-messages/domain/flower-button.ts`·`client/`, `units/u5-photos/client/`, `contract-summary.md`. 에셋 PR은 `assets/asset-catalog.json`, `assets/editorial/memory/`(새 그림), `docs/asset-review/batch-05/`. U7 작업은 `units/u7-memory-garden/`(새 폴더), `apps/web` 조립 몇 줄, `package.json`(`test:u7`), `accessibility-checklist.md`, U7 기능 설계 문서 맞춤
- Tests: 약 165개. 계약·다른 Unit PR에 약 35개(전체 보기, 버튼 이름 함수, 지우기 상태 읽기, U4·U5 memory 화면), U7에 약 130개(수용 기준·계약 테스트를 구현 전에 먼저, 층마다 단위 테스트, 실시간·접근 권한·실패 상황 테스트, 화면 테스트, 번들·에셋 검사)

## 기준

- 테스트 순서(Testing Contract, custom): 스토리의 Given/When/Then 수용 기준과 Unit 사이 공유 접점(계약)의 테스트는 구현 전에 먼저 쓴다. Unit 안쪽 코드는 한 층을 구현한 뒤 그 층의 단위 테스트를 써서 돌린다.
- 테스트 전략은 Standard다. 컴포넌트마다 5~8개, 주요 경계에는 통합 테스트를 둔다. 전체 커버리지 숫자 하한은 없다(team.md Testing Posture). 이미 있는 U1~U6 테스트는 계속 통과해야 한다.
- 언어와 도구는 U1~U6과 같다. TypeScript 엄격 모드, Fastify, zod, React, Vite, Phaser, Vitest, 테스트 데이터베이스는 PGlite다. 새 패키지는 더하지 않는다.
- U7은 저장하지 않는다(entities.md). 새 테이블, 열, 데이터 구조 변경 파일이 없다. U3 지우기 기록 저장소에 읽기 질의 하나(`findLatest`)를 더할 뿐 구조는 그대로다. 지우기가 도는 중인지는 서버 메모리에만 둔다(인프라 설계 [Q2] A).
- U7 코드는 다른 Unit 폴더의 코드를 가져다 쓰지 않는다(team.md Way of Working). 하객 확인과 하객 목록(C1), 정원 상태와 예식 정보(C2), 화면 자리(C4), 관리 탭(C5), 관리자 확인(C6), 지우기 실행과 새 상태 읽기(C7), 꽃 수(C8), 사진 수(C9)는 계약 모양으로만 받는다. 시계, 로그, 출처 확인, 길게 누르기 버튼은 U7 안에 같은 모양으로 따로 둔다. Unit끼리 잇는 일은 `apps/web` 조립 코드만 한다.
- 그림은 카탈로그에서 approved이고 usage에 memory가 있는 것만 쓴다(BR3.3, project.md Forbidden). U7 코드는 그림 역할마다 자리표(`memory-art-slots.ts`)를 둔다. MEM 자리는 두 사람이 승인하기 전까지 빈 자리이고, 빈 자리는 그리지 않고 글자만 보인다(BR3.2).
- 보관 기한 판단은 서버 시각만 쓴다(BR4.1). 기한 끝(closesAt)은 C2 WeddingInfo.retentionUntil의 한국 시간 다음 날 0시, 곧 2028-02-27T15:00:00Z다.
- 서버는 `127.0.0.1`에만 바인드한다(NFR6). 테스트 서버도 같다. 로그와 관리 응답에 닉네임, 메시지, 사진 주소, 하객 ID 목록, 관리자 쿠키를 넣지 않는다(BR5.2).
- 그림 초안은 /impeccable로 만든다(작업 요청). 그림 생성과 승인은 따로 한다. AI가 만든 그림도 자동으로 승인되지 않는다(project.md Asset Management Rules).

## 세 부분과 멈춤 지점

1. **계약·다른 Unit PR(Step 1~6)**: `main`에서 갈라진 작은 브랜치 `contract/u7-memory-garden`에서 한다. 공유 폴더와 U1·U3·U4·U5 폴더를 바꾸므로 PR을 쓰지 않은 다른 한 사람이 확인한 뒤 squash 병합한다(기능 설계 "공유 계약과 다른 폴더에 필요한 변경", 인프라 설계 cicd-pipeline 1~3).
2. **Memory 그림 PR(Step 7~10)**: `main`에서 갈라진 작은 브랜치 `assets/memory`에서 한다. 초안과 검수 페이지를 올린 Step 9에서 멈춘다. 카탈로그 usage memory 추가와 MEM 승인 등록(Step 10)은 두 사람이 승인했을 때만 한다.
3. **U7 Unit 작업(Step 10a, 11~20)**: 계약 PR이 `main`에 병합된 뒤(PR #25, 2026-12-17 병합) 소정 님의 후속 계약 브랜치 `contract/u7-flower-focus`를 먼저 넣고(Step 10a) `u7/memory-garden` 브랜치를 `main` 위로 맞춘다. 병합은 `aidlc unit publish` → 리드가 `main` 작업 폴더에서 `aidlc unit pin` → `aidlc unit land`로 일반 병합한다. 공통 파일(`apps/web`, 점검표)이 섞여 있으므로 다른 한 사람이 확인한 뒤 land한다(team.md).

Step 6에서 멈추고 계약 PR이 병합됐다는 말을 들은 뒤 Step 11부터 이어 간다. 그림 PR(2)은 계약 PR과 따로 진행할 수 있고 U7 작업(3)은 그림 승인을 기다리지 않는다. PR에서 계약 모양이 바뀌면 Step 11 이후를 맞춰 고친다. 이 계획을 고치는 일이므로 그때 알린다.

운영 `fly.toml`을 "아무도 없으면 멈춤"으로 바꾸는 PR(인프라 설계 cicd-pipeline 7)은 결혼식 주간 배포 멈춤(2027-02-20~02-27)이 끝난 뒤에 하는 일이라 이 계획에 넣지 않는다. code-summary에 남은 일로 적는다.

## 다른 한 사람에게 미리 알릴 것

- 계약 PR이 바꾸는 공유 파일:
  - `shared/contracts/guest-app-slots.ts`: GardenLayerHost에 선택 메서드 `showWholeGarden(on)`을 더한다. ActionDockButtonRegistration에 선택 값 `labelWhen(state)`를 더한다.
  - `shared/contracts/guest-deletion.ts`: C7에 지우기 상태 읽기(`GuestDeletionStatusReader.latestAllDeletion()`)를 더한다. 기능 설계 검토 R-02와 인프라 설계 검토의 같은 지적을 닫는다.
- 계약 PR이 바꾸는 다른 Unit 파일:
  - U1: `client/garden/view-variant.ts`·`garden-scene.ts`·`layer-host.ts`, `client/shell/GuestAppShell.tsx`
  - U3: `server/retention/deletion-record-repository.ts`, 새 `server/retention/deletion-status.ts`, `server/u3-server-module.ts`
  - U4: `domain/flower-button.ts`, `client/register-guest-pieces.ts`, `client/FlowerCard.tsx`
  - U5: `client/register-guest-pieces.ts`, `client/PhotoSheet.tsx`, `client/copy.ts`
  - 각 Unit의 테스트 몇 파일
- 그림 PR이 바꾸는 파일: `assets/asset-catalog.json`(usage memory, MEM draft), 새 그림 `assets/editorial/memory/`, `docs/asset-review/batch-05/`.
- U7 작업이 바꾸는 공유 파일: `apps/web/server/compose.ts`, `apps/web/client/main.tsx`, `apps/web/admin/main.tsx`, `package.json`(`test:u7`), `accessibility-checklist.md`(Memory 항목과 지우기 일정).
- 새 에셋 ID 제안(두 사람이 정한다): MEM-001 안내 띠 장식, MEM-002 작별 그림.

## 단계 — 1부: 계약·다른 Unit PR

### Step 1: 브랜치와 테스트 실행 확인
- [ ] `main`이 `origin/main`과 같은지 보고(`git fetch origin`, `git status`), `main`에서 `git switch -c contract/u7-memory-garden`로 브랜치를 만든다. 작업 폴더에 이미 있는 바뀐 파일(AI-DLC 기록 문서)은 건드리지 않고 커밋에도 넣지 않는다.
- [ ] `npm run test:u1`, `npm run test:u3`, `npm run test:u4`, `npm run test:u5`가 지금 통과하는지 확인해 바꾸기 전 기준으로 삼는다.
- 스토리: 전체(테스트 실행 기반)

### Step 2: 바뀌는 계약의 테스트 먼저 쓰기 (구현 전, 실패 상태로 둔다)
- [ ] `units/u1-first-slice/tests/garden/whole-garden-zoom.test.ts`: 휴대폰 세로(390x844)와 가로, 태블릿 크기에서 정원 1152x576 전체가 들어가는 배율(1보다 작은 소수 허용), 0이나 숫자가 아닌 크기는 1. 근거: BR2.2.
- [ ] `units/u1-first-slice/tests/contracts/c4-whole-garden.test.ts`: `showWholeGarden(true)`면 카메라가 아바타 따라가기를 멈추고 정원 가운데에 맞춤 배율로 선다. 그동안 아바타가 걸어도 따라가지 않는다. `false`면 배율 2와 따라가기로 돌아온다. 층이 떨어지면(detach) 따라가기로 돌아온다. 근거: BR2.2.
- [ ] `units/u1-first-slice/tests/contracts/c4-label-when.test.tsx`: 버튼 이름은 `updateActionDockButton`으로 준 이름 → `labelWhen(state)` → 등록 이름 순서로 고른다. 모드가 바뀌면 `labelWhen` 결과가 다시 그려진다. `labelWhen`이 던지면 등록 이름을 쓴다. 근거: BR2.2(U5 "사진 보기").
- [ ] `units/u3-admin-core/tests/retention/deletion-status.test.ts`: 기록이 없으면 null, 끝나지 않은 scope all 기록이 있으면 그것(끝난 기록보다 먼저), 끝난 기록이면 completedAt과 stepsSkipped, failedStep이 그대로, scope one 기록은 보지 않는다, 응답에 하객 ID가 없다. 근거: BR4.4, BR4.8, BR5.2.
- [ ] `units/u4-flowers-messages/tests/client/memory-mode.test.tsx`: memory에서 꽃이 있는 하객은 "내 꽃 보기"가 보이고 누르면 꽃 카드가 열린다. 꽃이 없으면 버튼이 없다. 꽃 목록이 오기 전에는 없다가 오면 나타난다. 꽃 카드에 고치기가 없다. 근거: BR2.2, BR2.3.
- [ ] `units/u5-photos/tests/client/memory-mode.test.tsx`: memory에서 버튼이 "사진 보기"로 보이고, 시트에 사진 모음만 있고 올리기 부분과 "지금은 사진을 받지 않습니다"가 없다. 평소 모드는 그대로 "사진"이다. 근거: BR2.2, BR2.3, [Q3] A.
- 스토리: US7.2, US7.3

### Step 3: C4 계약 변경과 U1 구현
- [ ] `shared/contracts/guest-app-slots.ts`: `GardenLayerHost.showWholeGarden?(on: boolean): void`(선택, showLargeSprite처럼)와 `ActionDockButtonRegistration.labelWhen?: (state: GardenState) => string`을 더한다. 변경 기록 주석을 단다.
- [ ] `units/u1-first-slice/client/garden/view-variant.ts`: `wholeGardenFitZoom(width, height)`(소수 배율, 정원 전체가 화면에 들어감)를 더한다. 큰 화면용 `fitWholeGardenZoom`(정수 배율)은 그대로 둔다.
- [ ] `units/u1-first-slice/client/garden/garden-scene.ts`·`layer-host.ts`: `showWholeGarden`을 구현한다. 켜면 따라가기를 멈추고 맞춤 배율로 정원 가운데를 보인다. 켜 둔 동안 `walkSelf`가 다시 따라가지 않는다. 끄면 배율 2와 따라가기로 돌아온다. 화면 크기가 바뀌면 배율을 다시 계산한다. 큰 화면 방식에서는 아무것도 하지 않는다.
- [ ] `units/u1-first-slice/client/shell/GuestAppShell.tsx`: 버튼 이름을 위 순서로 고른다.
- [ ] Step 2의 U1 테스트를 통과시킨다.
- 스토리: US7.2

### Step 4: C7 계약 변경과 U3 구현
- [ ] `shared/contracts/guest-deletion.ts`: `GuestDeletionRunView { deletionId, startedAt, completedAt | null, stepsDone, stepsSkipped, failedStep | null, overSevenDays }`와 `GuestDeletionStatusReader { latestAllDeletion(): Promise<Result<GuestDeletionRunView | null>> }`를 더한다. "C6 requireAdmin을 통과한 요청 안에서만 부른다"를 주석으로 적는다. 하객 ID와 관리자 ID는 싣지 않는다.
- [ ] `units/u3-admin-core/server/retention/deletion-record-repository.ts`: `findLatest(scope)`를 더한다. 끝나지 않은 기록이 먼저, 없으면 가장 늦게 시작한 기록이다. 구조 변경은 없다.
- [ ] `units/u3-admin-core/server/retention/deletion-status.ts`(새 파일): `createDeletionStatusReader(db)`가 위 모양을 돌려준다. 실패는 INTERNAL(retryable)로 감싼다.
- [ ] `units/u3-admin-core/server/u3-server-module.ts`: `deletionStatus: GuestDeletionStatusReader`를 내준다.
- [ ] Step 2의 U3 테스트를 통과시킨다.
- 스토리: US7.3

### Step 5: U4·U5 memory 보기 전용
- [ ] `units/u4-flowers-messages/domain/flower-button.ts`: memory에서 꽃이 있으면 `mine`("내 꽃 보기", 누를 수 있음), 없으면 `none`. 기존 도메인 테스트를 같이 고친다.
- [ ] `units/u4-flowers-messages/client/register-guest-pieces.ts`: `visibleWhen`을 "memory가 아니거나 내 꽃이 있음"으로 바꾼다. 꽃 목록이 오면 버튼 갱신이 다시 그리기를 일으키므로 그때 나타난다.
- [ ] `units/u4-flowers-messages/client/FlowerCard.tsx`: memory에서 고치기를 그리지 않는다.
- [ ] `units/u5-photos/client/register-guest-pieces.ts`: `visibleWhen`을 모든 모드로, `labelWhen`을 memory면 "사진 보기"로 한다. `client/copy.ts`에 문구를 더한다.
- [ ] `units/u5-photos/client/PhotoSheet.tsx`: memory에서 올리기 부분과 닫힘 안내를 그리지 않고 사진 모음만 보인다.
- [ ] Step 2의 U4·U5 테스트와 기존 테스트를 통과시킨다.
- 스토리: US7.2

### Step 6: 문서, 검사, 커밋과 멈춤 (계약 PR 확인 기다리기)
- [ ] `contract-summary.md`: C4 users에 U7 정원 층·전체 보기 버튼과 두 새 값을, C5 users에 U7 "기록 보관" 탭을, C7에 상태 읽기를 적는다. C7 열린 질문(자동인지 관리자인지)을 "관리자 실행(U7 [Q4] B)"으로 닫는다.
- [ ] 바꾼 파일에 `npx prettier --write`를 돌린다.
- [ ] `npm run lint`, `npm run typecheck`, `npm run test:u1`부터 `npm run test:u6`까지, `npm run build`를 돌려 모두 통과하는지 본다. CI 작업 흐름 파일이 아직 없어 손으로 돌린다(인프라 설계 cicd-pipeline.md Assumptions).
- [ ] Step 1~6에서 바꾼 파일만 골라 `contract/u7-memory-garden`에 커밋한다. 메시지는 `feat: add whole-garden view, dock label by mode and the deletion status read (U7 contract)`처럼 영어로 쓴다.
- [ ] 브랜치를 올리고 PR을 여는 일은 사람이 하라고 할 때 한다. 다른 한 사람이 확인하고 squash 병합할 때까지 멈춘다.
- 스토리: 전체

## 단계 — 2부: Memory 그림 PR

### Step 7: 브랜치와 기준 확인
- [ ] `main`에서 `git switch -c assets/memory`로 브랜치를 만든다(계약 PR과 따로 간다).
- [ ] `git diff --quiet assets/`가 0으로 끝나는지 본다. 승인된 그림 파일은 이 PR에서 한 바이트도 바꾸지 않는다.
- 스토리: US7.1, US7.3(그림)

### Step 8: /impeccable로 MEM-001·002 초안 만들기
- [ ] `/impeccable`로 초안을 만든다. 기준은 `DESIGN.md` 팔레트(Paper, Forest), 승인된 GAR 그림의 결, 기능 설계 BR3.2다.
  - MEM-001 안내 띠 장식: 안내 띠 "함께 가꾼 정원이 남아 있어요" 양옆에 놓는 작은 매화 가지 장식. 휴대폰 폭 360px에서도 글자를 가리지 않는다. → `assets/editorial/memory/mem-001-banner-ornament.svg`
  - MEM-002 작별 그림: 작별 화면 위의 그림. 정원 문(아치)이 닫히고 꽃잎이 남은 장면 같은 조용한 그림. 하객 이름이나 글자는 넣지 않는다. → `assets/editorial/memory/mem-002-farewell.svg`
- [ ] 초안 크기, 화풍, 고른 이유를 `docs/asset-review/batch-05/README.md`에 적는다. 상태는 "검수 대기"다.
- 스토리: US7.1, US7.3

### Step 9: 검수 페이지, 카탈로그 draft와 멈춤 (두 사람 승인 기다리기)
- [ ] `docs/asset-review/batch-05/index.html`: 그림을 페이지 안에 넣어 저장소에서 바로 열린다. 휴대폰 세로 안내 띠(장식 있음·없음), 작별 화면(그림 있음·없음), Memory Garden 정원 모습(만개 매화, 길 꽃잎)을 보인다. 같은 파일을 휴대폰 확인용으로 내려받기 폴더에도 복사한다.
- [ ] `assets/asset-catalog.json`: MEM-001·002를 `status: draft`로 올린다. source는 AI-generated(/impeccable), creator, license, 크기, usage `["memory"]`를 Batch 04 항목과 같은 양식으로 적는다.
- [ ] 카탈로그 usage에 memory를 더할 기존 그림 목록(GAR-001~010, CHR-001~007, INT-001·002, UI-001)을 README 표로 적는다. 카탈로그에는 아직 더하지 않는다.
- [ ] 바꾼 파일만 골라 커밋한다(`feat: add the Memory Garden drafts for review`). 브랜치를 올리고 PR을 여는 일은 사람이 하라고 할 때 한다. 두 사람이 검수 페이지로 확인할 때까지 멈춘다.
- 스토리: US7.1, US7.3

### Step 10: 승인된 것만 카탈로그에 반영 (두 사람이 승인했을 때만)
- [ ] 두 사람이 승인한 기존 그림의 usage에 `memory`를 더한다(BR3.3). 승인하지 않은 것은 그대로 둔다.
- [ ] 두 사람이 승인한 MEM 그림만 `status: approved`와 승인 날짜로 바꾼다. README 상태를 "승인"으로 바꾼다.
- [ ] U7 그림 자리표(`units/u7-memory-garden/client/memory-art-slots.ts`)의 MEM 자리를 채운다. U7이 아직 `main`에 없으면 U7 작업 안에서, 이미 들어갔으면 작은 브랜치로 한다.
- [ ] 승인이 이 작업이 끝날 때까지 나지 않으면 이 Step은 하지 않은 것으로 code-summary에 적는다. 그동안 U7은 usage memory가 없는 그림을 그리지 않는다(만개 매화와 길 꽃잎도 빠지고 평소 정원과 글자 안내 띠만 보인다).
- 스토리: US7.1, US7.2, US7.3

## 단계 — 3부: U7 Unit 작업

### Step 10a: 후속 계약 `contract/u7-flower-focus` 먼저 넣기 (2026-12-22 진용 요청)
- 이 브랜치(커밋 29c36e2, 소정 님 작성)는 전체 보기 중에도 C4 `focusTile`이 배율 2로 그 칸에 가게 한다. 아바타가 다음 걸음을 걸으면 전체 보기로 돌아온다(두 사람 결정 2026-12-17, U7 BR2.2). 타입 변경은 없고, U1 `CameraDriver.moveTo`에 배율 인자를 더한다. 바꾸는 파일은 `shared/contracts/guest-app-slots.ts`, `units/u1-first-slice/client/garden/garden-scene.ts`·`view-variant.ts`, `units/u1-first-slice/tests/contracts/c4-whole-garden.test.ts`, `contract-summary.md`다.
- [x] `git fetch origin` 뒤 `main`에서 갈라진 `contract/u7-flower-focus`가 `main` 위에서 `npm run typecheck`, `npm run lint`, `npm run test:u1`부터 `npm run test:u6`까지 통과하는지 본다. 공유 폴더 변경이므로 작성자가 아닌 진용이 확인한 것으로 한다(team.md Way of Working).
- [ ] 이 브랜치를 올려 PR을 열고 `main`에 squash 병합하는 일은 사람이 하라고 할 때 한다(이번 작업 범위는 로컬 커밋까지).
- [x] 그 전까지는 U7 작업 브랜치 `u7/memory-garden`을 `main`에서 만들고 `git merge --no-ff origin/contract/u7-flower-focus`로 그 커밋을 받아 그 위에서 작업한다. 나중에 `main`에 squash 병합되면 U7 브랜치를 `main`과 다시 병합해 맞춘다(내용이 같아 충돌은 없다).
- [x] U7 코드는 바뀐 동작을 따른다: 전체 보기를 켠 채 U4 "내 꽃 보기"를 누르면 그 꽃으로 가고, 걸으면 전체 보기로 돌아온다. U7 화면 테스트(Step 15)의 전체 보기 버튼 테스트에 이 경우를 하나 더한다.
- 스토리: US7.2

### Step 11: 브랜치와 테스트 실행 준비
- [x] `main`을 받고(`git fetch origin`, `git switch main`, `git pull --ff-only`), Step 10a대로 `u7/memory-garden` 브랜치를 만들어 flower-focus 커밋을 받는다. AI-DLC 기록 문서는 커밋에 넣지 않는다.
- [x] `package.json`에 `"test:u7": "vitest run units/u7-memory-garden"`를 더한다. `vitest.config.ts`는 이미 `units/*/tests/**`를 node와 jsdom으로 나눠 돌리므로 바꾸지 않는다.
- [x] `npx vitest run units/u7-memory-garden --passWithNoTests`가 도는지 본다.
- 스토리: 전체(테스트 실행 기반)

### Step 12: 수용 기준과 공유 접점 테스트 먼저 쓰기 (구현 전, 실패 상태로 둔다)
서버 테스트는 `apps/web/server/compose.ts`로 U1~U7을 조립하고 수동 시계를 넘긴다.
- [x] `units/u7-memory-garden/tests/acceptance/us7-1-memory-switch.test.ts`: AC7.1.1 memory로 바꾸면 하객 연결 둘이 gardenStateChanged memory를 받는다. AC7.1.2 하객 접근 정보로 모드 바꾸기와 U7 관리 API가 NOT_ADMIN이고 모드가 그대로다. AC7.1.3 바꾸기 전후 꽃 수, 숨기지 않은 메시지 수, 승인 사진 수가 같다.
- [x] `units/u7-memory-garden/tests/acceptance/us7-2-memory-view.test.ts`: AC7.2.1 memory에서 꽃 목록과 사진 모음이 열리고 숨긴 메시지 본문과 승인 전 사진이 없다. AC7.2.2 꽃 심기, 메시지 쓰기·고치기, 사진 올리기가 MODE_CLOSED다. AC7.2.3 예식 정보가 memory 정원 상태에 그대로 있다. 새 하객이 memory에서 등록하고 정원에 붙는다(BR2.5).
- [x] `units/u7-memory-garden/tests/acceptance/us7-3-retention.test.ts`: AC7.3.3 기한 1ms 전 모두 지우기가 RETENTION_NOT_REACHED이고 C7이 불리지 않으며 아무 행도 줄지 않는다. AC7.3.1 기한 뒤 `/garden`이 작별 HTML(Cache-Control no-store, 닉네임·메시지 없음, 날짜·장소·청첩장 링크 있음)이고, `/api/guests`·`/api/recovery`·`/api/flowers`·`/api/photos`·`/ws/garden`이 410 RETENTION_ENDED, `/admin`·`/assets/*`·`/healthz`는 그대로다. AC7.3.2 기한 뒤 모두 지우기가 202로 시작하고 상태를 읽어 done이 되면 Guest, GuestCredential, RecoveryLockout, RegistrationThrottle, Flower, FlowerMessage, Photo가 0행이고 사진 저장소 `photos/`가 비었다. memory로 바꾸지 않았어도 같다(BR4.9).
- [x] `units/u7-memory-garden/tests/contracts/c7-status.test.ts`: C7 scope all을 관리자 ID와 requestedOn 2028-02-28로 부르고, 상태 읽기가 stepsDone·stepsSkipped·failedStep·completedAt을 준다. 사진 단계가 등록되지 않으면 stepsSkipped에 `photos.photos`가 있다.
- [x] `units/u7-memory-garden/tests/contracts/c1-c8-c9-counts.test.ts`: 확인 창 수가 C1 listGuests 수, C8 countFlowers.planted, C9 countPhotosByGuest 합(대기·거절 포함)과 같다. 관리자 확인 전에는 셋 다 불리지 않는다.
- [x] `units/u7-memory-garden/tests/client/acceptance/us7-1-memory-screen.test.tsx`·`us7-2-memory-dock.test.tsx`: memory 상태를 넘기면 안내 띠가 보이고 쓰기 버튼이 없다. 전체 보기, 사진 보기가 보이고 내 꽃 보기는 꽃이 있을 때만 보인다.
- 스토리: US7.1, US7.2, US7.3

### Step 13: 도메인 층과 그 테스트
- [x] `units/u7-memory-garden/domain/retention-window.ts`: retentionUntil에서 closesAt, requestedOn(2028-02-28), dueOn(2028-03-06)을 계산하고, 시각이 기한을 지났는지(같으면 지남), 한국 날짜 오늘이 dueOn을 넘었는지 판단한다. 잘못된 날짜는 INVALID_INPUT.
- [x] `units/u7-memory-garden/domain/bulk-deletion-status.ts`: closesAt, 서버 시각, 메모리 작업 표시, C7 상태 읽기 값으로 phase(before/open/running/failed/done)와 overdue를 만든다. 끝나지 않은 기록이 있는데 작업이 돌고 있지 않으면 failed다(failedStep이 없으면 "멈춤"). done인데 stepsSkipped가 있으면 경고 표시를 단다.
- [x] `units/u7-memory-garden/domain/retention-paths.ts`: 기한 뒤 요청 분류. `/garden` → farewell, `/admin`과 `/admin/*`, `/assets/*`, `/healthz` → pass, 그 밖 → gone(410). 경로 앞뒤 슬래시와 질의 문자열을 정리한 뒤 판단한다.
- [x] `units/u7-memory-garden/domain/memory-view.ts`: mode와 그림 자리표로 안내 띠, 만개 매화, 길 꽃잎을 그릴지 정한다. memory가 아니면 아무것도 그리지 않는다.
- [x] 위 네 파일의 단위 테스트를 `units/u7-memory-garden/tests/domain/`에 쓰고 돌린다(경계 1ms 전·같은 시각·뒤, dueOn 넘김, phase 다섯 가지와 overdue, 경로 표).
- 스토리: US7.1, US7.3

### Step 14: 서버 층과 그 테스트
- [x] `units/u7-memory-garden/server/retention-window-loader.ts`: 시작 때 C2 정원 상태에서 WeddingInfo를 읽어 closesAt과 작별 화면 값을 정한다. 1초 간격 3번까지 다시 시도한다. 그래도 못 읽으면 서버는 띄우고 `retention.window_unavailable`을 남기며, 그 뒤 요청에서 30초에 한 번까지 다시 읽는다. 그동안 기한 뒤 거르기는 열어 둔다(U1 접근 정보 만료가 같은 시각에 두 번째로 막는다, project.md Mandated).
- [x] `units/u7-memory-garden/server/delete-all-job.ts`: 서버 안 작업 하나. 이미 돌고 있으면 새로 시작하지 않는다. C7 `runGuestDeletion({ adminId, scope: 'all', guestId: null, requestedOn })`을 기다리지 않고 부르고, 끝나면 작업 표시를 지운다. `retention.delete_all.start`, `.done`, `.failed`를 남긴다. 단계별 기록은 U3의 `deletion.step_done`이 이미 남긴다(인프라 설계 monitoring-design의 `.step`은 이것으로 대신한다).
- [x] `units/u7-memory-garden/server/http/retention-admin-routes.ts`: `GET /admin/api/retention`(상태와 수), `POST /admin/api/retention/delete-all`(202와 상태). 둘 다 C6 requireAdmin을 먼저 부르고, POST는 출처를 확인한 뒤 기한을 본다. 기한 전이면 409 RETENTION_NOT_REACHED와 `retention.delete_all.refused`.
- [x] `units/u7-memory-garden/server/http/retention-guard.ts`: `onRequest` 훅. 기한 뒤에는 `/garden`에 작별 HTML, 거를 경로에 410 RETENTION_ENDED와 Cache-Control no-store를 준다. `retention.ended_request`는 경로 앞부분만 센다.
- [x] `units/u7-memory-garden/server/http/farewell-page.ts`: 자바스크립트 없는 HTML. 문구, 결혼식 날짜, 장소, 청첩장 링크, 승인된 MEM-002가 있으면 그 그림. 값은 모두 HTML 이스케이프한다.
- [x] `units/u7-memory-garden/server/u7-server-module.ts`: 위를 묶는다. `registerGuard(app)`는 다른 Unit 경로보다 먼저 붙는다.
- [x] 단위·통합 테스트를 `units/u7-memory-garden/tests/services/`·`tests/http/`·`tests/access/`에 쓰고 돌린다. 실패 상황: 사진 단계 실패 뒤 다시 실행하면 남은 단계부터 done, 서버를 내렸다 올리면 failed("멈춤")로 보이고 다시 실행이 이어 감, 두 POST가 동시에 와도 단계가 한 번씩, 사진 저장소가 꺼지면 done과 경고, 정원 상태 읽기 실패 때 서버가 뜸. 실시간: 지우기 첫 단계 뒤 하객 연결이 닫힌다. 로그에 닉네임·메시지·사진 주소·쿠키가 없다.
- 스토리: US7.3

### Step 15: 하객 화면 층과 그 테스트
- [x] `units/u7-memory-garden/client/memory-art-slots.ts`: 만개 매화(GAR-009 frame 2, 96x96, 매화 칸), 길 꽃잎(GAR-010 `plum-petals-path.png`, 32px 4칸, 길 칸마다), MEM-001 안내 띠 장식(빈 자리), MEM-002 작별 그림(빈 자리, 서버가 씀). 길 칸 목록과 칸마다 고정 프레임은 U6과 같은 계산을 U7 안에 따로 둔다.
- [x] `units/u7-memory-garden/client/memory-layer.ts`: C4 정원 층. overlay가 받은 mode가 memory면 만개 매화와 길 꽃잎을 그리고, 아니면 지운다. 탭은 쓰지 않는다(`handled: false, walk: true`).
- [x] `units/u7-memory-garden/client/MemoryBanner.tsx`: 안내 띠 "함께 가꾼 정원이 남아 있어요". 장식은 승인된 그림이 있을 때만. 화면 낭독기가 한 번 읽는다(`role="status"`).
- [x] `units/u7-memory-garden/client/retention-reload.ts`: `/healthz` 응답의 Date 머리글로 서버 시각 차이를 한 번 재고, closesAt이 되면 페이지를 한 번 다시 읽는다. 화면이 다시 보일 때 다시 판단한다. 다시 읽은 뒤에도 정원이면 그 페이지에서는 다시 읽지 않는다.
- [x] `units/u7-memory-garden/client/whole-view-button.ts`: 아래쪽 버튼 `whole-view`(order 30, memory에서만). 누르면 `showWholeGarden(true)`와 이름 "내 자리로", 다시 누르면 되돌린다. 메서드가 없는 주인이면 아무것도 하지 않는다.
- [x] `units/u7-memory-garden/client/register-guest-pieces.ts`: 정원 층 `memory`와 버튼을 등록한다. 중복 ID면 첫 거절에서 멈춘다.
- [x] 화면 테스트를 `units/u7-memory-garden/tests/client/`에 쓰고 돌린다. 가짜 C4 자리와 가짜 정원 그림 층 주인(`showSprite`, `showLargeSprite`, `showWholeGarden` 기록)을 쓴다. 승인 안 된 그림을 그리지 않음, 평소 모드로 돌아온 화면(테스트용)에서 지움, 다시 읽기를 한 번만 함, 동작 줄이기와 상관없이 정적 그림.
- 스토리: US7.1, US7.2, US7.3

### Step 16: 관리 화면 층과 그 테스트
- [x] `units/u7-memory-garden/client/admin/retention-admin-api.ts`, `RetentionTab.tsx`, `DeleteAllConfirm.tsx`, `HoldToConfirmButton.tsx`, `retention-tab.css`, `retention-tab.ts`(C5 탭 `retention`, order 70, "기록 보관").
- [x] 탭은 phase마다 문구를 보인다. before는 "2028-02-28부터 지울 수 있어요"와 막힌 버튼, open은 "2028-03-06까지 지워야 해요"와 남은 날, overdue는 아이콘과 글자로 경고(색만으로 알리지 않음), running은 진행 중과 3초마다 다시 읽기, failed는 멈춘 단계와 "다시 실행", done은 지운 날과 건너뛴 단계 경고.
- [x] 확인 창은 "하객 n명, 꽃 n송이, 사진 n장을 모두 지워요. 되돌릴 수 없어요"를 보이고 2초 누르기로만 실행한다. 수를 못 읽으면 "수를 확인하지 못했어요"를 보이고 그래도 실행할 수 있다. 손을 떼면 취소된다.
- [x] 화면 테스트를 `units/u7-memory-garden/tests/client/admin/`에 쓰고 돌린다(phase별 화면, 2초 누르기와 손 떼기, 세션 끝남, 다시 읽기 멈춤).
- 스토리: US7.3

### Step 17: apps/web 조립
- [x] `apps/web/server/compose.ts`: U6 뒤에 U7을 만든다. C1(U1 identity), C2 읽기(U3), C6(U3), C7 실행과 상태 읽기(U3), C8 꽃 수(U4), C9 사진 수(U5, 꺼져 있으면 0으로 답하는 읽기), 승인 에셋 목록을 넘긴다. `registerRoutes`에서 U7 거르기를 U1보다 먼저 붙이고 U7 경로는 마지막에 붙인다. `retention` 옵션을 빼면 U7을 조립하지 않는다(U1~U6 테스트 서버).
- [x] `apps/web/server/main.ts`: `retention: {}`를 넘긴다.
- [x] `apps/web/client/main.tsx`: `registerU7GuestPieces(slots)`. `apps/web/admin/main.tsx`: `RETENTION_TAB`.
- [x] 조립 테스트를 `units/u7-memory-garden/tests/http/compose.test.ts`에 쓰고 돌린다(U7 없이도 U1~U6이 그대로, U7을 넣으면 경로가 붙음).
- 스토리: US7.1, US7.2, US7.3

### Step 18: 번들·에셋 검사
- [x] `units/u7-memory-garden/tests/build/assets.test.ts`: 자리표의 모든 ID가 카탈로그에 approved이고 usage에 memory가 있다(빈 자리는 통과). Step 10 전이면 자리표에서 usage memory가 없는 ID를 빼 둔다.
- [x] `units/u7-memory-garden/tests/build/bundles.test.ts`: 관리 탭 코드와 `/admin/api/retention` 문자열이 하객 번들에 없다. 서버 비밀값 이름이 브라우저 번들에 없다.
- 스토리: US7.1, US7.3

### Step 19: 점검표와 문서
- [x] `accessibility-checklist.md`: R4 공개 전 4개 브라우저에서 memory 화면, 전체 보기, 사진 보기, 내 꽃 보기, 쓰기 버튼 없음을 본다. 2028-02-28~03-06 지우기 절차(인프라 설계 cicd-pipeline "모두 지우기 날 절차")와 캘린더 등록 확인, Neon 복원 이력 기간과 Tigris 버전 보관 확인, 연 1회 계정·결제 확인을 적는다(BR5.3, 인프라 설계 검토 지적).
- [x] U7 기능 설계 문서를 이번 결정에 맞춘다(project.md Corrections): `rules.md` BR4.2·BR4.4(202와 상태 읽기, 서버 안 작업, 멈춤 판단), `entities.md` BulkDeletionStatus(running은 서버 메모리, 진행은 C7 상태 읽기, 서버 시각 차이는 `/healthz` Date 머리글), `functional-spec.md` U7 API 표(POST 202).
- [x] `units/u7-memory-garden/README.md`: 하는 일, 계약, 경로, 그림 자리표, 테스트 명령.
- 스토리: 전체

### Step 20: 전체 검사
- [x] 바꾼 파일에 `npx prettier --write`를 돌린다.
- [ ] `npm run lint`, `npm run typecheck`, `npm run test:u1`부터 `npm run test:u7`까지, `npm run build`, 빌드 뒤 `npx vitest run units/u7-memory-garden/tests/build`를 돌려 모두 통과하는지 본다.
- 스토리: 전체

## Story 연결

| 스토리 | Step |
|---|---|
| US7.1 Memory Garden으로 바꾸기 | 2, 7~10, 12, 13, 15, 17~19 |
| US7.2 Memory Garden 보기 | 2~3, 5, 10a, 12, 15, 17, 19 |
| US7.3 보관 기한 뒤 지우기 | 2, 4, 12~14, 16~19 |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/functional-spec.md`, `rules.md`, `entities.md`, `frontend-components.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/reviews/review-01.md`: R-01~R-06
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/infrastructure-design/infrastructure-specification.md`, `monitoring-design.md`, `cicd-pipeline.md`, `infrastructure-design-questions.md` [Q1], [Q2]
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C1~C9
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`
- 이미 병합된 코드: `shared/contracts/guest-app-slots.ts`, `shared/contracts/guest-deletion.ts`, `units/u3-admin-core/server/retention/`, `units/u1-first-slice/client/garden/view-variant.ts`, `units/u4-flowers-messages/client/register-guest-pieces.ts`, `units/u5-photos/client/register-guest-pieces.ts`, `units/u6-festival/client/festival-art-slots.ts`, `apps/web/server/compose.ts`, `apps/web/server/main.ts`

## Assumptions

- [assumption] 지우기 상태 읽기는 C7에 더하는 필드로 한다(기능 설계 검토 R-02). entities.md가 적은 "U3 관리 API 응답으로 읽기"는 Unit 사이에 HTTP 호출을 만들게 되어 계약 함수로 바꿨다. Step 19에서 문서를 맞춘다.
- [assumption] U5 버튼 이름을 모드에 따라 바꾸려고 C4에 `labelWhen`을 더한다. C4 자리에는 정원 상태를 읽는 다른 길이 없다.
- [assumption] 휴대폰 화면에서 정원 전체(1152x576)는 1보다 작은 배율로만 들어간다. 픽셀 그림이 조금 흐려 보이는 것은 전체 보기에서만 받아들인다.
- [assumption] 열린 화면의 서버 시각 차이는 `/healthz`의 Date 머리글로 잰다. 새 하객 API는 만들지 않는다.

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
