# U1 첫 조각 데이터 모델

U1이 만들거나 모양을 정하는 데이터다. 어떤 저장소나 언어로 만들지는 정하지 않는다. 아래 YAML이 원본이고, 그 아래 요약은 YAML을 옮긴 것이다.

- 컴포넌트와 데이터 주인: `inception/domain-design/components.md`(GuestIdentity, GardenPresence)
- 공유 모양: `inception/contract-design/contract-summary.md`(C1 하객 정보, C2 정원 상태, C3 실시간 메시지, C7 하객 삭제 단계, C10 접속 현황)
- 이번 단계 답: `functional-design-questions.md` [Q1]~[Q5]

```yaml
entities:
  - name: Guest
    owner: GuestIdentity
    description: 정원에 들어온 하객 한 명. 닉네임과 아바타를 가진다
    stored: true
    attributes:
      - { name: guestId, type: opaque-id, required: true, unique: true, note: 서버가 만든다. 하객이 고르거나 바꿀 수 없다 }
      - { name: nickname, type: text, required: true, min: 2, max: 8, unit: 화면 글자(grapheme), note: BR2.1 정리를 거친 값. 화면에 보이는 그대로 }
      - { name: nicknameKey, type: text, required: true, unique: true, note: nickname을 NFC 정규화하고 대소문자를 접은 값(BR2.3). 중복 판단에만 쓴다 }
      - { name: avatar, type: AvatarConfig, required: true }
      - { name: createdAt, type: instant-utc, required: true }
      - { name: registrationKeyHash, type: hash, required: false, note: 입장 재시도를 알아보는 키의 해시(BR4.3). 원문은 저장하지 않는다 }
      - { name: registrationKeyExpiresAt, type: instant-utc, required: false, note: createdAt + 10분. 지나면 registrationKeyHash와 함께 비운다 }
      - { name: accessBlockedAt, type: instant-utc, required: false, note: 접근 막기 단계(BR6.1)가 넣는다. 값이 있으면 이 하객으로는 확인도, 새 접근 정보 발급도 되지 않는다(BR4.7) }
    constraints:
      - nicknameKey는 저장된 Guest 전체에서 하나뿐이다. 동시에 같은 값이 들어오면 하나만 저장된다(BR2.3)
      - 하객 기록 지우기(BR6.3) 뒤에는 같은 nicknameKey를 다른 하객이 쓸 수 있다

  - name: GuestCredential
    owner: GuestIdentity
    description: 하객을 알아보는 비밀값의 해시. 브라우저 접근 정보와 복구 코드 두 가지다
    stored: true
    attributes:
      - { name: credentialId, type: opaque-id, required: true, unique: true }
      - { name: guestId, type: reference, references: Guest.guestId, required: true }
      - { name: kind, type: enum, allowed: [browser, recovery], required: true, note: U1은 browser만 발급한다. recovery는 U2가 발급한다 }
      - { name: secretHash, type: hash, required: true, unique: true, note: 비밀값의 한 방향 해시. 원문은 저장하지 않는다(ADR-008) }
      - { name: issuedAt, type: instant-utc, required: true }
      - { name: expiresAt, type: instant-utc, required: false, note: browser는 보관 기한 끝(2028-02-27T15:00:00Z, 한국 시간 2028-02-28 0시)이다([Q3]) }
      - { name: revokedAt, type: instant-utc, required: false, note: 값이 있으면 그 시각부터 쓸 수 없다 }
    constraints:
      - 비밀값은 추측할 수 없는 128비트 이상의 난수다. browser 비밀값은 화면 코드가 읽을 수 없는 쿠키로만 브라우저에 전해진다(BR4.8). recovery 비밀값은 발급 응답에서 한 번만 나온다
      - accessBlockedAt이 있는 하객에게는 새 접근 정보를 만들지 않는다(BR4.7)
      - 한 하객은 browser 접근 정보를 여러 개 가질 수 있다(기기마다, 재시도마다). 취소는 하객 단위로 한꺼번에 한다(BR6.1)

  - name: RecoveryLockout
    owner: GuestIdentity
    description: 복구 코드를 연달아 틀린 기기를 잠시 막는 기록. 모양만 U1이 만들고 규칙은 U2가 쓴다(FR3.7)
    stored: true
    attributes:
      - { name: lockKey, type: text, required: true, unique: true, note: 기기를 가리키는 값. 무엇으로 만들지는 U2가 정한다 }
      - { name: failedCount, type: integer, required: true, min: 0, default: 0 }
      - { name: lockedUntil, type: instant-utc, required: false }
    constraints:
      - 하객을 가리키지 않는다. 그래서 하객 한 명 지우기는 이 기록을 건드리지 않고, 모두 지우기(BR6.4)는 전부 지운다

  - name: RegistrationThrottle
    owner: GuestIdentity
    description: 같은 인터넷 주소에서 1분 동안 몇 명이 등록했는지 세는 짧은 기록([Q5])
    stored: short-lived
    attributes:
      - { name: sourceKey, type: hash, required: true, unique: true, note: 인터넷 주소를 서버 비밀값으로 해시한 값. 주소 원문은 저장하지 않는다 }
      - { name: windowStartedAt, type: instant-utc, required: true }
      - { name: count, type: integer, required: true, min: 0, max: 30 }
    constraints:
      - windowStartedAt에서 1분이 지나면 기록을 버린다. 그보다 오래 남기지 않는다

  - name: PresenceSession
    owner: GardenPresence
    description: 정원에 연결된 기기 하나. 접속 중에만 있고 저장하지 않는다(ADR-006)
    stored: false
    attributes:
      - { name: sessionId, type: opaque-id, required: true, unique: true }
      - { name: role, type: enum, allowed: [guest, venue], required: true, note: venue는 U6이 등록하는 큰 화면 }
      - { name: guestId, type: reference, references: Guest.guestId, required: false, note: role이 guest일 때만 있다 }
      - { name: state, type: enum, allowed: [authorizing, active, closed], required: true }
      - { name: position, type: Position, required: false, note: 마지막으로 받아들인 위치. guest만 있다 }
      - { name: lastAcceptedAt, type: instant-monotonic, required: false, note: 마지막으로 받아들인 움직임의 서버 수신 시각. 속도 검사에 쓴다(BR5.7) }
      - { name: recentMoveTimes, type: list, required: false, note: 최근 1초 동안 받은 움직임 시각. 횟수 제한에 쓴다(BR5.6) }
      - { name: lastHeardAt, type: instant-monotonic, required: true, note: 이 연결에서 마지막으로 무엇이든 받은 시각(BR5.9) }
      - { name: connectedAt, type: instant-utc, required: true }
    constraints:
      - 한 guestId에 active 세션은 하나뿐이다. 새 세션이 active가 되면 앞 세션은 닫힌다(BR5.3)

value_objects:
  - name: AvatarConfig
    description: 하객 아바타 구성. 모든 값은 assets/asset-catalog.json에서 status approved인 ID다(FR3.4, FR13.1)
    attributes:
      - { name: presetId, type: asset-id, required: true, note: 승인된 프리셋 4개 중 하나 }
      - { name: parts, type: map, required: true, keys: [skinTone, hairStyle, hairColor, outfit, outfitColor, accessory], note: 슬롯별 승인된 부품·색 ID. accessory는 none을 받는다 }
    source: .impeccable/surfaces/garden-avatar.md §2(피부색 4, 헤어 4×4색, 옷 4×4색, 소품 3+없음)

  - name: Position
    description: 정원 세계 안의 위치. 단위는 art px이고 한 칸은 32px다
    attributes:
      - { name: x, type: integer, min: 0, max: 1151 }
      - { name: y, type: integer, min: 0, max: 575 }
    derived:
      - tile = (floor(x / 32), floor(y / 32)), 범위 0~35, 0~17

  - name: GardenMap
    description: 정원 세계의 칸 정보. 설정값이고 실행 중 바뀌지 않는다
    attributes:
      - { name: width, type: integer, value: 36, unit: 칸 }
      - { name: height, type: integer, value: 18, unit: 칸 }
      - { name: walkable, type: grid, note: 칸마다 지나갈 수 있는지. 울타리·나무·물 칸은 false }
      - { name: entryPosition, type: Position, note: 아치 앞 입장 위치. 새로 들어온 하객이 서는 곳 }
    constraints:
      - 지나갈 수 있는 칸은 모두 이어져 있고 네 가장자리 쪽에 닿는다(BR7.2)

  - name: GardenState
    owner: GardenOperations(U3). U1은 모양만 정하고 읽기만 한다
    description: contract-summary C2의 GardenState. U1은 mode가 normal인 화면만 그린다(BR8.1)
    attributes:
      - { name: mode, type: enum, allowed: [normal, festival, memory] }
      - { name: photoUploadsOpen, type: boolean }
      - { name: modeChangedAt, type: instant-utc, required: false }
      - { name: undoableUntil, type: instant-utc, required: false }
      - { name: festivalEndedAt, type: instant-utc, required: false }
      - { name: weddingInfo, type: WeddingInfo, note: 날짜, 장소, 청첩장 주소, 보관 기한, 삭제 연락 창구 }

relationships:
  - { from: Guest, to: GuestCredential, cardinality: 1..*, direction: Guest가 접근 정보를 가진다, note: 등록할 때 browser 하나가 함께 생긴다 }
  - { from: Guest, to: PresenceSession, cardinality: 0..1 active, direction: 세션이 하객을 가리킨다, note: 저장하지 않는 관계다 }
  - { from: Guest, to: AvatarConfig, cardinality: 1, direction: Guest가 값으로 가진다 }
  - { from: PresenceSession, to: Position, cardinality: 0..1, direction: 세션이 값으로 가진다 }
  - { from: GardenMap, to: Position, cardinality: 1, direction: 지도가 입장 위치를 값으로 가진다 }
```

## 요약

| 데이터 | 저장 | 무엇인가 |
|---|---|---|
| Guest | 저장 | 하객 한 명. 닉네임, 중복 판단 키, 아바타, 입장 재시도 키, 접근 막힘 시각 |
| GuestCredential | 저장 | 브라우저 접근 정보(U1, 쿠키로 전달)와 복구 코드(U2)의 해시. 만료와 취소 시각 |
| RecoveryLockout | 저장 | 복구 코드 잠금. 모양만 U1, 규칙은 U2 |
| RegistrationThrottle | 1분만 | 같은 인터넷 주소의 1분 등록 수. 주소는 해시로만 둔다 |
| PresenceSession | 저장 안 함 | 연결된 기기 하나. 위치, 횟수 제한, 속도 검사, 마지막 신호 시각 |
| AvatarConfig | 값 | 프리셋과 슬롯 6개. 승인된 에셋 ID만 |
| Position | 값 | 세계 1152×576 art px 안의 정수 좌표 |
| GardenMap | 설정 | 36×18 칸의 지나갈 수 있는지 여부와 아치 앞 입장 위치 |
| GardenState | U3 값, U1 모양 | 모드, 사진 받기 스위치, 예식 정보 |

Domain Design의 GuestIdentity·GardenPresence 속성에서 바뀐 점은 아래와 같다. 모두 더하기만 했고 뺀 것은 없다.

- Guest에 registrationKeyHash와 registrationKeyExpiresAt을 더했다. 입장 저장은 됐는데 응답을 못 받은 하객이 다시 눌렀을 때 자기 닉네임에 막히지 않게 하려는 것이다(BR4.3).
- Guest에 accessBlockedAt을 더했다. 삭제가 시작된 하객이 입장 재시도나 복구 코드로 새 접근 정보를 받지 못하게 하려는 것이다(BR4.7, Domain Design 리뷰 R-01).
- RegistrationThrottle을 새로 두었다([Q5]).
- PresenceSession에 role, state, lastAcceptedAt, recentMoveTimes, lastHeardAt을 더했다. lastInputAt은 lastAcceptedAt과 lastHeardAt으로 나눴다.
- GardenMap은 Domain Design에 없던 설정값이다. 움직임 검증(FR4.7)과 입장 위치에 필요하다.

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: GuestIdentity, GardenPresence, 데이터 주인 표
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/decisions.md`: ADR-006(위치 저장 안 함), ADR-008(접근 정보 해시)
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C1, C2, C3, C7, C10
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR3.1~FR3.4, FR4.1~FR4.7, FR10.3, FR13.1
- `.impeccable/surfaces/garden-avatar.md`: 아바타 부위 구성(2026-12-09 승인)
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/functional-design-questions.md`: [Q3] 접근 정보 기한, [Q5] 등록 제한

## Assumptions & Open Questions

- [assumption] 보관 기한 "2028-02-27까지"는 한국 시간 그날 끝까지로 본다. 그래서 브라우저 접근 정보의 expiresAt은 2028-02-27T15:00:00Z다.
- [assumption] 슬롯 이름(skinTone, hairStyle, hairColor, outfit, outfitColor, accessory)은 garden-avatar.md §2의 부위를 옮긴 것이다. 실제 에셋 ID는 CHR-001~006이 카탈로그에 올라갈 때 정해진다.
- Unresolved: GardenMap의 지나갈 수 있는 칸과 입장 위치. 정원 지도(GAR 에셋 배치)에서 뽑아야 하고 Code Generation 전에 정한다.
