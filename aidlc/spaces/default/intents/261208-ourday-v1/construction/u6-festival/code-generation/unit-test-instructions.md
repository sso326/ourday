# U6 Festival 단위 테스트 안내

## 테스트 도구와 설정

- 도구는 U1~U5와 같은 Vitest다. 설정 파일은 저장소 루트의 `vitest.config.ts` 하나이고 U6 때문에 바꾸지 않는다.
  - `node` 프로젝트: `shared/contracts/**/*.test.ts`, `units/*/tests/**/*.test.ts`(화면 테스트 제외)
  - `client` 프로젝트(jsdom): `units/*/tests/client/**/*.test.{ts,tsx}`
- 데이터베이스는 메모리 안에서 도는 PGlite다. 테스트마다 새 데이터베이스를 만들고 모든 Unit의 데이터 구조 변경(U1~U5)을 적용한다. U6은 데이터 구조 변경이 없다. 바깥 Postgres, Neon, 네트워크는 필요 없다.
- 사진은 U5의 메모리 저장소로 만든다(승인·대기·거절 사진, 서명 실패 흉내). Tigris 비밀값과 네트워크는 필요 없다.
- 테스트 서버는 `apps/web/server/compose.ts`로 U1~U6을 조립하고 `127.0.0.1`에만 바인드한다(NFR6).
- 환경 판단은 테스트 안에서 `FLY_APP_NAME`과 `NODE_ENV` 값을 넘겨 바꾼다. 테스트 명령은 Fly 앱 이름 없이 돌아 development로 판단된다.
- 승인 에셋 목록은 테스트 도우미가 넘긴다(FES-001~003 있음, 하나 빠짐, 읽기 실패).
- 화면 테스트는 `@testing-library/react`와 `@testing-library/user-event`를 쓴다. Phaser 정원은 띄우지 않고 가짜 정원 그림 층 주인(`showSprite`, `showLargeSprite` 기록)으로 확인한다.
- 준비물은 `npm ci` 한 번이다. U6은 새 패키지를 더하지 않는다.

## 1부: 계약·U1 PR 테스트 돌리기 (Step 1~5)

모든 명령은 저장소 루트에서 적힌 그대로 돌린다.

overlay 값과 큰 그림 그리기 테스트:

```bash
npx vitest run units/u1-first-slice/tests/contracts/c4-overlay-state.test.ts units/u1-first-slice/tests/contracts/c4-large-sprite.test.ts
```

큰 화면 방식과 경로별 역할 테스트:

```bash
npx vitest run units/u1-first-slice/tests/garden/venue-mode.test.ts units/u1-first-slice/tests/presence/venue-path.test.ts
```

U1 테스트 전체(공유 계약 포함, 계약 PR이 U1 폴더를 바꾸므로 반드시 돌린다):

```bash
npm run test:u1
```

overlay와 정원 그림 층을 쓰는 U4가 그대로 통과하는지:

```bash
npm run test:u4
```

## 2부: Batch 04 에셋 확인 (Step 6~10)

에셋 PR에는 Vitest 테스트가 없다. 아래 두 가지로 확인한다.

아바타 그리기 코드를 옮긴 뒤 승인된 그림이 그대로인지(`git diff`가 0으로 끝나야 통과. 이 저장소는 `core.autocrlf=true`라 `git status`는 줄바꿈만 다른 JSON도 바뀜으로 보이므로 내용 비교로 판정한다, 2026-12-16 두 사람 결정):

```bash
node scripts/assets/generate-avatar-starter-kit.mjs
git diff --quiet assets/
```

Batch 04 생성 스크립트가 다시 돌려도 같은 결과를 내는지(두 번째 실행 뒤 `git status --porcelain assets/pixel/garden assets/pixel/characters/couple assets/editorial`의 내용이 첫 실행 뒤와 같아야 통과):

```bash
node scripts/assets/generate-festival-kit.mjs
node scripts/assets/generate-festival-editorial.mjs
```

## 3부: U6 테스트 돌리기 (Step 12~25)

첫 테스트를 쓰기 전 러너 확인(Step 12, 테스트 파일이 없어도 성공):

```bash
npx vitest run units/u6-festival --passWithNoTests
```

U6 테스트 전체(node와 client 두 프로젝트):

```bash
npx vitest run units/u6-festival
```

같은 명령을 스크립트로(Step 12에서 더함):

```bash
npm run test:u6
```

묶음별로 나눠 돌리기:

```bash
npx vitest run units/u6-festival/tests/contracts units/u6-festival/tests/acceptance
npx vitest run units/u6-festival/tests/domain units/u6-festival/tests/services
npx vitest run units/u6-festival/tests/access units/u6-festival/tests/http units/u6-festival/tests/realtime
npx vitest run units/u6-festival/tests/client
```

번들·에셋 검사와 큰 화면 페이지 경로 검사(빌드한 결과를 읽으므로 빌드 뒤에 돌린다):

```bash
npm run build
npx vitest run units/u6-festival/tests/build units/u6-festival/tests/http/venue-static.test.ts
```

## 기대 커버리지

- 프로젝트 전체 커버리지 숫자 하한은 없다(team.md Testing Posture, 결정 Q8). 이 Unit 명령에도 커버리지 하한을 걸지 않는다.
- 대신 아래는 반드시 테스트를 둔다. 공유 접점(C8·C9 액자 답, C2 시작, C3 venue 확인, C4 층과 구독, C5 탭), 도메인 로직(바퀴 만들기, 읽기 시각, 환경 판단, 준비 상태, 모드 탭 전환, 큰 화면 상태, 피는 장면), 실시간(두 하객과 큰 화면이 켜기·끄기를 받음, 큰 화면 따라잡기, 숨김 즉시 반영), 접근 권한(하객·로그인 없는 요청 거절, 숨긴 메시지와 승인 전 사진이 액자에 없음), 실패 상황(C9·C8 실패, 승인 에셋 목록 읽기 실패, 큰 화면 연결 끊김).
- 컴포넌트마다 5~8개(Standard 전략)다. 이미 있는 U1~U5 테스트는 계속 통과해야 한다.

## 흉내 내기(mock) 기준

- 다른 Unit: 흉내 내지 않고 실제 U1·U3·U4·U5를 조립해 쓴다. 하객 등록, 관리자 로그인, 꽃·메시지 심기, 메시지 숨기기, 사진 승인은 테스트 도우미로 한다.
- 시계: 수동 시계로 8초 넘김, 30초 하한, 4분 다시 읽기, 60초 연결 판단, 1초 간격 재시도, 2초 누르기, 5초 취소를 시간을 기다리지 않고 확인한다.
- 섞기: 바퀴 만들기에 고정된 난수 함수를 넘겨 결과를 정해 둔다.
- 사진 실패: U5 메모리 저장소의 서명 실패 스위치로 C9 STORAGE_UNAVAILABLE을 만든다.
- 화면: 서버 대신 가짜 API(`tests/client/fake-api.ts`), 가짜 C4 자리와 가짜 정원 그림 층 주인(`tests/client/fake-slots.ts`)을 쓴다. 동작 줄이기는 `matchMedia` 가짜로 바꾼다.
- 그림 자리표: 기본은 빈 자리표다. 그림을 그리는 경우를 볼 때는 테스트 안에서 승인된 기존 ID(예: GAR-008)를 넣은 자리표를 넘긴다. 실제 자리표 파일은 바꾸지 않는다.

## 테스트 데이터

- 데이터베이스는 테스트마다 새로 만들고 버린다. 하객, 관리자, 꽃·메시지, 사진은 도우미로 만든다.
- 메시지와 사진 수는 바퀴 경계를 보려고 0개, 1개, 35~37개, 메시지만, 사진만 경우를 만든다.
- 로그는 잡는 도우미로 모아 메시지 본문·닉네임·사진 주소·쿠키가 없는지 확인한다.

## 손 점검(자동 테스트 밖)

공개 전에 지원 브라우저 4종(iPhone Safari·카카오톡, Android Chrome·카카오톡)과 큰 화면으로 `accessibility-checklist.md`의 Festival 항목을 확인한다(team.md Testing Posture, BR6.1~BR6.3). 켜기·끄기·다시 켜기가 10초 안에 바뀜(AC6.1.2), 끈 뒤 꽃 그대로(AC6.1.3), 동작 줄이기(AC6.2.3), 빈 액자 없음(AC6.2.4), 큰 화면 가로(AC6.3.1), 리허설 기록(AC6.4.1), 청첩장만으로 예식 정보 확인(AC6.4.2, AC6.4.3)을 본다. 미리보기에서 `/admin/ws/garden` 연결이 붙는지, 메모리가 400MB 아래인지, Tigris 읽기 횟수를 적는다(인프라 설계 cicd-pipeline.md 6~7단계).
