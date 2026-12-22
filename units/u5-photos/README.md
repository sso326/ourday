# U5 사진 (u5-photos)

하객이 동의하고 사진을 올리는 일(US5.1), 관리자가 사진을 확인해 승인·거절하는 일(US5.2), 새 사진 받기를 잠시 멈추는 일(US5.3), 하객 기록을 지울 때 그 하객의 사진 파일과 기록을 함께 지우는 단계(US8.2의 U5 몫)를 맡는다. 다른 Unit 폴더의 코드는 가져오지 않는다. 받는 것도 주는 것도 `shared/contracts`의 계약 모양뿐이다.

## 폴더 구조

```
domain/                    서버와 화면이 함께 쓰는 순수 규칙
  photo-limits.ts          10MB, 1천만 화소, 1600px·400px, uploadKey 모양 같은 숫자와 판정
  photo-format.ts          머리 바이트로 형식 판단, 서버가 받는 형식(JPEG·PNG), 고른 파일 확인
  upload-limit.ts          하객마다 1분에 5장(BR1.4)
  photo-review.ts          상태 전환표(대기·승인·거절)와 바뀌는 필드(BR4.2)
  signing-window.ts        10분 구간으로 맞춘 서명 시각, 유효 900초
  resize.ts                비율을 지키며 안쪽에 맞추기
  upload-panel.ts          하객 올리기 칸의 상태와 사건(닫힘·준비·동의·올리는 중·끝·실패)
server/
  db/                      0005 마이그레이션(photo 테이블), 데이터베이스 모양
  storage/                 PhotoStorage 모양, Tigris 구현, 메모리 구현, 저장소 실패 로그
  image/                   sharp로 회전 바로잡기, 흰 바탕, 1600px·400px JPEG 만들기
  records/                 기록 저장소, 차례 대기열, 처리 자리, 올리기·확인 서비스,
                           하객·관리 목록 읽기, C9 읽기, C7 삭제 단계, C5 기록 수
  http/                    하객 API(/api/photos), 관리 API(/admin/api/photos), 출처 확인, 응답 모양
  clock.ts, logger.ts      시계와 로그 모양(U4와 같은 모양, 가져오지 않음)
  u5-server-module.ts      위 조각을 하나로 묶어 apps/web에 넘긴다
client/                    하객 화면 조각(C4)
  register-guest-pieces.ts C4에 "사진" 버튼(아이콘 없음)과 사진 시트를 등록하는 함수 하나
  photo-sheet-store.ts     시트 상태, 30초마다 다시 읽기, 올리기·다시 시도
  PhotoSheet.tsx           G11 시트, PhotoGrid.tsx, PhotoViewer.tsx, UploadPanel.tsx, UploadStatus.tsx
  photos-api.ts            하객 API 호출(올리기 진행률은 XHR)
  image-prep.ts            브라우저에서 사진을 JPEG로 다시 그리기(HEIC는 브라우저가 읽을 때만)
  copy.ts, photos.css
  admin/                   관리 화면 조각(C5): PhotosTab, 관리 API 호출, 탭 등록 값
scripts/check-sharp.mjs    컨테이너 안에서 sharp가 JPEG·PNG를 읽는지 보는 스크립트
tests/                     계약, 수용 기준, 데이터 구조, 도메인, 저장소, 이미지, 서비스, 접근 권한,
                           API, 화면, 실시간, 번들·에셋 테스트
```

조립은 `apps/web/server/compose.ts`(서버), `apps/web/client/main.tsx`(하객 화면), `apps/web/admin/main.tsx`(관리 화면)에서 한다. 규칙은 조립 코드에 두지 않는다.

## 테스트

```sh
npm run test:u5            # 또는 npx vitest run units/u5-photos
npx vitest run units/u5-photos/tests/build   # 번들·에셋 검사
node units/u5-photos/scripts/check-sharp.mjs # sharp 확인
```

데이터베이스는 메모리에서 도는 PGlite, 저장소는 메모리 저장소, 이미지 처리는 실제 sharp를 쓴다. 테스트 사진은 테스트 안에서 만들고 저장소에 사진 파일을 두지 않는다. 테스트 서버는 `127.0.0.1`에만 바인드한다. 테스트 묶음과 흉내 내기 지침은 AI-DLC 기록의 `unit-test-instructions.md`에 있다.

## 다른 Unit이 C9를 쓰는 법

U6(Festival 큰 화면)과 U7(Memory Garden)은 조립 때 `u5.photosRead`(`PhotosReader`)를 받는다. 두 함수 모두 예외를 던지지 않고 `Result`로 답한다.

```ts
const photos = await u5.photosRead.listApprovedPhotos();
if (!photos.ok) return photos; // STORAGE_UNAVAILABLE(retryable): 사진 없이 진행한다
for (const photo of photos.value) {
  // 승인 순서(먼저 승인한 것부터). url은 15분 안에 끝나는 서명된 주소다.
  // urlExpiresAt이 지나기 전에 다시 읽는다. 주소를 저장해 두지 않는다.
}

await u5.photosRead.countPhotosByGuest(['guest-1']); // { 'guest-1': 대기·승인·거절을 모두 센 수 }
```

- 승인한 사진만 나간다. 대기·거절 사진은 C9로 나가지 않는다(BR8.1).
- `nickname`은 C1에서 읽은 지금 닉네임이다. 지운 하객의 사진은 삭제 단계가 함께 지우므로 남지 않는다.
- 저장소가 설정되지 않았거나 사진 기능이 꺼져 있으면 `listApprovedPhotos`는 `STORAGE_UNAVAILABLE`이다.
- 하객별 수는 C5 기록 수 열 "사진"으로도 등록돼 관리 화면 하객 기록 표에 보인다.

## 저장소 설정과 꺼짐

`apps/web/server/photo-storage-config.ts`가 환경 변수로 저장소를 고르고, `main.ts`가 `composeServer({ photoStorage, photoStorageOffReason })`로 넘긴다. 자세한 준비 절차는 `docs/setup/tigris-photos.md`에 있다.

- Tigris 비밀값 네 개(`BUCKET_NAME`, `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`)가 다 있으면 Tigris. `AWS_REGION`은 없으면 `auto`.
- 넷 다 없고 `PHOTO_STORAGE=memory`면 메모리 저장소(각자 컴퓨터에서 화면을 볼 때만). 배포 환경(`NODE_ENV=production`, `Dockerfile`이 넣는다)에서는 받지 않고 U5를 끈다.
- 그 밖이면 `photoStorage: null`로 조립돼 U5는 "꺼짐"(`u5.photos === 'off'`)이다. `photos.storage_unconfigured`가 error로 이유(`reason`)와 함께 남고 사진 API와 관리 사진 API는 모두 `STORAGE_UNAVAILABLE`(503)로 답한다. 정원 입장, 움직임, 꽃, 관리 화면의 다른 탭은 그대로다.
- 조립에 `photoStorage`를 아예 넘기지 않으면(테스트에서 `undefined`) U5를 조립하지 않는다. U1~U4 테스트가 삭제 단계와 기록 수 목록을 그대로 보게 하려는 것이다.
- 비밀값은 서버에서만 읽는다. 브라우저 번들에는 비밀값 이름도 저장소 SDK도 없다(`tests/build/bundles.test.ts`가 본다).
- 사진 파일 키는 `photos/{photoId}/display.jpg`, `photos/{photoId}/thumb.jpg`다. 버킷은 공개 읽기를 끈다. 화면에는 서버가 서명한 주소만 나간다. 서명 시각은 10분 구간에 맞추고 유효 시간은 900초다. 같은 구간 안에서는 주소가 같아 브라우저가 그림을 다시 받지 않는다.

## 올리기 순서, 자리, 기다림

`POST /api/photos`는 multipart로 `uploadKey`, `consent`, `file` 순서로 받는다. 한 요청 안에서 아래 순서로 확인하고, 앞에서 막히면 파일을 읽지 않는다(BR1.4).

1. 하객 확인(C1). 같은 하객의 일은 `guest:<guestId>` 차례로 하나씩 돈다.
2. 같은 `uploadKey`로 이미 올린 사진이면 다시 처리하지 않고 `alreadyUploaded: true`로 답한다(다시 시도해도 한 장).
3. 정원 모드(Memory Garden이면 `MODE_CLOSED`), 사진 받기 스위치(C2, 꺼져 있으면 `UPLOADS_CLOSED`), 동의(`CONSENT_REQUIRED`), 1분 5장(`RATE_LIMITED`).
4. 처리 자리. 동시에 두 장만 처리하고 두 요청까지 기다린다. 10초 안에 자리가 나지 않거나 기다림 줄이 차면 `UPLOAD_BUSY`(503, retryable).
5. 파일 읽기. 자리를 얻은 뒤 60초 안에 파일이 다 와야 한다. 넘으면 받기를 멈추고(파일 스트림을 끊고 요청을 떼어 멈춤) 아무것도 저장하지 않은 채 자리를 돌려주며 `UPLOAD_BUSY`(503, retryable)로 답한다. 이 시간 초과는 1분 5장에 세지 않는다. 10MB를 넘으면 `TOO_LARGE`(413), JPEG·PNG가 아니거나 1천만 화소를 넘거나 깨졌으면 `INVALID_FORMAT`(415). 화소 상한은 해독 전에 본다.
6. sharp로 처리(회전 바로잡기, 위치 정보 없앰, 흰 바탕, 1600px 표시용과 400px 썸네일 JPEG). sharp는 동시성 1, 캐시 꺼짐.
7. 두 파일 저장 → 하객이 그사이 지워지지 않았는지 C1 다시 확인(`CREDENTIAL_REVOKED`) → 기록 저장 → 1분 5장 횟수 기록.
   - 파일 저장이 실패하면 기록을 만들지 않는다(`STORAGE_UNAVAILABLE`).
   - 기록 저장이 실패하면 두 파일을 지운다. 지우기도 실패하면 `photos.orphan_file`(warn)을 남긴다.

관리자 확인은 대기 → 승인·거절, 승인 → 거절(내리기), 거절 → 승인(다시 승인)만 된다. 같은 상태로 바꾸면 `changed: false`로 답하고 아무것도 바꾸지 않는다. 바꿀 때는 "지금 상태가 이것일 때만" 조건으로 바꿔 동시에 누른 두 관리자 중 하나만 반영된다.

## 하객 화면

- "사진" 버튼은 아이콘 없이 글자로만 보인다. 승인된 사진 아이콘이 아직 없기 때문이다(기능 설계 [Q4] C). 사진 받기가 멈춰 있어도 버튼과 사진 모음은 보인다. Memory Garden에서는 버튼 이름이 "사진 보기"가 되고, 시트에는 올리기 부분과 "지금은 사진을 받지 않습니다" 없이 사진 모음만 남는다(U7 BR2.2, BR2.3).
- 시트가 열려 있는 동안 30초마다 다시 읽고, 닫으면 멈춘다. 주소가 끝나지 않은 사진은 이전 주소를 그대로 써 그림이 깜빡이지 않는다.
- 시트에는 최근 승인한 사진 200장까지만 온다(질의의 `LIMIT`). 관리 화면과 C9는 모두 준다. 닉네임은 겹치지 않는 하객마다 C1 `getGuest`를 한 번씩 동시에 묻는다.
- 내 대기 사진은 그림 없이 "확인을 기다리는 사진 n장"으로만 보인다.
- 쓰는 그림은 승인된 UI-001 상태 아이콘(성공, 경고, 오류, 다시 시도)뿐이다(`tests/build/assets.test.ts`가 본다).

## 로그 사건

| 사건                          | 수준  | 언제                                                                                  |
| ----------------------------- | ----- | ------------------------------------------------------------------------------------- |
| `photos.uploaded`             | info  | 사진 한 장을 저장했을 때, 같은 `uploadKey`로 다시 온 요청에 저장된 사진으로 답했을 때 |
| `photos.upload_rejected`      | info  | 올리기를 거절했을 때(`code`만 남긴다)                                                 |
| `photos.busy`                 | info  | 처리 자리가 없어 `UPLOAD_BUSY`로 답했을 때(`waitedMs`)                                |
| `photos.read_timeout`         | warn  | 자리를 얻고 60초 안에 파일이 다 오지 않았을 때(`receivedBytes`만)                     |
| `photos.store_failed`         | error | 저장소 일(`put`, `delete`, `sign` 등)이나 기록 일(`record.*`)이 실패했을 때           |
| `photos.orphan_file`          | warn  | 기록 저장이 실패한 뒤 파일 지우기도 실패했을 때                                       |
| `photos.reviewed`             | info  | 관리자가 상태를 바꿨을 때                                                             |
| `photos.uploads_toggled`      | info  | 관리자가 사진 받기를 켜거나 껐을 때                                                   |
| `photos.storage_unconfigured` | error | 저장소 설정 없이(또는 배포 환경의 메모리 저장소로) 떠서 U5가 꺼졌을 때(`reason`)      |

로그에는 사진 내용, 파일 이름, 서명된 주소, 비밀값을 남기지 않는다.

## 하객 기록 지우기 (C7)

삭제 단계 id는 `photos.photos`, 순서는 50이다.

- 하객 하나: 그 하객의 사진마다 두 파일을 지우고 기록을 지운다. 중간에 실패하면 남은 것은 그대로 두고 오류로 답한다. 다시 실행하면 남은 것만 지운다. 저장소가 꺼져 있으면 `STORAGE_UNAVAILABLE`로 답한다(파일을 남긴 채 기록만 지우지 않는다). 사진이 없는 하객은 0장으로 끝난다.
- 전체: `photos/` 아래 파일을 모두 지우고 기록을 모두 지운다.
