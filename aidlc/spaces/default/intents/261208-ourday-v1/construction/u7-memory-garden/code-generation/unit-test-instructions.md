# U7 Memory Garden 단위 테스트 안내

## 테스트 도구와 설정

- 도구는 U1~U6과 같은 Vitest다. 설정 파일은 저장소 루트의 `vitest.config.ts` 하나이고 U7 때문에 바꾸지 않는다.
  - `node` 프로젝트: `shared/contracts/**/*.test.ts`, `units/*/tests/**/*.test.ts`(화면 테스트 제외)
  - `client` 프로젝트(jsdom): `units/*/tests/client/**/*.test.{ts,tsx}`
- 데이터베이스는 메모리 안에서 도는 PGlite다. 테스트마다 새 데이터베이스를 만들고 모든 Unit의 데이터 구조 변경(U1~U5)을 적용한다. U7은 데이터 구조 변경이 없다. 바깥 Postgres, Neon, 네트워크는 필요 없다.
- 사진은 U5의 메모리 저장소로 만든다(승인·대기·거절 사진, 지우기 실패 흉내). Tigris 비밀값과 네트워크는 필요 없다.
- 테스트 서버는 `apps/web/server/compose.ts`로 U1~U7을 조립하고 `127.0.0.1`에만 바인드한다(NFR6).
- 보관 기한은 수동 시계로 넘긴다. 운영 시계나 환경 변수는 바꾸지 않는다.
- 화면 테스트는 `@testing-library/react`와 `@testing-library/user-event`를 쓴다. Phaser 정원은 띄우지 않고 가짜 정원 그림 층 주인(`showSprite`, `showLargeSprite`, `showWholeGarden` 기록)으로 확인한다.
- 준비물은 `npm ci` 한 번이다. U7은 새 패키지를 더하지 않는다.

## 1부: 계약·다른 Unit PR 테스트 돌리기 (Step 1~6)

모든 명령은 저장소 루트에서 적힌 그대로 돌린다.

전체 보기와 버튼 이름 함수 테스트:

```bash
npx vitest run units/u1-first-slice/tests/garden/whole-garden-zoom.test.ts units/u1-first-slice/tests/contracts/c4-whole-garden.test.ts units/u1-first-slice/tests/contracts/c4-label-when.test.tsx
```

`contract/u7-flower-focus`(Step 10a)를 받은 뒤에는 같은 `c4-whole-garden.test.ts`가 전체 보기 중 `focusTile`이 배율 2로 그 칸에 가고 다음 걸음에 전체 보기로 돌아오는지도 본다. 받기 전 기준 확인은 `npm run test:u1`부터 `npm run test:u6`까지다.

지우기 상태 읽기 테스트:

```bash
npx vitest run units/u3-admin-core/tests/retention/deletion-status.test.ts
```

U4·U5 memory 화면 테스트:

```bash
npx vitest run units/u4-flowers-messages/tests/client/memory-mode.test.tsx units/u5-photos/tests/client/memory-mode.test.tsx
```

계약 PR이 바꾸는 Unit의 기존 테스트(반드시 돌린다):

```bash
npm run test:u1
```

```bash
npm run test:u3
```

```bash
npm run test:u4
```

```bash
npm run test:u5
```

## 2부: Memory 그림 확인 (Step 7~10)

그림 PR에는 Vitest 테스트가 없다. 승인된 그림 파일이 그대로인지 확인한다(`git diff`가 0으로 끝나야 통과. 이 저장소는 `core.autocrlf=true`라 내용 비교로 판정한다):

```bash
git diff --quiet assets/pixel assets/ui assets/editorial/festival
```

## 3부: U7 테스트 돌리기 (Step 11~20)

첫 테스트를 쓰기 전 러너 확인(Step 11, 테스트 파일이 없어도 성공):

```bash
npx vitest run units/u7-memory-garden --passWithNoTests
```

U7 테스트 전체(node와 client 두 프로젝트):

```bash
npx vitest run units/u7-memory-garden
```

같은 명령을 스크립트로(Step 11에서 더함):

```bash
npm run test:u7
```

묶음별로 나눠 돌리기:

```bash
npx vitest run units/u7-memory-garden/tests/acceptance units/u7-memory-garden/tests/contracts
```

```bash
npx vitest run units/u7-memory-garden/tests/domain units/u7-memory-garden/tests/services
```

```bash
npx vitest run units/u7-memory-garden/tests/access units/u7-memory-garden/tests/http
```

```bash
npx vitest run units/u7-memory-garden/tests/client
```

번들·에셋 검사(빌드한 결과를 읽으므로 빌드 뒤에 돌린다):

```bash
npm run build
```

```bash
npx vitest run units/u7-memory-garden/tests/build
```

## 기대 커버리지

- 프로젝트 전체 커버리지 숫자 하한은 없다(team.md Testing Posture, 결정 Q8). 이 Unit 명령에도 커버리지 하한을 걸지 않는다.
- 대신 아래는 반드시 테스트를 둔다.
  - 공유 접점: C4 전체 보기와 버튼 이름 함수, C7 실행과 상태 읽기, C1·C8·C9 수, C5 탭, C6 관리자 확인
  - 도메인 로직: 보관 기한 경계, dueOn, phase와 overdue, 기한 뒤 경로 분류, memory 화면 판단
  - 실시간: 두 하객이 memory 전환을 받음, 지우기 첫 단계 뒤 하객 연결이 닫힘, 기한 뒤 새 연결 410
  - 접근 권한: 하객·로그인 없음·끝난 세션으로 U7 관리 API 거절, 숨긴 메시지와 승인 전 사진이 memory 응답에 없음
  - 실패 상황: 사진 단계 실패 뒤 다시 실행, 서버 재시작 뒤 멈춤과 이어 하기, 동시 실행, 사진 저장소 꺼짐, 정원 상태 읽기 실패
- 컴포넌트마다 5~8개(Standard 전략)다. 이미 있는 U1~U6 테스트는 계속 통과해야 한다.

## 흉내 내기(mock) 기준

- 다른 Unit: 흉내 내지 않고 실제 U1·U3·U4·U5를 조립해 쓴다. 하객 등록, 관리자 로그인, 꽃·메시지 심기, 메시지 숨기기, 사진 승인, 모드 바꾸기는 테스트 도우미로 한다.
- 시계: 수동 시계로 보관 기한 1ms 전·같은 시각·뒤, 2028-03-06 넘김, 1초 간격 재시도, 30초 다시 읽기, 3초 상태 읽기, 2초 누르기를 시간을 기다리지 않고 확인한다.
- 지우기 실패: U5 메모리 저장소의 지우기 실패 스위치로 사진 단계를 실패시킨다. 서버 재시작은 같은 데이터베이스로 조립을 다시 해서 흉내 낸다.
- 화면: 서버 대신 가짜 API, 가짜 C4 자리와 가짜 정원 그림 층 주인, 가짜 C5 관리 API를 쓴다. 페이지 다시 읽기와 `/healthz` 읽기는 넘겨받은 함수로 바꾼다.
- 그림 자리표: 기본은 실제 자리표다. 그림을 그리지 않는 경우를 볼 때는 테스트 안에서 빈 자리표를 넘긴다. 실제 자리표 파일은 바꾸지 않는다.

## 테스트 데이터

- 데이터베이스는 테스트마다 새로 만들고 버린다. 하객, 관리자, 꽃·메시지, 사진, 복구 잠금, 등록 제한 기록은 도우미로 만든다.
- 지우기 전후 수 비교를 위해 하객 0명, 1명, 여러 명(숨긴 메시지와 대기·거절 사진 포함) 경우를 만든다.
- 로그는 잡는 도우미로 모아 닉네임·메시지 본문·사진 주소·쿠키·하객 ID 목록이 없는지 확인한다.

## 손 점검(자동 테스트 밖)

R4 공개 전에 지원 브라우저 4종(iPhone Safari·카카오톡, Android Chrome·카카오톡)으로 `accessibility-checklist.md`의 Memory 항목을 확인한다(BR5.3). 미리보기에서 Memory로 바꾸면 두 휴대폰이 10초 안에 안내 띠를 보는지, 전체 보기·사진 보기·내 꽃 보기가 열리는지, 쓰기 버튼이 없는지, "기록 보관" 탭이 "2028-02-28부터 지울 수 있어요"와 막힌 버튼을 보이는지 본다(인프라 설계 cicd-pipeline.md 6~7단계). 확인 뒤 미리보기 정원 설정을 평소로 돌리는 절차는 `docs/setup/`에 적는다.
