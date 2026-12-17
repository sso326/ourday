# U6 화면 조각

U6이 만드는 화면 조각과 상태, 문구다. 흐름과 상태 전환의 원본은 `functional-spec.md`, 규칙은 `rules.md`다. 화면 설계 원본은 `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`(G12, A6, V1)이고, 큰 화면은 [Q1] B로 정원과 축하 액자 하나만 남겼다. 기술 이름은 쓰지 않는다. 하객 화면 문구는 한국어만 쓴다(NFR5).

- 스토리: `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`(US6.1~US6.4, US7.1)
- 요구사항: `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`(FR9, FR10.1, FR13)
- 끼우는 자리: `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`(C4 하객 앱 자리, C5 관리 화면 탭)

## 하객 앱

### FestivalLayer (C4 정원 그림 층 + overlay)

| 상태 | 화면 | 규칙 |
|---|---|---|
| 평소 정원·Memory | 아무것도 그리지 않음 | BR2.3, BR2.4 |
| Festival, 처음 봄 | 왼쪽 위 "(*) Festival 진행 중" 칩, Paper 알림 "지금 두 사람의 매화가 피었어요"(5초 또는 누르면 접힘) | BR2.2 |
| Festival, 알림 뒤 | 칩과 CelebrationFrame(행동 모음 위) | BR1.5 |
| Festival, 넣을 것 없음 | 칩만. 액자 판 없음 | BR1.8 |
| 그림 승인됨 | 매화 만개(약 2초 피는 장면, 시작을 지켜본 화면만), 길 위 꽃잎, 환영 장식 FES-001 | BR2.5 |
| 그림 미승인 | 매화는 GAR-008 평소 모습, 알림과 액자는 Paper 판과 Ink 글자 | BR2.5 |
| 동작 줄이기 | 피는 장면·꽃잎·넘김 움직임 없음 | BR2.6 |

### CelebrationFrame (하객용)

```
| 축하 액자                   [ 멈춤 ]  3 / 24         |
| "두 분 오래오래 행복하세요"           - 수아                |
```

- 메시지는 본문과 "- 닉네임", 사진은 그림과 "- 닉네임"을 보인다. 글자로만 그린다(BR1.9). 승인되면 메시지 배경 FES-002, 사진 액자 FES-003을 쓴다.
- "멈춤"을 누르면 "다시 보기"로 바뀐다. 판을 좌우로 밀면 같은 바퀴 안에서 앞뒤로 넘어간다(BR1.5).
- 차례 표시 "3 / 24"는 이번 바퀴 안의 차례다.
- 화면 읽기 프로그램에는 판을 "축하 액자"로 알리고, 넘어갈 때마다 읽어 주지는 않는다(8초마다 읽으면 방해가 된다). 멈춤 버튼은 손가락 크기 44px 이상이다(accessibility-checklist).
- 사진 한 장을 못 불러오면 그 차례를 건너뛴다. 오류를 보이지 않는다(BR1.7).

### FestivalRealtime (C4 실시간 구독)

- 받는 것: `messageHidden`(액자에서 바로 빼기, BR1.6).
- 따라잡기(다시 연결, 앱 복귀): 액자 목록을 다시 읽고 새 바퀴를 만든다.
- 정원 모드 변화는 U1이 정원 상태로 넘겨준다(C4 overlay 변경, functional-spec 변경 3).

## 관리 화면

### ModeTab (C5 adminTab "모드", 순서는 메시지·사진·하객 다음)

| 정원 상태 | 보이는 것 |
|---|---|
| 평소, 시작 전 | 모드 칩 "(o) 평소 정원", "Festival을 켜면 바뀌는 것"(하객 휴대폰: 매화 만개, 축하 액자 / 큰 화면: 정원과 축하 액자), "지금 정원에 하객 N명", 큰 화면 상태, [길게 눌러 Festival 시작], [길게 눌러 Memory Garden으로 바꾸기](비활성) |
| 평소, 운영 준비 안 됨 | 시작 버튼 비활성과 "Festival 그림(FES-001, FES-003)이 승인되기 전이라 운영에서는 시작할 수 없어요" |
| Festival 중 | "(*) Festival 진행 중", [되돌리기 0:48](undoableUntil까지), [길게 눌러 Festival 끝내기](보조 버튼) |
| 평소, 끝낸 뒤 | "(o) 평소 정원 · Festival 끝남", [되돌리기](1분 안), [길게 눌러 Festival 시작], [길게 눌러 Memory Garden으로 바꾸기](활성)와 경고 "바꾸면 하객이 꽃을 심거나 메시지를 쓸 수 없어요. 되돌릴 수 없어요" |
| Memory Garden | "(o) Memory Garden", "결혼식 날의 정원을 보기만 할 수 있어요". 버튼 없음 |

- 위쪽에 "큰 화면 열기" 링크(새 창). 큰 화면 상태: "큰 화면 연결됨" / "(!) 큰 화면 끊김 · N분 전" / "큰 화면 안 열림"(BR3.7).
- 오류 안내는 버튼 아래 한 줄이다(BR4.6). 노트북에서는 같은 내용을 넓게 보인다(목업 Q7).
- 픽셀 그림을 쓰지 않는다(C5 BR5.5). Ivory 바탕, Paper 카드.

### HoldToConfirmButton (ModeTab 안)

| 단계 | 화면 |
|---|---|
| 기다림 | 버튼 글 "길게 눌러 Festival 시작" |
| 누르는 중 | 막대가 2초 동안 찬다 |
| 일찍 뗌 | "2초 동안 누르고 있어 주세요"(3초) |
| 카운트다운 | "5초 뒤에 시작해요"와 화면에서 가장 큰 [취소]. 숫자가 줄어든다 |
| 요청 중 | 버튼 비활성, "바꾸는 중" |

- 키보드: 버튼에 초점을 두고 스페이스나 엔터를 2초 누르고 있어도 같다.
- 탭을 옮기거나 화면이 가려지면 카운트다운을 취소한다(BR4.3).

## 큰 화면 (`/admin/venue`)

### VenuePage

- 가로 16:9 전체 화면, 소리 없음. U1 정원(큰 화면 방식), U4 꽃 층, VenueOverlay를 끼운다(BR3.3).
- 로그인이 안 됐으면 페이지가 열리지 않고 관리자 로그인 화면으로 간다(BR3.1).

### VenueOverlay

```
+------------------------------------------------------------------+
|                    (정원 전체, 카메라 고정)                            |
|                      (두 사람의 매화 나무)                             |
| [ "두 분 오래오래 행복하세요"  - 수아 ]                                  |
+------------------------------------------------------------------+
```

| 상태 | 액자 자리 | 규칙 |
|---|---|---|
| 시작 전 | "곧 두 사람의 매화가 핍니다" | BR3.4 |
| Festival 중 | CelebrationFrame(조작 없음, 글자 34px 이상, Paper 판, 2px forest-deep 테두리, 24px 둥근 모서리) | BR1.5, BR3.3 |
| 끝난 뒤·Memory | "와 주셔서 고맙습니다" 정지 | BR3.4 |
| 연결 끊김 | 마지막 화면 그대로. 오류 없음 | BR3.6 |

- 메시지는 60자까지라 34px 세 줄에 다 들어간다(목업 Q2).
- 보이지 않는 동안에도 30초마다 살아 있음 알림을 보낸다(BR3.7).
- 큰 화면 방식 정원의 실시간 구독 자리로 `gardenStateChanged`와 `messageHidden`을 받는다. mode가 normal이 되면 큰 화면 액자 읽기를 한 번 해 festivalEndedAt으로 "곧 핍니다"와 "고맙습니다"를 고른다(BR3.4, BR3.5).

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`: G12, A6, V1, MISSING_ASSETS
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: AC6.1.1~AC7.1.3
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR9, FR13, NFR4, NFR5
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C4, C5
- `rules.md`, `functional-spec.md`, `functional-design-questions.md` [Q1]~[Q8]

## Assumptions & Open Questions

- [assumption] 환영 알림은 5초 뒤 접는다. 일찍 뗐을 때의 안내는 3초 보인다. 목업에 시간이 없어 정했다.
- [assumption] 모드 탭 순서는 메시지, 사진, 하객 다음 네 번째다(목업 A2 탭 순서).
- Unresolved: 신랑·신부 아바타가 승인되면 정원 어디에 둘지는 그림 승인 때 정한다(garden-avatar.md O-5).
