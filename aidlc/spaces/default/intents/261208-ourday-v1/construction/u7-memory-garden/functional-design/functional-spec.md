# U7 u7-memory-garden 기능 설계

결혼식이 끝나고 관리자가 Memory Garden으로 바꾸면, 하객은 같은 링크로 결혼식 날의 정원을 보기만 한다. 보관 기한(2028-02-27)이 지나면 관리자가 모든 하객 기록과 사진을 지우고, 정원 링크는 작별 화면이 된다. 이 문서는 그 흐름, 상태 전환, 다른 Unit과 공유 폴더에 필요한 변경을 적는다.

- 데이터: `entities.md`(원본 YAML)
- 규칙: `rules.md`(원본 YAML)
- 화면 조각: `frontend-components.md`
- 질문과 답: `functional-design-questions.md` [Q1]~[Q5]

## 이 Unit이 만드는 스토리

`aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md` 기준이다. 순서는 US7.1 → US7.2 → US7.3이다(`unit-of-work-story-map.md`).

| 스토리 | U7이 맡는 것 | 다른 Unit이 이미 맡은 것 |
|---|---|---|
| US7.1 Memory Garden으로 바꾸기 | 하객 화면이 바뀌는 쪽(안내 띠, 만개 매화), 수가 그대로인지 테스트 | U3 바꾸기 규칙(BR2.1, BR2.2), U6 모드 탭 버튼 |
| US7.2 Memory Garden 보기 | 전체 보기 버튼, U4·U5 버튼을 memory에서 보기 전용으로 열기, 수용 테스트 | U4·U5 쓰기 거절(MODE_CLOSED), U2 예식 정보 시트 |
| US7.3 보관 기한 뒤 지우기 | 작별 화면, 하객 요청 막기, 관리 화면 "기록 보관" 탭과 모두 지우기 API | U3 C7 scope all 실행, U1·U4·U5 deleteAll 단계 |

## 정한 것

- [Q1] A: C4 모드 화면 자리를 쓰지 않는다. U6 Festival처럼 정원 층과 overlay로 정원 위에 얹는다. 정원, 꽃, 실시간 연결이 그대로 산다.
- [Q2] A: 아래쪽에 전체 보기, 사진 보기, 내 꽃 보기 세 개를 둔다. 전체 보기는 U7이, 사진 보기와 내 꽃 보기는 U5·U4 버튼을 memory에서도 보기 전용으로 열어 만든다.
- [Q3] A: 사진은 U5 하객 사진 모음(최근 승인 200장, 질의에서 자름)으로 본다. 공유 계약 C9는 고치지 않는다.
- [Q4] B: 전체 지우기는 관리자가 관리 화면에서 직접 실행한다. 기한 전에는 버튼과 서버가 막는다. C7과 U3은 고치지 않는다.
- [Q5] D: 매화 만개(GAR-009)와 길 꽃잎(GAR-010)을 Memory Garden에도 남긴다. /impeccable로 전용 그림 초안(MEM-001 안내 띠 장식, MEM-002 작별 그림)을 만들어 draft로 올린다.
- 2026-12-22 두 사람 결정: 신부(CHR-008)와 신랑(CHR-009)도 Memory Garden의 매화 옆에 세운다. U6 Festival과 같은 칸이다. 두 그림의 usage에 memory를 더하는 것도 함께 승인했다(BR3.1). Q5 답에서 빠졌던 것을 바꾼 결정이다.
- Inferred: 보관 기한 끝은 2028-02-27T15:00:00Z(한국 2028-02-28 0시)다. 작별 화면과 하객 요청 막기는 지우기 완료가 아니라 날짜로 정한다.

## 흐름

### W1. Memory Garden으로 바뀜 (US7.1)

1. 관리자가 U6 모드 탭에서 Memory Garden 버튼을 2초 누르고 5초를 기다린다. U3 changeMode가 BR2.1·BR2.2를 확인하고 mode를 memory로 저장한다.
2. U3이 C3 `gardenStateChanged { mode: memory, ... }`를 모든 연결에 보낸다.
3. 하객 휴대폰의 U1 GardenScreen이 정원 상태를 바꾼다. 같은 렌더에서:
   - U7 MemoryLayer overlay가 안내 띠를 그린다(BR1.1).
   - U7 MemoryLayer가 매화 자리에 만개 칸을, 그 양옆에 신부와 신랑을, 길 칸마다 꽃잎을 그린다(BR3.1).
   - U4 꽃 버튼은 내 꽃이 있으면 "내 꽃 보기", 없으면 숨는다. U5 버튼은 "사진 보기"가 된다. U7 "전체 보기"가 나타난다(BR2.2).
4. 알림을 놓친 화면은 다시 연결하거나 화면으로 돌아올 때 따라잡는다(BR1.3).

### W2. Memory Garden 보기 (US7.2)

1. 하객이 청첩장 서비스의 정원 링크로 들어온다. 처음이면 아치 앞에서 이름과 아바타를 고르고 들어온다(BR2.5).
2. 정원의 꽃을 누르면 U4 꽃 카드가 열린다. 숨긴 메시지는 본문이 없다. 고치기는 없다(BR2.1, BR2.3).
3. 사진 보기를 누르면 U5 시트가 사진 모음만 보인다. 올리기 부분은 없다(BR2.3).
4. 전체 보기를 누르면 카메라가 정원 전체를 담는다. 다시 누르면 내 아바타로 돌아간다(BR2.2).
5. 내 꽃 보기를 누르면 카메라가 내 꽃으로 가고 카드가 열린다.
6. 꽃 심기, 메시지 쓰기, 올리기를 직접 부르면 서버가 MODE_CLOSED로 거절한다(BR2.3).
7. 청첩장 보기와 예식 정보 시트는 그대로 열린다(BR2.4).

### W3. 보관 기한 전 (US7.3, AC7.3.3)

1. 관리자가 관리 화면 "기록 보관" 탭을 연다. "2028-02-28부터 지울 수 있어요"만 보이고 모두 지우기 버튼은 막혀 있다(BR4.8).
2. 누군가 모두 지우기 API를 직접 불러도 서버가 RETENTION_NOT_REACHED로 거절하고 C7을 부르지 않는다(BR4.1).

### W4. 보관 기한이 지남 (US7.3, AC7.3.1)

1. 서버 시각이 2028-02-27T15:00:00Z가 된다.
2. 이후 GET /garden은 누구에게나 작별 HTML을 준다. 모드와 지우기 여부는 보지 않는다(BR4.5).
3. 하객 쪽 다른 요청(등록, 복구, 정원 연결, 꽃·사진 읽기와 쓰기)은 410 RETENTION_ENDED다(BR4.6).
4. 그 시각에 열려 있던 하객 화면은 서버 시각 기준으로 페이지를 다시 읽고 작별 화면으로 간다.

### W5. 모두 지우기 (US7.3, AC7.3.2)

1. 관리자가 "기록 보관" 탭을 연다. 탭은 "2028-03-06까지 지워야 해요"와 남은 날을 보인다(BR4.8).
2. 모두 지우기를 누르면 확인 창이 하객·꽃·사진 수와 "되돌릴 수 없어요"를 보인다. 버튼을 2초 누르면 실행한다(BR4.3).
3. U7 서버가 requireAdmin → BR4.1 확인 → C7 `runGuestDeletion(scope all, requestedOn 2028-02-28)` 순서로 부른다(BR4.2).
4. U3이 접근 막기(10) → 꽃·메시지(40) → 사진(50) → 신원(90)의 deleteAll을 차례로 돈다.
5. 끝나면 탭이 지운 날을 보인다. 건너뛴 단계가 있으면 경고한다(BR4.4).
6. 단계가 실패하면 탭이 멈춘 단계와 "다시 실행"을 보인다. 다시 누르면 같은 deletionId로 남은 단계부터 이어 간다(BR4.4).
7. 두 사람이 사진 저장소와 데이터베이스가 비었는지 확인하고 점검표에 적는다(BR4.7, BR5.3).

## 상태 전환

### 하객이 보는 정원

```mermaid
stateDiagram-v2
    [*] --> Garden: mode normal 또는 festival
    Garden --> Memory: gardenStateChanged mode memory
    [*] --> Memory: 페이지를 받을 때 mode memory
    Garden --> Farewell: 서버 시각이 closesAt을 지남
    Memory --> Farewell: 서버 시각이 closesAt을 지남
    [*] --> Farewell: closesAt 뒤 /garden 요청
    Farewell --> [*]
```

텍스트로: 평소·Festival 정원(Garden)은 모드가 memory가 되면 Memory Garden(Memory)이 된다. 되돌아가는 길은 없다(U3 BR2.2). Garden이든 Memory든 서버 시각이 2028-02-27T15:00:00Z를 지나면 작별 화면(Farewell)이 되고, 그 뒤로는 작별 화면만 있다.

### 전체 지우기 (BulkDeletionStatus.phase)

```mermaid
stateDiagram-v2
    [*] --> before
    before --> open: 서버 시각이 closesAt을 지남
    open --> running: 관리자가 2초 눌러 실행
    running --> done: 네 단계가 모두 끝남
    running --> failed: 단계 하나가 실패
    failed --> running: 관리자가 다시 실행
    done --> [*]
```

텍스트로: before(기한 전, 버튼 막힘) → open(지울 수 있음) → running(실행 중) → done(끝) 또는 failed(멈춤). failed에서 다시 실행하면 running으로 돌아가 남은 단계부터 이어 간다. open과 failed에서 한국 날짜가 2028-03-06을 넘기면 overdue 경고가 붙는다. 상태는 U3 DeletionRecord에서 매번 읽어 만든다.

## 데이터 관계 (entities.md에서 옮김)

```mermaid
erDiagram
    WeddingInfo ||--|| RetentionWindow : "retentionUntil로 계산"
    RetentionWindow ||--o| BulkDeletionStatus : "phase before/open을 정함"
    DeletionRecord ||--o| BulkDeletionStatus : "scope all 기록을 읽음"
    RetentionWindow ||--|| FarewellPage : "closesAt 뒤에 보임"
    WeddingInfo ||--|| FarewellPage : "날짜, 장소, 청첩장"
    GardenState ||--|| MemoryGardenView : "mode"
    MemoryAssetEntry }o--|| MemoryGardenView : "approved이고 usage memory인 그림"
```

텍스트로: WeddingInfo(U3)의 retentionUntil에서 RetentionWindow를 계산한다. RetentionWindow가 BulkDeletionStatus의 before/open과 FarewellPage를 띄울 시점을 정한다. BulkDeletionStatus의 진행 상태는 U3 DeletionRecord(scope all)에서 읽는다. MemoryGardenView는 GardenState.mode와 카탈로그의 승인된 memory 그림으로 정해진다. 저장되는 것은 U3 DeletionRecord와 카탈로그 파일뿐이고, 둘 다 U7이 주인이 아니다.

## 규칙 요약 (rules.md에서 옮김)

| 묶음 | 규칙 | 한 줄 |
|---|---|---|
| BR1 바뀔 때 | BR1.1~BR1.4 | 정원 위 안내 띠, 수 그대로, 따라잡기, 관리자만 |
| BR2 보기 | BR2.1~BR2.5 | 승인된 것만, 버튼 세 개, 쓰기 거절, 예식 정보, 새 하객 입장 |
| BR3 그림 | BR3.1~BR3.3 | 만개·신랑신부·꽃잎 남김, MEM 초안은 draft, usage memory만 |
| BR4 보관 기한 | BR4.1~BR4.9 | 기한 시각, 관리자 실행, 길게 눌러 확인, 이어 하기, 작별 화면, 하객 요청 막기, 0행 확인, 7일 표시, 모드 무관 |
| BR5 권한·운영 | BR5.1~BR5.3 | 관리자 먼저, 개인 정보 없음, 점검표 |

## U7 API (브라우저-서버)

| 주소 | 누가 | 하는 일 | 오류 |
|---|---|---|---|
| GET /admin/api/retention | 관리자 | 200 BulkDeletionStatus(수 포함)를 돌려준다(BR4.8) | NOT_ADMIN, SESSION_EXPIRED, INTERNAL(retryable: 기한이나 상태를 못 읽음) |
| POST /admin/api/retention/delete-all | 관리자 | 모두 지우기를 서버 안 작업으로 시작하거나 이어 가고 바로 202와 running 상태를 준다(BR4.2, BR4.4). 단계 실패는 응답이 아니라 GET 상태의 failed로 보인다 | NOT_ADMIN, SESSION_EXPIRED, FORBIDDEN_ORIGIN, INVALID_INPUT(본문이 비어 있지 않음), RETENTION_NOT_REACHED(409), INTERNAL(retryable) |
| GET /garden (closesAt 뒤) | 누구나 | 작별 HTML(BR4.5) | 없음 |
| 하객 쪽 다른 주소 (closesAt 뒤) | 누구나 | 410 RETENTION_ENDED(BR4.6) | RETENTION_ENDED |

memory 화면에 필요한 하객 API는 새로 만들지 않는다. 기존 C2 정원 상태, U4 꽃 목록, U5 사진 모음을 쓴다.

## 자동 테스트로 확인할 것

team.md Testing Posture대로 수용 기준 테스트와 공유 접점 테스트는 구현 전에 쓴다.

- 수용(서버): AC7.1.3 바꾸기 전후 꽃·메시지·승인 사진 수가 같다. AC7.2.2 memory에서 꽃 심기, 메시지 쓰기·고치기, 올리기가 MODE_CLOSED다. AC7.3.3 기한 전 모두 지우기가 RETENTION_NOT_REACHED이고 아무 행도 줄지 않는다. AC7.3.2 기한 뒤 모두 지우기 후 Guest, GuestCredential, RecoveryLockout, RegistrationThrottle, Flower, FlowerMessage, Photo가 0행이고 photos/가 비었다. AC7.3.1 기한 뒤 /garden이 작별 HTML이고 이름·메시지가 없으며, 하객 요청이 410이다.
- 수용(화면): AC7.1.1 gardenStateChanged memory를 받으면 안내 띠가 보이고 심기·올리기 버튼이 없다. AC7.2.1 꽃 카드와 사진 보기가 열린다. AC7.2.3 memory에서 예식 정보 시트가 열린다. 내 꽃이 없는 하객에게는 내 꽃 보기가 없다.
- 권한: AC7.1.2 하객 접근 정보로 모드 바꾸기와 U7 관리 API가 NOT_ADMIN이다. 관리 API는 요청자 확인 전에 C7을 부르지 않는다.
- 도메인 단위: RetentionWindow 경계(closesAt 1ms 전, 같은 시각, 뒤), dueOn 계산, phase 계산(before/open/running/failed/done, overdue).
- 실패 상황: 사진 단계 실패 뒤 다시 실행하면 남은 단계부터 끝난다. 사진 저장소가 꺼져 photos.photos가 건너뛰어지면 done이어도 경고한다. 두 관리자가 동시에 눌러도 단계가 한 번씩 돈다.
- 에셋: U7 코드가 가리키는 그림이 모두 approved이고 usage에 memory가 있다. 승인되지 않은 그림은 그리지 않는다.

## 화면 조각

자세한 것은 `frontend-components.md`에 있다.

- 하객 앱: MemoryLayer(정원 층과 overlay), WholeViewButton(아래쪽 버튼)
- 관리 화면: RetentionTab(C5 adminTab "기록 보관")
- 서버 페이지: FarewellPage

## 그림 (코드 생성 계획에 넣을 단계)

1. 카탈로그에서 Memory Garden이 다시 쓰는 그림(GAR-001~010, CHR-001~009, INT-001·002, UI-001)의 usage에 memory를 더한다. 두 사람이 승인한다.
2. /impeccable로 MEM-001 안내 띠 장식과 MEM-002 작별 그림 초안을 만든다. 승인된 정원 그림(GAR, DESIGN.md 팔레트)과 같은 픽셀 크기와 결을 따른다.
3. 초안을 `assets/` 아래에 두고 카탈로그에 status draft로 올린다. 출처는 AI 생성(/impeccable), 라이선스와 크기를 적는다.
4. 두 사람이 검수해 승인하면 status를 approved로 바꾼다. 승인 전에는 코드가 MEM 그림을 그리지 않는다(BR3.2).

## 공유 계약과 다른 폴더에 필요한 변경

다른 한 사람이 확인한 뒤 병합한다(team.md Way of Working). U7 코드와 PR을 나눈다.

| 어디 | 바꿀 것 | 왜 |
|---|---|---|
| `shared/contracts/guest-app-slots.ts` | GardenLayerHost에 선택 메서드 `showWholeGarden(on: boolean)`을 더한다(필드 추가) | 전체 보기(BR2.2). U1에는 큰 화면용 fitWholeGardenZoom이 이미 있다 |
| `units/u1-first-slice` | 하객 정원 화면에 showWholeGarden을 구현한다 | 위와 같다 |
| `units/u4-flowers-messages` | memory에서 내 꽃이 있으면 꽃 버튼을 "내 꽃 보기"로 보인다. 꽃 카드는 memory에서 고치기를 숨긴다 | BR2.2, BR2.3 |
| `units/u5-photos` | 사진 버튼을 memory에서 "사진 보기"로 보인다. 시트는 memory에서 올리기 부분을 그리지 않는다 | BR2.2, BR2.3, Q3 A |
| `apps/web` | U7 정원 층, 아래쪽 버튼, 관리 탭을 끼운다. U7 서버 조각을 하객 주소 앞에 끼운다(작별 화면, 410) | BR4.5, BR4.6 |
| `contract-summary.md` | C4 users에 U7 정원 층·전체 보기 버튼을, C5 adminTab users에 U7 기록 보관 탭을 적는다. C7 Open question(자동인지 관리자인지)을 "관리자 실행(U7 Q4 B)"으로 닫는다 | 문서 맞춤 |
| `assets/asset-catalog.json` | usage memory 추가, MEM-001·002 draft | BR3.2, BR3.3 |
| `accessibility-checklist.md` | Memory Garden 확인과 2028-02-28~03-06 지우기 항목 | BR5.3 |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`: U7 범위, 메모(지우기 실행 방식 Unresolved, 모두 지우기)
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-story-map.md`: U7 스토리 순서
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: AC7.1.1~AC7.3.3
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR10.1~FR10.3, FR13, NFR6, NFR7
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: DataRetention, GuestApp, AdminConsole
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C2~C9, E1, Open questions(C7)
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`, `interaction-spec.md`: G13, ActionDock memory, GardenView readonly
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/rules.md`: BR2.1~BR2.5, BR4.1~BR4.9
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/functional-spec.md`: 정원 층 방식, 모드 탭
- 이미 병합된 코드: `shared/contracts/guest-deletion.ts`, `units/u3-admin-core/server/retention/guest-deletion.ts`, `units/u4-flowers-messages/client/register-guest-pieces.ts`, `units/u5-photos/client/register-guest-pieces.ts`, `units/u1-first-slice/client/shell/GuestAppShell.tsx`
- `functional-design-questions.md` [Q1]~[Q5]

## Assumptions & Open Questions

- [assumption] memory에서 U6 Festival 층은 아무것도 그리지 않는다(U6 festivalVisible은 festival일 때만 참). 그래서 U7 만개 그림과 겹치지 않는다.
- [assumption] Memory Garden에서도 실시간 움직임과 50명 제한은 평소와 같다. 결혼식 뒤라 접속이 적다고 보았다.
- [assumption] AC7.1.1의 "10초 안에"는 C3 알림 경로가 이미 지킨다. U7은 따로 재지 않는다.
- Unresolved: 운영 서버를 2028-03-06까지 유지하는 방법과 비용은 인프라 설계에서 확인한다.
- [2026-12-17 결정] MEM-001은 화면 폭 전체 띠(글 한 줄일 때 높이 65px), MEM-002는 320×240이다. 두 사람이 초안을 보고 승인했다(`docs/asset-review/batch-05/README.md`).
