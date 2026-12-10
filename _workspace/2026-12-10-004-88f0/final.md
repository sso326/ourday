# OUR DAY v1 상호작용 명세

`mockups.md`의 화면(G1~G14, A1~A6, V1)을 이루는 컴포넌트를 `.claude/knowledge/aidlc-design-agent/component-spec-template.md` 형식으로 적었다. 근거는 `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`, `DESIGN.md`, `.impeccable/surfaces/*.md`다.

## 공통 규칙

- **반응형 구간**: 휴대폰 360~767px(기준 390, 최소 360. 크리틱 F37), 태블릿 768~1023px, 노트북 1024px 이상. 하객 화면은 휴대폰이 기준이다. 넓은 화면에서는 게임 화면만 넓어지고 시트와 카드는 최대 480px 폭으로 가운데에 둔다. 관리 화면은 휴대폰 한 열이 기준이다. [Q7]
- **마우스 오버(hover)**: 하객은 대부분 터치로 쓰므로 오버 상태에 기대는 정보는 없다. 오버는 노트북에서 배경을 살짝 바꾸는 정도만 쓴다.
- **포커스**: 모든 누를 수 있는 요소에 2px `focus` 고리와 2px Paper 간격을 둔다. 정원 위에서도 같다.
- **터치 영역**: 44×44px 이상, 주 버튼과 행동 모음 버튼은 48px 높이. 버튼 사이는 8px 이상 띄운다.
- **움직임**: 300ms를 넘기지 않는다. 예외는 아치 통과(약 1초), 매화 피기(약 2초), 길게 누르기 막대(2초)다. 기기의 동작 줄이기 설정이 켜지면 예외까지 모두 없애거나 페이드로 바꾼다.
- **글자 입력**: 한글 입력을 지키려고 이름, 메시지, 코드 입력은 게임 화면 위에 HTML로 띄운다(garden-entry.md).
- **저장 표시**: "저장했어요"류 문구는 서버가 확인한 뒤에만 보인다. 미리 성공으로 보이지 않는다(DESIGN.md Connection states).
- **문구**: 하객 문구는 "~해요"체 한국어다. 기능 이름도 한국어로 쓴다(Festival, Memory Garden은 고유 이름이라 그대로 쓴다. 크리틱 F29).

## 흐름

```
Flow: 처음 들어오기
Persona: P1 게임이 낯선 어른 하객
Trigger: 청첩장 속 정원 링크를 누름
Steps:
  1. G1 불러오는 중 -> (기다림) -> 아치와 바닥, 환영 패널, 개인정보 안내가 보임
  2. G1 -> 프리셋 하나를 누름 -> 그 아바타가 아치 한가운데 섬
  3. G1 -> 이름 칸에 2~8자를 적음 -> 주 버튼이 활성이 됨
  4. G1 -> "아치 지나 정원으로" -> "들어가는 중", 저장 확인 뒤 아바타가 아치를 지나감
  5. G14 -> 복구 코드를 한 번 보임 -> 닫으면 G4
  6. G4 -> 첫 힌트 "눌러서 움직여요" -> 빈 곳을 누르면 걸어감
Success outcome: 정원 안에서 내 아바타와 다른 하객이 움직이는 것이 보임
Error paths:
  - 이름이 겹침 -> 제안 이름 버튼 -> 누르면 칸에 들어감
  - 저장 실패 -> 이름 칸 아래 오류와 "다시 시도" -> 다시 누름
  - 51번째 -> G7 -> 30초마다 저절로 다시 들어감
  - 불러오기 실패 -> G8 -> "다시 시도"
```

```
Flow: 꽃 심기
Persona: P2 휴대폰과 게임에 익숙한 친구 하객
Trigger: 행동 모음의 "꽃 심기"
Steps:
  1. G9 -> 빈 자리 표시가 생김 -> 자리를 누름
  2. G9 아래 시트 -> 메시지를 적음(선택, 60자) -> "심기"
  3. G9 -> "심는 중" -> 서버 확인 뒤 꽃이 생기고 "꽃을 심었어요"
Success outcome: 그 자리에 "내 꽃" 표시가 붙은 꽃이 있고, 다른 기기에서도 같은 자리에 보임
Error paths:
  - 다른 하객이 먼저 심음 -> "다른 분이 먼저 심었어요..." -> 빈 자리 표시로 돌아감(메시지는 남김)
  - 연결 끊김 -> 버튼 비활성, "연결되면 심을 수 있어요" -> 다시 연결되면 활성
  - 자리가 다 참 -> "정원이 꽃으로 가득 찼어요"
```

```
Flow: Festival 시작
Persona: P3 신랑·신부(관리자)
Trigger: A6 모드 화면
Steps:
  1. A6 -> 미리보기와 받을 기기 수를 확인 -> "길게 눌러 Festival 시작"을 2초 누름
  2. A6 -> 손을 뗌 -> 5초 카운트다운, 가장 큰 버튼은 "취소"
  3. A6 -> 카운트다운 끝 -> 칩 "Festival 진행 중", "되돌리기" 1분
  4. G12, V1 -> 10초 안에 매화 만개와 축하 액자
Success outcome: 하객 휴대폰과 큰 화면이 같은 Festival 모습
Error paths:
  - 실수로 톡 누름 -> 아무 일 없음, "2초 동안 누르고 있어 주세요"
  - 잘못 시작함 -> 1분 안에 "되돌리기"
  - 큰 화면 끊김 -> A6 오류 알림에 끊긴 시간, 큰 화면은 마지막 모습 유지
```

---

## 아치 앞 장면 (ArchEntryScene)

| Field | Value |
|---|---|
| Component | ArchEntryScene |
| Description | 정원 게임 화면 안의 아치 앞 장면. 별도 입장 화면 없이 입구 역할을 한다 |
| Category | layout |

### States

| State | Description | Trigger |
|---|---|---|
| default | 아치(GAR-007 3배)와 프리셋 줄, 아래 시트(EntrySheet) | 처음 방문 |
| returning | 지난 모습이 아치 가운데, "다시 오셨네요, ○○님" | 같은 브라우저 재방문 |
| loading | 아치와 바닥 먼저, "정원을 불러오는 중" | 페이지 열림 |
| empty | "첫 번째로 오셨어요" 한 줄 추가 | 접속 중인 하객 0명 |
| full | 시트 대신 "지금은 정원이 가득 찼어요" 안내(G7) | 50명 접속 중 |
| passing | 아바타가 아치를 지나고 카메라가 따라감(약 1초) | 입장 저장 확인 |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| guest | object \| null | no | null | 기기가 기억하는 하객(이름, 모습). 있으면 returning |
| presence | number | yes | — | 지금 정원에 있는 하객 수 |
| capacityFull | boolean | yes | false | 50명이 다 찼는지 |
| reducedMotion | boolean | yes | 기기 설정 | 아치 통과를 페이드로 바꿈 |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | 세로. 위 환영 패널, 가운데 아치, 아래 시트. 높이 700 미만이면 아치 윗부분을 자른다 |
| tablet (768–1024px) | 가로면 시트가 오른쪽 패널(약 360px) |
| desktop (>1024px) | 오른쪽 패널, 아치는 가운데 정수 배율 |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | 게임 캔버스는 `aria-hidden="true"`. 같은 정보를 HTML 시트와 환영 패널로 준다 |
| Keyboard interaction | Tab으로 프리셋 → 모습 꾸미기 → 이름 칸 → 주 버튼 → 코드로 이어 하기 |
| Label / aria-label | 환영 패널 제목은 `h1` |
| Contrast ratio | 환영 패널 Ink on Paper 7.78:1 |
| Screen reader | 처음: "정원에 오신 걸 환영해요. 이 정원에 남는 것…" 순서로 읽힘 |
| Focus management | 장면이 열리면 `h1`에 포커스. 입장 후 정원의 행동 모음 첫 버튼으로 |

## 입장 시트 (EntrySheet)

| Field | Value |
|---|---|
| Component | EntrySheet |
| Description | 아치 앞 아래 시트. 안내 한 줄, 모습 꾸미기, 이름 칸, 주 버튼, 코드로 이어 하기 |
| Category | input |

### States

| State | Description | Trigger |
|---|---|---|
| default | 주 버튼 비활성, "먼저 모습을 하나 골라 주세요" | 처음 |
| ready | 프리셋 선택 + 이름 2~8자 → 주 버튼 활성 | 입력 완료 |
| focus | 이름 칸 포커스, 꾸미기 시트 접힘, 장면을 위로 | 칸을 누름 |
| loading | 주 버튼 "들어가는 중", 비활성 | 주 버튼 누름 |
| error | 칸 아래 오류 아이콘과 문구, 입력 유지 | 검증 실패, 저장 실패 |
| conflict | "이미 쓰는 이름이에요. 이 이름은 어때요?" + 제안 버튼 | 서버가 이름 겹침을 알림 |
| disabled | 꾸미기를 못 불러오면 "모습 꾸미기"만 비활성 + 이유 | 에셋 불러오기 실패 |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| selectedPreset | string \| null | yes | null | 고른 프리셋 ID |
| nickname | string | yes | "" | 앞뒤 공백을 지우고 화면 글자 기준으로 2~8자 |
| suggestion | string \| null | no | null | 서버가 준 제안 이름(8자 이내) |
| submitting | boolean | yes | false | 저장 중 |
| errorKind | "length" \| "blank" \| "taken" \| "network" \| null | no | null | 보일 오류 |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | 아래 시트, 접힘 약 228px, 펼침 약 456px. 두 높이에서만 멈춤 |
| tablet (768–1024px) | 가로면 오른쪽 패널 |
| desktop (>1024px) | 오른쪽 패널, 폭 360px |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | 프리셋 줄은 `radiogroup`, 꾸미기 부위마다 `radiogroup` |
| Keyboard interaction | 프리셋은 화살표로 이동, Space로 고름. Enter로 주 버튼 |
| Label / aria-label | 이름 칸은 늘 보이는 `<label>` "이름 (2~8자)". 오류는 `aria-describedby`로 연결 |
| Contrast ratio | 라벨 Ink 7.78:1, 도움말 muted 5.26:1, 오류 error 6.25:1 (Paper 위) |
| Screen reader | 오류와 제안 이름은 `aria-live="polite"`로 한 번 읽음. 꾸미기 변경은 요약 한 줄만 읽음 |
| Focus management | 오류가 나면 이름 칸으로, 제안 이름을 누르면 주 버튼으로 |

### Usage Example

```
<EntrySheet
  selectedPreset={preset}
  nickname={name}
  suggestion={serverSuggestion}
  onSubmit={enterGarden}
/>
```

## 아바타 꾸미기 시트 (AvatarCustomizeSheet)

garden-avatar.md §2~§5를 그대로 따른다(2026-12-09 승인). 여기에는 화면 연결만 적는다.

| Field | Value |
|---|---|
| Component | AvatarCustomizeSheet |
| Description | 피부색 4, 헤어 4×4색, 옷 4×4색, 소품 3+없음. 누르면 바로 적용 |
| Category | input |

| State | Description | Trigger |
|---|---|---|
| collapsed | EntrySheet 안의 "모습 꾸미기" 버튼 | 기본 |
| expanded | 시트 반쯤 펼침, 탭과 타일 4칸, 색 4개, 글 요약 | "모습 꾸미기" |
| reset | "처음 모습으로"로 고른 프리셋 상태 복귀, 확인 창 없음 | 버튼 |
| error | 서버가 일부 부위를 거절하면 그 부위만 기본값, "모습 일부를 기본으로 바꿨어요" | 저장 응답 |

- 카카오톡 앱 안 브라우저에서 뒤로 가기를 하면 페이지를 떠나지 않고 시트만 접는다.
- 색 견본마다 글 이름이 있다("로즈"). 스크린 리더는 "헤어, 웨이브 단발, 4개 중 2번째"처럼 읽는다.

## 상단 버튼과 예식 정보 시트 (InvitationButton, WeddingInfoSheet)

| Field | Value |
|---|---|
| Component | InvitationButton + WeddingInfoSheet |
| Description | 오른쪽 위 "청첩장 보기" 알약 버튼과, 누르면 열리는 예식 정보 아래 시트 |
| Category | navigation |

### States

| State | Description | Trigger |
|---|---|---|
| default | 오른쪽 위 알약 버튼, 모든 하객 화면에 늘 있음 | 화면 표시 |
| open | 아래 시트: 날짜, 장소, "청첩장 열기", 개인정보 안내 보기, 삭제 요청 창구 | 버튼 누름 |
| offline | 기기에 저장해 둔 날짜·장소로 열림 | 연결 끊김 |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| weddingInfo | object | yes | 설정값 | 날짜, 장소, 청첩장 주소. 관리 화면에서 고치지 않음 |
| deletionContact | string \| null | no | null | 삭제 요청 창구. R1 전에 정함 |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | 아래 시트. 글자 200%에서 늘어나고 넘치면 시트 안 스크롤 |
| tablet (768–1024px) | 오른쪽 패널 |
| desktop (>1024px) | 오른쪽 패널 |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | 시트는 `dialog`(`aria-modal="true"`) |
| Keyboard interaction | Enter로 열고 Escape로 닫음. 열린 동안 포커스는 시트 안에 머묾 |
| Label / aria-label | 버튼 글자 "청첩장 보기", 시트 제목 "예식 정보" |
| Contrast ratio | 버튼 Paper 바탕 forest-deep 테두리, 글자 Ink |
| Screen reader | 열면 "예식 정보, 2027년 2월 27일 토요일, 마리아쥬스퀘어" |
| Focus management | 열면 시트 제목으로, 닫으면 "청첩장 보기" 버튼으로 |

## 상태 칩 (StatusChip)

| Field | Value |
|---|---|
| Component | StatusChip |
| Description | 왼쪽 위 상태 표시. 연결 상태와 Festival 상태, 관리 화면의 모드 |
| Category | feedback |

### States

| State | Description | Trigger |
|---|---|---|
| hidden | 칩 없음 | 연결됨, 평소 정원 |
| reconnected | "다시 연결됐어요" 성공 칩 3초 | 다시 연결 성공 |
| reconnecting | "다시 연결하는 중" 주의 칩, 원형 화살표 | 연결 끊김 30초 이내 |
| offline | "연결 끊김" 오류 칩 + G6 시트 | 30초 넘게 끊김 |
| festival | "Festival 진행 중" | 관리자가 켬 |
| mode (관리) | "평소 정원" / "Festival 진행 중" / "Memory Garden" | 관리 화면 |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| kind | "success" \| "warning" \| "error" \| "info" \| "festival" | yes | — | 색과 아이콘 모양 |
| text | string | yes | — | 칩 글자. 늘 보임 |
| autoHideMs | number \| null | no | null | 성공 칩은 3000 |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | 왼쪽 위, 안전 영역 안 |
| tablet (768–1024px) | 같음 |
| desktop (>1024px) | 같음 |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `status`(`aria-live="polite"`). 오류 칩만 `alert` |
| Keyboard interaction | 칩은 누를 수 없음. G6 시트의 버튼으로 조작 |
| Label / aria-label | 글자가 곧 이름 |
| Contrast ratio | 상태 글자 on 자기 surface 4.94~5.21:1 |
| Screen reader | 상태가 바뀔 때 한 번 읽음 |
| Focus management | 포커스를 옮기지 않음. G6 시트가 열릴 때만 시트 제목으로 |

## 정원 화면 (GardenViewport)

| Field | Value |
|---|---|
| Component | GardenViewport |
| Description | 36×18 타일 세계를 보는 카메라. 탭해서 걷기, 다른 하객, 꽃 |
| Category | display |

### States

| State | Description | Trigger |
|---|---|---|
| default | 내 아바타를 따라가는 카메라 | 입장 |
| walking | 목표에 점선 Paper 고리, 아바타가 길을 따라 걸음 | 빈 곳 누름 |
| overview | 세계 전체, 장소를 누르면 그리로 | "전체 보기" |
| choosing-spot | 빈 꽃 자리에 점선 고리와 + 표시 | "꽃 심기" |
| dimmed | 흐리게 | 연결 끊김(G6) |
| festival | 매화 만개, 길 위 꽃잎 | Festival 켬 |
| readonly | 꽃·메시지·사진 버튼 없음 | Memory Garden |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| me | object | yes | — | 내 하객 정보와 위치 |
| others | object[] | yes | [] | 다른 하객(최대 49명) |
| flowers | object[] | yes | [] | 꽃(최대 360송이) |
| mode | "normal" \| "festival" \| "memory" | yes | "normal" | 정원 모드 |
| connection | "connected" \| "reconnecting" \| "offline" | yes | "connected" | 연결 상태 |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | 타일 56~72 CSS px 정수 배율. 가운데 1/3 데드존 |
| tablet (768–1024px) | 같은 배율, 더 넓은 창 |
| desktop (>1024px) | 같은 배율, 세계 끝에서 멈춤 |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | 캔버스는 `aria-hidden="true"`. 화면 밖에 "심은 꽃 목록"(`list`)과 "지금 정원에 있는 사람 수"를 둔다 |
| Keyboard interaction | 화살표로 한 칸씩 이동. 꽃 목록에서 항목을 고르면 그 꽃 카드가 열림 |
| Label / aria-label | 꽃 목록 항목: "민지의 꽃, 메시지: 결혼 축하해요" |
| Contrast ratio | 정원 위 글자는 모두 Paper 이름판(Ink 7.78:1, 판 테두리 3.95:1) |
| Screen reader | 다른 하객의 움직임은 읽지 않음. 하객 수가 바뀔 때도 읽지 않음(너무 잦음) |
| Focus management | 꽃 카드를 닫으면 누른 꽃 항목으로 |

## 행동 모음 (ActionDock)

| Field | Value |
|---|---|
| Component | ActionDock |
| Description | 정원 아래 Paper 판의 버튼 모음 |
| Category | navigation |

| State | Description | Trigger |
|---|---|---|
| R1 | "전체 보기", "내 정보" | R1 공개 |
| R1 목표 | + "꽃 심기"(주 버튼). 심은 뒤에는 "내 꽃 보기" | 꽃 공개 |
| R2 | + "사진" | 사진 공개 |
| disabled-plant | "꽃 심기" 비활성 + "연결되면 심을 수 있어요" / "정원이 꽃으로 가득 찼어요" | 연결 끊김 / 자리 없음 |
| memory | "전체 보기", "사진 보기", "내 꽃 보기" | Memory Garden |

- 버튼은 48px 높이, 아이콘과 글자를 함께 둔다. 글자만으로도 뜻이 통한다.
- 가로 화면에서는 오른쪽 아래로 옮긴다. 안전 영역을 피한다.
- `nav`(`aria-label="정원 메뉴"`)로 묶는다.

## 꽃 심기 시트 (PlantFlowerSheet)

| Field | Value |
|---|---|
| Component | PlantFlowerSheet |
| Description | 자리를 고른 뒤 열리는 아래 시트. 메시지(선택)와 "심기" |
| Category | input |

### States

| State | Description | Trigger |
|---|---|---|
| default | 메시지 칸 비어 있음, "심기" 활성 | 자리 누름 |
| typing | 글자 수 "14 / 60" | 입력 |
| limit | 60자에서 더 들어가지 않음, "60자까지 적을 수 있어요" | 60자 도달 |
| loading | "심는 중", 비활성 | "심기" 누름 |
| conflict | "다른 분이 먼저 심었어요. 다른 자리를 골라 주세요", 메시지 유지 | 서버 충돌 응답 |
| rate-limited | "잠시 뒤 다시 해 주세요" | 1분 5번 초과 |
| disabled | "연결되면 심을 수 있어요" | 연결 끊김 [Q8] |
| error | "꽃을 심지 못했어요. 다시 시도해 주세요" | 저장 실패 |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| spotId | string | yes | — | 고른 자리 |
| message | string | no | "" | 보이는 글자 기준 60자, 줄바꿈 포함. 공백만이면 메시지 없음으로 봄 |
| mode | "plant" \| "edit" | yes | "plant" | 내 꽃 메시지 고치기면 edit(자리 고르기 없음) |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | 아래 시트. 키보드가 올라오면 시트가 키보드 위로 |
| tablet (768–1024px) | 오른쪽 패널 |
| desktop (>1024px) | 오른쪽 패널 |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `dialog` |
| Keyboard interaction | Escape로 취소, Enter는 줄바꿈, "심기"는 Tab으로 |
| Label / aria-label | "메시지 (선택, 60자까지)" 늘 보이는 라벨. 글자 수는 `aria-describedby` |
| Contrast ratio | 글자 수 muted 5.26:1 |
| Screen reader | 성공·충돌·오류는 `aria-live`로 한 번 |
| Focus management | 열면 메시지 칸, 충돌이면 빈 자리 표시의 첫 자리로 |

## 꽃 카드 (FlowerCard)

| Field | Value |
|---|---|
| Component | FlowerCard |
| Description | 꽃 옆에 뜨는 Paper 카드. 이름, 메시지, 심은 날 |
| Category | display |

| State | Description | Trigger |
|---|---|---|
| default | 이름, 메시지, D-n | 꽃 누름 |
| no-message | 이름과 날짜만 | 메시지 없음 또는 숨김 |
| mine | "메시지 고치기" 추가 | 내 꽃 |
| long | 띄어쓰기 없는 60자도 카드 안에서 줄바꿈 | 긴 메시지 |

- 메시지는 글자 그대로 그린다(HTML로 해석하지 않음). `word-break: keep-all`과 `overflow-wrap: anywhere`.
- `dialog`가 아니라 꽃 옆 팝오버다. Escape나 바깥을 누르면 닫히고 포커스는 꽃 목록 항목으로 돌아간다.

## 사진 시트 (PhotoSheet)

| Field | Value |
|---|---|
| Component | PhotoSheet |
| Description | 승인된 사진 모음과 올리기 |
| Category | input |

### States

| State | Description | Trigger |
|---|---|---|
| default | 사진 모음 3열 격자, 아래 올리기 부분 | "사진" |
| empty | "아직 정원에 걸린 사진이 없어요" | 승인 사진 0장 |
| consent-missing | "사진 고르기" 비활성 + "동의해 주시면 올릴 수 있어요" | 체크 안 함 |
| uploading | 진행 막대와 퍼센트 | 파일 고름 |
| success | "올렸어요. 두 사람이 확인한 뒤 정원에 보여요" | 서버 확인 |
| too-large / wrong-type | 이유를 글자로, 다른 사진 고르기 | 클라이언트·서버 검사 |
| error | "올리지 못했어요" + "다시 시도"(같은 사진은 한 번만 저장) | 네트워크 실패 |
| rate-limited | "잠시 뒤 다시 올려 주세요" | 1분 5장 초과 |
| paused | 올리기 부분 대신 "지금은 사진을 받지 않습니다" | 관리자가 멈춤 |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| approvedPhotos | object[] | yes | [] | 승인된 사진만. 승인 전 사진의 주소는 오지 않음 |
| pendingCount | number | yes | 0 | 내가 올리고 확인을 기다리는 사진 수 |
| uploadsPaused | boolean | yes | false | 관리자 멈춤 |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | 전체 높이 시트, 3열 |
| tablet (768–1024px) | 4열 |
| desktop (>1024px) | 오른쪽 패널, 3열 |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `dialog`. 동의는 `<input type="checkbox">`와 `<label>` |
| Keyboard interaction | Space로 동의, Enter로 사진 고르기 |
| Label / aria-label | 사진마다 `alt`: "수아가 올린 사진". 하객이 설명을 적지 않으므로 올린 사람을 적는다 |
| Contrast ratio | 상태 글자는 status 색 on Paper 5.77~6.28:1 |
| Screen reader | 진행은 25% 단위로만 읽음 |
| Focus management | 오류가 나면 오류 문구로 |

## 축하 액자 (CelebrationFrame)

| Field | Value |
|---|---|
| Component | CelebrationFrame |
| Description | Festival 때 메시지와 승인 사진을 8초마다 번갈아 보이는 판. 하객 휴대폰(G12)과 큰 화면(V1)에서 같은 내용 |
| Category | display |

| State | Description | Trigger |
|---|---|---|
| playing | 8초마다 다음 항목 | Festival 켬 |
| paused | "멈춤" 누름, "다시 보기"로 바뀜 | 하객이 누름(휴대폰만) |
| hidden | 판 없음 | 보일 항목 0개 |
| reduced-motion | 넘김 움직임 없이 바로 바뀜 | 기기 설정 |

- 휴대폰에서는 판을 밀어 앞뒤로 넘기고 "이전"과 "다음" 버튼도 둔다(끌기 말고 다른 방법도 있게 한다).
- 자동으로 바뀌는 내용이므로 멈출 수 있어야 한다(WCAG 2.2.2). 큰 화면은 관리자 화면에서 멈출 수 있다.
- 숨긴 메시지와 승인 전 사진은 서버가 보내지 않는다. 숨기면 다음 차례부터 빠진다.
- 스크린 리더는 자동으로 바뀌는 내용을 읽지 않는다(`aria-live="off"`). 멈추면 지금 항목을 읽는다.

## 길게 눌러 확인하는 버튼 (HoldToConfirmButton)

| Field | Value |
|---|---|
| Component | HoldToConfirmButton |
| Description | Festival 시작·끝, Memory Garden 전환처럼 되돌리기 어려운 관리 동작 |
| Category | input |

### States

| State | Description | Trigger |
|---|---|---|
| default | "길게 눌러 Festival 시작" | 화면 표시 |
| tapped | 아무 일 없음, "2초 동안 누르고 있어 주세요" | 짧게 누름 |
| holding | 막대가 2초 동안 참 | 누르고 있음 |
| countdown | "5초 뒤에 시작해요", 가장 큰 버튼 "취소" | 2초 채우고 손 뗌 |
| done | 상태 칩 바뀜, "되돌리기 0:59" 1분 | 카운트다운 끝 |
| disabled | 이유를 글자로("Festival이 끝난 뒤에 바꿀 수 있어요") | 조건 안 맞음 |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| label | string | yes | — | 버튼 글자 |
| holdMs | number | no | 2000 | 누르고 있을 시간 |
| countdownSec | number | no | 5 | 취소할 수 있는 시간 |
| undoSec | number \| null | no | 60 | 되돌리기 시간. Memory Garden 전환은 null |
| variant | "primary" \| "secondary" | no | "primary" | 끝내기는 secondary |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | 화면 폭 버튼, 높이 56px |
| tablet (768–1024px) | 같음 |
| desktop (>1024px) | 최대 480px |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `button`. 막대는 `progressbar` |
| Keyboard interaction | Space나 Enter를 2초 누르고 있으면 같은 동작 |
| Label / aria-label | "길게 눌러 Festival 시작, 2초 동안 누르세요" |
| Contrast ratio | 주 버튼 Paper on forest 5.73:1 |
| Screen reader | 카운트다운은 시작과 끝만 읽음. "취소"에 포커스 |
| Focus management | 카운트다운 동안 "취소"에, 끝나면 "되돌리기"에 |

## 관리 목록 줄 (AdminListRow)

| Field | Value |
|---|---|
| Component | AdminListRow |
| Description | 메시지·사진·하객 목록의 한 줄 |
| Category | display |

| State | Description | Trigger |
|---|---|---|
| default | 이름, 내용 요약, 시간, 동작 버튼 | 목록 |
| expanded | 전체 내용 | 줄 누름 |
| hidden | "숨김" 칩, "다시 보이기" | 숨긴 메시지 |
| undo | "숨겼어요 [되돌리기]" 5초 | 숨기기 직후 |
| pending / approved / rejected | 사진 묶음 | 사진 상태 |
| empty | "아직 남겨진 메시지가 없어요" / "확인할 사진이 없어요" | 0건 |

- 메시지 숨기기와 사진 승인은 확인 창 없이 되돌리기로 처리한다. 하객 기록 지우기만 확인 창을 띄운다.
- 노트북에서는 표처럼 넓게, 휴대폰에서는 줄마다 두 줄로 보인다. [Q7]

## 하객 기록 지우기 확인 창 (DeleteGuestDialog)

| Field | Value |
|---|---|
| Component | DeleteGuestDialog |
| Description | 한 하객의 이름, 모습, 꽃, 메시지, 사진을 모두 지우기 전 확인 |
| Category | feedback |

| State | Description | Trigger |
|---|---|---|
| default | 지워지는 것 목록, 삭제 요청 받은 날(선택), "지우기"·"취소" | "이 하객 기록 지우기" |
| deleting | "지우는 중" | "지우기" |
| done | "지웠어요. 요청 받은 날 1월 15일, 지운 날 1월 17일" | 서버 확인 |
| error | "지우지 못했어요. 다시 시도해 주세요" | 실패 |

- `dialog`, 포커스는 "취소"에 먼저 둔다. Escape는 취소다.

## 큰 화면 판 (VenuePanel)

| Field | Value |
|---|---|
| Component | VenuePanel |
| Description | 큰 화면 정원 위 Paper 판 네 개(날짜·장소, 축하 액자, 꽃·접속 수, 입장 QR) |
| Category | display |

| State | Description | Trigger |
|---|---|---|
| before | "곧 두 사람의 매화가 핍니다" | Festival 전 |
| festival | 판 네 개 | Festival 켬 |
| after | "와 주셔서 고맙습니다" 정지 화면 | Festival 끝 |
| stale | 마지막 화면 유지, 오류 표시 없음 | 연결 끊김 |

- 1920×1080 기준 글자 34px 이상, 판 테두리 2px forest-deep, 모서리 24px.
- QR 아래에 짧은 주소도 글자로 적는다(QR을 못 찍는 하객을 위해).

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/refined-mockups-questions.md`: [Q1]~[Q10]
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`
- `DESIGN.md`, `.impeccable/surfaces/garden-entry.md`, `.impeccable/surfaces/garden-avatar.md`, `.impeccable/surfaces/festival.md`, `.impeccable/critique/2026-12-07T08-57-19Z__design-md.md`
- `.claude/knowledge/aidlc-design-agent/component-spec-template.md`

## Assumptions & Open Questions

- [assumption] 컴포넌트 이름(ArchEntryScene 등)은 설계 단계의 이름 후보다. 코드 이름은 기술 스택을 정한 뒤 확정한다.
- [assumption] 큰 화면의 축하 액자는 관리 화면에서 멈출 수 있다고 보았다. 큰 화면 자체에는 버튼을 두지 않는다.
- Unresolved: 움직임 전송 횟수 제한 값(US3.5). 하객에게 보이는 화면은 없지만 설계에서 정한다.

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-10-004-88f0
metrics:
  char_in: 19240
  char_out: 19239
  change_rate: 0.1%
  self_check: 6/6
  grade: B
categories:  # before → after
  C-11 연결어미 뒤 쉼표(코드 블록·표 밖 본문): 2 → 0
  C-8 'A가 아니라 B' 대구: 1 → 1 (단발, 보존)
  어휘 점검 '모서리': 1 → 1 (판의 실제 모서리 24px, '둘 때' 해당)
  어휘 점검 '~에 기대다': 1 → 1 (단발, '둘 때' 해당)
  J-1 볼드: 공통 규칙 항목 머리 라벨 8건 → 8 (정의 목록 라벨, 보존)
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅ ('~다' 평서체 유지)
  - S1 잔존 0건: ✅
  - 인공 표현 추가 없음: ✅
highlights:
  - id: C-11
    before: "하객 화면은 휴대폰이 기준이고, 넓은 화면에서는 게임 화면만 넓어지고 시트와 카드는 최대 480px 폭으로 가운데에 둔다."
    after: "하객 화면은 휴대폰이 기준이다. 넓은 화면에서는 게임 화면만 넓어지고 시트와 카드는 최대 480px 폭으로 가운데에 둔다."
  - id: C-11
    before: "휴대폰에서는 판을 밀어 앞뒤로 넘기고, \"이전\"과 \"다음\" 버튼도 둔다"
    after: "휴대폰에서는 판을 밀어 앞뒤로 넘기고 \"이전\"과 \"다음\" 버튼도 둔다"
residual_findings:
  - lexical_diversity z=-6.91(정량 S1 트리거): 상호작용 명세 특성상 표 열·행 이름과 상태 용어(시트·버튼·누름·포커스 등)가 반복된다. 보존 목록과 문서 형식에 묶인 반복이라 어휘를 바꾸면 명세 일관성이 깨진다. 윤문 대상에서 제외.
grade_reason: "B — S1 패턴 잔존 0, 자체검증 6항 통과. 원문이 이미 짧은 평서문 위주라 고칠 곳이 C-11 2건뿐이었고, 변경률 0.1%가 A 구간(10~25%) 아래라 B로 매김. '~다' 평서체와 리포트 장르 그대로."
-->
