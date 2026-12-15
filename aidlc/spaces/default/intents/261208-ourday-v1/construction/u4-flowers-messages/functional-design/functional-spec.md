# U4 꽃·메시지 기능 명세

U4가 하는 일의 순서(흐름)와 상태 전환의 원본이다. 데이터 모양은 `entities.md`, 판단 규칙은 `rules.md`의 YAML이 원본이고 이 문서의 데이터 관계 그림과 규칙 요약은 그 두 파일에서 옮긴 것이다.

근거 문서:

- Unit 정의와 스토리 배정: `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`(U4), `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-story-map.md`
- 스토리: `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`
- 요구사항: `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`
- 컴포넌트: `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`(GardenRecords, GuestApp, AdminConsole)
- 계약: `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`(C1~C8)
- 화면: `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`(G4, G9, G10, A2), `interaction-spec.md`
- 이번 단계 답: `functional-design-questions.md` [Q1]~[Q6]

## 이 Unit이 만드는 스토리

`stories.md`에서 이 Unit에 배정된 스토리다(`unit-of-work-story-map.md`).

| 스토리 | 내용 | 이 Unit이 맡는 것 |
|---|---|---|
| US4.1 | 꽃 한 송이 심기 | 전부 |
| US4.2 | 자리가 겹치거나 다 찼을 때 안내 | 전부 |
| US4.3 | 내 꽃에 메시지 붙이기 | 전부(메시지 60자, [Q1]·[Q6]) |
| US4.4 | 메시지를 안전하게 보기 | 전부 |
| US4.5 | 부적절한 메시지 숨기기 | 전부. 관리자 확인은 U3의 C6을 쓴다 |
| US8.2 | 요청 받은 하객 기록 지우기 | U4 삭제 단계(꽃·메시지)만. 실행 순서와 기록은 U3, 닉네임·아바타는 U1 |

## 정한 것

- 메시지는 1~60자다. 요구사항 FR6.2와 AC4.3.2·AC4.4.3을 60자로 고쳤다. 두 사람이 이미 합의했다([Q1] A, [Q6] A, 2026-12-14).
- 지운 하객의 꽃은 다른 하객 화면에서 따라잡을 때 사라진다. 실시간 계약 C3은 그대로 둔다([Q2] B).
- 정원 그림 층, 실시간 구독, 시트에 값 넘기기를 C4에 더하고 U1 쪽 구현까지 한 PR로 낸다. 진용 확인 뒤 U4 코드를 시작한다([Q3] A).
- 정원 지도를 U1 폴더에서 공유 계약으로 옮긴다([Q4] A).
- 매화 나무 GAR-008 정리(대신 그리던 GAR-004 코드와 "승인 전" 주석)는 이 Unit에서 한다. U1 폴더를 건드리므로 위 계약 PR에 함께 넣는다([Q5] A).
- 설계 검토 지적을 반영했다(2026-12-14). 나무 그림이 덮는 풀밭 14칸을 꽃 자리에서 뺐다(BR1.1). 이미 심은 하객의 다시 심기는 성공으로 답한다(BR2.3). 메시지 고치기는 숨김이 아닐 때만 저장한다(BR3.4). AC8.2.1에 "이미 열린 화면은 다시 연결할 때" 단서를 붙였다.

## 흐름

### W1 정원에 들어올 때 꽃 불러오기 (G4)

1. U1이 정원 화면을 연다. U4 정원 층(C4 확장)이 그려질 준비가 되면 U4 화면 조각이 하객용 꽃 읽기를 부른다(BR5.1).
2. 서버는 하객을 확인하고(BR2.1) 숨기지 않은 꽃 목록, 내 flowerId, 쓰기를 받는지를 돌려준다. 숨긴 메시지는 null이다(BR4.4).
3. 화면은 자리 목록을 같은 지도로 계산하고(BR1.1) 꽃마다 자리의 종류 그림(INT-001, BR1.2)을 그린다. 내 꽃에는 점선 Paper 고리와 "내 꽃" 이름판을 붙인다(mockups G4).
4. 행동 모음 꽃 버튼을 정한다(BR7.1): 꽃 없음 → "꽃 심기", 꽃 있음 → "내 꽃 보기", 꽃 없음이고 360송이 → "정원이 꽃으로 가득 찼어요"(누를 수 없음).
5. 화면 밖 "심은 꽃 목록"(스크린 리더용, G4 전체 보기)에 이름과 메시지를 글자로 넣는다(BR3.5).
6. 읽기가 실패하면 꽃 없이 정원을 보이고 다음 따라잡기 때 다시 읽는다.

### W2 꽃 심기 (G9)

1. 하객이 "꽃 심기"를 누른다. 연결이 끊긴 동안은 누를 수 없다(BR7.1).
2. 가까운 빈 자리 24개에 점선 고리와 +가 생기고(BR1.4) 카메라가 그 가운데 내 아바타에서 가장 가까운 자리로 간다. 상단에는 "꽃 심을 자리를 골라 주세요 [취소]"가 뜬다.
3. 자리를 누르면 아래 시트(PlantFlowerSheet)가 열리고 그 자리에 꽃 미리보기가 보인다. 메시지 칸이 있다(선택, 60자까지, 글자 수 늘 보임). 61자째는 들어가지 않고 "60자까지 적을 수 있어요".
4. "심기"를 누르면 버튼이 "심는 중"으로 바뀌고 눌리지 않는다. 서버에 { spotId, message }를 보낸다.
5. 서버 순서: 하객 확인(BR2.1) → 모드 확인(BR2.2) → 이미 심었는지(BR2.3, 심었으면 그 꽃을 alreadyPlanted와 함께 성공으로 답하고 끝) → 360송이인지(BR2.5) → 자리가 목록에 있는지(BR2.4) → 메시지가 있으면 정리·길이 검사(BR3.1)와 쓰기 횟수(BR3.3) → 꽃과 메시지를 한 번에 저장(BR2.6, 자리 충돌은 여기서 SPOT_TAKEN) → flowerPlanted 발행(BR2.7) → 답.
6. 성공(alreadyPlanted false): 꽃이 생기고 "꽃을 심었어요"가 3초 보인다. "내 꽃" 표시가 붙고 버튼이 "내 꽃 보기"로 바뀐다. 동작 줄이기 설정이면 자라는 움직임 없이 바로 나타난다.
   성공(alreadyPlanted true): 문구 없이 시트를 닫고 답에 실린 내 꽃으로 카메라를 옮겨 꽃 카드를 연다. 버튼은 "내 꽃 보기"가 된다.
7. 실패:
   - SPOT_TAKEN: "다른 분이 먼저 심었어요. 다른 자리를 골라 주세요". 시트를 닫고 빈 자리 표시로 돌아간다. 적은 메시지는 남긴다. 포커스는 빈 자리 표시의 첫 자리로 간다.
   - FLOWERS_FULL: 시트를 닫고 버튼 자리에 "정원이 꽃으로 가득 찼어요".
   - MESSAGE_BLANK·MESSAGE_INVALID·MESSAGE_TOO_LONG·TOO_MANY_WRITES: 시트를 열어 둔 채 칸 아래에 문구를 보인다. 고른 자리와 글은 남긴다.
   - MODE_CLOSED: "지금은 꽃을 심거나 메시지를 남길 수 없어요". 시트를 닫는다.
   - INTERNAL·연결 실패: "꽃을 심지 못했어요. 다시 시도해 주세요". 자리와 메시지를 그대로 둔다.
   - NO_CREDENTIAL 등 하객 확인 실패: 하객 앱이 처음 입장(G1)으로 보낸다(U1 규칙).

### W3 꽃 카드 보기 (G10)

1. 하객이 꽃을 누르면 아바타가 그 옆으로 걸어가고(U1 걷기) 꽃 옆에 Paper 카드(FlowerCard)가 뜬다. 히트 영역은 타일 전체다.
2. 카드는 이름, 메시지, 심은 날(D-n)을 보인다(BR7.3). 메시지는 글자 그대로, 줄바꿈과 이모지를 지키고 긴 글은 카드 안에서 줄을 바꾼다(BR3.5).
3. INT-002가 승인돼 있으면 꽃을 가리키는 꼬리를 붙인다(BR7.2).
4. 내 꽃이면 "메시지 고치기"(메시지가 없으면 "메시지 붙이기")가 있다. memory 모드면 없다.
5. 카드를 연 사이에 그 메시지가 숨겨지면(messageHidden) 메시지 줄이 바로 사라진다.

### W4 메시지 붙이기와 고치기

1. 내 꽃 카드에서 "메시지 고치기"를 누르면 G9 아래 시트의 메시지 칸만 열린다. 지금 메시지가 채워져 있다.
2. "저장"을 누르면 { text }를 보낸다. 서버 순서: 하객 확인(BR2.1) → 모드(BR2.2) → 내 꽃 찾기(BR3.2) → 정리·길이(BR3.1) → 하객 단위 차례, 그 안에서 꽃 단위 차례를 잡고 처리: 쓰기 횟수 확인(BR3.3), "숨김이 아닐 때만" 조건을 건 저장(BR3.4), 메모리 바꾸기와 MessageWrite 기록(메모리) → 실제로 저장됐으면 messageUpdated 발행(BR3.6), 숨김이라 저장되지 않았으면 MESSAGE_HIDDEN → 차례를 놓고 답.
3. 실패 문구는 W2 7번과 같고 NO_FLOWER는 "먼저 꽃을 심어 주세요", MESSAGE_HIDDEN은 "이 메시지는 지금 고칠 수 없어요"다. 적은 글은 남긴다.

### W5 관리자 메시지 탭 (A2)

1. 관리자가 관리 화면의 "메시지" 탭을 연다(C5로 U3 틀에 끼운 탭). 서버는 관리자를 확인하고(BR4.1) 모든 메시지를 최근 것부터 보낸다(BR4.5).
2. 줄마다 닉네임, 메시지 앞부분, 숨김이면 "숨김" 칩을 보인다. 줄을 누르면 전체 메시지가 펼쳐진다(글자 그대로, BR3.5). "숨긴 것만" 거르기가 있다. 빈 목록이면 "아직 남겨진 메시지가 없어요".
3. "숨기기"를 누르면 확인 창 없이 바로 숨기고(BR4.2) 아래에 "숨겼어요 [되돌리기]"를 5초 보인다. 그 줄은 "숨김" 칩과 "다시 보이기" 버튼으로 바뀐다. 서버는 그 꽃의 차례를 잡고 저장 → 메모리 바꾸기 → messageHidden 발행을 끝낸 뒤 차례를 놓는다(BR3.6). 같은 꽃에 앞서 들어온 고치기가 있으면 그것이 끝난 뒤 숨긴다.
4. "되돌리기"나 "다시 보이기"를 누르면 BR4.3으로 다시 보이게 한다.
5. NOT_ADMIN·SESSION_EXPIRED면 U3 관리 화면 규칙대로 로그인 화면으로 간다.

### W6 하객 삭제 단계 (C7 order 40)

1. 서버 시작 때 U4가 `records.flowers-messages` 단계(order 40)를 U3의 삭제 등록에 등록한다.
2. U3이 하객 한 명 삭제를 실행하면 접근 막기(order 10)가 끝난 뒤 U4 deleteOne(guestId)이 불린다. 그 하객의 메시지, 꽃, 쓰기 기록을 한 번에 지운다(BR6.1).
3. 실시간 알림은 보내지 않는다. 이미 정원에 있는 다른 하객 화면에서는 다시 연결이나 앱 복귀 때 사라진다([Q2] B). 저장소와 새로 들어온 하객, U6·U7의 목록에서는 바로 없다.
4. 보관 기한 뒤 전체 삭제는 deleteAll로 같은 세 데이터를 모두 지운다(BR6.2).

### W7 실시간 알림 받기 (하객 화면)

C4 확장의 실시간 구독으로 U4 화면 조각이 아래 메시지를 받는다.

| 메시지 | 화면이 하는 일 |
|---|---|
| flowerPlanted | 그 자리에 꽃을 그린다. 내 빈 자리 표시에 그 자리가 있으면 지운다. 내가 그 자리의 시트를 열고 있으면 W2 SPOT_TAKEN처럼 처리한다 |
| messageUpdated | 그 꽃의 메시지를 바꾼다. 열린 카드도 바꾼다 |
| messageHidden | 그 꽃의 메시지를 지운다. 열린 카드에서도 지운다 |
| messageShown | 그 꽃의 메시지를 다시 넣는다 |
| gardenStateChanged(U3) | memory가 되면 꽃 버튼을 내리고 열린 시트를 닫는다(BR7.1) |
| 따라잡기 신호(다시 연결, 화면 복귀) | W1의 읽기를 다시 해 꽃을 통째로 바꾼다 |

실시간 메시지는 한 연결에서 보낸 순서대로 도착한다고 본다. 서버는 같은 꽃의 일을 하나씩 처리하고 알림까지 보낸 뒤 다음 일을 시작하므로(BR3.6), 같은 꽃의 알림은 저장된 순서대로 나간다. 운영 서버는 한 대다(인프라 설계). 서버를 늘리면 이 차례가 서버마다 따로 생기므로 설계를 다시 한다. U1은 봉투의 순번(seq)으로 하객 움직임의 옛 메시지를 버리고 U4는 이 순번을 쓰지 않는다. 화면이 켜진 채 알림을 놓치면 다음 다시 연결이나 화면 복귀의 따라잡기 때 맞춰진다. 그 전까지는 옛 상태가 남을 수 있다(contract-summary.md 따라잡기 규칙의 한계 그대로).

### W8 서버 시작과 조립

1. U4 서버 모듈을 만들 때 C1(하객 확인, 하객 읽기), C2(정원 상태 읽기), C3(발행 함수), C6(관리자 확인)을 받는다. 다른 Unit 폴더의 코드는 가져오지 않고 계약 모양만 쓴다.
2. 공유 지도로 꽃 자리 360개를 계산하고(BR1.1) 저장소에서 꽃과 메시지를 읽는다. 읽지 못하면 정해진 횟수만큼 다시 읽는다(BR1.6).
3. 읽었으면 저장된 꽃의 자리를 맞춰 본다(BR1.5). 맞지 않으면 시작하지 않는다.
4. 끝까지 읽지 못했으면 U4를 "꺼짐"으로 조립한다(BR1.6, 아래 W9). 서버는 뜨고 다른 Unit은 평소대로 일한다.
5. 켜짐이든 꺼짐이든 C7 삭제 단계, C5 기록 수(`꽃·메시지`), C5 관리 탭(메시지, A2)을 등록한다. 중복이면 시작하지 않는다.
6. 하객 앱 쪽에서는 C4 행동 모음 버튼, 시트 두 개(PlantFlowerSheet, FlowerCard), 정원 층, 실시간 구독을 등록한다.
7. 이 조립은 `apps/web/server/compose.ts`와 `apps/web/client/main.tsx`에 U4를 끼우는 몇 줄로 한다. 규칙은 넣지 않는다.

### W9 꽃 기능이 꺼진 정원 (BR1.6)

1. 하객이 정원에 들어오면 꽃 목록 읽기가 FLOWERS_UNAVAILABLE로 실패한다. 화면은 꽃 없이 정원을 보이고(W1 6번과 같다), 꽃 버튼 "꽃 심기"를 누를 수 없게 두고 "꽃을 불러오면 심을 수 있어요"를 보인다(BR7.1). 다른 하객의 움직임은 평소대로 보인다.
2. 다시 연결이나 화면 복귀 때 다시 읽는다. 서버가 다시 시작돼 꽃 기능이 켜졌으면 그때 꽃이 나타나고 버튼이 풀린다.
3. 관리 메시지 탭은 "지금은 메시지를 불러올 수 없어요"를 보인다. 관리 홈의 꽃 수와 하객 기록의 `꽃·메시지` 칸은 비어 보인다(C8·C5가 INTERNAL).
4. 하객 삭제는 평소대로 된다. U4 단계가 저장소에서 바로 지운다(BR6.1).
5. 서버 시작 기록에 꽃 기능이 꺼졌다는 오류가 남는다. 저장소가 돌아온 뒤 서버를 다시 시작하면 꽃 기능이 켜진다(인프라 설계가 확인 방법을 적는다).

## 상태 전환

### U4 꽃 기능(서버 한 번 뜰 때마다)

```mermaid
stateDiagram-v2
    [*] --> Loading
    Loading --> Loading: 읽기 실패, 다시 읽을 횟수 남음 (BR1.6)
    Loading --> On: 읽기 성공, 자리 맞음 (BR1.5)
    Loading --> [*]: 자리 맞지 않음, 시작 실패 (BR1.5)
    Loading --> Off: 다시 읽을 횟수를 다 씀 (BR1.6)
    On --> [*]: 서버 종료
    Off --> [*]: 서버 종료(다시 시작하면 Loading부터)
```

<!-- Text fallback: 서버가 뜰 때 U4는 꽃 목록을 읽는 중(Loading)이다. 읽기가 실패하면 정해진 횟수까지 다시 읽는다. 읽고 자리가 맞으면 켜짐(On), 자리가 맞지 않으면 서버 시작이 실패한다. 끝까지 읽지 못하면 꺼짐(Off)이다. 켜짐과 꺼짐은 서버가 끝날 때까지 바뀌지 않고, 서버를 다시 시작하면 다시 읽는 중부터 시작한다. -->

| 지금 | 일 | 다음 | 하객·관리 쪽 |
|---|---|---|---|
| Loading | 읽기 성공, 자리 맞음 | On | 평소대로 |
| Loading | 읽기 실패, 횟수 남음 | Loading | (서버가 아직 요청을 받지 않는다) |
| Loading | 자리 맞지 않음 | 시작 실패 | 서버가 뜨지 않는다 |
| Loading | 횟수 다 씀 | Off | 꽃·메시지 동작은 FLOWERS_UNAVAILABLE, C8·C5는 INTERNAL, 삭제 단계는 저장소에서만 |

### 꽃 자리(FlowerSpot)

```mermaid
stateDiagram-v2
    [*] --> Empty
    Empty --> Planted: 꽃 심기 성공 (BR2.3, BR2.4)
    Planted --> Empty: 하객 삭제 단계 (BR6.1, BR6.2)
```

<!-- Text fallback: 꽃 자리는 비어 있다가 꽃 심기가 성공하면 심긴 상태가 된다. 하객 삭제 단계가 그 하객의 꽃을 지우면 다시 빈 자리가 된다. 다른 전환은 없다. -->

| 지금 | 일 | 다음 | 조건 |
|---|---|---|---|
| Empty | 꽃 심기 | Planted | 하객 확인, memory 아님, 하객에게 꽃 없음, 360송이 미만, 저장 성공 |
| Empty | 같은 자리 동시 심기 | Planted(한 명) | 먼저 저장된 하나만. 나머지는 SPOT_TAKEN |
| Planted | 꽃 심기 | Planted | SPOT_TAKEN으로 거절 |
| Planted | 하객 삭제 | Empty | 그 꽃 주인의 삭제 단계 |

### 메시지(FlowerMessage)

```mermaid
stateDiagram-v2
    [*] --> NoMessage
    NoMessage --> Visible: 메시지와 함께 심기 / 메시지 붙이기
    Visible --> Visible: 고치기 (BR3.1~BR3.3)
    Visible --> Hidden: 관리자 숨기기 (BR4.2)
    Hidden --> Visible: 관리자 다시 보이기 (BR4.3)
    Hidden --> Hidden: 하객 고치기 거절 (BR3.4)
    Visible --> [*]: 하객 삭제 (BR6.1)
    Hidden --> [*]: 하객 삭제 (BR6.1)
```

<!-- Text fallback: 꽃에 메시지가 없다가 메시지와 함께 심거나 나중에 붙이면 보이는 상태가 된다. 보이는 메시지는 하객이 고칠 수 있다. 관리자가 숨기면 숨김 상태가 되고 다시 보이게 하면 돌아온다. 숨김 상태에서 하객의 고치기는 거절된다. 하객 삭제는 어느 상태에서든 메시지를 지운다. -->

| 지금 | 일 | 다음 | 발행 |
|---|---|---|---|
| 없음 | 메시지와 함께 심기 | Visible | flowerPlanted(본문 포함) |
| 없음 | 메시지 붙이기 | Visible | messageUpdated |
| Visible | 고치기 | Visible | messageUpdated |
| Visible | 숨기기 | Hidden | messageHidden(본문 없음) |
| Hidden | 숨기기 | Hidden | 없음(바꾼 것 없음) |
| Hidden | 다시 보이기 | Visible | messageShown(본문 포함) |
| Visible | 다시 보이기 | Visible | 없음 |
| Hidden | 하객 고치기 | Hidden | 없음(MESSAGE_HIDDEN) |
| 어느 것이든 | 하객 삭제 | 없음 | 없음([Q2] B) |

## 데이터 관계 (entities.md에서 옮김)

```mermaid
erDiagram
    Guest ||--o| Flower : "plants (U1 owns Guest)"
    FlowerSpot ||--o| Flower : "holds"
    Flower ||--o| FlowerMessage : "carries"
    AdminAccount ||--o{ FlowerMessage : "hid (U3 owns AdminAccount)"
    Guest ||--o{ MessageWrite : "rate count (memory only)"
    GardenMap ||--|{ FlowerSpot : "derives 360"
```

<!-- Text fallback: 하객(U1의 Guest) 한 명은 꽃을 0~1송이 심는다. 꽃 자리 하나에는 꽃이 0~1송이 있다. 꽃 하나에는 메시지가 0~1개 붙는다. 관리자(U3의 AdminAccount)는 메시지를 숨긴 사람으로 기록된다. 하객마다 메시지 쓰기 기록이 여러 개 있을 수 있고, 이 기록은 서버 메모리에만 있다. 정원 지도(공유 계약)에서 꽃 자리 360개를 계산한다. -->

## 규칙 요약 (rules.md에서 옮김)

- 꽃 자리와 시작(BR1.1~BR1.6): 매화 나무에서 가까운 풀밭 360칸, 자리가 종류를 정함, 걸음을 막지 않음, 빈 자리 표시는 가까운 24개, 심은 꽃 자리가 빠지면 시작 안 함, 시작 때 목록을 못 읽으면 몇 번 다시 읽고 그래도 안 되면 꽃 기능만 끔.
- 꽃 심기(BR2.1~BR2.7): 하객 확인 → Memory Garden 거절 → 한 사람 한 송이 → 360송이 → 빈 꽃 자리(동시면 먼저 저장된 하나) → 메시지와 함께 저장 → flowerPlanted.
- 메시지(BR3.1~BR3.6): 정리 뒤 1~60자, 공백만 거절, 자기 꽃만, 1분 5번(하객 단위 차례, 기록은 메모리에만), 숨긴 메시지는 못 고침, 글자 그대로 보이기, messageUpdated(같은 꽃의 일은 하나씩 차례로).
- 숨기기(BR4.1~BR4.5): 관리자 확인, 숨기기(본문 없는 알림, 숨긴 뒤 본문 알림 없음), 다시 보이기, 숨긴 본문은 하객·큰 화면으로 안 나감, 관리 목록은 전부.
- 읽기(BR5.1~BR5.3), 삭제(BR6.1~BR6.2), 화면 노출(BR7.1~BR7.3).

## U4 API (브라우저-서버)

하객 쪽은 `/api/flowers` 아래, 관리 쪽은 U3 규칙대로 `/admin/api/messages` 아래다. 쓰기는 출처를 확인한다. 모든 응답은 `Result` 모양이다. 정확한 주소 철자는 코드 생성에서 정한다.

| 동작 | 누가 | 종류 | 하는 일 | 오류 |
|---|---|---|---|---|
| 꽃 목록 | 하객 | 읽기 | BR5.1. { flowers: VisibleFlower[], myFlowerId, writable } | NO_CREDENTIAL, CREDENTIAL_REVOKED, CREDENTIAL_EXPIRED |
| 꽃 심기 | 하객 | 쓰기 | W2. { spotId, message? } → { flower: VisibleFlower, alreadyPlanted } | MODE_CLOSED, FLOWERS_FULL, SPOT_NOT_FOUND, SPOT_TAKEN, MESSAGE_BLANK, MESSAGE_INVALID, MESSAGE_TOO_LONG, TOO_MANY_WRITES |
| 내 메시지 쓰기 | 하객 | 쓰기 | W4. { text } → { messageId, text } | MODE_CLOSED, NO_FLOWER, MESSAGE_HIDDEN, MESSAGE_BLANK, MESSAGE_INVALID, MESSAGE_TOO_LONG, TOO_MANY_WRITES |
| 메시지 목록 | 관리자 | 읽기 | BR4.5 | NOT_ADMIN, SESSION_EXPIRED |
| 숨기기 | 관리자 | 쓰기 | BR4.2 | NOT_ADMIN, SESSION_EXPIRED, MESSAGE_NOT_FOUND |
| 다시 보이기 | 관리자 | 쓰기 | BR4.3 | NOT_ADMIN, SESSION_EXPIRED, MESSAGE_NOT_FOUND |

모든 동작에 FORBIDDEN_ORIGIN(쓰기)과 INTERNAL(retryable true)이 더 있다. 꽃 기능이 꺼져 있으면(BR1.6) 하객·관리자 확인 뒤 모든 동작이 FLOWERS_UNAVAILABLE(retryable true)이다.

## 화면 조각

| 조각 | 화면 | 끼우는 자리 | 하는 일 |
|---|---|---|---|
| 꽃 버튼 | G4 행동 모음 | C4 actionDockButton | BR7.1의 세 가지 이름과 누를 수 없는 상태 |
| FlowerLayer | G4, G9 | C4 정원 층(확장) | 꽃 그림, 내 꽃 고리와 이름판, 빈 자리 표시, 꽃과 자리 누름 |
| PlantFlowerSheet | G9 | C4 sheet + 값 넘기기(확장) | 자리 미리보기, 메시지 칸과 글자 수, 심기 버튼과 상태 |
| FlowerCard | G10 | C4 sheet + 값 넘기기(확장) | 이름, 메시지, 심은 날, 고치기 버튼, 말풍선 꼬리 |
| 심은 꽃 목록 | G4 전체 보기(화면 밖) | FlowerLayer 안 | 스크린 리더용 이름·메시지 목록 |
| MessagesTab | A2 | C5 adminTab | 메시지 목록, 숨김 칩, 숨기기·되돌리기·다시 보이기, 숨긴 것만 거르기 |

- 아이콘과 그림은 카탈로그에서 approved인 ID만 쓴다: 꽃 INT-001, 말풍선 꼬리 INT-002, 상태 아이콘 UI-001. 꽃 버튼 아이콘은 INT-001의 한 칸(튤립)을 쓴다. 지금 행동 모음은 아이콘 그림 전체를 32x32로 그리므로, 한 칸만 보이는 방법이 C4 확장에 필요하다(아래 계약 변경).
- 글자 수 세기, 메시지 정리, D-n 계산은 서버와 화면이 같은 U4 도메인 코드를 쓴다.

## 자동 테스트로 확인할 것

team.md Testing Posture의 네 가지 가운데 U4 몫이다. 공유 접점(계약) 테스트와 스토리 수용 기준 테스트는 구현 전에 쓴다.

- 공유 접점: C8 세 함수의 모양(숨긴 메시지는 null), C7 단계 등록과 deleteOne·deleteAll의 멱등, C5 기록 수 등록, C3 발행 메시지 모양(messageHidden에 text 없음), C4 확장(정원 층, 실시간 구독, 시트 값 넘기기), 공유 지도의 모양.
- 서버 시작: 저장소 읽기가 몇 번 실패한 뒤 성공하면 평소대로 뜸, 끝까지 실패하면 꽃 기능만 꺼진 채 뜨고 꽃·메시지 동작이 FLOWERS_UNAVAILABLE, C8·C5가 INTERNAL, 삭제 단계는 저장소에서 지움(BR1.6). 하객 화면은 목록을 받기 전 "꽃 심기"를 누를 수 없음(BR7.1).
- 도메인 로직: BR1.1(360칸, 그림이 덮는 칸 제외, 정수 제곱 거리 순서, 거리 같을 때 순서, 후보 359칸이면 시작 실패), BR1.2(붙은 자리 종류 다름), BR1.5, BR3.1 경계(60자·61자, 합친 이모지·국기·한글 자모 조합과 줄바꿈 세기, 공백만, \r\n, 제어 문자, 앞뒤 공백), BR3.3 경계(5번째 통과, 6번째 거절, 60초 지나면 다시, 동시 요청 여러 개가 함께 5번을 넘지 못함), BR7.3 D-n(전날, 당일, 다음 날, 한국 시간 자정 경계).
- 두 클라이언트 실시간: 한 하객이 심으면 다른 하객이 2초 안에 flowerPlanted를 받음(AC4.1.2), 메시지 고치기·숨기기·다시 보이기 알림, 같은 자리 동시 심기 두 요청 중 하나만 성공(AC4.2.1), 숨기기와 고치기가 동시에 들어와도 숨긴 뒤 본문이 담긴 messageUpdated가 나가지 않음(AC4.5.2).
- 접근 권한: 남의 꽃 메시지 쓰기 불가(요청에 남의 ID를 실어도 자기 꽃에만, AC4.3.4), 하객·로그인 없음·끝난 세션으로 숨기기·다시 보이기·관리 목록 거절(AC4.5.4, AC8.1.3), 숨긴 메시지 본문이 하객 읽기·C8·실시간·글쓴이 본인 응답 어디에도 없음(AC4.5.2), memory 모드 쓰기 거절(FR10.2), 두 번째 심기는 새 꽃을 만들지 않고 첫 꽃을 alreadyPlanted로 돌려줌(AC4.1.3).
- 화면: `<script>`가 든 메시지가 글자로만 보임(AC4.4.1), 이모지·줄바꿈 유지(AC4.4.2), 띄어쓰기 없는 60자 줄바꿈(AC4.4.3).
- 손 점검(공개 전, team.md): 지원 브라우저 4종에서 꽃 심기, 자리 충돌 안내, 꽃 카드, 매화 나무(GAR-008)와 꽃 자리 순서.

## 공유 계약과 다른 폴더에 필요한 변경

U4 코드를 시작하기 전에 PR 하나(이하 계약 PR)로 낸다. 공유 폴더와 U1 폴더를 바꾸므로 진용이 확인한 뒤 병합한다. Unit 작업이 아닌 작은 브랜치라서 squash 병합한다(team.md Way of Working). 진용이 U2를 동시에 만들고 있으므로 이 PR을 열기 전에 미리 알린다.

1. **정원 지도를 공유 계약으로**([Q4] A): `units/u1-first-slice/domain/garden-map.ts`의 지도 줄 그림, 칸 종류 범례, 걸을 수 있는 칸 판단, 매화 나무 위치를 `shared/contracts/`의 새 파일로 옮긴다. 키 큰 그림(매화 나무 3x3, 나무 2x2, 아치 3x3)이 덮는 칸 목록(coveredTiles)도 같은 범례에서 계산해 내놓는다. U1 정원 화면이 그림을 놓는 방식과 이 목록이 같아야 한다. U1은 그 파일을 읽도록 바꾸고 동작은 그대로 둔다. 지도를 바꾸는 PR은 꽃 자리 검사(BR1.1, BR1.5) 테스트도 돌린다.
2. **C4 화면 자리 확장**([Q3] A, `shared/contracts/guest-app-slots.ts`, 필드 더하기):
   - 정원 그림 층 등록: 타일 좌표에 승인된 그림(그림 ID와 칸 번호)·고리·이름판 놓기와 지우기, 타일 누름 받기(받은 층이 처리했는지 돌려줌), 카메라를 타일로 옮기기.
   - 실시간 구독: C3 서버 메시지 가운데 고른 종류를 받는 함수와 따라잡기 신호(다시 연결, 화면 복귀).
   - 시트 열기에 값 넘기기: `openSheet(id, params)`와 SheetProps의 params.
   - 조각이 아는 지금 하객(guestId)과 연결 상태.
   - 행동 모음 버튼의 이름·누를 수 있음을 조각이 바꾸는 길, 아이콘 그림의 한 칸만 쓰는 길.
3. **U1 쪽 구현**: 위 확장을 U1 하객 앱 뼈대와 Phaser 정원 화면에 만든다. 아무것도 등록하지 않으면 지금 화면과 같아야 한다.
4. **C8 계약 파일**: `shared/contracts/garden-records-read.ts`를 contract-summary.md C8 그대로 새로 둔다(주인 U4). 메시지 `text`가 60자까지라는 설명을 단다. C3 메시지 본문 길이 설명도 60자로 맞춘다(뜻 바꿈 없음, 설명만).
5. **매화 나무 GAR-008 정리**([Q5] A): `units/u1-first-slice/client/garden/garden-scene.ts`의 GAR-004 대신 그리기와 "승인 전" 주석, `garden-map.ts`(옮긴 뒤 공유 파일)의 관련 주석을 정리한다.

그 다음 U4 Unit 작업(Unit 폴더 `units/u4-flowers-messages/`)은 `aidlc unit publish` → `aidlc unit pin` → `aidlc unit land` 절차로 `main`에 일반 병합한다(team.md). 이 작업은 공유 폴더를 바꾸지 않고 `apps/web` 조립 몇 줄(W8 5번)만 함께 바꾼다.

## Sources

- `functional-design-questions.md`: [Q1]~[Q6]
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: US4.1~US4.5, US8.2
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR5, FR6(FR6.2 60자로 고침), FR7, FR10.2, FR10.3, FR11.3, FR13.1, FR13.2, NFR2, NFR5
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C1~C8, 따라잡기 규칙, Contract ownership rules
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: GardenRecords, GuestApp, AdminConsole
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-story-map.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`: G4, G9, G10, A2
- `shared/contracts/guest-app-slots.ts`, `shared/contracts/garden-realtime.ts`, `units/u1-first-slice/client/garden/garden-scene.ts`, `units/u1-first-slice/domain/garden-map.ts`, `apps/web/server/compose.ts`: 지금 코드
- `assets/asset-catalog.json`: INT-001, INT-002, UI-001, GAR-008(모두 approved, Batch 03)

## Assumptions & Open Questions

- [assumption] C4 확장의 정확한 함수 모양은 계약 PR에서 진용과 정한다. 이 문서는 무엇이 필요한지만 적었다.
- [assumption] 하객 API 주소(`/api/flowers` 아래)는 U1의 `/api/guests`와 같은 방식으로 잡은 제안(Proposed)이다.
- [assumption] 꽃이 자라는 움직임과 "꽃을 심었어요" 3초 안내는 mockups G9을 따른다. 움직임 길이는 코드 생성에서 정한다.
- Unresolved: `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`와 `contract-summary.md`의 "메시지 길이 미정" 문구는 이번 결정(60자)과 어긋난다. 이 Unit의 계약 PR에서 함께 고칠지 두 사람이 정한다.
