# U5 사진 기능 명세

U5가 하는 일의 순서(흐름)와 상태 전환의 원본이다. 데이터 모양은 `entities.md`, 판단 규칙은 `rules.md`의 YAML이 원본이고, 이 문서의 데이터 관계 그림과 규칙 요약은 그 두 파일에서 옮긴 것이다.

근거 문서:

- Unit 정의와 스토리 배정: `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`(U5), `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-story-map.md`
- 스토리: `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`
- 요구사항: `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`
- 컴포넌트: `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`(PhotoSharing, GuestApp, AdminConsole)
- 계약: `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`(C1, C2, C4~C7, C9)
- 화면: `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`(G11, A4, A5)
- 이번 단계 답: `functional-design-questions.md` [Q1]~[Q5]

## 이 Unit이 만드는 스토리

`stories.md`에서 이 Unit에 배정된 스토리다(`unit-of-work-story-map.md`).

| 스토리 | 내용 | 이 Unit이 맡는 것 |
|---|---|---|
| US5.1 | 동의하고 사진 올리기 | 전부 |
| US5.2 | 사진을 확인하고 승인하기 | 전부. 관리자 확인은 U3의 C6을 쓴다 |
| US5.3 | 새 사진 받기를 잠시 멈추기 | 스위치 화면과 읽는 규칙. 스위치 값은 U3(C2)이 갖는다 |
| US8.2 | 요청 받은 하객 기록 지우기 | U5 삭제 단계(사진 기록과 파일)만. 실행 순서와 기록은 U3, 닉네임·아바타는 U1 |

## 정한 것

- 원본 사진은 남기지 않고 화면용 JPEG(긴 변 1600px 이하, 위치 정보 없음)만 저장한다. 스토리 AC5.1.3의 제안값을 확정했다([Q1] A).
- 거절하거나 내린 사진도 기록과 파일을 남긴다. 거절 묶음에서 다시 승인할 수 있고, 하객 삭제나 보관 기한 뒤 전체 삭제 때 지운다([Q2] A).
- 승인한 사진은 사진 시트를 열 때와 열어 둔 동안 30초마다 새로 읽어 보인다. 실시간 알림은 더하지 않는다([Q3] B).
- 행동 모음 "사진" 버튼은 사진 아이콘을 새로 만들어 두 사람이 승인하기 전까지 글자만 보인다. 이를 위해 C4 계약의 아이콘을 선택 항목으로 바꾼다([Q4] C).
- 사진은 브라우저가 줄이고 JPEG로 바꿔 보낸다. 서버는 받은 파일을 다시 확인하고(10MB, 형식, 긴 변 1600px) 위치 정보를 언제나 다시 지운다([Q5] B). HEIC는 브라우저가 JPEG로 바꿀 수 있을 때만 올라가고, 서버는 HEIC를 바꾸지 않는다. 브라우저가 HEIC를 못 읽으면 다른 사진을 고르라고 안내한다(인프라 설계 [Q2] B로 2026-12-15 바뀜. FR8.2·AC5.1.2에 단서를 붙였다).
- 인프라 설계에서 더 정했다(2026-12-15). 사진 파일은 Tigris에 둔다([Q1] A). 서명된 주소는 10분 구간마다 바뀌고 받은 주소는 5분 넘게 남는다([Q3] A). 사진마다 400px 축소판을 함께 저장해 격자에 쓴다([Q4] A).
- 설계 검토 지적을 반영했다(2026-12-15).
  - 서명된 주소는 시간 구간마다 한 번만 바뀐다. 그래서 30초 새로 읽기 때 사진을 다시 받지 않는다(BR5.3, BR5.5).
  - 서버 전체에서 동시에 처리하는 사진 수에 상한을 두고, 넘으면 UPLOAD_BUSY로 답한다(BR2.7).
  - 올리기 중에 하객이 지워지면 사진을 남기지 않는다(BR2.5, BR6.1).
  - 올리기 응답에는 photoId와 상태를 담지 않는다(BR2.4, BR5.1).
  - 동의 유지 규칙을 하나로 맞췄다(BR2.1).
  - 열린 시트에서는 승인한 사진이 최대 30초 늦게 보인다. AC5.2.2와 다른 이 부분을 적어 두었다(BR4.3).

## 흐름

### W1 사진 시트 열기와 새로 읽기 (G11)

1. 하객이 행동 모음의 "사진"을 누른다. 버튼은 Memory Garden이 아닐 때만 보인다(BR7.1).
2. 시트가 열리면 하객 앱이 U5 서버에 "승인된 사진 모음"과 "내 대기 수"를 함께 묻는다. 서버는 하객을 확인하고(BR1.1) 승인된 사진만 담아 답한다(BR5.1, BR8.1, BR5.4).
3. 시트 위쪽은 승인된 사진 모음(3열 격자, 최근 승인 순, 200장까지, BR5.5), 비어 있으면 "아직 정원에 걸린 사진이 없어요"다.
4. 시트 아래쪽은 정원 상태의 `photoUploadsOpen`에 따라 올리기 부분이나 "지금은 사진을 받지 않습니다"를 보인다(BR7.2). 내 대기 사진이 있으면 "확인을 기다리는 사진 n장"을 띄운다.
5. 시트를 열어 둔 동안 30초마다 2를 다시 한다. 시트를 닫거나 앱이 가려지면 멈추고, 다시 보이면 바로 한 번 읽는다(BR5.5). 서명된 주소는 시간 구간마다 한 번만 바뀌므로 이미 보이는 사진은 다시 받지 않는다(BR5.3).
6. 새로 읽기가 실패하면 지금 모음을 그대로 두고 다음 차례에 다시 시도한다. 처음 읽기가 실패하면 모음 자리에 "사진을 불러오지 못했어요"와 "다시 시도"를 표시한다.

### W2 사진 올리기 (G11)

1. 하객이 동의를 체크한다. 체크 전에는 "사진 고르기"를 누를 수 없다(BR2.1).
2. 하객이 사진 한 장을 고른다. 하객 앱은 그 사진의 uploadKey를 만든다(BR2.4).
3. 하객 앱이 원본을 먼저 본다. 10MB를 넘거나 JPG·PNG·HEIC가 아니면 이유를 보이고 멈춘다(BR2.2).
4. 하객 앱이 사진을 바로 세우고(회전 표시 적용) 긴 변 1600px 이하로 줄여 JPEG로 바꾼다(BR3.1, BR3.2). HEIC를 읽지 못하면 보내지 않고 다른 사진을 고르라고 안내한다(BR2.2).
5. 하객 앱이 uploadKey, 동의 표시, 파일을 이 순서로 한 요청에 실어 서버에 보낸다. 보내는 동안 진행 막대와 퍼센트를 표시한다.
6. 서버는 BR1.4 순서로 검사한다. 하객 확인 → 같은 올리기(있으면 성공을 바로 돌려줌) → 모드 → 사진 받기 스위치 → 동의 → 1분 5장 → 서버 전체 자리(BR2.7) → 파일 받기와 파일 내용으로 형식·크기. 파일은 자리를 얻은 뒤에만 읽는다.
7. 서버가 필요하면 JPEG로 바꾸고 1600px로 다시 줄인 뒤, 사진 정보(위치 정보 포함)를 지운다. 400px 축소판도 만든다(BR3.1~BR3.4). 받은 파일은 버린다.
8. 서버가 파일을 비공개 저장소에 쓰고 하객이 아직 있는지 다시 확인한 뒤 Photo 기록(대기)을 쓴다. 하객이 지워졌거나 기록이 실패하면 파일을 지운다(BR2.5, BR2.6).
9. 성공 응답은 alreadyUploaded와 늘어난 내 대기 수뿐이다. photoId, 상태, 사진 주소는 담지 않는다(BR5.1). 시트는 "올렸어요. 두 사람이 확인한 뒤 정원에 보여요"를 보이고 동의와 고른 사진을 비운다(BR2.1).
10. 실패하면 BR7.3대로 안내한다. 다시 시도는 2의 uploadKey를 그대로 써서 5부터 한다. 서버에 이미 저장됐다면 6에서 처음 결과가 돌아와 한 장만 남는다(AC5.1.4).

### W3 관리자 사진 검토 (A4)

1. 관리자가 관리 화면의 "사진" 탭을 연다. 탭 조각은 U3의 관리 화면 틀(C5 adminTab)에 끼워져 있다.
2. 서버는 관리자를 확인하고(BR4.1) 대기·승인·거절 묶음별 개수와 지금 고른 묶음의 목록을 준다. 목록의 각 사진에 서명된 주소, 올린 하객 닉네임, 올린 시각이 있다(BR5.2).
3. 대기 사진을 누르면 크게 보고 "승인"이나 "거절"을 누른다. 승인 묶음의 사진에는 "내리기", 거절 묶음의 사진에는 "다시 승인"이 있다(BR4.2).
4. 서버는 상태를 정해진 길로만 바꾸고 검토 기록을 남긴다. 같은 동작을 다시 하면 그대로 성공이다(BR4.2).
5. 승인하면 하객 시트와 C9의 다음 읽기부터 보이고, 내리면 다음 읽기부터 빠진다(BR4.3). 거절해도 파일은 남는다(BR4.4).
6. 대기 묶음이 비어 있으면 "확인할 사진이 없어요"를 보인다.

### W4 사진 받기 멈추기와 다시 받기 (A4)

1. 사진 탭 위쪽에 "사진 받기: 받는 중"이나 "(!) 멈춤"과 함께 "멈추기" 또는 "다시 받기" 버튼이 있다.
2. 관리자가 누르면 U5 서버가 관리자를 확인하고(BR4.1) U3의 C2 `setPhotoUploadsOpen`을 부른다(BR4.5).
3. U3이 값을 바꾸고 C3 `garden.state.changed`를 발행한다. 정원에 있는 하객의 사진 시트는 올리기 부분을 감추거나 다시 보인다(BR7.2).
4. 멈춘 동안 들어온 올리기는 서버가 UPLOADS_CLOSED로 거절한다(BR1.3). 그 전에 저장이 끝난 사진은 그대로 대기 묶음에 있다.

### W5 하객 삭제 단계 (C7 order 50)

1. 관리자가 하객 한 명을 지우면 U3이 정해진 순서로 단계를 실행한다. U5 단계(`photos.photos`)는 U4 단계(order 40) 다음, U1 신원 삭제(order 90) 전에 온다.
2. U5 단계는 올리기와 같은 하객별 처리 순서에 들어가, 그 하객의 올리기가 처리 중이면 끝난 뒤에 시작한다. 그 하객의 Photo를 모두 찾아 각 사진의 파일을 지우고 기록을 지운다. 상태와 상관없이 모두다(BR6.1).
3. 파일 하나를 못 지우면 거기서 멈추고 실패로 답한다. U3이 같은 삭제를 다시 실행하면 남은 것부터 지운다. 지울 것이 없으면 removed 0으로 성공한다.
4. 그 하객의 1분 쓰기 횟수도 지운다.
5. U7이 보관 기한 뒤 전체 삭제(scope all)를 부르면 모든 Photo에 같은 일을 하고, 사진 저장소에 남은 파일을 모두 지운다(BR6.2).

### W6 다른 Unit이 읽는 사진 (C9, C5)

1. U6 축하 액자·큰 화면과 U7 Memory Garden은 C9 `listApprovedPhotos`를 부른다. 승인된 사진만, 승인한 순서대로, 서명된 주소와 함께 받는다(BR8.1). 주소를 만들지 못하면 STORAGE_UNAVAILABLE(retryable true)이다.
2. 관리 화면 하객 기록(A5)은 U5가 C5 `guestRecordCount`에 등록한 "사진" 수를 읽는다. 상태와 상관없이 센다(BR8.2).

### W7 서버 시작과 조립

1. 웹 앱 조립 파일(`apps/web/server/compose.ts`)이 U5 서버 조각을 만들 때 하객 확인(C1), 정원 상태 읽기와 스위치 바꾸기(C2), 관리자 확인(C6), 저장소 연결을 넘긴다.
2. U5는 C7에 `photos.photos`(order 50) 삭제 단계를, C5에 "사진" 기록 수를 등록한다.
3. U5는 시작 때 데이터를 메모리에 올리지 않고 사진을 요청마다 데이터베이스에서 읽는다. 그래서 시작 때 읽기가 실패해 기능을 끌 일이 없다. project.md Mandated의 시작 재시도 규칙은 해당 없다. 데이터베이스나 저장소가 안 되면 그 요청만 오류로 답한다.
4. 하객 앱 조립 파일(`apps/web/client/main.tsx`)이 U5 화면 조각(사진 버튼, PhotoSheet)을, 관리 앱이 사진 탭을 끼운다.

## 상태 전환

### 사진(Photo.status)

```mermaid
stateDiagram-v2
    [*] --> pending: 올리기 저장(W2)
    pending --> approved: 승인
    pending --> rejected: 거절
    approved --> rejected: 내리기
    rejected --> approved: 다시 승인
    pending --> [*]: 하객 삭제·전체 삭제
    approved --> [*]: 하객 삭제·전체 삭제
    rejected --> [*]: 하객 삭제·전체 삭제
```

<!-- Text fallback: 올리기가 저장되면 사진은 대기(pending)다. 대기에서 승인(approved)이나 거절(rejected)로 간다. 승인한 사진은 내리기를 하면 거절로, 거절한 사진은 다시 승인을 하면 승인으로 간다. 대기로 돌아가는 길은 없다. 어느 상태든 하객 삭제나 전체 삭제로 기록과 파일이 함께 사라진다. -->

| 지금 | 동작 | 다음 | 누가 보나 |
|---|---|---|---|
| (없음) | 올리기 저장 | pending | 관리자만. 올린 하객은 대기 수만 본다 |
| pending | 승인 | approved | 모든 하객, 큰 화면, Memory Garden(다음 읽기부터) |
| pending | 거절 | rejected | 관리자만(거절 묶음) |
| approved | 내리기 | rejected | 관리자만. 하객 화면은 다음 읽기부터 빠진다 |
| rejected | 다시 승인 | approved | 모든 하객(다음 읽기부터) |
| 같은 상태 | 같은 동작 | 그대로 | 바뀌지 않고 성공 |
| 아무 상태 | 하객 삭제·전체 삭제 | 없음 | 아무도 |

### 사진 시트의 올리기 부분(하객 화면)

```mermaid
stateDiagram-v2
    [*] --> Closed: photoUploadsOpen 거짓
    [*] --> Ready: photoUploadsOpen 참
    Ready --> Consented: 동의 체크
    Consented --> Ready: 동의 해제
    Consented --> Uploading: 사진 고름, 원본 검사 통과
    Consented --> Consented: 원본 검사 실패(이유 표시)
    Uploading --> Done: 서버 성공
    Uploading --> Failed: 네트워크 끊김, retryable 오류
    Uploading --> Consented: retryable 아닌 오류(이유 표시)
    Failed --> Uploading: 다시 시도(같은 uploadKey)
    Done --> Ready: 안내를 보인 뒤
    Ready --> Closed: 스위치 꺼짐
    Consented --> Closed: 스위치 꺼짐
    Uploading --> Closed: UPLOADS_CLOSED
    Failed --> Closed: 스위치 꺼짐
    Closed --> Ready: 스위치 켜짐
```

<!-- Text fallback: 사진 받기 스위치가 꺼져 있으면 올리기 부분 대신 "지금은 사진을 받지 않습니다"(Closed)다. 켜져 있으면 동의 전(Ready)에서 시작해 동의하면 Consented가 된다. 사진을 골라 원본 검사를 통과하면 올리는 중(Uploading)이다. 서버가 성공하면 Done을 보인 뒤 Ready로 돌아간다. 네트워크가 끊기거나 다시 해도 되는 오류면 Failed가 되고, "다시 시도"는 같은 uploadKey로 Uploading이 된다. 다시 해도 안 되는 오류는 이유를 보이고 Consented로 돌아간다. 어느 상태든 스위치가 꺼지면 Closed가 되고, 켜지면 Ready로 돌아간다. -->

## 데이터 관계 (entities.md에서 옮김)

```mermaid
erDiagram
    Guest ||--o{ Photo : "uploads"
    AdminAccount |o--o{ Photo : "last reviewed"
    Photo ||--|| PhotoFile : "screen-size JPEG"
    Photo ||--o| ApprovedPhoto : "listed when approved"
    Guest ||--o| PhotoUploadCount : "rate count (memory only)"
```

<!-- Text fallback: 하객(Guest, U1) 한 명은 사진(Photo)을 여러 장 올릴 수 있다. 사진은 마지막으로 검토한 관리자(AdminAccount, U3)를 가리킬 수 있다. 사진 하나에 저장소 파일(PhotoFile) 하나가 있다. 승인된 사진만 승인된 사진 모음(ApprovedPhoto)에 나온다. 하객마다 최근 1분 저장 횟수(PhotoUploadCount)가 서버 메모리에만 있다. -->

## 규칙 요약 (rules.md에서 옮김)

| 묶음 | 규칙 |
|---|---|
| BR1 받을 수 있는 때 | 하객 확인부터(BR1.1). Memory Garden이면 MODE_CLOSED(BR1.2). 스위치가 꺼져 있으면 UPLOADS_CLOSED(BR1.3). 검사 순서는 하객 확인 → 같은 올리기 → 모드 → 스위치 → 동의 → 1분 5장 → 서버 전체 자리 → 파일 받기와 형식·크기(BR1.4) |
| BR2 검사와 저장 | 동의 필수, 사진 한 장마다(BR2.1). 10MB 이하 JPG·PNG·HEIC를 고르고 HEIC는 브라우저가 바꿀 때만, 서버는 JPEG·PNG만 파일 내용으로 판단(BR2.2). 1분 5장, 저장 성공만 셈(BR2.3). 같은 uploadKey면 한 장(BR2.4). 파일 먼저, 하객 다시 확인, 기록 나중(BR2.5). 기록 없는 파일 정리(BR2.6). 서버 전체 동시 처리 상한(BR2.7) |
| BR3 화면용 사진 | JPEG(BR3.1). 긴 변 1600px 이하, 서버가 다시 확인, 400px 축소판(BR3.2). 사진 정보 삭제는 서버가 언제나(BR3.3). 원본 없음(BR3.4) |
| BR4 검토 | 관리자 확인부터(BR4.1). 대기→승인·거절, 승인↔거절(BR4.2). 다음 읽기부터 보임(BR4.3). 거절해도 파일 남김(BR4.4). 스위치는 U3 값(BR4.5) |
| BR5 내보내기 | 승인 전·거절 사진은 하객·큰 화면에 없음(BR5.1). 관리자는 모두(BR5.2). 서명된 주소만(BR5.3). 하객은 자기 대기 수만(BR5.4). 시트는 30초마다 새로 읽기(BR5.5) |
| BR6 삭제 | 하객 한 명: 파일 먼저, 기록 나중, 멱등(BR6.1). 전체: 저장소 파일까지(BR6.2) |
| BR7 하객 화면 | 사진 버튼과 글자 버튼(BR7.1). 받기 멈춤 안내(BR7.2). 실패 안내와 같은 키로 다시 시도(BR7.3) |
| BR8 다른 Unit 읽기 | C9 목록은 승인 사진만, 승인 순(BR8.1). C9 하객별 수는 모든 상태(BR8.2) |
| BR9 기록 | 로그에 닉네임·파일 이름·주소·내용 없음(BR9.1) |

## U5 API (브라우저-서버)

하객 쪽은 `/api/photos` 아래, 관리 쪽은 U3 규칙대로 `/admin/api/photos` 아래다. 쓰기는 출처를 확인한다. 모든 응답은 `Result` 모양이다. 정확한 주소 철자와 파일을 실어 보내는 방식은 코드 생성에서 정한다.

| 동작 | 누가 | 종류 | 하는 일 | 오류 |
|---|---|---|---|---|
| 사진 모음 | 하객 | 읽기 | W1. { photos: (ApprovedPhoto + thumbUrl)[], myPendingCount } | NO_CREDENTIAL, CREDENTIAL_REVOKED, CREDENTIAL_EXPIRED, STORAGE_UNAVAILABLE |
| 사진 올리기 | 하객 | 쓰기 | W2. 파일 + { uploadKey, consent } → { alreadyUploaded, myPendingCount } | MODE_CLOSED, UPLOADS_CLOSED, CONSENT_REQUIRED, TOO_LARGE, INVALID_FORMAT, RATE_LIMITED, UPLOAD_BUSY, STORAGE_UNAVAILABLE, INVALID_INPUT |
| 사진 목록 | 관리자 | 읽기 | W3. { status } → { counts: { pending, approved, rejected }, photos: AdminPhoto[] } | NOT_ADMIN, SESSION_EXPIRED, STORAGE_UNAVAILABLE |
| 승인·거절·내리기·다시 승인 | 관리자 | 쓰기 | W3. { photoId, to: approved \| rejected } → AdminPhoto | NOT_ADMIN, SESSION_EXPIRED, NOT_FOUND, INVALID_INPUT |
| 사진 받기 스위치 | 관리자 | 쓰기 | W4. { open } → GardenState | NOT_ADMIN, SESSION_EXPIRED |

모든 동작에 FORBIDDEN_ORIGIN(쓰기)과 INTERNAL(retryable true)이 더 있다. AdminPhoto는 photoId, nickname, status, uploadedAt, reviewedAt, url, thumbUrl, urlExpiresAt, width, height다. url은 화면용 사진, thumbUrl은 축소판 주소다(BR3.2). 하객 쪽 응답에는 대기·거절 사진의 어떤 정보도 없다(BR5.1).

## 화면 조각

| 조각 | 화면 | 끼우는 자리 | 하는 일 |
|---|---|---|---|
| 사진 버튼 | G4·G12 행동 모음 | C4 actionDockButton | "사진". Memory Garden이 아닐 때 보임. 아이콘 승인 전에는 글자만(BR7.1) |
| PhotoSheet | G11 | C4 sheet | 승인된 사진 모음, 내 대기 수, 올리기 부분, 상태 부분(W1, W2) |
| PhotosTab | A4 | C5 adminTab | 사진 받기 스위치, 대기·승인·거절 묶음, 크게 보기, 승인·거절·내리기·다시 승인(W3, W4) |
| 사진 수 | A5 | C5 guestRecordCount | 하객별 "사진 n" 칸(W6) |

- 아이콘과 그림은 카탈로그에서 approved인 ID만 쓴다. 상태 아이콘은 UI-001(status-success, status-warning, status-error, status-info, restart)을 쓴다. 사진 아이콘은 새로 만들어 두 사람이 승인한 뒤에만 쓴다([Q4] C).
- 사진 모음의 사진은 하객이 올린 내용이지 앱 에셋이 아니므로 카탈로그 규칙(FR13.1)과 상관없다. 대신 승인 규칙(BR5.1)을 따른다.
- 사진 줄이기와 원본 검사(형식, 크기)는 화면 쪽 U5 코드가 하고, 서버는 같은 기준(10MB, 1600px)을 U5 도메인 코드에서 같이 읽어 다시 확인한다. 형식은 화면이 JPG·PNG·HEIC를 고르게 하고 서버는 JPEG·PNG만 받는다(BR2.2).

## 자동 테스트로 확인할 것

team.md Testing Posture의 네 가지 가운데 U5 몫이다. 공유 접점(계약) 테스트와 스토리 수용 기준 테스트는 구현 전에 쓴다. 사진 업로드는 실패 상황까지 테스트한다(team.md).

- 공유 접점: C9 두 함수의 모양(승인 사진만, 승인 순, 영구 주소 없음, STORAGE_UNAVAILABLE retryable), C7 단계 등록과 deleteOne·deleteAll의 멱등, C5 기록 수 등록, C4 아이콘 없는 버튼 등록.
- 서버 보호: 자리 2장과 기다림 2개가 모두 차면 세 번째 기다림 요청이 파일을 읽지 않고 UPLOAD_BUSY(retryable true)로 거절되고, 자리를 얻기 전에는 파일이 메모리에 올라오지 않으며, 자리를 얻고 60초 안에 파일이 다 오지 않으면 저장 없이 자리를 돌려주고 UPLOAD_BUSY로 답하며, 그동안 정원 실시간 연결은 계속 움직임(BR2.7). 같은 시간 구간 안에 두 번 읽으면 서명된 주소가 같음(BR5.3).
- 도메인 로직: BR2.2 경계(10MB 통과, 10MB+1바이트 거절, 확장자는 jpg인데 내용은 GIF면 거절, 내용이 HEIC면 서버가 INVALID_FORMAT으로 거절), BR3.2(축소판 긴 변 400px, 작은 사진은 늘리지 않음), BR2.3 경계(5번째 통과, 6번째 거절, 60초 지나면 다시, 동시 요청 여러 개가 함께 5장을 넘지 못함, 같은 uploadKey 재시도는 세지 않음), BR3.2(1601px은 1600px로, 800px은 그대로, 세로 사진 비율), BR3.3(위치 정보가 든 JPEG가 저장 뒤 사진 정보 없음, 회전 표시 적용 뒤 방향 유지), BR4.2 상태 전환표 전부와 같은 동작 두 번, BR5.5 상한(승인 사진 201장이면 하객 모음은 최근 200장이고 가장 오래된 한 장이 빠지며, C9는 201장 모두).
- 실패 상황: 업로드 중 끊김 뒤 같은 uploadKey 재시도에 한 장만 남음(AC5.1.4), 같은 uploadKey 동시 두 요청에 한 장만, 거절된 사진의 uploadKey로 다시 보내도 응답에 photoId·상태가 없음, 올리기 처리 중 하객 삭제가 오면 사진 기록·파일이 남지 않음, 저장소 쓰기 실패면 기록 없음, 기록 쓰기 실패면 파일 지움, 파일 지우기도 실패하면 photos.orphan_file 로그, 깨진 이미지 거절, 삭제 단계 중간 실패 뒤 다시 실행.
- 접근 권한: 대기·거절 사진의 photoId·주소가 하객 응답(모음, 올리기 성공, 대기 수)·C9 어디에도 없음(AC5.2.1, AC5.2.3), 올린 하객 본인도 못 봄, 하객·로그인 없음·끝난 세션으로 관리 목록·승인·스위치 거절(FR11.2), 요청 본문에 남의 guestId를 실어도 자기 사진으로 저장, 서명 없는 저장소 주소는 열리지 않음(AC5.2.4, 저장소 흉내로 확인), memory 모드와 스위치 꺼짐에 올리기 거절(AC5.3.2, FR10.2), 스위치를 다시 켜면 받음(AC5.3.3).
- 화면: 동의 전 "사진 고르기" 비활성(AC5.1.1), 원본 10MB 초과·다른 형식 안내(AC5.1.2), 받기 멈춤 안내(AC5.3.1), 실패 뒤 "다시 시도"가 같은 uploadKey를 보냄, 30초 새로 읽기와 시트를 닫으면 멈춤, 승인 전 사진이 모음에 없고 대기 수만 보임.
- 손 점검(공개 전, team.md): 지원 브라우저 4종(iPhone Safari·카카오톡, Android Chrome·카카오톡)에서 사진 고르기(카메라·앨범), HEIC 사진(iPhone은 올라가고, 못 읽는 브라우저는 안내가 나옴), 세로 사진 방향, 올리는 중 화면 잠금, 승인 뒤 30초 안에 모음에 보임(AC5.1.3 "4종에서 모두 보인다").

## 공유 계약과 다른 폴더에 필요한 변경

U5 코드를 시작하기 전에 PR 하나(이하 계약 PR)로 낸다. 공유 폴더(`shared/contracts/`)와 U1 폴더를 바꾸므로 진용이 확인한 뒤 병합한다. Unit 작업이 아닌 작은 브랜치라서 squash 병합한다(team.md Way of Working).

1. **C9 계약 파일**: `shared/contracts/photos-read.ts`를 contract-summary.md C9 그대로 새로 둔다(주인 U5). ApprovedPhoto 모양, `countPhotosByGuest`, `listApprovedPhotos`, 오류 STORAGE_UNAVAILABLE.
2. **C4 아이콘을 선택 항목으로**([Q4] C): `shared/contracts/guest-app-slots.ts`의 `ActionDockButtonRegistration.icon`을 선택 항목으로 바꾼다. 아이콘이 없으면 행동 모음은 글자만 그린다. U1 하객 앱 뼈대(`units/u1-first-slice/client/shell/GuestAppShell.tsx`)는 두 곳을 고친다.
   - 82행 `assetUrl(boot, b.icon)`은 문자열만 받는다. 아이콘이 없으면 부르지 않고 주소 없음으로 넘긴다.
   - `DockButton`은 이미 주소가 없을 때 그림을 빼므로 그대로 두고, 글자만 있는 버튼의 크기와 테스트를 더한다.
   이미 아이콘을 넘기는 U4는 바꾸지 않아도 된다.

그 다음 U5 Unit 작업(Unit 폴더 `units/u5-photos/`)은 `aidlc unit publish` → `aidlc unit pin` → `aidlc unit land` 절차로 `main`에 일반 병합한다(team.md). 이 작업은 공유 폴더를 바꾸지 않고 `apps/web` 조립 몇 줄(W7)만 함께 바꾼다.

U5와 따로 할 일: 사진 아이콘을 만들어 UI-001(또는 새 항목)에 더하고 두 사람이 검수·승인한다([Q4] C). 승인되면 U5 사진 버튼에 아이콘 ID를 넣는 작은 PR을 낸다.

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`: U5 만드는 것과 구현 메모(스위치 값은 U3, 저장소·이미지 도구는 인프라 설계)
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: US5.1~US5.3, US8.2 수용 기준
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR8.1~FR8.7, FR9.5, FR10.2, FR11.2, FR11.3, FR13.1, FR13.2, NFR2, NFR4
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: PhotoSharing 행동과 의존
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C1, C2(setPhotoUploadsOpen, UPLOADS_CLOSED, MODE_CLOSED), C3(사진 승인 알림 없음), C4, C5, C6, C7(order 50), C9
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`: G11 사진 시트 문구와 상태, A4 사진 검토, A5 하객 기록
- `assets/asset-catalog.json`: 사진·카메라 아이콘 없음, UI-001 12개 목록
- `shared/contracts/guest-app-slots.ts`: `ActionDockButtonRegistration.icon`이 필수, SheetProps에 gardenState
- `units/u1-first-slice/client/shell/GuestAppShell.tsx`: 아이콘 주소가 없으면 그림을 그리지 않음
- `units/u3-admin-core/server/garden/garden-operations.ts`: setPhotoUploadsOpen 구현과 변경 알림
- `functional-design-questions.md`: [Q1]~[Q5]

## Assumptions & Open Questions

- [assumption] Festival 모드에서도 사진을 받는다(Inferred). FR10.2는 Memory Garden만 막고 화면 설계 G12 행동 모음에 "사진" 버튼이 있다.
- [assumption] 올린 하객에게 거절 사실을 따로 알리지 않는다(Inferred, G11에 거절 표시 없음). 대기 수에서 빠질 뿐이다.
- [assumption] 사진 받기 스위치가 꺼져도 사진 버튼은 보이고 승인된 모음은 볼 수 있다(Inferred, G11 "받기 멈춤" 상태는 올리기 부분만 바꾼다).
- 서명된 주소는 10분 구간 시작 시각으로 서명하고 15분 유효하게 준다. 같은 구간에는 같은 주소이고 받은 주소는 5분 넘게 남는다(인프라 설계 [Q3] A로 확정). U6 액자 한 바퀴는 5분보다 짧아야 한다(contract-summary.md C9 열린 항목).
- [assumption] 서버 전체 동시 사진 처리는 2장, 자리 기다림은 10초 이하다(Proposed). 수치는 인프라 설계 infrastructure-specification.md를 따른다.
- HEIC는 서버가 바꾸지 않는다(인프라 설계 [Q2] B). 축소판은 만든다([Q4] A). 월 전송량과 비용은 인프라 설계에 있다.
- [assumption] 처음 사진 모음 읽기가 실패하면 "사진을 불러오지 못했어요"와 "다시 시도"를 보인다(Proposed, 화면 설계에 이 상태가 없다).
- 비공개 파일 저장소(Tigris), 이미지 처리 도구, 업로드 요청 크기 한도와 서버 메모리는 인프라 설계에서 정했다(unit-of-work.md U5 구현 메모). 월 3만 원 상한(NFR4) 안이다.
- 사진 아이콘 만들기와 승인은 U5 코드와 별도 일이다. 승인 전에는 글자 버튼으로 나간다([Q4] C).
