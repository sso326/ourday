# U7 화면 조각

U7이 하객 앱, 관리 화면, 서버 페이지에 끼우는 조각이다. 조각은 다른 Unit의 조각을 직접 부르지 않고 C4·C5 자리로만 끼운다. 화면 문구는 한국어만 쓰고, 그림은 approved이면서 usage에 memory가 있는 것만 쓴다(C4 rules, BR3.3).

- 규칙: `rules.md`, 데이터: `entities.md`, 흐름: `functional-spec.md`
- 목업: `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md` G13, `interaction-spec.md` GardenView readonly, ActionDock memory

## 하객 앱

### MemoryLayer (C4 정원 그림 층 + overlay)

- 등록: `registerGardenLayer({ id: 'memory', attach, detach, overlay: MemoryBanner })`
- attach: mode가 memory이면 GARDEN_MAP.plumTrunk에 GAR-009 만개 칸을, 그 줄기 양옆 아래 칸에 CHR-008 신부와 CHR-009 신랑을, 길 칸마다 GAR-010 길 꽃잎을 `showSprite`/`showLargeSprite`로 그린다. memory가 아니거나 그림이 승인되지 않았으면 아무것도 그리지 않는다(BR3.1).
- 탭 처리: 쓰지 않는다. `{ handled: false }`를 돌려 꽃 층이 탭을 받게 한다.
- 정원 상태 구독: mode가 memory가 되면 다시 그리고, 다른 모드면 지운다.
- 보관 기한 타이머: 페이지를 받을 때 서버 시각 차이를 기억하고, closesAt이 되면 `location.reload()`로 작별 화면을 받는다(BR4.6).

### MemoryBanner (MemoryLayer overlay)

- mode가 memory일 때만 정원 위쪽에 띠 하나를 그린다. 문구는 "함께 가꾼 정원이 남아 있어요"다.
- MEM-001이 승인되면 화면 폭 전체 띠에 깔고 위아래 안쪽 여백을 21px로 둔다(2026-12-22 코드 생성에서 "양옆 장식"을 맞춤). 승인 전에는 Paper 판과 글자만 보인다(BR3.2).
- 정원을 가리지 않도록 높이를 낮게 둔다. U2 위 버튼(청첩장 보기, 내 정보)과 겹치지 않는다. 화면 폭 720px 이하에서는 띠를 위 버튼 바로 아래에 둔다(2026-12-22 화면 확인에서 맞춤).
- 상태: 띠는 글이라 화면 낭독기가 읽는다. 색만으로 알리지 않는다.

### WholeViewButton (C4 actionDockButton)

- 등록: `registerActionDockButton({ id: 'whole-view', order: 30, label: '전체 보기', visibleWhen: mode === 'memory' })` (2026-12-22 코드 생성에서 계획 Step 15의 id·순서로 맞춤. 이전 문구는 `memory-whole`·10)
- 누르면 `showWholeGarden(true)`, 다시 누르면 `showWholeGarden(false)`로 내 아바타 따라가기에 돌아간다. 켜진 동안 이름이 "내 자리로"가 된다(BR2.2).
- 정원 화면이 아직 준비되지 않았으면 누를 수 없다.

### 다른 Unit 버튼 (U7이 만들지 않고 U4·U5가 고침)

| 버튼 | 주인 | memory에서 |
|---|---|---|
| 사진 보기 | U5 | 보인다. 시트는 사진 모음만 있고 올리기가 없다 |
| 내 꽃 보기 | U4 | 내 꽃이 있을 때만 보인다. 누르면 꽃으로 가서 카드를 연다 |

## 관리 화면

### RetentionTab (C5 adminTab "기록 보관", 순서는 모드 탭 다음)

- 처음 열 때와 실행 뒤에 GET /admin/api/retention을 읽는다.
- phase별 화면(BR4.8):

| phase | 보이는 것 | 버튼 |
|---|---|---|
| before | "2028-02-28부터 지울 수 있어요" | 모두 지우기(막힘) |
| open | "2028-03-06까지 지워야 해요 (n일 남음)" | 모두 지우기 |
| running | "지우는 중이에요" | 없음 |
| failed | "<단계>에서 멈췄어요" | 다시 실행 |
| done | "2028-0m-dd에 모두 지웠어요". stepsSkipped가 있으면 "지우지 못한 기록이 있어요: <단계>" 경고 | 없음(경고가 있으면 다시 실행) |

- overdue면 안내 앞에 경고 아이콘과 "기한이 지났어요"를 붙인다. 색만으로 알리지 않는다.
- 읽기 실패: "상태를 읽지 못했어요"와 "다시 시도"를 보인다.

### DeleteAllConfirm (RetentionTab 안)

- "하객 n명, 꽃 n송이, 사진 n장을 모두 지워요. 되돌릴 수 없어요"를 보인다(BR4.3). 수를 못 읽으면 "수를 확인하지 못했어요"를 보인다.
- 버튼은 2초 길게 눌러야 실행된다. 중간에 손을 떼면 아무것도 하지 않는다. 키보드로는 버튼에 머문 채 Enter를 2초 누른다.
- 실행 중에는 버튼을 막아 두 번 보내지 않는다. 서버도 U3 줄 세우기로 겹침을 막는다.

## 서버 페이지

### FarewellPage (closesAt 뒤 GET /garden)

- 작별 문구, 결혼식 날짜, 장소, 청첩장 링크만 있는 HTML이다(BR4.5). MEM-002가 승인되면 위에 그림을 붙인다.
- 자바스크립트 없이 읽힌다. 정원 그림이나 실시간 연결을 띄우지 않는다.
- 하객 앱과 같은 글꼴과 Paper 판 색을 쓴다(DESIGN.md).

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`: G13, A6
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/interaction-spec.md`: GardenView readonly, ActionDock memory
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C4, C5
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/frontend-components.md`: FestivalLayer, HoldToConfirmButton
- `functional-design-questions.md` [Q1]~[Q5]

## Assumptions & Open Questions

- [assumption] 전체 보기 버튼의 order 10은 U4·U5 버튼보다 앞에 놓기 위한 값이다. 실제 값은 코드 생성에서 U4·U5 order를 보고 맞춘다.
- [assumption] "내 자리로" 문구는 목업에 없어 정했다.
