# U5 사진 데이터 모델

U5가 만들고 지키는 데이터다. 어떤 저장소나 언어로 만들지는 정하지 않는다(비공개 파일 저장소와 이미지 처리 도구는 인프라 설계에서 고른다). 아래 YAML이 원본이고, 그 아래 요약은 YAML을 옮긴 것이다.

- Unit 정의: `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`(U5 u5-photos), 스토리 배정 `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-story-map.md`
- 컴포넌트와 데이터 주인: `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`(PhotoSharing: Photo)
- 요구사항: `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`(FR8, FR10.2, FR11.3, FR13, NFR2, NFR4)
- 스토리: `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`(US5.1~US5.3, US8.2)
- 공유 모양: `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`(C1, C2, C4, C5, C6, C7, C9)
- 이번 단계 답: `functional-design-questions.md` [Q1]~[Q5]

```yaml
entities:
  - name: Photo
    owner: PhotoSharing (U5)
    description: 하객 한 명이 올린 사진 한 장의 기록. 파일 자체는 PhotoFile에 있다
    stored: true
    attributes:
      - { name: photoId, type: opaque-id, required: true, unique: true, note: '서버가 만든다. 저장소 파일 이름에도 쓴다' }
      - { name: guestId, type: reference, references: Guest.guestId (GuestIdentity, C1), required: true, note: '올린 하객. 하객 확인(C1 getGuestFromRequest)이 준 값만 쓴다. 하객이 보낸 값은 쓰지 않는다' }
      - { name: uploadKey, type: text, required: true, min: 16, max: 64, note: '브라우저가 사진 한 장을 고를 때 만드는 키. 다시 시도해도 같은 키를 보낸다. (guestId, uploadKey)는 하나뿐이다(BR2.4)' }
      - { name: status, type: enum, allowed: [pending, approved, rejected], required: true, default: pending, note: '대기, 승인, 거절. 승인 취소(내리기)는 rejected로 간다([Q2] A)' }
      - { name: consentedAt, type: instant-utc, required: true, note: '동의 체크를 한 시각. 동의 없이 온 올리기는 받지 않는다(BR2.1)' }
      - { name: uploadedAt, type: instant-utc, required: true }
      - { name: width, type: integer, required: true, min: 1, max: 1600, note: '저장한 화면용 사진의 가로 픽셀' }
      - { name: height, type: integer, required: true, min: 1, max: 1600, note: '세로 픽셀. 긴 변이 1600px 이하다(BR3.2)' }
      - { name: byteSize, type: integer, required: true, min: 1, note: '저장한 파일 크기' }
      - { name: reviewedAt, type: instant-utc, required: false, note: '마지막으로 승인·거절·승인 취소한 시각. 대기면 비어 있다' }
      - { name: reviewedBy, type: reference, references: AdminAccount.adminId (AdminAccess, C6), required: false, note: '마지막으로 검토한 관리자' }
      - { name: approvedAt, type: instant-utc, required: false, note: '지금 승인 상태일 때만 값이 있다. 승인된 사진 모음의 순서에 쓴다(C9 approvedAt)' }
    constraints:
      - (guestId, uploadKey)는 하나뿐이다. 같은 키로 다시 오면 새 기록을 만들지 않고 처음 기록을 돌려준다(BR2.4)
      - status가 approved일 때만 approvedAt이 있다. pending이면 reviewedAt과 reviewedBy가 비어 있다
      - 하객 삭제 단계(C7 order 50)와 전체 삭제만 Photo를 지운다. 거절해도 기록과 파일은 남는다([Q2] A, BR4.4)
      - 원본 사진은 어디에도 저장하지 않는다. Photo가 가리키는 파일은 화면용 사진과 그 축소판 둘뿐이다([Q1] A, 인프라 설계 [Q4] A)

  - name: PhotoFile
    owner: PhotoSharing (U5)
    description: 비공개 파일 저장소(Tigris, 인프라 설계 [Q1] A)에 둔 사진 파일 하나. 사진마다 화면용과 축소판 두 개다
    stored: true
    attributes:
      - { name: variant, type: enum, allowed: [display, thumb], required: true, note: 'display는 긴 변 1600px 이하, thumb는 긴 변 400px 이하(BR3.2)' }
      - { name: objectKey, type: text, required: true, unique: true, note: '저장소 안 이름. photoId와 variant에서 만든다(예: "photos/{photoId}/display.jpg", "photos/{photoId}/thumb.jpg"). 하객 닉네임이나 올린 파일 이름을 넣지 않는다' }
      - { name: format, type: enum, allowed: [jpeg], required: true, note: '언제나 JPEG다(BR3.1)' }
      - { name: metadata, type: none, required: true, note: '위치 정보(EXIF GPS)를 포함한 사진 정보를 모두 지운 뒤 저장한다(BR3.3)' }
    constraints:
      - Photo 하나에 PhotoFile 둘(display, thumb)이다. 파일만 있고 기록이 없거나 그 반대인 상태는 짧은 실패 사이에만 생기고 BR2.5·BR2.6이 정리한다
      - 저장소는 공개 주소를 주지 않는다. 파일은 서명된 주소(SignedPhotoUrl)로만 읽는다(BR5.3)

  - name: SignedPhotoUrl
    owner: PhotoSharing (U5)
    description: 사진 파일 하나를 잠깐 읽을 수 있는 주소. 요청 때마다 새로 만든다
    stored: false
    attributes:
      - { name: url, type: text, required: true }
      - { name: expiresAt, type: instant-utc, required: true, note: '짧게 유효하다. 10분 구간마다 한 번 바뀌어 같은 구간 안에서는 같은 주소이고, 받은 주소는 언제나 5분 넘게 남는다(BR5.3, 인프라 설계 [Q3] A)' }
    constraints:
      - 승인된 사진은 하객과 큰 화면에 줄 수 있다. 대기·거절 사진은 관리자 요청에만 준다(BR5.1, BR5.2)
      - 요청마다 계산하지만 같은 시간 구간 안에서는 같은 값이 나온다. 그래야 브라우저가 사진을 다시 받지 않는다(BR5.3)

  - name: ApprovedPhoto
    owner: PhotoSharing (U5), 모양은 공유 계약 C9
    description: 승인된 사진 모음의 한 칸. 하객 사진 시트와 U6·U7이 읽는 모양이다
    stored: false
    attributes:
      - { name: photoId, type: reference, references: Photo.photoId, required: true }
      - { name: nickname, type: text, required: true, note: '올린 하객의 지금 닉네임(C1 getGuest)' }
      - { name: approvedAt, type: instant-utc, required: true }
      - { name: url, type: text, required: true, note: '화면용 사진(display)의 SignedPhotoUrl.url. 하객 시트 응답은 격자용 축소판 주소(thumbUrl)를 따로 더 담는다. C9 모양은 바꾸지 않는다' }
      - { name: urlExpiresAt, type: instant-utc, required: true }
    constraints:
      - status가 approved인 Photo만 들어간다. 저장소의 영구 주소는 넣지 않는다(C9 rules)

  - name: PhotoUploadCount
    owner: PhotoSharing (U5)
    description: 하객 한 명이 최근 1분 동안 저장에 성공한 사진 시각들. 1분 5장 제한에 쓴다
    stored: false
    attributes:
      - { name: guestId, type: reference, references: Guest.guestId, required: true }
      - { name: savedAt, type: instant-utc-list, required: true, note: '저장에 성공한 시각만 담는다. 1분이 지난 시각은 다음 계산 때 버린다' }
    constraints:
      - 서버 메모리에만 둔다. 서버를 다시 띄우면 모두 0부터다(서버 한 대 가정, U4 MessageWrite와 같은 방식)
      - 같은 uploadKey로 다시 온 올리기는 새로 세지 않는다(BR2.4)
```

## 요약

| 데이터 | 저장 | 주인 | 내용 |
|---|---|---|---|
| Photo | 데이터베이스 | U5 | 사진 한 장의 기록. 올린 하객, 올리기 키, 상태(대기·승인·거절), 동의 시각, 크기, 검토 기록 |
| PhotoFile | 비공개 파일 저장소(Tigris) | U5 | 사진마다 화면용 JPEG(긴 변 1600px 이하)와 축소판(400px 이하) 둘. 위치 정보 없음. 원본은 남기지 않는다 |
| SignedPhotoUrl | 안 함 | U5 | 파일을 잠깐 읽는 주소. 요청 때마다 새로 만든다 |
| ApprovedPhoto | 안 함 | U5(모양은 C9) | 승인된 사진 모음의 한 칸. 하객 시트·U6·U7이 읽는다 |
| PhotoUploadCount | 안 함(서버 메모리) | U5 | 하객별 최근 1분 저장 성공 시각. 1분 5장 제한에 쓴다 |

U5는 Guest(C1)와 AdminAccount(C6)를 ID로만 가리키고 고치지 않는다. 사진 받기 스위치(`photoUploadsOpen`)와 정원 모드는 U3의 GardenState(C2)에 있고 U5는 읽기만 한다. 스위치를 바꿀 때도 U3의 `setPhotoUploadsOpen`을 부른다.

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: PhotoSharing 엔티티 Photo(guestId, status, consentedAt, uploadKey, storedObjectKey, uploadedAt, reviewedAt, reviewedBy)
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C9 ApprovedPhoto 모양, C2 photoUploadsOpen, C7 order 50
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: AC5.1.3(JPEG, 1600px, 위치 정보 삭제), AC5.1.4(한 장만), AC5.1.5(1분 5장)
- `functional-design-questions.md`: [Q1] A 원본 안 남김, [Q2] A 거절 사진 남기고 되살림, [Q3] B 30초마다 새로 읽기, [Q5] B 브라우저가 줄임
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/functional-design/entities.md`: 메모리에만 두는 쓰기 횟수(MessageWrite) 선례

## Assumptions & Open Questions

- [assumption] 1분 5장 제한은 저장에 성공한 사진만 센다(Inferred, U4 BR3.3과 같은 방식). 실패한 올리기를 세지 않아야 다시 시도한 하객이 막히지 않는다.
- 인프라 설계에서 확정했다(2026-12-15): 저장소는 Tigris([Q1] A), 서명된 주소는 10분 구간·5분 이상 남음([Q3] A), 축소판 함께 저장([Q4] A). HEIC는 서버가 받지 않는다([Q2] B).
- [assumption] 사진에 크기 정보(width, height, byteSize)를 남긴다(Inferred). 관리 화면에서 크게 볼 때와 사진 모음 칸의 비율을 맞추는 데 쓴다.
