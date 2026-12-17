# U6 Festival 데이터 모델

U6은 저장소에 새 기록을 만들지 않는다. 정원 모드는 U3(GardenSettings), 메시지는 U4, 사진은 U5가 가진다. U6은 그 값을 읽어 Festival 화면, 모드 탭, 예식장 큰 화면을 그린다. 그래서 아래 대부분은 서버가 화면에 내주는 모양이거나 화면 안에서만 쓰는 상태다. 저장 방식과 언어는 정하지 않는다. 아래 YAML이 원본이고, 그 밑의 요약은 YAML을 옮긴 것이다.

- Unit 정의: `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`(U6 u6-festival), 스토리 배정: `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-story-map.md`
- 컴포넌트와 데이터 주인: `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`(GardenOperations: GardenSettings, GuestApp, AdminConsole, VenueScreen)
- 요구사항: `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`(FR9, FR10.1, FR12, FR13)
- 스토리: `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`(US6.1~US6.4, US7.1)
- 공유 모양: `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`(C2, C3, C4, C5, C6, C8, C9, C10)
- 이번 단계 답: `functional-design-questions.md` [Q1]~[Q8]

```yaml
entities:
  - name: FrameItem
    owner: GuestApp·VenueScreen (U6)
    description: 축하 액자에 한 번 띄우는 것 하나. 숨기지 않은 메시지 하나나 승인된 사진 하나다
    stored: false
    attributes:
      - { name: kind, type: enum, allowed: [message, photo], required: true }
      - { name: itemId, type: opaque-id, required: true, unique: true, note: 'message면 C8 messageId, photo면 C9 photoId. kind와 함께 하나뿐이다' }
      - { name: nickname, type: text, required: true, note: '쓴 하객의 지금 닉네임(C8 nickname, C9 nickname). 글자로만 그린다(BR1.9)' }
      - { name: text, type: text, required: false, min: 1, max: 60, note: 'kind가 message일 때만 있다. U4가 다듬은 1~60자(C8, U4 BR3.1)' }
      - { name: url, type: text, required: false, note: 'kind가 photo일 때만 있다. U5가 준 짧게 유효한 서명된 주소(C9). 영구 주소는 받지 않는다' }
      - { name: urlExpiresAt, type: instant-utc, required: false, note: 'kind가 photo일 때만 있다. 받은 때부터 5분 넘게 남는다(U5 BR5.3)' }
    constraints:
      - 숨긴 메시지(C8 message null)와 승인되지 않은 사진은 FrameItem이 되지 않는다(BR1.1)
      - 하객 식별자(guestId)와 꽃 위치는 싣지 않는다. 액자에 필요한 값만 싣는다(BR7.3)

  - name: FramePool
    owner: U6 서버
    description: 액자 목록 읽기 한 번의 답. 지금 액자에 넣을 수 있는 메시지와 사진 전부다
    stored: false
    attributes:
      - { name: mode, type: enum, allowed: [normal, festival, memory], required: true, note: '읽은 때의 정원 모드(C2)' }
      - { name: festivalEndedAt, type: instant-utc, required: false, note: '큰 화면이 "와 주셔서 고맙습니다"를 고를 때 쓴다(C2). 하객 답에는 싣지 않는다' }
      - { name: messages, type: list, of: FrameItem(kind message), required: true, max: 360, note: '꽃 자리가 360개라 메시지도 360개를 넘지 않는다(C8 FLOWER_SPOT_COUNT)' }
      - { name: photos, type: list, of: FrameItem(kind photo), required: true, note: 'C9가 주는 승인된 사진. 상한은 U5가 질의에서 둔다(project.md Mandated). 사진을 못 읽으면 빈 목록이다(BR1.7)' }
      - { name: photosUnavailable, type: boolean, required: true, note: 'C9가 STORAGE_UNAVAILABLE이었으면 true' }
      - { name: readAt, type: instant-utc, required: true }
    constraints:
      - mode가 festival이 아니면 messages와 photos는 비어 있다(BR1.2)

  - name: FrameCycle
    owner: GuestApp·VenueScreen (U6), 화면 하나 안에서만
    description: 모든 메시지와 사진을 한 번씩 보일 때까지의 기록. 여러 바퀴에 걸친다
    stored: false
    attributes:
      - { name: shownMessageIds, type: set, of: opaque-id, required: true, note: '이번 순환에서 이미 보인 메시지' }
      - { name: shownPhotoIds, type: set, of: opaque-id, required: true, note: '이번 순환에서 이미 보인 사진. 사진 반복으로 다시 보인 것도 들어 있다' }
    constraints:
      - 아직 안 보인 메시지가 없고, 안 보인 사진도 없으면 비우고 새로 시작한다(BR1.3)
      - 화면마다 따로 가진다. 화면끼리 맞추지 않는다(BR1.10)

  - name: FrameRound
    owner: GuestApp·VenueScreen (U6), 화면 하나 안에서만
    description: 액자 한 바퀴. 최대 36개를 8초씩 띄운다
    stored: false
    attributes:
      - { name: items, type: list, of: FrameItem, required: true, min: 1, max: 36, note: '[Q3] B. 36개 x 8초 = 288초로 사진 주소 유효 시간 5분 안에 끝난다' }
      - { name: position, type: integer, required: true, min: 0, note: '지금 띄운 차례' }
      - { name: startedAt, type: instant, required: true, note: '바퀴를 만든 시각(화면 시계)' }
      - { name: paused, type: boolean, required: true, default: false, note: '하객이 "멈춤"을 눌렀을 때. 큰 화면은 늘 false다' }
    constraints:
      - 바퀴는 바퀴를 시작할 때 읽은 FramePool로만 만든다. 바퀴 도중 새로 들어온 것은 다음 바퀴에 들어간다(BR1.3)
      - 숨김 알림을 받은 메시지는 남은 차례에서 바로 빠진다(BR1.6)

  - name: FestivalReadiness
    owner: U6 서버
    description: 지금 이 환경에서 Festival을 시작할 수 있는지와 그 이유
    stored: false
    attributes:
      - { name: environment, type: enum, allowed: [development, preview, production], required: true, note: 'Fly 앱 이름(FLY_APP_NAME)으로 정한다. ourday-preview면 preview, 다른 값이면 production, 없으면 NODE_ENV가 production이 아닐 때만 development다(인프라 설계 [Q1] B, BR5.2)' }
      - { name: requiredAssets, type: list, of: AssetId, required: true, note: 'FES-001, FES-002, FES-003([Q4] C)' }
      - { name: missingAssets, type: list, of: AssetId, required: true, note: 'requiredAssets 가운데 카탈로그에서 approved가 아닌 것' }
      - { name: startAllowed, type: boolean, required: true, note: 'production이 아니거나 missingAssets가 비었으면 true(BR5.1)' }
    constraints:
      - Festival 끝내기, 되돌리기, Memory Garden 전환에는 쓰지 않는다. 시작에만 쓴다(BR4.8)

  - name: VenueLink
    owner: U6 서버, 메모리에만
    description: 큰 화면이 살아 있다고 마지막으로 알린 때. 모드 탭의 "큰 화면 연결됨"에 쓴다
    stored: false
    attributes:
      - { name: lastSeenAt, type: instant-utc, required: false, note: '큰 화면이 마지막으로 살아 있음 알림을 보낸 서버 시각. 서버가 다시 켜지면 비어 있다' }
      - { name: connected, type: derived-boolean, required: true, note: 'lastSeenAt이 60초 안이면 true(BR3.7)' }
    constraints:
      - 서버가 한 대라서 메모리에 둔다(U1 infrastructure-specification). 큰 화면이 여러 대여도 가장 최근 알림 하나만 본다

  - name: ModeTabView
    owner: AdminConsole 모드 탭 (U6), 관리자 휴대폰 안에서만
    description: 모드 탭이 지금 보이는 단계. 상태 전환은 functional-spec.md "모드 탭 버튼" 상태도가 원본이다
    stored: false
    attributes:
      - { name: phase, type: enum, allowed: [idle, pressing, countdown, requesting, failed], required: true }
      - { name: action, type: enum, allowed: [startFestival, endFestival, toMemory], required: false, note: 'pressing부터 requesting까지 어떤 버튼을 누르는지' }
      - { name: countdownEndsAt, type: instant, required: false, note: 'countdown일 때만. 손을 뗀 때 + 5초(화면 시계)' }
      - { name: lastError, type: enum, allowed: [NOT_ADMIN, SESSION_EXPIRED, MODE_TRANSITION_NOT_ALLOWED, UNDO_WINDOW_CLOSED, FESTIVAL_NOT_READY, NETWORK, INTERNAL], required: false }

references:
  - entity: GardenSettings
    owned_by: GardenOperations (U3)
    used_for: 모드, festivalEndedAt, undoableUntil을 읽는다(C2). 바꾸기는 U3 C2 changeMode·undoModeChange로만 한다
  - entity: WeddingInfo
    owned_by: GardenOperations (U3)
    used_for: Memory Garden 버튼을 켤 날짜 판단(결혼식 다음 날, U3 BR2.2)
  - entity: VisibleFlower
    owned_by: GardenRecords (U4)
    used_for: 숨기지 않은 메시지(C8 listVisibleFlowers)
  - entity: ApprovedPhoto
    owned_by: PhotoSharing (U5)
    used_for: 승인된 사진과 서명된 주소(C9 listApprovedPhotos)
  - entity: AdminAccount
    owned_by: AdminAccess (U3)
    used_for: 큰 화면과 모드 탭의 관리자 확인(C6 requireAdmin)
  - entity: Asset (catalog entry)
    owned_by: assets/asset-catalog.json
    used_for: FES-001~003 승인 여부와 화면에 쓸 승인된 그림(FR13.1)
```

## 요약

| 이름 | 저장 | 누가 쓰나 | 핵심 |
|---|---|---|---|
| FrameItem | 안 함 | 하객 액자, 큰 화면 액자 | 숨기지 않은 메시지나 승인된 사진 하나. guestId 없음 |
| FramePool | 안 함 | U6 서버 → 화면 | 액자 읽기 한 번의 답. Festival이 아니면 비어 있음 |
| FrameCycle | 안 함(화면 안) | 각 화면 | 모두 한 번씩 보일 때까지의 기록 |
| FrameRound | 안 함(화면 안) | 각 화면 | 최대 36개, 8초씩, 바퀴 시작 때 다시 읽기 |
| FestivalReadiness | 안 함 | 모드 탭, 시작 API | 운영에서는 FES-001~003 승인돼야 시작 |
| VenueLink | 메모리 | 모드 탭 | 큰 화면 마지막 알림 60초 안이면 연결됨 |
| ModeTabView | 안 함(화면 안) | 모드 탭 | 길게 누르기 → 5초 → 요청 단계 |

데이터 관계 그림은 `functional-spec.md` "데이터 관계"에 있다.

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`: U6 범위, 컴포넌트, MISSING_ASSETS 메모
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-story-map.md`: US6.1~US6.4, US7.1 배정
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: AC6.1.1~AC7.1.3
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR9.1~FR9.6, FR10.1, FR12.1, FR13.1, FR13.2
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: GardenSettings 필드, VenueScreen, 축하 액자 순서 규칙(Q8)
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C2, C3, C5, C6, C8, C9, C10 모양
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md`: BR5.3 서명된 주소 15분, 받은 주소 5분 넘게 남음
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/rules.md`: BR2.1~BR2.8 모드 규칙
- `functional-design-questions.md` [Q1]~[Q8]

## Assumptions & Open Questions

- [assumption] U6은 저장소에 새 표를 만들지 않는다. 큰 화면 연결 상태는 서버 메모리에 둔다. 서버가 다시 켜지면 큰 화면이 30초 안에 다시 알려 채워진다.
- [assumption] 사진 목록의 상한은 U5의 C9 질의에 맡긴다. U6은 받은 목록을 자르지 않는다.
- 환경 판단은 인프라 설계 [Q1] B로 정했다. 새 설정값 없이 Fly 앱 이름을 쓴다(BR5.2).
