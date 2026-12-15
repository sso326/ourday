# U4 꽃·메시지 데이터 모델

U4가 만들고 지키는 데이터다. 어떤 저장소나 언어로 만들지는 정하지 않는다. 아래 YAML이 원본이고, 그 아래 요약은 YAML을 옮긴 것이다.

- Unit 정의: `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`(U4 u4-flowers-messages), 스토리 배정 `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-story-map.md`
- 컴포넌트와 데이터 주인: `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`(GardenRecords: FlowerSpot, Flower, FlowerMessage)
- 요구사항: `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`(FR5, FR6, FR7, FR10.2, FR11.3, FR13.2, NFR2)
- 스토리: `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`(US4.1~US4.5, US8.2)
- 공유 모양: `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`(C1, C2, C3, C4, C5, C6, C7, C8)
- 이번 단계 답: `functional-design-questions.md` [Q1]~[Q6]

```yaml
entities:
  - name: GardenMap
    owner: 공유 계약(shared/contracts, [Q4] A로 U1 폴더에서 옮김)
    description: 정원 지도. 36x18 칸의 칸 종류와 두 사람의 매화 나무 위치. U4는 읽기만 한다
    stored: false
    attributes:
      - { name: rows, type: text-grid, required: true, note: '18줄, 줄마다 36글자. 글자 뜻은 지금 U1 garden-map.ts의 범례와 같다(. 풀밭, , 꽃 장식 풀밭, = 길, M 매화 나무 밑동 ...)' }
      - { name: plumTrunk, type: tile, required: true, note: 'M 글자의 칸. 꽃 자리 순서의 기준점이다' }
      - { name: coveredTiles, type: tile-set, required: true, note: '키 큰 그림이 덮는 칸. 매화 나무(GAR-008)는 밑동의 위 두 줄과 양옆, 나무(GAR-004)는 밑동 줄 바로 윗줄, 아치(GAR-007)는 기둥의 위 두 줄. 지금 지도에서 풀밭 14칸이다' }
    constraints:
      - 지도를 바꾸면 BR1.1에 따라 꽃 자리가 다시 계산된다. 이미 심은 꽃이 있는 칸이 풀밭이 아니게 되면 서버가 시작하지 않는다(BR1.5)

  - name: FlowerSpot
    owner: GardenRecords (U4)
    description: 꽃을 심을 수 있는 자리 하나. 지도에서 계산하는 고정 목록이라 저장하지 않는다
    stored: false
    attributes:
      - { name: spotId, type: text, required: true, unique: true, note: '"t{tileX}-{tileY}" 꼴. 칸 좌표에서 만들므로 지도가 다른 곳을 바꿔도 같은 칸의 ID는 그대로다(BR1.1)' }
      - { name: tileX, type: integer, required: true, min: 1, max: 34 }
      - { name: tileY, type: integer, required: true, min: 1, max: 16 }
      - { name: fillOrder, type: integer, required: true, unique: true, min: 1, max: 360, note: '매화 나무에서 가까운 순서. 1이 가장 가깝다(BR1.1)' }
      - { name: kind, type: enum, allowed: [tulip, daisy, freesia], required: true, note: 'INT-001의 0·1·2번 그림. 자리가 정한다. 하객은 고르지 않는다(BR1.2, 2026-12-11 결정)' }
    constraints:
      - 자리는 정확히 360개다(FR5.4는 300개 이상, AC4.1.4는 360개 이상. 화면 설계 Q5가 360으로 정함)
      - 모든 자리는 지도에서 '.' 칸이고 coveredTiles에 들지 않는다. 꽃 장식 칸(',')과 길, 막힌 칸, 그림에 덮이는 칸에는 두지 않는다(BR1.1). 지금 지도에서 후보는 380칸이다

  - name: Flower
    owner: GardenRecords (U4)
    description: 하객 한 명이 심은 꽃 한 송이
    stored: true
    attributes:
      - { name: flowerId, type: opaque-id, required: true, unique: true, note: '서버가 만든다' }
      - { name: guestId, type: reference, references: Guest.guestId (GuestIdentity, C1), required: true, unique: true, note: '한 사람 한 송이를 저장소가 막는다(BR2.3)' }
      - { name: spotId, type: reference, references: FlowerSpot.spotId, required: true, unique: true, note: '한 자리 한 송이를 저장소가 막는다. 동시에 같은 자리를 고르면 먼저 저장된 하나만 남는다(BR2.4)' }
      - { name: plantedAt, type: instant-utc, required: true }
    constraints:
      - 꽃은 고치지 않는다. 자리를 옮기거나 다시 심는 동작은 없다(FR5.1)
      - 하객 삭제 단계(C7 order 40)만 꽃을 지운다(BR6.1)

  - name: FlowerMessage
    owner: GardenRecords (U4)
    description: 꽃 한 송이에 붙은 메시지 하나. 선택이다
    stored: true
    attributes:
      - { name: messageId, type: opaque-id, required: true, unique: true }
      - { name: flowerId, type: reference, references: Flower.flowerId, required: true, unique: true, note: '꽃 하나에 메시지 하나(FR6.1)' }
      - { name: text, type: text, required: true, min: 1, max: 60, note: '보이는 글자(글자 묶음) 기준 1~60자, 줄바꿈 포함. 저장 전에 BR3.1로 정리한다. HTML로 해석하지 않는 글자 그대로다([Q1] A, [Q6] A)' }
      - { name: hidden, type: boolean, required: true, default: false }
      - { name: hiddenAt, type: instant-utc, required: false, note: 'hidden이 참이 될 때 넣고 다시 보이면 비운다' }
      - { name: hiddenBy, type: reference, references: AdminAccount.adminId (AdminAccess, C6), required: false, note: '숨긴 관리자. 다시 보이면 비운다' }
      - { name: createdAt, type: instant-utc, required: true }
      - { name: updatedAt, type: instant-utc, required: true, note: '쓰거나 고친 시각. 관리 목록의 순서에 쓴다(BR4.5). 숨기기·다시 보이기는 바꾸지 않는다' }
    constraints:
      - hidden이 참이면 text는 하객용 읽기, 축하 액자·큰 화면용 읽기(C8), 실시간 메시지 어디에도 나가지 않는다(BR4.4)
      - hidden이 거짓이면 hiddenAt과 hiddenBy는 비어 있다

  - name: MessageWrite
    owner: GardenRecords (U4)
    description: 하객 한 명의 메시지 쓰기 기록. 1분 5번 제한을 세는 데만 쓴다(BR3.3). 저장소에 두지 않고 서버 메모리에만 둔다(인프라 설계 [Q1] A)
    stored: false
    attributes:
      - { name: guestId, type: reference, references: Guest.guestId, required: true }
      - { name: writtenAt, type: instant-utc, required: true }
    constraints:
      - 1분이 지난 기록은 세지 않고, 다음 쓰기 때 버린다
      - 서버를 다시 시작하면 모두 사라지고 0부터 다시 센다
      - 하객 삭제 단계가 그 하객의 기록도 지운다(BR6.1)

relationships:
  - { from: Guest, to: Flower, cardinality: '1 to 0..1', direction: 'Flower → Guest', note: 'Guest는 U1이 갖는다. U4는 guestId만 들고 닉네임은 C1 getGuest로 읽는다' }
  - { from: FlowerSpot, to: Flower, cardinality: '1 to 0..1', direction: 'Flower → FlowerSpot' }
  - { from: Flower, to: FlowerMessage, cardinality: '1 to 0..1', direction: 'FlowerMessage → Flower', note: '꽃을 지우면 메시지도 함께 지운다' }
  - { from: AdminAccount, to: FlowerMessage, cardinality: '1 to 0..n', direction: 'FlowerMessage.hiddenBy → AdminAccount', note: 'AdminAccount는 U3이 갖는다. 관리자 계정을 지우는 동작은 v1에 없다' }
  - { from: Guest, to: MessageWrite, cardinality: '1 to 0..n', direction: 'MessageWrite → Guest' }
```

## 요약

| 데이터 | 저장 | 하는 일 |
|---|---|---|
| GardenMap | 안 함(공유 계약의 고정 값) | 칸 종류와 매화 나무 위치. U1(걷기)과 U4(꽃 자리)가 같은 지도를 읽는다 [Q4] |
| FlowerSpot | 안 함(지도에서 계산) | 꽃 자리 360개, 매화 나무에서 가까운 순서, 자리마다 꽃 종류 |
| Flower | 함 | 하객 한 명의 꽃 한 송이. 하객당 하나, 자리당 하나를 저장소가 막는다 |
| FlowerMessage | 함 | 꽃 하나의 메시지 하나(1~60자). 숨김 상태와 숨긴 관리자 |
| MessageWrite | 안 함(서버 메모리) | 1분 5번 쓰기 제한을 세는 기록. 서버를 다시 시작하면 0부터 |

- 하객 이름(닉네임)은 U4가 저장하지 않는다. 읽을 때 C1 `getGuest`로 가져온다. 그래서 U1이 닉네임을 지우면 U4 쪽에 옛 이름이 남지 않는다.
- 숨김은 메시지에만 있다. 꽃 자체는 숨기지 않는다(FR7).
- 화면 문구는 한국어, 코드 이름은 영어다(NFR5, team.md Code Style).

## Sources

- `functional-design-questions.md`: [Q1] 60자, [Q4] 지도를 공유 계약으로, [Q6] 요구사항 변경 합의
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: GardenRecords 엔티티(FlowerSpot, Flower, FlowerMessage), 외부 도구(관계형 데이터베이스, 실시간 메시지 서비스)
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C1 GuestProfile, C6 AdminId, C8 VisibleFlower
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR5.1~FR5.4, FR6.1~FR6.5, FR7.1~FR7.3
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/design-system-mapping.md`: 꽃 자리 360개, 매화 나무에서 바깥으로 참
- `assets/asset-catalog.json`: INT-001(꽃 세 종류, 자리가 종류를 정함), GAR-008(매화 나무, 3x3, 밑동은 아래 가운데 칸)
- `units/u1-first-slice/domain/garden-map.ts`: 지금 지도(풀밭 '.' 394칸, 꽃 장식 ',' 7칸)

## Assumptions & Open Questions

- [assumption] 꽃은 걸음을 막지 않는다(Inferred). 꽃을 놓을 수 있는 풀밭 380칸에 자리 360개를 두면 꽃이 걸음을 막을 경우 길 말고는 다닐 곳이 거의 없기 때문이다. 아바타는 꽃 위를 지나간다(그림 순서는 아래쪽 칸이 앞).
- 쓰기 제한 기록(MessageWrite)은 처음에 저장소에 두자고 제안했으나 인프라 설계 [Q1] A에서 서버 메모리에만 두기로 바꿨다(2026-12-14). 운영 서버가 한 대이고, 배포로 서버가 다시 시작돼 횟수가 0이 되는 정도는 받아들인다. 이 문서에 반영한 날은 2026-12-15다.
