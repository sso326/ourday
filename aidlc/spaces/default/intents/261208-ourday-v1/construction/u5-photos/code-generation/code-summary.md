# U5 사진 코드 요약

## 무엇을 만들었나

- 사진 올리기(US5.1): 하객이 동의한 뒤 사진을 한 장씩 올린다. 브라우저는 JPG·PNG·HEIC 10MB 이하를 고를 수 있고, HEIC는 브라우저에서 JPEG로 바꿔 보낸다. 서버는 첫 바이트로 JPEG·PNG만 받는다. multipart는 `uploadKey`, `consent`, 파일 순서로 보낸다. 서버 검사 순서는 하객 → 같은 올리기 → 모드 → 스위치 → 동의 → 1분 5장 → 서버 자리(2자리, 대기 2, 10초)이고, 파일은 자리를 얻은 뒤에만 읽는다(BR1.4, BR2.7). sharp로 회전을 바로잡고, 긴 변 1600px 표시용과 400px 썸네일 JPEG을 만든다. 사진 정보는 남기지 않고 원본도 저장하지 않는다.
- 검토와 승인(US5.2): 관리 화면 "사진" 탭(C5, order 50)에서 대기·승인·거절 묶음을 보고 승인, 거절, 내리기를 한다. 승인 전과 거절된 사진은 어떤 하객 응답에도 들어가지 않는다. 올린 하객 본인도 자기 대기 사진은 개수로만 본다.
- 받기 멈추기(US5.3): 관리 탭 스위치는 U3의 정원 상태(C2 `setPhotoUploadsOpen`)를 바꾸고, 정원에 있는 하객에게 `gardenStateChanged`가 간다. 멈춘 동안 사진 시트는 올리기 부분 대신 안내만 보인다.
- 사진 보기: 사진 시트는 열 때와 열어 둔 동안 30초마다 승인된 사진을 다시 읽는다(BR5.5). 하객에게는 최근 승인한 200장까지만 준다. 주소는 Tigris 비공개 버킷의 SigV4 서명 주소이고, 현재 10분 구간의 시작 시각에 900초로 서명한다. 앞으로의 시각으로는 서명하지 않는다.
- 하객 삭제(US8.2의 U5 몫): C7 `photos.photos` 단계(order 50)가 하객 한 명의 기록과 파일 두 개씩을 지운다. 전체 삭제는 `photos/` 아래 파일을 모두 지우며, 기록 없이 남은 파일도 포함한다. C5 기록 수 칸 "사진"은 상태와 관계없이 센다.
- C9 `PhotosReader`: 승인된 사진만 승인 순서대로 준다. 영구 주소는 주지 않는다.
- 저장소 설정이 없을 때: U5만 꺼진 채 서버가 뜨고(`photos.storage_unconfigured`, error, 이유 포함), 사진 API는 하객·관리자·출처 확인을 거친 뒤 503 `STORAGE_UNAVAILABLE`로 답한다. 정원 입장과 움직임은 그대로 된다. `PHOTO_STORAGE=memory`면 각자 컴퓨터용 메모리 저장소를 쓴다. 배포 환경(`NODE_ENV=production`)에서는 메모리 저장소를 받지 않고 U5를 끈다.
- 계약 PR(Step 1~5, `main`에 `75218e6`, PR #19로 squash 병합): C9 계약 파일, 행동 모음 버튼 아이콘을 선택 항목으로 바꾼 C4 변경, U1 셸.

## 바꾼 파일

### 계약 PR(병합됨, `75218e6`)
- 새 파일: `shared/contracts/photos-read.ts`, `shared/contracts/photos-read.test.ts`, `units/u1-first-slice/tests/contracts/c4-icon-optional.test.ts`, `units/u1-first-slice/tests/client/c4-icon-optional.test.tsx`
- 수정: `shared/contracts/guest-app-slots.ts`, `units/u1-first-slice/client/shell/GuestAppShell.tsx`

### U5 Unit 작업(로컬 브랜치 `u5/photos`, 커밋 `7f448fe`, `b0c2233`, Unit 끝 검토 뒤 고친 `28af240`, push 안 함)
- 새 폴더 `units/u5-photos/`:
  - `domain/` 7개: 형식 판별, 크기 상한, 검토 상태 길, 줄이기 계산, 서명 구간, 1분 5장, 올리기 패널 상태
  - `server/` 21개: 저장소(Tigris·메모리), sharp 처리기, 처리 자리, 올리기·검토·읽기 서비스, 삭제 단계, 기록 수, C9, HTTP 경로, 서버 모듈, `server/db/migrations/0005_u5_photos.sql`
  - `client/` 15개: 사진 시트, 올리기 패널, 사진 모음·크게 보기, 이미지 준비(HEIC 변환), 하객 조각 등록, `client/admin/` 관리 탭
  - `scripts/check-sharp.mjs`: 컨테이너에서 sharp가 JPEG·PNG를 다루는지 확인하는 스크립트
  - `tests/` 55개: 테스트 파일 35개와 도우미(Unit 끝 검토 뒤 테스트 파일 2개와 도우미 1개를 더함)
  - `README.md`
- 조립: `apps/web/server/compose.ts`, `apps/web/server/main.ts`, `apps/web/server/photo-storage-config.ts`(저장소 설정 읽기, `28af240`에서 `main.ts`에서 옮김), `apps/web/server/migrations.ts`, `apps/web/vite.config.ts`, `apps/web/client/main.tsx`, `apps/web/admin/main.tsx`
- 패키지: `package.json`(sharp, @fastify/multipart, @aws-sdk/client-s3, @aws-sdk/s3-request-presigner, `test:u5`), `package-lock.json`
- 문서: `docs/setup/tigris-photos.md`(버킷 두 개 만들기와 비밀값 넣기)
- 다른 Unit 테스트(`b0c2233`, 진용 확인 필요): `units/u2-guest-entry/tests/db/migrations.test.ts`, `units/u3-admin-core/tests/db/migrations.test.ts`, `units/u3-admin-core/tests/build/admin-bundle.test.ts`. 마이그레이션 목록에 `0005_u5_photos`를, 관리 번들 허용 목록에 U5 관리 탭 파일을 더했다. 목록이 정확히 같은지 비교하는 검사는 그대로다.

## 중요한 구현 결정

- sharp는 1스레드, 캐시 끔, 입력 1000만 화소 상한으로 쓴다. PNG는 줄여 읽기가 안 되므로 상한을 넘으면 풀기 전에 `INVALID_FORMAT`으로 거절한다.
- 한 하객의 올리기와 삭제는 키별 대기열로 차례로 처리한다. 삭제는 진행 중인 올리기를 기다린 뒤 그 사진까지 지운다. 처리 중에 지워진 하객의 사진은 기록도 파일도 남지 않는다(`CREDENTIAL_REVOKED`).
- 파일 두 개를 먼저 저장하고 기록을 남긴다. 기록을 못 남기면 두 파일을 지우고, 그것도 못 하면 `photos.orphan_file`로 알린다(BR2.5, BR2.6).
- 1분 5장 횟수와 처리 자리는 메모리에만 둔다. 테이블을 더하지 않았다.
- 요청 몸통의 guestId는 읽지 않는다. 늘 C1으로 확인한 하객의 사진으로 저장한다.
- 로그에는 monitoring-design.md의 사건 이름만 쓰고 닉네임, 파일 이름, 서명 주소, 사진 내용은 남기지 않는다.
- Tigris 비밀값은 서버 환경 변수에서만 읽는다. 빌드 검사가 두 브라우저 묶음에 `@aws-sdk`, sharp, 비밀값 이름이 없는지 확인한다.
- 그림은 approved인 UI-001만 쓴다. 사진 버튼과 관리 탭 칩은 글자만 보인다.
- U5 코드는 다른 Unit 폴더를 가져오지 않는다. 예외는 U4와 같은 테스트 도우미 `tests/support/admin-account-command.ts` 한 곳이다.

## 테스트

- `npm run test:u5`: 파일 35개, 테스트 222개 통과(Unit 끝 검토 전 33개·203개에서 파일 2개·테스트 19개 늘었다). 수용 기준(US5.1~US5.3, US8.2의 U5 몫), 계약(C2·C5·C7·C9·C4), 접근 권한, 실시간(큰 사진 두 장을 처리하고 두 장이 기다리는 동안에도 두 하객이 서로의 움직임을 받는지), 도메인, 저장소, 서비스, 화면, 빌드, 파일 받기 60초 제한, 저장소 설정 테스트가 들어 있다.
- 다른 Unit: `test:u1` 295개, `test:u2` 126개, `test:u3` 262개, `test:u4` 199개 모두 통과(Unit 끝 검토 뒤 다시 돌림).
- `npm run lint`, `npm run typecheck`, `npx prettier --check`(바꾼 파일), `npm run build` 통과. `dist/migrations/0005_u5_photos.sql`이 빌드에 들어간다. 빌드한 `dist/main.js`는 `NODE_ENV`를 실행할 때 읽는다(빌드가 값을 박아 넣지 않음). 500kB 덩어리 경고는 원래 있던 U1 `garden-scene` 것이다.
- `node units/u5-photos/scripts/check-sharp.mjs`: 이 컴퓨터에서 통과(sharp 0.35.6, libvips 8.18.8).
- 고친 테스트: `c7-deletion-step.test.ts`가 같은 밀리초에 올린 두 장의 지우는 순서를 고정된 것으로 보고 있어서, 테스트 시계를 1초 넘겨 순서를 정했다. 제품 코드는 바꾸지 않았다.

## 써 두었지만 이 단계에서 돌리지 않은 것

- 컨테이너 안 sharp 확인(Step 18): Docker 엔진이 꺼져 있어 `docker build -t ourday-check . && docker run --rm -i ourday-check node --input-type=module - < units/u5-photos/scripts/check-sharp.mjs`를 돌리지 못했다.
- 실제 Tigris 연결: 테스트는 S3 호출을 가짜로 두고 버킷, 키, 서명 시각, 900초만 확인한다. 실제 버킷은 미리보기 배포에서 `docs/setup/tigris-photos.md` 5단계로 확인한다.
- 실제 느린 휴대폰 연결에서 60초 제한이 어떻게 보이는지: 테스트는 손으로 움직이는 타이머와 멈춘 HTTP 본문으로만 확인했다. 미리보기 배포에서 실기기로 본다.
- 휴대폰 손 점검(Q6 기기 목록): 배포 뒤 사람이 한다. HEIC 변환과 `accept="image/*"`는 실기기 확인이 필요하다.
- CI: 저장소에 CI 설정이 없어 PR 자동 검사로 돌린 것은 없다.

## 계획과 다른 점

1. Step 15의 `.env.example`에 이름 더하기는 하지 못했다. 자동 모드 규칙이 `.env.*` 읽기를 막는다. 더할 이름은 `BUCKET_NAME`, `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `PHOTO_STORAGE`이고 값은 비워 둔다. Unit 끝 검토 뒤 고치는 동안 사람이 `da39c80`(`chore: add U5 photo storage names to .env.example`)을 같은 브랜치에 커밋했다. 이 단계는 그 파일을 읽지 않았으므로 내용은 확인하지 않았다(6줄 추가). 사람이 더한 것이므로 계획 상자는 그 커밋을 적고 체크했다.
2. `composeServer`는 `photoStorage`를 넘길 때만 U5를 조립한다. `undefined`면 조립하지 않고 `null`이면 꺼진 상태로 조립한다. U1~U4 테스트가 지금의 삭제 단계와 기록 수 목록을 그대로 보게 하려는 것이다.
3. multipart 필드가 없거나 순서가 틀리면 `INVALID_INPUT`으로 답한다.
4. 관리 사진 목록 응답에 `uploadsOpen`을 더했다. C2에서 읽는 값이고 따로 저장하지 않는다.
5. 관리 탭은 C5가 에셋 주소를 주지 않아 글자 칩만 쓴다.
6. 메모리 저장소 주소(`memory://…`)는 브라우저에서 열리지 않아 각자 컴퓨터에서는 사진 자리가 깨져 보인다.
7. 데이터베이스 실패도 `photos.store_failed`에 `operation: 'record.*'`로 남긴다. 모니터링 설계에는 `put`·`sign`·`delete`만 있다.
8. C1이 모르는 하객의 사진은 닉네임이 빈 문자열로 나간다.
9. Docker 확인 명령을 표준 입력 방식으로 바꿨다. 운영 이미지에 `units/`가 없어서 원래 명령은 돌지 않는다. `unit-test-instructions.md`도 고쳤다.
10. Tigris 클라이언트는 Tigris 문서대로 `forcePathStyle: false`다.
11. `photos.upload_rejected`에는 `code`만 남긴다. `photos.busy`는 info 수준이다.
12. `RATE_LIMITED`를 받으면 실패 상태가 아니라 동의 상태로 돌아가 안내만 띄운다. 다시 시도 버튼은 없다.
13. U5가 꺼져 있으면 사진 받기 스위치를 포함한 관리 사진 API가 모두 `STORAGE_UNAVAILABLE`로 답한다.
14. `assets.test.ts`의 그림 경로 검사에서 `'photo.jpg'`를 뺐다. multipart 파일 이름이지 에셋이 아니다.
15. Context7은 API 키 오류로 쓰지 못했다. sharp, @fastify/multipart, AWS SDK는 패키지 README와 타입 정의로, Tigris는 docs.fly.io/tigris(2026-12-15)로 확인했다.
16. 계획 밖의 U2·U3 테스트 세 파일 수정은 따로 커밋했다(`b0c2233`).

## Unit 끝 검토 뒤 고친 것

Unit 끝 승인에서 두 사람이 Request Changes를 고르고 네 가지를 고치라고 했다. 기능 설계(BR2.7, BR5.5)와 인프라 설계(동시 처리 상한, 서버 시작, 모니터링, CI/CD 실패 상황)를 먼저 고쳐 다시 검토받았다(READY). 코드는 커밋 `28af240` 하나에 담았다(`u5/photos`, push 안 함). 다시 짓지 않았고 계획도 고쳐 쓰지 않았다.

### 1. 파일 받기 60초 제한(BR2.7, 검토 R-01)

- 자리를 얻은 뒤 파일이 60초 안에 다 오지 않으면 받기를 멈춘다. 아무것도 저장하지 않고 자리를 돌려준 뒤 `UPLOAD_BUSY`(503, retryable true)로 답한다. 오류 코드는 새로 만들지 않았다.
- 제한은 `upload-service.ts`의 `readWithDeadline`이 건다. 자리를 얻은 직후 타이머를 걸고, 라우트가 넘긴 `readFile(signal)`과 경주시킨다. 60초가 먼저 오면 결과를 정한 뒤 `AbortController`를 끊는다. 늦게 끝난 읽기는 기다리지 않고 버린다. 성공, 오류, 시간 초과 어느 쪽이든 `finally`에서 타이머를 지운다.
- 받기를 멈추는 일은 `photo-routes.ts`의 `readFile`이 한다. 신호가 끊기면 파일 스트림을 `destroy`하고(그러면 multipart 파서가 요청을 떼어 낸다), 요청 자체도 `unpipe`하고 `pause`해서 더는 메모리에 쌓지 않는다. 본문을 다 읽지 않았으므로 답에는 `connection: close`가 붙고 답을 보낸 뒤 연결이 닫힌다. 파일 부분의 머리가 아직 안 온 채 멈춰도 같은 길로 끝난다.
- 자리는 `upload-service.ts` `run()`의 `finally { slot.lease.release() }` 한 곳에서 돌려준다. 시간 초과, 하객 연결 끊김(읽기 오류, `INTERNAL`), 처리 오류, 성공이 모두 이 한 곳을 지난다. `release()`는 두 번 불려도 아무 일을 하지 않는다.
- 로그는 `photos.read_timeout`(warn)이고 `receivedBytes`만 남긴다. 값은 multipart 파서가 그 파일 부분에서 받은 바이트 수(`bytesRead`)다. 하객 id, 닉네임, 파일 이름, 주소는 넣지 않는다.
- 시간 초과는 1분 5장에 세지 않는다. 저장에 성공한 사진만 센다(BR2.3).
- 타이머는 U5가 이미 쓰던 `Schedule` 주입을 그대로 쓴다. `u5-server-module.ts`가 받은 `schedule`을 자리 대기와 함께 올리기 서비스에도 넘긴다. 테스트는 손으로 움직이는 타이머를 써서 60초를 기다리지 않는다.
- 바꾼 파일: `units/u5-photos/domain/photo-limits.ts`(`FILE_READ_DEADLINE_MS`), `server/records/upload-service.ts`, `server/http/photo-routes.ts`, `server/u5-server-module.ts`, `server/logger.ts`(사건 이름 목록 주석).
- 테스트: `tests/services/upload-service.test.ts`에 6개(멈춘 본문이 60초에 끊기고 59.999초에는 끊기지 않음, 로그가 warn이고 `{ event, receivedBytes }`뿐, 멈춘 두 올리기가 끊기면 기다리던 세 번째가 그 자리를 받아 저장됨, 시간 초과 뒤 늦게 온 파일은 저장되지 않음, 시간 초과 세 번 뒤에도 5장을 올릴 수 있음, 정상 올리기 뒤 타이머가 남지 않음)와 기존 오류 테스트에 타이머 확인 하나. `tests/http/read-deadline.test.ts`에 2개(실제 HTTP로 필드와 파일 앞 64KB만 보내고 멈추면 503 `UPLOAD_BUSY`와 `connection: close`, 자리 0, 저장 없음, 로그에 파일 이름과 닉네임 없음. 그 뒤 다음 올리기는 200).

### 2. 배포 환경에서 메모리 저장소 거부(검토 R-04, R-06)

- 저장소를 고르는 코드를 `apps/web/server/main.ts`에서 새 파일 `apps/web/server/photo-storage-config.ts`로 옮겼다. `main.ts`는 가져오기만 해도 서버가 뜨기 때문이다. `readPhotoStorageConfig(env)`는 환경 변수 객체를 인자로 받으므로 테스트가 가짜 환경을 넘긴다.
- 배포 환경 신호는 `NODE_ENV === 'production'`이다. 저장소 안에 있는 환경 신호는 이것 하나다. `Dockerfile`이 `ENV NODE_ENV=production`을 두고, Fly 앱 두 개(미리보기, 운영)가 같은 이미지를 돌린다. 각자 컴퓨터에서는 `NODE_ENV`가 없거나 다른 값이라 `PHOTO_STORAGE=memory`가 그대로 된다. 이 내용은 `photo-storage-config.ts`와 `main.ts` 머리 주석에도 적었다.
- 고르는 규칙: Tigris 이름 네 개가 다 있으면 Tigris(어느 환경이든). 네 개가 다 없고 `PHOTO_STORAGE=memory`면 배포 환경이 아닐 때만 메모리 저장소. 배포 환경이면 U5를 끄고(`STORAGE_UNAVAILABLE`) `photos.storage_unconfigured`를 error 수준으로 남기며 `reason: 'memory-store-refused-in-deployed-environment'`만 붙인다. 그 밖에는 U5를 끈다.
- 이유는 `photoStorageOf`가 돌려주고 `main.ts` → `composeServer`(`photoStorageOffReason`) → U5 서버 모듈(`storageOffReason`)로 넘어가 U5가 남기는 로그 한 줄에 들어간다. 로그가 두 번 나가지 않는다.
- 바꾼 파일: `apps/web/server/photo-storage-config.ts`(새 파일), `apps/web/server/main.ts`, `apps/web/server/compose.ts`, `units/u5-photos/server/u5-server-module.ts`.
- 테스트: `tests/config/photo-storage-config.test.ts`에 6개(이름 네 개 → Tigris, 배포 환경이고 `PHOTO_STORAGE=memory`가 함께 있어도 Tigris, `NODE_ENV`가 없거나 production이 아니면 메모리, production이면 꺼짐과 이유, 아무것도 없으면 꺼짐, 일부 이름만 있으면 꺼짐이고 이유에 값이 없음, production만 배포 환경으로 봄, 조립한 서버가 꺼진 채 뜨고 error 로그가 `{ event, reason }`뿐이며 사진 API가 `STORAGE_UNAVAILABLE`). 테스트는 도우미 `tests/support/app-storage-config.ts`로 apps/web 파일을 가져온다.

### 3. 하객 사진 모음 200장 상한과 닉네임 동시 조회(BR5.5, 검토 R-05)

- 하객 사진 시트에는 최근 승인한 사진 200장까지만 준다. 상한은 데이터베이스 질의의 `LIMIT`로 건다(`photo-repository.ts`의 새 `listLatestApproved(limit)`, `ORDER BY approved_at DESC, photo_id DESC LIMIT $1`). 다 읽은 뒤 자르지 않는다. 순서는 전과 같다(최근 승인 먼저). 새 테이블이나 열은 없고 기존 색인 `(status, approved_at)`을 쓴다.
- 관리 목록과 C9 `listApprovedPhotos`는 그대로 상한 없이 모두 준다.
- 닉네임은 C1 `getGuest`를 하객마다 차례로 부르던 것을, 겹치지 않는 하객마다 한 번씩 `Promise.all`로 동시에 부르게 바꿨다. C1에서 이 용도로 쓸 수 있는 것은 `getGuest(guestId)`뿐이다(`listGuests`는 관리자 id가 필요하다). 모르는 하객은 빈 닉네임, 그 밖의 C1 실패는 읽기 실패라는 동작은 그대로다. 같은 함수를 쓰므로 하객 모음, C9, 관리 목록이 모두 동시 조회가 된다.
- 바꾼 파일: `units/u5-photos/domain/photo-limits.ts`(`GUEST_COLLECTION_MAX`), `server/records/photo-repository.ts`, `server/records/photo-reads.ts`.
- 테스트: `tests/services/review-and-reads.test.ts`에 4개(승인 사진 201장이면 하객 모음은 최근 200장이 최근 순으로 오고 가장 오래된 한 장이 빠짐, C9와 관리 목록은 201장, 하객 모음과 C9 모두 하객마다 `getGuest` 한 번이고 세 번이 동시에 진행 중, 여러 하객 중 한 명의 C1 실패가 읽기 실패로 이어짐). `tests/repositories/photo-repository.test.ts`에 1개(`listLatestApproved`가 최근 N장만 최근 순으로 읽고 대기 사진은 빼며, 데이터베이스 실패는 `INTERNAL`).

### 문서

- `units/u5-photos/README.md`(저장소 설정과 꺼짐, 올리기 순서의 60초 제한, 시트 200장 상한과 닉네임 동시 조회, 로그 표의 `photos.read_timeout`)와 `docs/setup/tigris-photos.md`(4단계 규칙 표에 `NODE_ENV=production` 줄과 `reason` 값)를 고친 코드에 맞췄다. 같은 커밋에 들어 있다.

### 4. `.env.example`

- 자동 모드 규칙이 `.env.*` 읽기를 막으므로 이 단계는 어떤 방법으로도 그 파일을 읽거나 쓰지 않았다. 고치는 동안 사람이 `da39c80`으로 이름을 더해 커밋했다(위 "계획과 다른 점" 1).

### 이 고침에서 새로 생긴 다른 점

17. `photos.storage_unconfigured`의 `reason`은 배포 환경 메모리 저장소 말고도 모든 꺼짐 경우에 붙는다(`not-configured`, `tigris-settings-incomplete`). 값은 늘 정해진 낱말이고 설정값은 들어가지 않는다. 모니터링 설계는 배포 환경 메모리 저장소의 경우만 적었다. 조립 코드가 이유를 넘기지 않으면(테스트 서버의 `storage: null`) 전처럼 `reason` 없이 남는다.
18. 설정 고르기의 꺼짐 상태는 이제 이유를 갖는다(`{ kind: 'none', reason }`). Tigris 이름이 일부만 있을 때 U5를 끄는 동작은 전과 같다.
19. `UploadRequest`가 바뀌었다. `readFile`이 `AbortSignal`을 받고, 받은 바이트 수를 알려 주는 `receivedBytes()`가 더해졌다. U5 안쪽 모양이고 계약은 아니다.
20. `ComposeOptions`에 `photoStorageOffReason`, U5 서버 모듈에 `storageOffReason` 선택 항목을 더했다. `compose.ts`는 공유 파일이므로 진용 확인이 필요하다.
21. 60초는 자리를 얻은 순간부터 파일 끝과 그 뒤의 "파일이 하나뿐인지" 확인까지 센다. 파일 부분 머리를 기다리는 시간도 들어간다.
22. 하객 연결이 중간에 끊기는 경우는 전처럼 `photos.store_failed`(`operation: 'upload'`)와 `INTERNAL`로 끝난다. 자리는 같은 `finally`에서 돌려준다.
23. 실제 HTTP 제한 테스트는 `compose.ts`를 쓰지 않고 U5 라우트를 따로 띄운 Fastify(127.0.0.1)에 서비스 하네스를 붙여 돌린다. `compose.ts`는 U5에 타이머를 넘기지 않기 때문이다. 이 테스트의 `receivedBytes`는 시점에 따라 달라서 숫자이고 보낸 64KB 이하인지만 본다.
24. 여러 하객 중 C1이 실패한 하객이 둘 이상이면 하객 id 순서에서 처음 실패한 결과를 돌려준다. 나머지 하객도 이미 동시에 물었다.
25. 테스트 도우미 `tests/support/app-storage-config.ts`는 U5 테스트가 apps/web을 가져오는 세 번째 자리다(`app-composition.ts`, `app-migrations.ts`와 같은 방식, 그 줄에만 린트 예외와 이유를 달았다).
