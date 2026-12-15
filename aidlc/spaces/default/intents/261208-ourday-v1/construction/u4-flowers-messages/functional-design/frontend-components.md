# U4 꽃·메시지 화면 컴포넌트

U4가 만드는 하객 화면 조각과 관리 화면 탭이다. 화면 모양은 `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`의 G4·G9·G10·A2를 따른다. 모든 문구는 한국어다. 그림은 카탈로그에서 approved인 INT-001(꽃), INT-002(말풍선 꼬리), UI-001(상태 아이콘)만 쓴다(rules.md BR7.1, BR7.2). U4 조각은 U1 하객 앱과 U3 관리 화면에 계약 자리(C4, C5)로만 끼우고 다른 Unit 폴더의 코드를 가져오지 않는다.

## 컴포넌트 계층

```
하객 앱 (U1 뼈대, C4 자리)
├─ FlowerDockButton          행동 모음 버튼. 꽃 심기 / 내 꽃 보기 / 가득 참
├─ FlowerLayer               정원 그림 층(C4 확장). 꽃, 내 꽃 고리, 빈 자리 표시
│  └─ PlantedFlowerList      화면 밖 목록(스크린 리더용)
├─ PlantFlowerSheet          G9 아래 시트(심기, 메시지 고치기 두 가지)
│  └─ MessageField           메시지 칸과 글자 수
└─ FlowerCard                G10 꽃 카드

관리 화면 (U3 틀, C5 자리)
└─ MessagesTab               A2 메시지 탭
   ├─ MessageFilter          전체 / 숨긴 것만
   ├─ MessageRow             메시지 한 줄
   └─ UndoToast              "숨겼어요 [되돌리기]" 5초
```

## 하객 화면이 함께 쓰는 상태 (FlowerStore)

U4 하객 조각들이 함께 보는 꽃 상태 하나다. 서버 읽기(BR5.1)와 실시간 메시지(functional-spec.md W7)로만 바뀐다.

| 값 | 뜻 |
|---|---|
| `flowers` | spotId별 꽃(VisibleFlower). 숨긴 메시지는 null |
| `myFlowerId` | 내 꽃 ID 또는 null |
| `writable` | 정원 모드가 memory가 아닌지 |
| `connected` | 실시간 연결 상태(C4 확장에서 받음) |
| `mode` | `idle` / `choosingSpot` / `sheetOpen(spotId)` / `planting(spotId)` |
| `loadState` | `loading` / `ready` / `failed` |

- 계산 값: 빈 자리 24개(BR1.4), 가득 참(꽃 360송이), 내 꽃.
- 따라잡기 신호가 오면 `flowers`를 통째로 바꾼다. 그 사이 `mode`가 `sheetOpen(spotId)`인데 그 자리가 찼으면 SPOT_TAKEN과 같이 처리한다.

## FlowerDockButton (G4 행동 모음)

- **하는 일**: BR7.1에 따라 이름과 누를 수 있는지를 정한다. INT-001이 approved가 아니면 등록하지 않는다.
- **상태별 모습**:
  - 꽃 없음, 연결됨, 쓰기 가능: "꽃 심기". 누르면 `choosingSpot`.
  - 꽃 없음, 연결 끊김: "꽃 심기"(누를 수 없음)와 "연결되면 심을 수 있어요".
  - 꽃 목록을 아직 받지 못함(`loadState`가 `loading`이거나 `failed`, 꽃 기능이 꺼진 경우 포함): "꽃 심기"(누를 수 없음)와 "꽃을 불러오면 심을 수 있어요"(BR7.1, BR1.6). 연결 끊김보다 이 안내를 먼저 보인다.
  - 꽃 없음, 360송이: "정원이 꽃으로 가득 찼어요"(누를 수 없음).
  - 꽃 있음: "내 꽃 보기". 누르면 카메라를 내 꽃으로 옮기고 FlowerCard를 연다.
  - memory 모드: 버튼 없음.
- **접근성**: 누를 수 없을 때도 읽히도록 이유 문구를 버튼 설명으로 둔다. 누르는 영역은 44px 이상이다.

## FlowerLayer (G4, G9)

- **하는 일**: 꽃마다 자리의 종류 그림(INT-001 한 칸)을 타일에 놓는다. 내 꽃에는 점선 Paper 고리와 "내 꽃" 이름판을 붙인다. `choosingSpot`이면 빈 자리 24개에 점선 고리와 +를 놓는다.
- **누름**: 꽃 타일을 누르면 FlowerCard를 연다(아바타가 옆으로 걷는 것은 U1). 빈 자리 표시를 누르면 PlantFlowerSheet를 연다. 그 밖의 타일은 처리하지 않았다고 돌려줘 U1 걷기가 받게 한다.
- **자리 고르는 중**: 위쪽에 "꽃 심을 자리를 골라 주세요 [취소]"를 보인다. 취소하면 표시를 지우고 `idle`.
- **움직임**: 새 꽃은 짧게 자라며 나타난다. 동작 줄이기 설정이면 바로 나타난다. 꽃마다 작은 흔들림은 design-system-mapping의 값을 따른다.
- **그리는 순서**: 아래쪽 칸이 앞에 온다(BR1.3).

## PlantedFlowerList (G4 전체 보기, 화면 밖)

- 스크린 리더가 읽는 목록이다. 꽃마다 "{이름}의 꽃, {메시지 또는 '메시지 없음'}"을 글자로 넣는다(BR3.5). 내 꽃은 "내 꽃"을 앞에 붙인다.
- 화면에는 보이지 않지만 포커스로 갈 수 있다.

## PlantFlowerSheet (G9)

- **두 가지 쓰임**:
  - 심기(params `{ spotId }`): 자리 미리보기, MessageField, "심기" 버튼.
  - 메시지 고치기(params `{ edit: true }`): MessageField만, 지금 메시지를 채우고 "저장" 버튼.
- **버튼 상태**: 보내는 동안 "심는 중"(또는 "저장하는 중")이고 눌리지 않는다.
- **결과**: 성공하면 시트를 닫고 "꽃을 심었어요"(또는 "메시지를 고쳤어요")를 3초 보인다. 실패 문구와 처리는 functional-spec.md W2 7번, W4 3번을 따른다. 자리와 적은 글은 실패해도 남긴다(SPOT_TAKEN은 자리만 풀고 글은 남긴다).
- **포커스**: 열리면 메시지 칸으로 간다. 닫히면 연 버튼이나 자리로 돌아간다.

## MessageField

- 여러 줄 입력이다. 줄바꿈을 받는다.
- 글자 수를 늘 보인다("12/60"). 보이는 글자(글자 묶음) 기준으로 서버와 같은 셈을 쓴다(BR3.1).
- 60자를 넘는 입력은 들어가지 않고 "60자까지 적을 수 있어요"를 보인다. 붙여 넣은 긴 글은 60자에서 자른다.
- 서버 오류 문구는 칸 아래에 붙이고 칸과 연결해 스크린 리더가 읽게 한다.

## FlowerCard (G10)

- **내용**: 이름, 메시지(없거나 숨긴 것이면 줄 없음), "D-n에 심음"(BR7.3).
- **메시지 보이기**: 글자로만 넣는다. 줄바꿈과 이모지를 지키고 띄어쓰기 없는 긴 글도 카드 안에서 줄을 바꾼다(BR3.5).
- **꼬리**: INT-002가 approved면 꽃 쪽을 가리키는 꼬리를 붙인다(BR7.2).
- **버튼**: 내 꽃이고 쓰기 가능이면 "메시지 고치기"(메시지가 없으면 "메시지 붙이기"). 누르면 PlantFlowerSheet의 고치기 쓰임을 연다.
- **실시간**: 열린 동안 messageUpdated·messageHidden·messageShown을 바로 반영한다.
- **닫기**: 바깥 누르기, 닫기 버튼, 뒤로 가기.

## MessagesTab (A2)

- **등록**: C5 adminTab으로 id `messages`, 이름 "메시지"로 등록한다. 관리 화면 규칙(Ivory 바탕, Paper 카드, 픽셀 그림 없음)을 따른다.
- **불러오기**: 열 때 관리 메시지 목록을 읽는다(BR4.5). 읽는 중에는 "불러오는 중…". NOT_ADMIN·SESSION_EXPIRED는 U3 AdminApp 규칙대로 로그인으로 보낸다. FLOWERS_UNAVAILABLE(꽃 기능 꺼짐, BR1.6)이면 "지금은 메시지를 불러올 수 없어요"를 보인다.
- **MessageFilter**: "전체", "숨긴 것만". 화면에서 거른다.
- **MessageRow**: 닉네임, 메시지 앞부분(한 줄), 쓴 시각, 숨김이면 "숨김" 칩. 누르면 전체 메시지가 펼쳐진다(글자로만). 버튼은 보이는 줄에 "숨기기", 숨긴 줄에 "다시 보이기".
- **숨기기**: 확인 창 없이 바로 보낸다. 성공하면 그 줄을 숨김으로 바꾸고 UndoToast를 띄운다. 실패하면 줄을 그대로 두고 "숨기지 못했어요. 다시 시도해 주세요".
- **UndoToast**: "숨겼어요 [되돌리기]"를 5초 보인다. 되돌리기는 다시 보이기(BR4.3)다.
- **빈 상태**: "아직 남겨진 메시지가 없어요". 숨긴 것만 거르기에서 없으면 "숨긴 메시지가 없어요".

## 자동 테스트로 확인할 화면 동작

- 버튼 이름 네 가지와 memory 모드에서 사라짐, 목록을 받기 전 "꽃 심기"를 누를 수 없음(BR7.1).
- `<script>`가 든 메시지가 글자로만 보임, 이모지·줄바꿈 유지, 띄어쓰기 없는 60자 줄바꿈(AC4.4.1~AC4.4.3).
- 글자 수 셈이 서버와 같음(이모지 하나 1자, 줄바꿈 1자).
- 실패 뒤 자리와 글이 남음(G9).
- 숨기기 뒤 열린 카드에서 메시지 줄이 사라짐(AC4.5.1).

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`: G4, G9, G10, A2
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C4, C5
- `functional-spec.md`, `rules.md`: 흐름과 규칙
- `assets/asset-catalog.json`: INT-001, INT-002, UI-001

## Assumptions & Open Questions

- [assumption] 붙여 넣은 긴 글을 60자에서 자르는 것은 제안(Proposed)이다. 입력한 글을 남기라는 AC4.3.2는 거절된 경우에 관한 것이라 붙여 넣기와 어긋나지 않는다고 보았다.
- [assumption] 메시지 고치기에 같은 시트를 쓰는 것은 해석(Inferred)이다. mockups G10 "메시지 고치기"가 G9 시트를 다시 여는 흐름을 따랐다.
