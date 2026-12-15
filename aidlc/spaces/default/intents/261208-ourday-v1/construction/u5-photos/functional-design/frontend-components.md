# U5 사진 화면 컴포넌트

U5가 만드는 하객 화면 조각과 관리 화면 탭이다. 화면 모양은 `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`의 G11·A4·A5를 따른다. 문구는 모두 한국어다. 앱 그림은 카탈로그에서 approved인 UI-001(상태 아이콘)만 쓰고, 사진 아이콘은 승인 전까지 쓰지 않는다(rules.md BR7.1, [Q4] C). U5 조각은 U1 하객 앱과 U3 관리 화면의 계약 자리(C4, C5)에만 끼우고 다른 Unit 폴더의 코드는 가져오지 않는다.

## 컴포넌트 계층

```
하객 앱 (U1 뼈대, C4 자리)
├─ PhotoDockButton           행동 모음 "사진" 버튼(글자만)
└─ PhotoSheet                G11 아래 시트
   ├─ ApprovedPhotoGrid      승인된 사진 3열 격자
   ├─ PendingCount           "확인을 기다리는 사진 n장"
   └─ UploadPanel            올리기 부분
      ├─ ConsentCheck        동의 체크
      ├─ PhotoPicker         "사진 고르기"(파일 고르기)
      └─ UploadStatus        진행 막대, 성공·실패 안내, 다시 시도

관리 화면 (U3 틀, C5 자리)
├─ PhotosTab                 A4 사진 탭
│  ├─ UploadSwitch           "사진 받기: 받는 중 / (!) 멈춤" + 멈추기·다시 받기
│  ├─ StatusFilter           대기 n / 승인 n / 거절 n
│  ├─ AdminPhotoGrid         고른 묶음의 사진 격자
│  └─ PhotoViewer            크게 보기 + 승인·거절·내리기·다시 승인
└─ (C5 guestRecordCount)     A5 하객 기록의 "사진 n" 칸. 화면 조각 없이 수만 준다
```

## 하객 화면이 함께 쓰는 상태 (PhotoStore)

사진 시트가 열려 있는 동안만 쓰는 상태다. 시트를 닫으면 올리는 중이 아닌 한 비운다.

| 값 | 뜻 |
|---|---|
| `photos` | 승인된 사진(ApprovedPhoto[]), 최근 승인 순 |
| `myPendingCount` | 내 대기 사진 수 |
| `loadState` | `loading` / `ready` / `failed`(처음 읽기 실패) |
| `uploadsOpen` | 정원 상태의 `photoUploadsOpen`(SheetProps.gardenState) |
| `consented` | 동의 체크 여부 |
| `upload` | `idle` / `checking` / `uploading(progress)` / `done` / `failed(code)` / `rejected(code)` |
| `current` | 지금 올리는 사진의 uploadKey와 줄인 파일. 다시 시도에 쓴다 |

- 30초 타이머는 시트가 열려 있고 문서가 보일 때만 돈다(BR5.5).
- 올리는 중에 시트를 닫으면 올리기는 끝까지 간다. 결과는 다음에 시트를 열 때 대기 수로 보인다(Proposed).

## PhotoDockButton (G4·G12 행동 모음)

- **하는 일**: C4 `actionDockButton`으로 `id: photos`, `label: "사진"`, `opensSheet: photos`를 등록한다. 아이콘은 넘기지 않는다. 사진 아이콘이 승인되면 그 ID를 넣는다(BR7.1).
- **보이는 때**: 정원 모드가 memory가 아닐 때. 사진 받기가 멈춰도 보인다.
- **순서**: U4 꽃 버튼 뒤에 둔다(order는 코드 생성에서 정함).
- **접근성**: 글자만 있는 버튼도 다른 버튼과 같은 크기(누르는 영역 44px 이상)다.

## PhotoSheet (G11)

- **열 때**: 사진 모음과 내 대기 수를 읽는다(W1). 읽는 동안 격자 자리에 자리표시 칸을 보인다.
- **위쪽 ApprovedPhotoGrid**: 3열 정사각 칸에 축소판(thumbUrl)을 가운데 맞춰 자른다. 칸을 누르면 시트 안에서 화면용 사진(url)을 크게 보이고 올린 사람 닉네임을 글자로 보인다(닉네임은 HTML로 넣지 않는다). 비어 있으면 "아직 정원에 걸린 사진이 없어요". 처음 읽기가 실패하면 "사진을 불러오지 못했어요"와 "다시 시도". 사진 그림 하나가 열리지 않으면(주소 만료 등) 그 칸만 회색으로 두고 다음 새로 읽기에서 바꾼다. 새로 읽은 사진의 주소가 지금 것과 같으면 그림을 다시 불러오지 않고 칸은 화면에 들어올 때 그림을 불러온다(BR5.3, BR5.5).
- **PendingCount**: `myPendingCount`가 1 이상이면 "확인을 기다리는 사진 n장"을 보인다. 사진 자체는 보이지 않는다(BR5.4).
- **아래쪽 UploadPanel**: `uploadsOpen`이 거짓이면 UI-001 status-info와 "지금은 사진을 받지 않습니다"만 보인다(BR7.2). 참이면 아래 세 조각을 보인다.
- **닫기**: 시트를 닫으면 타이머를 멈추고 초점을 "사진" 버튼으로 돌린다(C4 SheetProps.close).

## ConsentCheck

- 문구는 화면 설계 G11의 동의 문구를 그대로 쓴다. 체크 전에는 아래에 "동의해 주시면 올릴 수 있어요"를 보인다(BR2.1).
- 동의는 사진 한 장마다 받는다. 올리기에 성공하거나 시트를 닫으면 비운다. 실패한 사진을 다시 시도하는 동안에는 유지된다(BR2.1).

## PhotoPicker

- "사진 고르기" 버튼 하나로 파일 고르기를 연다. 파일 고르기의 받는 형식 값은 `image/*`로 두고 HEIC를 따로 적지 않는다. HEIC를 직접 적으면 iPhone이 JPEG로 바꿔 건네지 않을 수 있기 때문이다(Inferred, 실기기 점검에서 확인). 형식은 고른 뒤 원본 검사에서 JPG·PNG·HEIC만 통과시킨다. 한 번에 한 장이다.
- 동의 전, 올리는 중에는 누를 수 없다.
- 고르면 원본을 먼저 검사한다(BR2.2). 10MB를 넘으면 "10MB가 넘는 사진이에요. 다른 사진을 골라 주세요", 형식이 다르면 "JPG, PNG, HEIC 사진만 올릴 수 있어요"를 UI-001 status-warning과 함께 보인다.
- 통과하면 새 uploadKey를 만들고 사진을 줄여 JPEG로 바꾼 뒤 uploadKey, 동의, 파일 순서로 한 요청에 실어 보낸다(BR3.1, BR3.2, BR2.7). 브라우저가 HEIC를 읽지 못하면 보내지 않고 UI-001 status-warning과 "이 브라우저에서는 이 사진을 올릴 수 없어요. 다른 사진을 골라 주세요"를 보인다(BR2.2, 문구는 Proposed).

## UploadStatus

| 상태 | 모습 |
|---|---|
| `checking` | "사진을 준비하고 있어요"(줄이는 중) |
| `uploading(progress)` | 진행 막대와 "n%" |
| `done` | UI-001 status-success와 "올렸어요. 두 사람이 확인한 뒤 정원에 보여요". 대기 수가 늘어난다 |
| `failed(code)` | UI-001 status-error와 "올리지 못했어요", "다시 시도"(UI-001 restart). 같은 uploadKey로 다시 보낸다(BR7.3). 네트워크 끊김, UPLOAD_BUSY, STORAGE_UNAVAILABLE, INTERNAL이 여기에 온다 |
| `rejected(RATE_LIMITED)` | UI-001 status-warning과 "잠시 뒤 다시 올려 주세요" |
| `rejected(UPLOADS_CLOSED)` | 올리기 부분이 "지금은 사진을 받지 않습니다"로 바뀐다 |
| `rejected(TOO_LARGE, INVALID_FORMAT)` | PhotoPicker와 같은 안내. 다시 시도는 없다 |
| `rejected(MODE_CLOSED)` | 시트를 닫는다(Memory Garden 화면으로 바뀜) |

- 상태 문구는 스크린 리더가 읽도록 알림 영역에 둔다.

## PhotosTab (A4)

- **열 때**: 대기 묶음을 고른 상태로 개수와 목록을 읽는다(W3).
- **UploadSwitch**: 정원 상태의 `photoUploadsOpen`이 참이면 "사진 받기: 받는 중"과 "멈추기", 거짓이면 "(!) 멈춤" 칩(UI-001 status-warning)과 "다시 받기"를 보인다. 누르면 서버를 거쳐 U3 값을 바꾼다(BR4.5). 응답이 올 때까지 버튼을 누를 수 없다.
- **StatusFilter**: "대기 n", "승인 n", "거절 n" 세 칸. 고른 묶음만 격자에 보인다.
- **AdminPhotoGrid**: 사진 칸에 닉네임과 올린 시각을 작게 붙인다. 대기 묶음이 비어 있으면 "확인할 사진이 없어요".
- **PhotoViewer**: 칸을 누르면 크게 본다. 대기 사진에는 "승인"·"거절", 승인 사진에는 "내리기", 거절 사진에는 "다시 승인"이 있다(BR4.2). 누르면 응답이 올 때까지 버튼을 누를 수 없고 성공하면 그 사진을 지금 묶음에서 빼고 개수를 고친다. 다음 대기 사진으로 넘어간다(Proposed).
- **오류**: NOT_ADMIN·SESSION_EXPIRED는 U3 관리 화면 틀이 로그인으로 돌려보낸다. 그 밖의 오류는 UI-001 status-error와 "처리하지 못했어요. 다시 눌러 주세요".
- **새로 읽기**: 탭을 다시 열 때와 동작 뒤에 읽는다. 자동 새로 읽기는 하지 않는다(Proposed, 관리자는 두 사람).

## 자동 테스트로 확인할 화면 동작

- 동의 전에는 "사진 고르기"를 누를 수 없다(AC5.1.1).
- 10MB를 넘는 원본, 다른 형식 원본, 브라우저가 읽지 못한 HEIC는 보내지 않고 안내만 보인다(AC5.1.2).
- 실패 뒤 "다시 시도"가 같은 uploadKey를 보낸다(AC5.1.4).
- RATE_LIMITED에 "잠시 뒤 다시 올려 주세요"가 보인다(AC5.1.5).
- `photoUploadsOpen`이 거짓이면 올리기 부분 대신 안내가 보이고 참으로 바뀌면 다시 나온다(AC5.3.1, AC5.3.3).
- 시트를 열면 읽고 열어 둔 동안 30초마다 읽는다. 닫으면 더 읽지 않는다(BR5.5).
- 사진 버튼은 아이콘 없이 "사진" 글자로 등록되고 memory 모드에서는 보이지 않는다(BR7.1).
- 관리 탭: 묶음별 버튼(승인·거절 / 내리기 / 다시 승인)이 맞게 나오고 스위치가 정원 상태를 따라 바뀐다.

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`: G11 사진 시트(문구, 상태, 3열 격자), A4 사진 검토(스위치, 묶음, 크게 보기, 버튼), A5 하객 기록
- `shared/contracts/guest-app-slots.ts`: C4 actionDockButton, SheetProps(gardenState, close)
- `assets/asset-catalog.json`: UI-001 상태 아이콘 목록, 사진 아이콘 없음
- `rules.md`: BR2.1, BR2.2, BR3.1, BR3.2, BR4.2, BR4.5, BR5.4, BR5.5, BR7.1~BR7.3
- `functional-design-questions.md`: [Q3] B, [Q4] C, [Q5] B

## Assumptions & Open Questions

- [assumption] 올리는 중에 시트를 닫아도 올리기는 끝까지 간다(Proposed). 화면 설계에 이 경우가 없다.
- [assumption] 관리 화면에서 승인·거절 뒤 다음 대기 사진으로 넘어가고 자동 새로 읽기는 하지 않는다(Proposed).
- [assumption] "사진을 준비하고 있어요", "사진을 불러오지 못했어요", "처리하지 못했어요. 다시 눌러 주세요"는 화면 설계에 없는 문구라 새로 제안한다(Proposed). 두 사람이 코드 생성 전에 보고 바꿀 수 있다.
