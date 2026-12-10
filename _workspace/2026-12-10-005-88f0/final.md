# OUR DAY v1 디자인 시스템 대응표

`mockups.md`와 `interaction-spec.md`의 화면·컴포넌트가 `DESIGN.md`의 어느 토큰과 규칙을 쓰는지 정리했다. [Q1]에 따라 DESIGN.md의 제안 토큰을 그대로 쓴다. 다만 DESIGN.md는 아직 "Seed / Proposed" 상태다. 토큰을 바꾸면 이 표도 같이 고친다. 근거 요구사항은 `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`, 스토리는 `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`다.

## 1. 색 역할

| 쓰임 | 토큰 | 값 | 쓰는 곳 |
|---|---|---|---|
| 큰 바탕 | `ivory` | #F5F0E6 | 관리 화면 바탕, G8, G13 기한 뒤 화면, V1 액자 |
| 카드·시트·판 | `paper` | #FFFCF6 | 모든 시트, 꽃 카드, 행동 모음, 정원 위 이름판, 큰 화면 판 |
| 본문 글자 | `ink` | #594F48 | 모든 본문과 라벨 |
| 보조 글자 | `muted` | #6E6A62 | 글자 수, 시간, 도움말, "정원을 불러오는 중" |
| 주 버튼 | `forest` 바탕 + `paper` 글자 | #526B50 | "아치 지나 정원으로", "심기", "로그인", "길게 눌러 Festival 시작" |
| 정원 위 버튼·테두리 | `forest-deep` | #3E5440 | "돌려 보기", 정원 위 이름판 1px 테두리, 고른 프리셋 2px 테두리, 큰 화면 판 2px 테두리 |
| 보조 버튼 | `paper` 바탕 + `border` 테두리 | #8E8475 | "모습 꾸미기", "예식 정보 보기", "Festival 끝내기" |
| 장식 구분선 | `line` | #DDD5C6 | 시트 안 구분선만. 컨트롤 테두리로 쓰지 않는다 |
| 포커스 | `focus` | #3E5440 | 2px 고리 + 2px paper 간격 |
| 성공 | `success` / `success-surface` | #3E6B45 / #E3EDDD | "다시 연결됐어요", "꽃을 심었어요", "복사했어요" |
| 주의 | `warning` / `warning-surface` | #8A5A12 / #F6EACB | "다시 연결하는 중", 코드 잠금, 사진 받기 멈춤 |
| 오류 | `error` / `error-surface` | #A23E36 / #F7E1DC | "연결 끊김", 입력 오류, 업로드 실패, 하객 지우기 버튼 테두리 |
| 안내 | `info` / `info-surface` | #3F6378 / #DFE9EE | 개인정보 안내 카드, "지금은 사진을 받지 않습니다" |
| 비활성 | `disabled-surface` / `disabled-text` | #E8E2D6 / #8B887F | 비활성 버튼. 이유를 늘 글자로 함께 보인다 |
| 장식 | `rose`, `butter`, `sage` | | Festival 장식, 정원 바닥. 글자나 상태 표시에는 쓰지 않는다 |

- 정원 바닥(Sage) 위에는 글자를 바로 올리지 않는다. 이름, 메시지 표시, "내 꽃"은 모두 Paper 이름판에 올린다(DESIGN.md "Color over the garden").
- Festival 칩은 새 토큰을 만들지 않는다. `butter-deep` 글자(#7A5E2C)와 `warning-surface` 대신 `paper` 바탕, 별 모양 아이콘을 쓴다. 상태가 아니라 행사라서 주의색을 피했다.

## 2. 글자

| 역할 | 글꼴·크기 | 쓰는 곳 |
|---|---|---|
| `ceremony` | MaruBuri 32/1.35, 700 | G1 "정원에 오신 걸 환영해요", G12 환영 알림, V1 "곧 두 사람의 매화가 핍니다" |
| `section` | MaruBuri 24/1.4, 700 | G5 "예식 정보", G13 "함께 가꾼 정원이 남아 있어요" |
| `title` | Pretendard 20/1.4, 600 | 시트 제목("꽃 심을 자리를 골라 주세요", "사진", "내 정보"), 관리 화면 제목 |
| `body` | Pretendard 16/1.7, 400 | 안내, 메시지, 오류 문구. 16px 아래로 내리지 않는다 |
| `label` | Pretendard 15/1.5, 500 | 입력 라벨, 버튼, 행동 모음 |
| `meta` | Pretendard 14/1.6, 400, `muted` | 글자 수, 시간, D-n, "정원을 불러오는 중" |
| `pixel` | Galmuri11 22px | 정원 안 장소 이름 같은 짧은 장식 라벨만. 이번 화면에는 쓰는 곳이 없다 |
| 큰 화면 | Pretendard 34px 이상, 제목 MaruBuri 48px | V1 판 |
| 복구 코드 | Pretendard 20px, 글자 사이 0.12em, 숫자 고정폭(`tabular-nums`) | G14, G3 |

- 닉네임과 메시지는 하객이 적은 글이라 늘 Pretendard로 쓴다. Galmuri11은 한글 4,358자만 있어 글자가 빠질 수 있다.
- 한국어 줄바꿈은 `word-break: keep-all`, `overflow-wrap: anywhere`. 제목은 `text-wrap: balance`.
- 글자 크기는 `rem`으로 쓴다. 글자 200%에서 시트는 늘어나고 정원은 늘어나지 않는다.

## 3. 간격·모양

| 항목 | 값 | 쓰는 곳 |
|---|---|---|
| 기본 단위 | 4px | 모든 간격은 4의 배수 |
| 휴대폰 좌우 여백 | 20px | 시트, 관리 화면 |
| 묶음 사이 | 32px | 시트 안 구분 |
| 카드 안쪽 | 16px | 꽃 카드, 관리 목록 카드 |
| 카드 모서리 | 16px | 시트 위쪽 모서리, 꽃 카드 |
| 버튼 모서리 | 12px | 모든 버튼 |
| 알약 | 999px | "청첩장 보기", 상태 칩 |
| 큰 화면 판 모서리 | 24px | V1 |
| 그림자 | 시트와 꽃 카드에만 한 단계 | 정원 그림에는 그림자를 넣지 않는다(바닥 그림자는 별도 마스크) |

## 4. 정원 화면 규칙

| 항목 | 값 | 근거 |
|---|---|---|
| 세계 크기 | 36×18 타일, 1152×576 art px | [Q5] (DESIGN.md의 29×16에서 바뀜) |
| 꽃 자리 | 360개, 매화 나무에서 바깥으로 참, 자리마다 작은 고정 흔들림 | [Q5], US4.1 |
| 시점 | 3/4 사선, 빛은 왼쪽 위, 발판 아래 끝으로 깊이 정렬 | DESIGN.md F13 |
| 휴대폰 배율 | 타일 56~72 CSS px 정수 배율(dpr 3 → 6, 2.625 → 5, 2 → 4, 1·1.5 → 2·3) | DESIGN.md F12, F31 |
| 아치 앞 배율 | 약 3배 | garden-avatar.md §4 |
| 큰 화면 배율 | 전체가 들어가는 가장 큰 정수 배율. 1920×1080 → 1배, 3840×2160 → 3배 | [Q5] |
| 픽셀 확대 | 가장 가까운 이웃 방식(`image-rendering: pixelated`), 부드럽게 하지 않음 | DESIGN.md Shapes |
| 내 꽃 표시 | 점선 Paper 고리 + "내 꽃" 이름판 | DESIGN.md F16 |
| 걷기 목표 | 점선 Paper 고리 | DESIGN.md Garden viewport |
| 빈 꽃 자리 | 점선 고리 + "+" 모양 | 이번 단계 |
| Festival 모습 | 매화 만개, 길 위 꽃잎. 날짜별 계절 변화 없음 | [Q3] |

## 5. 컴포넌트 ↔ DESIGN.md

| 컴포넌트 | DESIGN.md 절 | Impeccable 근거 |
|---|---|---|
| ArchEntryScene, EntrySheet | Layout, Components > Buttons, Connection states > Entry failure | garden-entry.md "방향", "배치와 상호작용" |
| AvatarCustomizeSheet | Avatars | garden-avatar.md §2~§5 |
| InvitationButton, WeddingInfoSheet | Garden viewport > Overlays | 크리틱 F35 |
| StatusChip | Status messages, Connection states, Color is never the only cue | 크리틱 F8, F33 |
| GardenViewport | Garden viewport, Garden Wedding Identity > Guest flowers and my flower | 크리틱 F11~F13, F16, F28 |
| ActionDock | Color over the garden > HUD dock | 크리틱 F7, F22 |
| PlantFlowerSheet, FlowerCard | Components > On-garden label, Feedback | 크리틱 F16 |
| PhotoSheet | Status messages | festival.md "정할 것"(사진은 동의·검토 뒤) |
| CelebrationFrame, VenuePanel | Venue screen panels | festival.md "식장 화면" |
| HoldToConfirmButton | Irreversible admin actions | festival.md "관리자", 크리틱 F32 |
| AdminListRow, DeleteGuestDialog | Components > Cards | (Impeccable 기획 없음. 이번 단계에서 정함) |

## 6. 에셋 ↔ 화면

| 에셋 | 상태 | 화면 |
|---|---|---|
| GAR-001 잔디 | approved | G4, G12, G13, V1 바닥 |
| GAR-002 길 | approved | 같음 |
| GAR-003 꽃 무더기 | approved | 정원 장식. 하객 꽃과 모양으로 구별 |
| GAR-004 나무·덤불 | approved | 정원 장식. 매화 나무 에셋 전까지 가운데 나무 자리 |
| GAR-005 울타리 | approved | 세계 가장자리 |
| GAR-006 벤치 | approved | 정원 장식 |
| GAR-007 웨딩 아치 | approved | G1, G2, G7 입구 |
| CHR-001~007, UI-001, INT-001, INT-002, FES-001~003, 매화 나무, 꽃잎, 신랑·신부 아바타 | 없음(MISSING_ASSETS) | `mockups.md` MISSING_ASSETS 표 |

화면과 코드에는 `status: approved`인 에셋만 쓴다(FR13.1). 이 표의 "없음" 에셋을 쓰는 요소는 승인 전까지 화면에 나오지 않는다(FR13.2).

## 7. 문구 목록

화면에 나오는 확정 문구다. 바꿀 때는 이 표와 `mockups.md`를 같이 고친다.

| 위치 | 문구 |
|---|---|
| G1 환영 | 정원에 오신 걸 환영해요 |
| G1 개인정보 | 이 정원에 남는 것: 이름, 모습, 꽃, 메시지, 사진 / 2028년 2월 27일에 모두 지워요 |
| G1 안내 | 먼저 모습을 하나 골라 주세요 |
| G1 주 버튼 | 아치 지나 정원으로 / 들어가는 중 |
| G1 비활성 이유 | 모습을 골라 주세요 / 이름을 적어 주세요 |
| G1 이름 오류 | 이름은 2~8자로 적어 주세요 / 이름에 글자를 적어 주세요 |
| G1 이름 겹침 | 이미 쓰는 이름이에요. 이 이름은 어때요? |
| G1 저장 실패 | 들어가지 못했어요. 연결을 확인하고 다시 시도해 주세요 |
| G1 빈 정원 | 첫 번째로 오셨어요 |
| G1 꾸미기 실패 | 꾸미기를 불러오지 못했어요. 고른 모습 그대로 들어갈 수 있어요 |
| G2 | 다시 오셨네요, ○○님 / 정원으로 들어가기 / 다시 오셨네요. 그새 꽃이 N송이 늘었어요 |
| G3 | 처음 들어온 기기에서 받은 8자리 코드를 넣으면 같은 이름과 꽃으로 이어져요 / 숫자 0과 1, 영문 O와 I는 없어요 / 맞지 않는 코드예요. 다시 확인해 주세요 / 코드를 여러 번 틀려 10분 동안 쉬어요 |
| G4 첫 힌트 | 눌러서 움직여요 |
| G4 빈 정원 | 아직 아무도 없어요. 첫 꽃을 심어 볼까요? |
| 연결 | 다시 연결하는 중 / 다시 연결됐어요 / 연결 끊김 / 연결이 끊겼어요 / 10초마다 다시 연결하고 있어요 / 지금 다시 연결하기 |
| G7 | 지금은 정원이 가득 찼어요 / 잠시 뒤 다시 들어와 주세요 / N초 뒤에 저절로 다시 들어가 볼게요 |
| G8 | 정원을 불러오지 못했어요 / 인터넷 연결을 확인하고 다시 시도해 주세요 / 다시 시도 |
| G9 | 꽃 심을 자리를 골라 주세요 / 이 자리에 심을까요? / 메시지 (선택, 60자까지) / 심기 / 심는 중 / 꽃을 심었어요 / 다른 분이 먼저 심었어요. 다른 자리를 골라 주세요 / 정원이 꽃으로 가득 찼어요 / 연결되면 심을 수 있어요 / 잠시 뒤 다시 해 주세요 / 꽃을 심지 못했어요. 다시 시도해 주세요 / 60자까지 적을 수 있어요 |
| G11 | 이 사진을 정원에 올리는 데 동의해요 / 두 사람이 확인한 뒤 정원에 보여요 / 동의해 주시면 올릴 수 있어요 / 올렸어요. 두 사람이 확인한 뒤 정원에 보여요 / 10MB가 넘는 사진이에요. 다른 사진을 골라 주세요 / JPG, PNG, HEIC 사진만 올릴 수 있어요 / 올리지 못했어요 / 잠시 뒤 다시 올려 주세요 / 지금은 사진을 받지 않습니다 / 아직 정원에 걸린 사진이 없어요 |
| G12 | 지금 두 사람의 매화가 피었어요 / 축하 액자 / 멈춤 / 다시 보기 |
| G13 | 함께 가꾼 정원이 남아 있어요 / 약속한 날이 지나 정원에 남은 이름과 꽃, 메시지, 사진을 모두 지웠어요. 함께해 주셔서 고맙습니다. |
| G14 | 다른 기기에서 이어 하려면 이 코드가 필요해요. 내 정보에서 언제든 다시 볼 수 있어요 / 이 코드는 나만 알고 있어 주세요 / 복사했어요 |
| A6 | 길게 눌러 Festival 시작 / 2초 동안 누르고 있어 주세요 / 5초 뒤에 시작해요 / 취소 / 되돌리기 / 길게 눌러 Festival 끝내기 / 길게 눌러 Memory Garden으로 바꾸기 / 바꾸면 하객이 꽃을 심거나 메시지를 쓸 수 없어요 |
| V1 | 곧 두 사람의 매화가 핍니다 / 와 주셔서 고맙습니다 / 정원에 들어오기 |

## Sources

- `DESIGN.md`: colors, typography, spacing, radius, Components, Garden viewport, Irreversible admin actions, Venue screen panels
- `.impeccable/surfaces/garden-entry.md`, `.impeccable/surfaces/garden-avatar.md`, `.impeccable/surfaces/festival.md`, `.impeccable/critique/2026-12-07T08-57-19Z__design-md.md`
- `assets/asset-catalog.json` (v0.3)
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/refined-mockups-questions.md`: [Q1], [Q3], [Q5], [Q7]

## Assumptions & Open Questions

- [assumption] Festival 칩에 새 색 토큰을 만들지 않고 `butter-deep` 글자와 별 모양 아이콘으로 구별했다. 두 사람이 원하면 전용 토큰을 DESIGN.md에 더한다.
- Unresolved: 글꼴(MaruBuri)과 색 토큰은 DESIGN.md에서 아직 두 사람의 공동 승인을 기다리는 제안이다. 이 표는 제안값을 따른다.

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-10-005-88f0
metrics:
  char_in: 7979
  char_out: 7979
  change_rate: 0.0%
  self_check: 6/6
  grade: B
categories:  # before → after
  어휘 점검 '모서리': 4 → 4 (화면·카드의 실제 모서리(radius) — '둘 때' 해당)
  어휘 점검 '여백': 1 → 1 (휴대폰 좌우 레이아웃 여백 — '둘 때' 해당)
  C-8 대구 '~가 아니라': 1 → 1 (단발 사용, 보존)
  C-2 연속 불릿: 3 → 3 (규격 문서의 의미 있는 나열, 보존)
  A·D·H·I·C-11 S1/S2 패턴: 0 → 0
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅
  - S1 잔존 0건: ✅
  - 인공 표현 추가 없음: ✅
highlights:
  - id: (없음)
    before: "카드 모서리 | 16px | 시트 위쪽 모서리, 꽃 카드"
    after: "카드 모서리 | 16px | 시트 위쪽 모서리, 꽃 카드 (실제 모서리라 유지)"
  - id: (없음)
    before: "휴대폰 좌우 여백 | 20px"
    after: "휴대폰 좌우 여백 | 20px (레이아웃 여백이라 유지)"
  - id: C-8
    before: "상태가 아니라 행사라서 주의색을 피했다."
    after: "상태가 아니라 행사라서 주의색을 피했다. (단발 대구 보존)"
residual_findings: lexical_diversity z=-4.33(S1 트리거)는 토큰·문구 표의 반복 어휘에서 생긴 수치로, 보존 목록(표 구조·셀 내용·확정 문구)에 묶여 손대지 않음. 산문 구간에 룰북 매칭 패턴 없음.
grade_reason: "B — S1 패턴 0건, 자체검증 6항 통과. 수정할 구간이 없어 변경률 0%로 A 기준(10~25%)에 못 미침. 리포트 '~다' 평서체 그대로."
-->
