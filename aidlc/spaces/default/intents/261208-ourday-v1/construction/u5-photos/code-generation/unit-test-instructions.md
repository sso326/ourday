# U5 사진 단위 테스트 안내

## 테스트 도구와 설정

- 도구는 U1~U4와 같은 Vitest다. 설정 파일은 저장소 루트의 `vitest.config.ts` 하나이고 U5 때문에 바꾸지 않는다.
  - `node` 프로젝트: `shared/contracts/**/*.test.ts`, `units/*/tests/**/*.test.ts`(화면 테스트 제외)
  - `client` 프로젝트(jsdom): `units/*/tests/client/**/*.test.{ts,tsx}`
- 데이터베이스는 메모리 안에서 도는 PGlite(`@electric-sql/pglite`)다. 테스트마다 새 데이터베이스를 만들고 모든 Unit의 데이터 구조 변경(U1~U5)을 적용한다. 바깥 Postgres, Neon, 네트워크는 필요 없다.
- 사진 저장소는 Tigris 대신 U5의 메모리 저장소(`units/u5-photos/server/storage/memory-storage.ts`)를 쓴다. Tigris 비밀값과 네트워크는 필요 없다. Tigris 구현은 S3 클라이언트를 흉내 낸 가짜로 명령 모양만 확인한다.
- 이미지 처리는 실제 sharp로 한다. 테스트 사진(위치 정보와 회전 표시가 든 JPEG, PNG, 1천만 화소를 넘는 PNG, GIF, HEIC 머리 바이트, 깨진 파일)은 테스트 도우미가 테스트 안에서 만든다. 저장소에 사진 파일을 넣지 않는다.
- 테스트 서버는 `apps/web/server/compose.ts`로 U1+U3+U4+U5를 조립하고 `127.0.0.1`에만 바인드한다.
- 화면 테스트는 `@testing-library/react`와 `@testing-library/user-event`를 쓴다. jsdom에는 그림 해독이 없으므로 `image-prep.ts`의 그림 읽기·줄이기는 가짜로 바꿔 끼우고, 원본 검사와 상태 전환만 실제 코드로 확인한다.
- 준비물은 `npm ci` 한 번이다. 2부 Step 6에서 `sharp`, `@fastify/multipart`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`를 더한다.

## 1부: 계약 PR 테스트 돌리기 (Step 1~5)

모든 명령은 저장소 루트에서 적힌 그대로 돌린다.

C9 계약 테스트:

```bash
npx vitest run shared/contracts/photos-read.test.ts
```

C4 아이콘 선택 항목 테스트:

```bash
npx vitest run units/u1-first-slice/tests/contracts/c4-icon-optional.test.ts
```

U1 테스트 전체(공유 계약 포함, 계약 PR이 U1 폴더를 바꾸므로 반드시 돌린다):

```bash
npm run test:u1
```

아이콘을 넘기는 U4가 그대로 통과하는지:

```bash
npm run test:u4
```

## 2부: U5 테스트 돌리기 (Step 6~19)

첫 테스트를 쓰기 전 러너 확인(Step 6, 테스트 파일이 없어도 성공):

```bash
npx vitest run units/u5-photos --passWithNoTests
```

U5 테스트 전체(node와 client 두 프로젝트):

```bash
npx vitest run units/u5-photos
```

같은 명령을 스크립트로(Step 6에서 더함):

```bash
npm run test:u5
```

묶음별로 나눠 돌리기:

```bash
npx vitest run units/u5-photos/tests/contracts units/u5-photos/tests/acceptance
npx vitest run units/u5-photos/tests/domain units/u5-photos/tests/storage units/u5-photos/tests/image
npx vitest run units/u5-photos/tests/access units/u5-photos/tests/realtime
npx vitest run units/u5-photos/tests/client
```

번들·에셋 검사(빌드한 결과를 읽으므로 빌드 뒤에 돌린다):

```bash
npm run build
npx vitest run units/u5-photos/tests/build
```

컨테이너 안에서 sharp가 JPEG·PNG를 읽는지(Step 18, Docker가 있을 때만):

```bash
docker build -t ourday-check . && docker run --rm -i ourday-check node --input-type=module - < units/u5-photos/scripts/check-sharp.mjs
```

운영 이미지에는 `dist/`와 `node_modules`만 들어 있고 `units/`는 없다. 그래서 검사 스크립트를 표준 입력으로 넘긴다. 마지막 줄에 `check-sharp: ok`가 찍혀야 통과다. 이 컴퓨터에서 먼저 볼 때는 `node units/u5-photos/scripts/check-sharp.mjs`를 돌린다.

## 기대 커버리지

- 프로젝트 전체 커버리지 숫자 하한은 없다(team.md Testing Posture, 결정 Q8). 이 Unit 명령에도 커버리지 하한을 걸지 않는다.
- 대신 아래는 반드시 테스트를 둔다. 공유 접점(C9, C7 단계, C5 기록 수, C4 버튼, C2 스위치), 도메인 로직(형식·크기 판단, 1분 5장, 상태 전환표, 서명 구간, 줄이기 크기), 접근 권한(하객·관리자 확인, 승인 전 사진이 하객 쪽에 나가지 않음), 실패 상황(같은 키 재시도, 저장소·기록 실패, 올리기 중 하객 삭제, 자리 초과).
- 컴포넌트마다 5~8개(Standard 전략)다. 이미 있는 U1~U4 테스트는 계속 통과해야 한다.

## 흉내 내기(mock) 기준

- 저장소: 메모리 저장소를 쓴다. 실패 흉내는 메모리 저장소의 실패 스위치(쓰기, 지우기, 서명)로 한다.
- Tigris 구현: S3 클라이언트의 `send`와 서명 함수를 가짜로 바꿔, 버킷 이름·키·서명 시각·유효 900초가 맞게 넘어가는지만 본다. 실제 Tigris는 미리보기 배포에서 확인한다(인프라 설계 cicd-pipeline.md 6단계).
- 시계: 수동 시계를 넘겨 1분 5장, 10초 기다림, 10분 구간을 시간을 기다리지 않고 확인한다.
- 다른 Unit: 흉내 내지 않고 실제 U1·U3·U4를 조립해 쓴다. 하객 등록과 관리자 로그인은 테스트 도우미로 한다.
- 화면: 서버 대신 가짜 API(`tests/client/fake-api.ts`)와 가짜 C4 자리(`tests/client/fake-slots.ts`)를 쓴다. 그림 읽기·줄이기와 XMLHttpRequest 진행률은 가짜로 바꿔 끼운다.

## 테스트 데이터

- 데이터베이스는 테스트마다 새로 만들고 버린다. 하객과 관리자는 도우미로 만든다.
- 테스트 사진은 sharp로 테스트 안에서 만든다(작은 크기, 위치 정보·회전 표시를 넣은 것, 1601px, 800px, 세로 사진). 큰 파일 경계(10MB, 10MB+1바이트)는 바이트 배열로 만든다.
- 로그는 잡는 도우미로 모아 닉네임·파일 이름·서명된 주소가 없는지 확인한다.

## 손 점검(자동 테스트 밖)

공개 전에 지원 브라우저 4종(iPhone Safari·카카오톡, Android Chrome·카카오톡)으로 확인한다(team.md Testing Posture). 사진 고르기(카메라·앨범), iPhone HEIC 사진이 JPEG로 건네지는지, HEIC를 못 읽는 브라우저의 안내, 세로 사진 방향, 올리는 중 화면 잠금 뒤 다시 시도, 승인 뒤 30초 안에 모음에 보임. 미리보기에서 서명 없는 저장소 주소가 열리지 않는지, 큰 JPEG·PNG 두 장 동시 올리기 때 메모리가 400MB 아래인지도 본다(인프라 설계 cicd-pipeline.md 6~7단계).
