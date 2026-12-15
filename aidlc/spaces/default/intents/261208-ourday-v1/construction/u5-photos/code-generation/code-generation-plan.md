# U5 사진 코드 생성 계획

## Summary

- Builds: 사진 올리기(US5.1), 사진 검토와 승인(US5.2), 사진 받기 멈추기(US5.3), 하객 삭제 단계(US8.2의 U5 몫), 그 앞에 진용 확인을 받는 계약 PR(C9 계약 파일, C4 아이콘 선택 항목화와 U1 셸 두 곳)
- Touches: 계약 PR은 `shared/contracts/photos-read.ts`(새 파일), `shared/contracts/guest-app-slots.ts`(아이콘 선택 항목), `units/u1-first-slice/client/shell/GuestAppShell.tsx`. U5 작업은 `units/u5-photos/`(새 폴더), `apps/web` 조립 몇 줄(`compose.ts`, `main.ts`, `migrations.ts`, `vite.config.ts`, `client/main.tsx`, `admin/main.tsx`), `package.json`(새 패키지 4개와 `test:u5`), `.env.example`(Tigris 비밀값 이름), `docs/setup/`(Tigris 버킷 만들기 절차)
- Tests: 약 190개. 계약 PR에 약 15개(C9 모양, 아이콘 없는 버튼), U5에 약 175개(계약·수용 기준 테스트를 구현 전에 먼저, 층마다 단위 테스트, 저장소 흉내를 쓴 실패 상황 테스트, 접근 권한 테스트, 정원 실시간이 멈추지 않는지 보는 테스트, 화면 테스트, 번들 검사)

## 기준

- 테스트 순서(Testing Contract, custom): 스토리의 Given/When/Then 수용 기준과 Unit 사이 공유 접점(계약)의 테스트는 구현 전에 먼저 쓴다. Unit 안쪽 코드는 한 층을 구현한 뒤 그 층의 단위 테스트를 써서 돌린다.
- 테스트 전략은 Standard다. 컴포넌트마다 5~8개, 주요 경계에는 통합 테스트를 둔다. 전체 커버리지 숫자 하한은 없다(team.md Testing Posture). 이미 있는 U1~U4 테스트는 계속 통과해야 한다. 사진 올리기는 실패 상황까지 테스트한다(team.md, project.md).
- 언어와 도구는 U1~U4와 같다. TypeScript 엄격 모드, Fastify, zod, React, Vite, Vitest, 테스트 데이터베이스는 PGlite다.
- 새 패키지 4개를 더한다(인프라 설계 infrastructure-specification.md). `sharp`(이미지 처리), `@fastify/multipart`(파일 받기), `@aws-sdk/client-s3`와 `@aws-sdk/s3-request-presigner`(Tigris 쓰기·지우기와 서명된 주소). 설치 전에 각 공식 문서로 사용법과 버전을 확인한다(인프라 설계 Assumptions).
- U5 코드는 다른 Unit 폴더의 코드를 가져다 쓰지 않는다(team.md Way of Working). 하객 확인(C1), 정원 상태 읽기와 사진 받기 스위치(C2), 화면 자리(C4), 관리 탭과 기록 수(C5), 관리자 확인(C6), 삭제 단계(C7)는 계약 모양으로만 받는다. 데이터베이스 접근 모양, 시계, 로그, 출처 확인, 키별 대기열은 U4처럼 U5 안에 같은 모양으로 따로 둔다. Unit끼리 잇는 일은 `apps/web` 조립 코드만 한다.
- 그림은 카탈로그에서 approved인 것만 쓴다. U5는 상태 아이콘 UI-001만 쓴다. 사진 아이콘은 아직 없으므로 사진 버튼은 글자만 보인다(기능 설계 [Q4] C).
- 서버는 `127.0.0.1`에만 바인드한다(NFR6). 테스트 서버도 같다. Tigris 비밀값은 서버에서만 읽고 브라우저 번들에 넣지 않는다(project.md Forbidden). 로그에 닉네임, 파일 이름, 서명된 주소, 사진 내용을 넣지 않는다(BR9.1).
- 인프라 설계를 따른다. 파일은 Tigris 비공개 버킷에, 기록은 Neon에 둔다. 서버는 자리 2장을 얻은 뒤에만 파일을 읽고(BR2.7) sharp는 처리 스레드 1개, 캐시 끔, 입력 1천만 화소 상한으로 둔다. 서명된 주소는 10분 구간 시작 시각으로 서명하고 15분 유효하다(BR5.3). U5는 시작 때 데이터를 읽지 않는다(기능 설계 W7).
- 각자 컴퓨터와 테스트는 Tigris 대신 메모리 저장소를 쓴다(인프라 설계 Deployment "환경").

## 두 부분과 멈춤 지점

1. **계약 PR(Step 1~5)**: `main`에서 갈라진 작은 브랜치 `contract/u5-photos-read`에서 한다. 공유 폴더와 U1 폴더를 바꾸므로 진용이 확인한 뒤 squash 병합한다(team.md Way of Working, 기능 설계 "공유 계약과 다른 폴더에 필요한 변경").
2. **U5 Unit 작업(Step 6~20)**: 계약 PR이 `main`에 병합된 뒤 `main`에서 `u5/photos` 브랜치로 시작한다. 병합은 `aidlc unit publish` → 리드가 `main` 작업 폴더에서 `aidlc unit pin` → `aidlc unit land`로 일반 병합한다(team.md).

Step 5에서 멈추고 계약 PR이 병합됐다는 말을 들은 뒤에 Step 6부터 이어 간다. 진용이 PR에서 계약 모양을 바꾸면 Step 6 이후를 맞춰 고친다. 이 계획을 고치는 일이므로 그때 알린다.

## 진용에게 미리 알릴 것

- 계약 PR이 바꾸는 파일: `shared/contracts/photos-read.ts`(새 파일), `shared/contracts/guest-app-slots.ts`(`icon`을 선택 항목으로), `units/u1-first-slice/client/shell/GuestAppShell.tsx`(아이콘이 없을 때 `assetUrl`을 부르지 않음), U1 테스트 한 파일.
- U5 작업이 바꾸는 공유 파일: `apps/web/server/compose.ts`, `apps/web/server/main.ts`(Tigris 환경 변수 읽기), `apps/web/server/migrations.ts`, `apps/web/vite.config.ts`, `apps/web/client/main.tsx`, `apps/web/admin/main.tsx`, `package.json`과 `package-lock.json`(새 패키지 4개, `test:u5`), `.env.example`(이름만).
- **데이터 구조 변경 파일 번호**: U5는 `0005`를 쓴다(U4가 `0004`). 다른 Unit이 먼저 `0005`를 쓰면 다음 번호로 바꾼다.
- 운영 첫 배포 전에 사람이 Fly 명령으로 Tigris 버킷 두 개를 만든다(인프라 설계 cicd-pipeline.md "처음 한 번"). 절차는 Step 19에서 `docs/setup/`에 적는다.

## 단계 — 1부: 계약 PR

### Step 1: 브랜치와 테스트 실행 확인
- [ ] `main`이 `origin/main`과 같은지 보고(`git fetch origin`, `git status`), `git switch -c contract/u5-photos-read`로 브랜치를 만든다. 작업 폴더에 이미 있는 바뀐 파일(AI-DLC 기록 문서)은 건드리지 않고 커밋에도 넣지 않는다.
- [ ] `npm run test:u1`과 `npm run test:u4`가 지금 통과하는지 확인해 바꾸기 전 기준으로 삼는다.
- 스토리: 전체(테스트 실행 기반)

### Step 2: 공유 계약 테스트 먼저 쓰기 (구현 전, 실패 상태로 둔다)
- [ ] `shared/contracts/photos-read.test.ts`: `approvedPhotoSchema`가 C9 모양(photoId, nickname, approvedAt, url, urlExpiresAt)을 받고 모르는 필드를 걷어냄, 빈 url과 날짜가 아닌 approvedAt 거절, STORAGE_UNAVAILABLE이 오류 코드에 있음. 근거: contract-summary.md C9.
- [ ] `units/u1-first-slice/tests/contracts/c4-icon-optional.test.ts`: 아이콘 없이 등록한 행동 모음 버튼이 등록되고 글자만 그려짐(그림 요소 없음, `assetUrl`을 부르지 않음), 아이콘이 있는 버튼(U4 꽃)은 지금처럼 그림이 보임, 글자만 있는 버튼도 누를 수 있는 크기(44px 이상). 근거: 기능 설계 [Q4] C, BR7.1.
- 스토리: US5.1(사진 버튼), US8.2(C9 하객별 수), US5.2(C9 승인 목록)

### Step 3: C9 계약 파일과 C4 변경
- [ ] `shared/contracts/photos-read.ts`(주인 U5): `ApprovedPhoto` 타입과 zod 모양, `PhotosReader { listApprovedPhotos(); countPhotosByGuest(guestIds) }`, STORAGE_UNAVAILABLE(retryable true). 승인 전·거절 사진은 목록에 없고 영구 주소를 내보내지 않는다는 규칙을 주석으로 둔다. contract-summary.md C9 그대로다.
- [ ] `shared/contracts/common.ts`에 오류 코드 STORAGE_UNAVAILABLE이 없으면 더한다(더하기만).
- [ ] `shared/contracts/guest-app-slots.ts`: `ActionDockButtonRegistration.icon`을 선택 항목(`icon?: AssetId`)으로 바꾸고, 없으면 행동 모음이 글자만 그린다는 설명을 단다.
- [ ] `units/u1-first-slice/client/shell/GuestAppShell.tsx` 82행: `b.icon`이 없으면 `assetUrl`을 부르지 않고 `undefined`를 넘긴다. `DockButton`은 주소가 없으면 이미 그림을 빼므로 그대로 둔다. 글자만 있는 버튼의 최소 크기를 CSS에서 확인한다.
- [ ] Step 2 테스트를 통과시킨다.
- 스토리: US5.1, US5.2, US8.2

### Step 4: 계약 PR 검사
- [ ] 바꾼 파일에 `npx prettier --write`를 돌린다.
- [ ] `npm run lint`, `npm run typecheck`, `npm run test:u1`, `npm run test:u2`, `npm run test:u3`, `npm run test:u4`, `npm run build`를 돌려 모두 통과하는지 본다. CI 작업 흐름 파일이 아직 없어 손으로 돌린다(인프라 설계 cicd-pipeline.md).
- 스토리: 전체

### Step 5: 커밋과 멈춤 (계약 PR 확인 기다리기)
- [ ] Step 1~4에서 바꾼 파일만 골라 `contract/u5-photos-read`에 커밋한다. 메시지는 `feat: add the C9 photos-read contract and make dock icons optional (U5 contract)`처럼 영어로 쓴다(team.md Code Style).
- [ ] 브랜치를 올리고 PR을 여는 일은 사람이 하라고 할 때 한다. 진용이 확인하고 squash 병합할 때까지 멈춘다. (2026-12-15 사람이 하라고 해서 올렸고 GitHub PR #19로 `main`에 squash 병합됐다, `75218e6`.)
- 스토리: 전체

## 단계 — 2부: U5 Unit 작업

### Step 6: 브랜치, 패키지, 테스트 실행 준비
- [ ] 계약 PR이 병합된 `main`을 받고(`git fetch origin`, `git switch main`, `git pull --ff-only`) `git switch -c u5/photos`로 브랜치를 만든다. AI-DLC 기록 문서는 커밋에 넣지 않는다.
- [ ] `npm install sharp @fastify/multipart @aws-sdk/client-s3 @aws-sdk/s3-request-presigner`로 패키지를 더한다. `package-lock.json`에 sharp의 Linux용 바이너리(`@img/sharp-linux-x64`)가 선택 의존으로 들어갔는지 본다(Docker `npm ci`가 받는다).
- [ ] `package.json`에 `"test:u5": "vitest run units/u5-photos"`를 더한다. `vitest.config.ts`는 이미 `units/*/tests/**`를 node와 jsdom으로 나눠 돌리므로 바꾸지 않는다.
- [ ] `npx vitest run units/u5-photos --passWithNoTests`가 도는지 확인한다.
- [ ] `units/u5-photos/tests/support/`: PGlite 데이터베이스(모든 Unit의 데이터 구조 변경 적용), 수동 시계, U1+U3+U4+U5를 조립한 테스트 서버(`apps/web/server/compose.ts`를 그대로 씀, `127.0.0.1`), 하객 등록 도우미, 관리자 계정 도우미, 웹소켓 하객 도우미, 로그를 잡는 도우미, 테스트 사진 만들기(sharp로 위치 정보와 회전 표시가 든 JPEG, PNG, 큰 PNG, GIF, HEIC 머리 바이트, 깨진 파일), 실패를 흉내 낼 수 있는 메모리 저장소. 다른 Unit의 테스트 도우미는 가져오지 않는다.
- 스토리: 전체

### Step 7: 계약 테스트 먼저 쓰기 (구현 전, 실패 상태로 둔다)
- [ ] `tests/contracts/c9-photos-read.test.ts`: listApprovedPhotos가 승인 사진만 승인 순으로 C9 모양에 담음, 대기·거절·내린 사진 없음, url이 서명된 주소이고 영구 주소가 아님, 저장소 서명이 실패하면 STORAGE_UNAVAILABLE(retryable true), countPhotosByGuest가 모든 상태를 셈(없는 하객 0)(BR8.1, BR8.2).
- [ ] `tests/contracts/c7-deletion-step.test.ts`: `photos.photos`가 order 50으로 등록됨, deleteOne이 그 하객의 두 파일과 기록을 지우고 removed를 돌려줌, 다시 부르면 removed 0, 파일 하나를 못 지우면 실패하고 다시 부르면 남은 것부터 지움, deleteAll이 `photos/` 아래 기록 없는 파일까지 지움(BR6.1, BR6.2).
- [ ] `tests/contracts/c5-record-count.test.ts`: 기록 수 칸 `사진` 등록, 관리자 하객 목록에 모든 상태의 사진 수가 나옴(BR8.2).
- [ ] `tests/contracts/c4-pieces.test.ts`: U5가 아이콘 없는 "사진" 버튼과 시트 하나를 등록하고 같은 id를 두 번 등록하지 않음, 버튼이 memory 모드에서 보이지 않음(BR7.1).
- [ ] `tests/contracts/c2-switch.test.ts`: 사진 받기 스위치를 바꾸면 U3의 C2 `setPhotoUploadsOpen`이 불리고 정원 상태 변경 알림이 하객에게 감(BR4.5).
- 스토리: US5.1, US5.2, US5.3, US8.2

### Step 8: 수용 기준 테스트 먼저 쓰기 (구현 전, Given/When/Then)
- [ ] `tests/acceptance/us5-1-upload.test.ts`: AC5.1.1(동의 없는 올리기는 CONSENT_REQUIRED), AC5.1.2(10MB JPEG·PNG 받음, 10MB+1바이트 TOO_LARGE, GIF와 HEIC 내용은 INVALID_FORMAT), AC5.1.3(저장된 사진이 JPEG이고 긴 변 1600px 이하, 위치 정보 없음, 400px 축소판), AC5.1.4(끊긴 뒤 같은 uploadKey로 다시 보내면 관리 목록에 한 장, 응답은 alreadyUploaded), AC5.1.5(1분 6번째 RATE_LIMITED).
- [ ] `tests/acceptance/us5-2-review.test.ts`: AC5.2.1(대기 사진이 다른 하객과 올린 하객 본인의 모음에 없음, 대기 수만), AC5.2.2(승인하면 다음 읽기부터 모음에 보임, 거절하면 없음), AC5.2.3(대기 사진의 photoId와 주소가 하객이 받는 어떤 응답에도 없음), AC5.2.4(저장소 흉내에서 서명 없는 주소와 만료된 주소는 열리지 않음).
- [ ] `tests/acceptance/us5-3-pause.test.ts`: AC5.3.1(멈추면 정원 상태의 photoUploadsOpen이 거짓이 되어 하객에게 알림), AC5.3.2(멈춘 동안 올리기는 UPLOADS_CLOSED), AC5.3.3(다시 열면 올릴 수 있음).
- [ ] `tests/acceptance/us8-2-deletion.test.ts`: AC8.2.1(U3 하객 삭제 뒤 그 하객의 사진 기록과 두 파일이 저장소, 하객 모음, C9, 관리 목록에서 사라짐), U3 삭제 기록의 stepsSkipped에 `photos.photos`가 없음.
- 스토리: US5.1, US5.2, US5.3, US8.2

### Step 9: 데이터 구조 변경 (더하기만, 트랜잭션 하나)
- [ ] `units/u5-photos/server/db/migrations/0005_u5_photos.sql`에 테이블 `photo`(Photo) 하나를 만든다. 열은 entities.md Photo 그대로다.
  - `photo_id` text 기본키(photoId), `guest_id` text not null(guestId), `upload_key` text not null, 길이 16~64(uploadKey), `status` text not null 기본 'pending', pending·approved·rejected만(status, BR4.2), `consented_at` timestamptz not null(consentedAt, BR2.1), `uploaded_at` timestamptz not null(uploadedAt), `width`·`height` integer not null, 1~1600(BR3.2), `byte_size` integer not null, 1 이상(byteSize), `reviewed_at` timestamptz(reviewedAt), `reviewed_by` text(reviewedBy), `approved_at` timestamptz(approvedAt).
  - 제약: (`guest_id`, `upload_key`) 유일(BR2.4), status가 approved일 때만 approved_at이 있음, pending이면 reviewed_at과 reviewed_by가 비어 있음(entities.md Photo 제약).
  - 색인: (`status`, `approved_at`), (`status`, `uploaded_at`), (`guest_id`). 승인 목록, 대기 목록, 하객별 수와 삭제를 읽기 위한 것이다(인프라 설계 "데이터베이스 안의 경계").
  - `guest_id`와 `reviewed_by`에는 다른 Unit 테이블을 가리키는 외래 키를 두지 않는다(인프라 설계). PhotoFile은 테이블을 만들지 않는다. 저장소 이름이 photoId에서 정해지기 때문이다(entities.md PhotoFile). PhotoUploadCount는 메모리에만 둔다(entities.md).
- [ ] `apps/web/server/migrations.ts`와 `apps/web/vite.config.ts`의 데이터 구조 변경 폴더 목록에 U5 폴더를 더한다.
- [ ] `tests/db/migrations.test.ts`: 테이블과 색인이 생김, 다시 돌려도 바뀌지 않음, 같은 (guest_id, upload_key) 두 줄 거절, 모르는 status 거절, approved가 아닌데 approved_at이 있으면 거절, 1601 너비 거절, U1~U4 테이블은 그대로.
- 스토리: US5.1, US5.2, US8.2

### Step 10: 도메인 규칙 층과 단위 테스트 (순수 함수, 서버와 화면이 함께 씀)
- [ ] `units/u5-photos/domain/photo-limits.ts`: 10MB, 본문 10.5MB, 1600px, 400px, 입력 1천만 화소, 1분 5장, 자리 2장·기다림 2개·10초, 30초 새로 읽기, 10분 구간·15분 유효(BR2.2, BR2.3, BR2.7, BR3.2, BR5.3, BR5.5).
- [ ] `domain/photo-format.ts`: 파일 앞부분 바이트로 형식 판단(JPEG, PNG, HEIC 계열, GIF, 그 밖). 서버는 JPEG·PNG만 받고, 화면은 JPG·PNG·HEIC를 고르게 한다(BR2.2).
- [ ] `domain/upload-limit.ts`: 하객별 저장 성공 시각으로 60초 안 5장 판단과 기록, 오래된 시각 버리기, 하객 지우기(BR2.3, W5 4).
- [ ] `domain/photo-review.ts`: 상태 전환표(pending→approved·rejected, approved→rejected, rejected→approved, 같은 동작은 그대로 성공, 그 밖은 거절)와 approvedAt·reviewedAt 값 계산(BR4.2).
- [ ] `domain/signing-window.ts`: 지금이 속한 10분 구간의 시작 시각과 만료 시각(시작+15분) 계산(BR5.3).
- [ ] `domain/resize.ts`: 긴 변 기준 줄인 크기 계산(늘리지 않음, 세로 비율)(BR3.2).
- [ ] `domain/upload-panel.ts`: 하객 화면 올리기 부분의 상태 전환(Closed, Ready, Consented, Uploading, Done, Failed)과 오류별 다음 상태(기능 설계 "사진 시트의 올리기 부분")(BR7.2, BR7.3).
- [ ] `tests/domain/*.test.ts`: 10MB 경계, jpg 확장자에 GIF 내용 거절, HEIC 머리 바이트는 HEIC로 판단, 5번째 통과·6번째 거절·60초 뒤 다시, 상태 전환표 전부와 같은 동작 두 번, 구간 경계(9:59.999와 10:00), 받은 주소가 언제나 5분 넘게 남음, 1601px은 1600px로·800px은 그대로·세로 사진, 축소판 400px, 올리기 부분 전환표.
- 스토리: US5.1, US5.2, US5.3

### Step 11: 저장소와 이미지 처리 층, 단위 테스트
- [ ] `server/storage/photo-storage.ts`: 저장소 모양 하나(`put(key, bytes)`, `delete(key)`, `deletePrefix(prefix)`, `sign(key, signingDate, expiresInSeconds)`). 실패는 오류 결과로 돌려준다.
- [ ] `server/storage/tigris-storage.ts`: S3 클라이언트로 위 모양을 구현한다. 엔드포인트·버킷·키·지역은 넘겨받은 설정에서만 읽는다. 서명은 `signingDate`를 구간 시작으로 고정하고 유효 900초로 한다.
- [ ] `server/storage/memory-storage.ts`: 각자 컴퓨터와 테스트용 메모리 저장소. 서명은 키·구간·비밀값으로 만든 주소이고, 테스트에서 서명 없는 주소와 만료된 주소가 열리지 않는지 확인할 수 있게 `open(url, now)`를 준다. 쓰기·지우기·서명 실패를 흉내 낼 수 있다.
- [ ] `server/image/photo-processor.ts`: sharp 설정(처리 스레드 1개, 캐시 끔, 입력 1천만 화소 상한). 받은 바이트로 회전 표시 적용 → 긴 변 1600px 이하 → 사진 정보 없는 JPEG, 같은 그림에서 400px 축소판. 깨진 이미지와 화소 상한 초과는 INVALID_FORMAT(BR2.2, BR3.1~BR3.4).
- [ ] `tests/storage/*.test.ts`와 `tests/image/photo-processor.test.ts`: 메모리 저장소 쓰기·지우기·접두사 지우기·서명 열기, 같은 구간 같은 주소, 위치 정보가 든 JPEG가 처리 뒤 사진 정보 없음, 회전 표시 6인 사진이 세로로 섬, PNG가 JPEG가 됨, 1천만 화소를 넘는 PNG는 해독 전에 거절, 깨진 파일 거절, 축소판 크기. Tigris 구현은 S3 클라이언트를 흉내 내 명령 모양(버킷, 키, 서명 시각, 900초)만 본다.
- 스토리: US5.1, US5.2, US8.2

### Step 12: 기록 층과 단위 테스트
- [ ] `server/db/queryable.ts`, `server/clock.ts`, `server/logger.ts`: U5 안에서 쓰는 데이터베이스 접근 모양, 시계, 로그 모양(U4와 같은 모양, 가져오지 않음).
- [ ] `server/records/photo-repository.ts`: 사진 기록 쓰기(유일 제약 위반을 "이미 있음"으로 나눔), (guestId, uploadKey)로 찾기, 승인 목록(approved_at 순), 묶음별 개수와 목록, 상태 바꾸기, 하객별 수, 하객 한 명의 사진 목록, 기록 지우기, 모두 지우기.
- [ ] `tests/repositories/photo-repository.test.ts`: 정상 저장, 같은 키 동시 저장 두 개 중 하나만, 승인 순서, 묶음별 개수, 하객별 수, 지우기 멱등, 저장 실패가 오류 결과로 돌아옴.
- 스토리: US5.1, US5.2, US8.2

### Step 13: 서비스 층과 단위 테스트
- [ ] `server/records/keyed-queue.ts`: 키마다 하나씩 차례로 처리하는 대기열. 하객 하나의 올리기와 삭제 단계가 같은 차례를 쓴다(BR2.5, BR6.1).
- [ ] `server/records/processing-slots.ts`: 서버 전체 자리 2장, 기다림 2개, 10초 기다림. 넘으면 UPLOAD_BUSY. 자리는 저장이 끝나거나 실패하면 돌려준다(BR2.7).
- [ ] `server/records/upload-service.ts`: W2 순서. 하객 확인 → 같은 올리기(있으면 `{ alreadyUploaded: true, myPendingCount }`) → 모드(MODE_CLOSED) → 스위치(UPLOADS_CLOSED) → 동의(CONSENT_REQUIRED) → 1분 5장(RATE_LIMITED) → 자리(UPLOAD_BUSY) → 파일 읽기와 크기·형식 → 처리 → 두 파일 쓰기 → 하객 다시 확인(C1 getGuest) → 기록 쓰기. 파일 쓰기 실패면 쓴 것을 지우고 STORAGE_UNAVAILABLE, 기록 실패나 하객 없음이면 두 파일을 지우고, 지우기도 실패하면 `photos.orphan_file`(BR1.4, BR2.1~BR2.7). 파일은 자리를 얻은 뒤에 넘겨받는 함수로만 읽는다.
- [ ] `server/records/photo-reads.ts`: 하객 모음(승인 사진 + 화면용·축소판 서명된 주소 + 내 대기 수, 닉네임은 C1 getGuest)과 관리 목록(AdminPhoto). 서명 실패면 STORAGE_UNAVAILABLE(BR5.1~BR5.4).
- [ ] `server/records/review-service.ts`: 승인·거절·내리기·다시 승인(BR4.2), 검토 기록, 사진 받기 스위치(C2 setPhotoUploadsOpen, BR4.5).
- [ ] `server/records/photos-read.ts`(C9), `server/records/deletion-step.ts`(C7 order 50, 하객 차례 안에서 파일 먼저·기록 나중, 1분 횟수 지우기), `server/records/record-count.ts`(C5 기록 수 `사진`).
- [ ] 로그는 monitoring-design.md의 사건 이름만 쓴다(photos.uploaded, photos.upload_rejected, photos.busy, photos.store_failed, photos.orphan_file, photos.reviewed, photos.uploads_toggled). 닉네임, 파일 이름, 서명된 주소는 넣지 않는다(BR9.1).
- [ ] `tests/services/*.test.ts`: 서비스마다 5~8개. 검사 순서별 거절, 같은 uploadKey 동시 두 요청에 한 장만, 거절된 사진의 uploadKey로 다시 보내도 응답에 photoId·상태 없음, 올리기 처리 중 하객 삭제가 오면 기록·파일이 남지 않음, 저장소 쓰기 실패면 기록 없음, 기록 쓰기 실패면 두 파일 지움, 지우기도 실패하면 `photos.orphan_file`, 자리 2장·기다림 2개가 차면 다음 요청이 파일을 읽지 않고 UPLOAD_BUSY, 10초 기다림 뒤 UPLOAD_BUSY, 저장 실패는 1분 횟수에 세지 않음, 같은 동작 두 번은 그대로 성공, 삭제 단계 중간 실패 뒤 다시 실행, 로그에 닉네임·주소 없음.
- 스토리: US5.1, US5.2, US5.3, US8.2

### Step 14: API 층과 접근 권한 테스트
- [ ] `server/http/photo-routes.ts`: `GET /api/photos`(모음과 내 대기 수), `POST /api/photos`(multipart, 필드 uploadKey·consent 다음 파일 하나). 이 경로에만 파일 받기 도구를 등록하고 파일 10MB·파일 1개·본문 10.5MB 한도를 둔다. 앞의 두 필드만 읽어 검사한 뒤 자리를 얻으면 파일 흐름을 읽는다. 필드가 파일보다 뒤에 오거나 빠지면 INVALID_INPUT. 하객 확인(C1)을 먼저 하고 쓰기는 출처 확인까지 한다. 요청 본문의 guestId는 읽지 않는다. 응답은 `Result` 모양, `cache-control: no-store`.
- [ ] `server/http/photo-admin-routes.ts`: `GET /admin/api/photos?status=`, `POST /admin/api/photos/:photoId/review`(`{ to }`), `POST /admin/api/photos/uploads`(`{ open }`). 다른 일보다 먼저 C6 requireAdmin을 부르고 쓰기는 출처 확인까지 한다(BR4.1).
- [ ] `server/http/origin.ts`, `server/http/reply.ts`: 허용된 출처 확인과 오류 코드→HTTP 상태(UPLOAD_BUSY·STORAGE_UNAVAILABLE 503, TOO_LARGE 413, RATE_LIMITED 429)(U4와 같은 규칙, U5 안에 따로 둔다).
- [ ] `tests/access/photo-access.test.ts`: 하객 API를 쿠키 없이·끝난 접근 정보로·다른 출처에서 부르면 거절, memory 모드 올리기는 MODE_CLOSED(FR10.2), 남의 guestId를 실어도 자기 사진으로 저장, 대기·거절 사진의 photoId·주소가 모음·올리기 응답·C9 어디에도 없음(AC5.2.1, AC5.2.3), 관리 API를 하객 쿠키로·로그인 없이·끝난 세션으로·다른 출처에서 부르면 거절(FR11.2).
- [ ] `tests/http/routes.test.ts`: 정상 응답 모양, 10MB+1바이트 파일은 다 받기 전에 TOO_LARGE, 파일 두 개 거절, 필드 순서가 틀리면 INVALID_INPUT, 없는 photoId는 NOT_FOUND, 잘못된 to·status는 INVALID_INPUT.
- 스토리: US5.1, US5.2, US5.3

### Step 15: 서버 조립과 정원 실시간 테스트
- [ ] `units/u5-photos/server/u5-server-module.ts`: U5의 서버 조각 하나. C1·C2(읽기와 스위치)·C6과 저장소를 받아 C9, C7 단계, C5 기록 수, 하객·관리 API 등록, 닫기를 준다. 시작 때 데이터를 읽지 않는다(W7). 저장소 설정이 없으면 "꺼짐"으로 조립하고 사진 요청은 하객·관리자 확인과 출처 확인 뒤 STORAGE_UNAVAILABLE로 답한다. 이때 `photos.storage_unconfigured`(수준 error)를 남기고 정원은 그대로 뜬다.
- [ ] `apps/web/server/compose.ts`: U4 다음에 U5를 만들고 U1의 C1, U3의 C2(`gardenState`)·C6을 넘긴다. U5 삭제 단계를 U3 삭제 등록에, 기록 수 칸을 U3에 등록한다. `deletion.steps_registered` 로그에 `photos.photos`가 함께 나온다. 저장소는 `ComposeOptions`로 받는다(테스트는 메모리 저장소). 규칙은 넣지 않는다.
- [ ] `apps/web/server/main.ts`: `BUCKET_NAME`, `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`(없으면 `auto`)을 읽어 Tigris 저장소를 만든다. 모두 없고 `PHOTO_STORAGE=memory`면 메모리 저장소(각자 컴퓨터용), 그 밖에는 저장소 없음으로 U5가 꺼진다.
- [x] `.env.example`에 위 이름과 `PHOTO_STORAGE`를 값 없이 더한다. (자동 모드 규칙이 이 파일 읽기를 막아 사람이 직접 더하고 커밋했다, `da39c80`.)
- [ ] `tests/realtime/garden-keeps-moving.test.ts`: 하객 두 명이 연결한 채로 다른 하객이 큰 사진 두 장을 동시에 올리고 세 번째·네 번째가 기다리는 동안에도 두 하객이 서로의 움직임을 받음(BR2.7, team.md 실시간 테스트). 사진 받기 스위치를 바꾸면 두 하객에게 정원 상태 변경이 감(AC5.3.1).
- [ ] `tests/access/photos-off-composed.test.ts`: 저장소 설정 없이 조립하면 서버가 뜨고 정원이 돌며, 사진 API는 확인 뒤 STORAGE_UNAVAILABLE, C9은 STORAGE_UNAVAILABLE, 삭제 단계는 기록만 지우지 않고 실패로 답함(파일을 못 지우므로).
- 스토리: US5.1, US5.2, US5.3, US8.2

### Step 16: 화면 조각과 화면 테스트
- [ ] `units/u5-photos/client/`: `photos-api.ts`(모음 읽기, 올리기는 진행률을 받으려고 XMLHttpRequest로 보냄, uploadKey·consent·파일 순서), `image-prep.ts`(원본 검사 10MB·JPG·PNG·HEIC, 회전 표시를 적용해 그림으로 읽고 긴 변 1600px로 줄여 JPEG로 바꿈, HEIC를 읽지 못하면 "이 브라우저에서는 이 사진을 올릴 수 없어요. 다른 사진을 골라 주세요"), `photo-sheet-store.ts`(30초 새로 읽기, 시트를 닫거나 앱이 가려지면 멈추고 다시 보이면 한 번 읽기, 같은 photoId의 주소가 만료 전이면 바꾸지 않음), `PhotoSheet.tsx`(G11), `PhotoGrid.tsx`(3열, 축소판, 늦게 불러오기), `PhotoViewer.tsx`(크게 보기, 화면용 사진), `UploadPanel.tsx`(동의 체크, 사진 고르기는 `accept="image/*"`, 진행 막대와 퍼센트, 받기 멈춤 안내), `UploadStatus.tsx`(성공·실패·다시 시도, UI-001 상태 아이콘), `copy.ts`(문구는 기능 설계와 mockups G11 그대로), `photos.css`(Paper 시트, 동작 줄이기), `register-guest-pieces.ts`(C4에 아이콘 없는 "사진" 버튼과 시트 등록, memory 모드에서 숨김). 누를 수 있는 요소에 `data-testid`를 둔다.
- [ ] 관리 화면 조각: `client/admin/PhotosTab.tsx`(A4: 사진 받기 스위치, 대기·승인·거절 묶음과 개수, 크게 보기, 승인·거절·내리기·다시 승인, 빈 묶음 문구), `client/admin/photos-admin-api.ts`, `client/admin/photos-tab.ts`(C5 탭 등록 값, id `photos`), `client/admin/photos-tab.css`.
- [ ] `apps/web/client/main.tsx`에 `registerU5GuestPieces(slots)` 한 줄, `apps/web/admin/main.tsx`의 탭 목록에 사진 탭 하나를 더한다(조립만).
- [ ] `tests/client/*.test.tsx`: 동의 전 "사진 고르기" 비활성(AC5.1.1), 10MB 초과·다른 형식 안내(AC5.1.2), HEIC를 못 읽으면 다른 사진 안내, 받기 멈춤 안내(AC5.3.1), 실패 뒤 "다시 시도"가 같은 uploadKey를 보냄(AC5.1.4), 성공하면 동의와 고른 사진이 비워짐, 30초 새로 읽기와 시트를 닫으면 멈춤, 주소가 같으면 그림을 다시 받지 않음, 모음이 비면 "아직 정원에 걸린 사진이 없어요", 처음 읽기 실패면 "다시 시도", 대기 사진이 모음에 없고 대기 수만 보임, 관리 탭의 승인·거절·내리기·다시 승인·스위치·세션 끝남.
- 스토리: US5.1, US5.2, US5.3

### Step 17: 번들 검사
- [ ] `tests/build/bundles.test.ts`: 하객 화면 진입이 가져오는 파일 안에 U5 관리 탭(`client/admin/`)과 서버 코드, sharp·S3 패키지, Tigris 비밀값 이름(`AWS_SECRET_ACCESS_KEY` 등)이 없음, 관리 화면 진입도 서버 코드와 비밀값 이름이 없음(project.md Forbidden, 인프라 설계 cicd-pipeline.md 지킴 검사).
- [ ] `tests/build/assets.test.ts`: U5 화면 코드가 가리키는 그림 ID가 카탈로그에서 approved인 UI-001뿐임(project.md Forbidden).
- 스토리: US5.1, US5.2, NFR2, NFR3

### Step 18: 컨테이너에서 이미지 도구 확인
- [ ] `npm run build` 뒤 `node -e` 한 줄로 빌드한 서버가 sharp를 불러 JPEG·PNG를 읽는지 확인하는 `scripts/check-sharp.mjs`를 `units/u5-photos/scripts/`에 두고, `unit-test-instructions.md`와 `docs/setup/`에 컨테이너 안에서 돌리는 방법을 적는다(인프라 설계 cicd-pipeline.md 4단계). Docker를 이 컴퓨터에서 돌릴 수 없으면 돌리지 않은 것으로 기록한다.
- 스토리: US5.1

### Step 19: 문서와 마무리
- [ ] `units/u5-photos/README.md`: 폴더 구조, 다른 Unit이 C9을 쓰는 법, 저장소 설정과 꺼짐, 자리·기다림 규칙, 로그 사건 이름.
- [ ] `docs/setup/tigris-photos.md`: 미리보기와 운영 앱에서 Fly 명령으로 버킷 만들기, 공개 읽기 꺼짐 확인, `AWS_REGION` 확인, 비밀값은 Fly에만 둔다는 점(인프라 설계 cicd-pipeline.md "처음 한 번").
- [ ] 바꾼 파일에 `npx prettier --write`를 돌린다.
- [ ] `npm run lint`, `npm run typecheck`, `npm run test:u5`, `npm run test:u1`, `npm run test:u2`, `npm run test:u3`, `npm run test:u4`, `npm run build`를 돌려 모두 통과하는지 본다.
- [ ] 바꾼 파일만 골라 `u5/photos`에 커밋한다(영어 메시지). 브랜치를 올리고 PR을 여는 일은 사람이 하라고 할 때 한다.
- 스토리: 전체

## 스토리와 단계

| 스토리 | 단계 |
|---|---|
| US5.1 동의하고 사진 올리기 | 2, 3, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18 |
| US5.2 사진을 확인하고 승인하기 | 2, 3, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17 |
| US5.3 새 사진 받기를 잠시 멈추기 | 7, 8, 10, 13, 14, 15, 16 |
| US8.2 요청 받은 하객 기록 지우기(U5 단계) | 2, 3, 7, 8, 9, 11, 12, 13, 15 |

## 결정과 확인할 점

- 계약 PR(Step 1~5)은 기능 설계 "공유 계약과 다른 폴더에 필요한 변경" 1~2번 그대로다. 진용이 확인한 뒤 squash 병합한다.
- 하객 API 주소는 `GET /api/photos`, `POST /api/photos`, 관리 API는 `GET /admin/api/photos`, `POST /admin/api/photos/:photoId/review`, `POST /admin/api/photos/uploads`로 정한다(기능 설계가 코드 생성에 맡겼다). 파일은 multipart 한 요청으로 보낸다.
- 저장소 설정이 없을 때 U5만 꺼지고 정원은 뜨는 방식은 project.md Mandated "한 Unit이 자기 데이터를 못 쓰면 그 기능만 끄고 서버는 띄운다"의 취지를 따른 것이다. 각자 컴퓨터에서는 `PHOTO_STORAGE=memory`로 메모리 저장소를 쓴다.
- 서명된 주소가 Tigris에서 실제로 열리는지, Fly 프록시가 10MB 본문을 통과시키는지, `AWS_REGION`이 들어오는지는 미리보기 배포에서 처음 확인한다(인프라 설계 Assumptions). 이 단계의 테스트는 메모리 저장소와 S3 클라이언트 흉내로만 확인한다.
- 사진 아이콘이 승인되면 `register-guest-pieces.ts`에 아이콘 ID를 넣는 작은 PR을 따로 낸다(기능 설계 [Q4] C).
- CI 작업 흐름 파일(`.github/workflows/`)은 아직 없다. U5도 CI 파일을 만들지 않고 검사 명령은 Step 4, Step 19와 `unit-test-instructions.md`에 둔다.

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
