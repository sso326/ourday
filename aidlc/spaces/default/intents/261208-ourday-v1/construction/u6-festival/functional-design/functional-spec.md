# U6 u6-festival 기능 설계

결혼식 당일 Festival을 맡는 Unit이다. 관리자가 모드 탭에서 Festival을 켜고 끄면 하객 휴대폰 정원 위에 환영 알림과 축하 액자가 뜨고, 예식장 큰 화면에는 정원 전체와 축하 액자가 보인다. 결혼식 뒤 Memory Garden으로 바꾸는 버튼도 이 Unit의 모드 탭에 있다. 이 문서는 흐름과 상태 전환의 원본이다. 데이터는 `entities.md`, 규칙은 `rules.md`가 원본이고 아래 "데이터 관계"와 "규칙 요약"은 그것을 옮긴 것이다.

- Unit 정의: `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`(U6 u6-festival, service, L)
- 스토리 배정: `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-story-map.md`
- 스토리: `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`(US6.1~US6.4, US7.1)
- 요구사항: `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`(FR9.1~FR9.6, FR10.1, FR12.1, FR12.2, FR13.1, FR13.2, NFR3, NFR4)
- 컴포넌트: `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`(GardenOperations, GuestApp, AdminConsole, VenueScreen)
- 계약: `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`(C1, C2, C3, C4, C5, C6, C8, C9, C10)
- 화면: `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`(G12, A6, V1)

## 이 Unit이 만드는 스토리

`stories.md` 기준이다. 순서는 story map대로 US6.1 → US6.2 → US6.3 → US7.1 → US6.4다.

| 스토리 | U6이 만드는 것 | 다른 Unit 몫 |
|---|---|---|
| US6.1 Festival 켜고 끄기 | 모드 탭(길게 누르기, 5초 취소, 되돌리기, 끝내기), Festival 시작 API와 준비 상태 | 모드 바꾸기 규칙과 알림은 U3(BR2.1~BR2.8) |
| US6.2 하객 Festival 화면 | 정원 위 Festival 층, 환영 알림, 축하 액자 | 정원 그리기와 실시간 연결은 U1 |
| US6.3 예식장 큰 화면 | 큰 화면 페이지, 정원 위 축하 액자, venue 확인, 살아 있음 알림 | 큰 화면 방식 정원 그리기는 U1 변경, 꽃 그리기는 U4 조각 |
| US7.1 Memory Garden으로 바꾸기 | 모드 탭의 Memory Garden 버튼 | 바꾸기 규칙은 U3, 하객 Memory Garden 화면은 U7 |
| US6.4 결혼식 전 시험 | 공개 전 점검표의 Festival 항목 | 없음 |

## 정한 것

| 질문 | 결정 | 영향 |
|---|---|---|
| [Q1] | 큰 화면은 FR9.3대로 정원 전체와 축하 액자만 보인다. 날짜·장소, 꽃·접속 수, QR 판은 두지 않는다 | BR3.3. 요구사항은 바꾸지 않는다. 목업 V1의 판 네 개는 이 결정으로 좁혀진다 |
| [Q2] | 메시지와 사진을 번갈아 보이고, 사진이 떨어지면 사진을 처음부터 다시 돌린다 | BR1.3 |
| [Q3] | 한 바퀴를 최대 36개로 자르고 다음 바퀴는 안 보인 것부터 이어 간다 | BR1.3, BR1.4. U5 문서의 "한 바퀴는 5분보다 짧아야 한다"를 지킨다(36 x 8초 = 288초) |
| [Q4] | 그림 없이도 동작하게 만들고, 운영에서는 FES-001~003 승인 전에 시작을 막는다. 미리보기·개발은 언제나 켤 수 있다 | BR2.5, BR5.1~BR5.3 |
| [Q5] | U1 정원 화면에 큰 화면 방식을 더하고 `apps/web`에서 끼운다 | BR3.3, "공유 계약과 다른 폴더에 필요한 변경" 1 |
| [Q6] | 큰 화면은 `/admin/venue`, 실시간 연결은 `/admin/ws/garden`으로 연다 | BR3.1, BR3.2, 변경 2 |
| [Q7] | 큰 화면만 액자 한 바퀴마다 정원 상태를 다시 읽는다 | BR3.5, 변경 4 |
| [Q8] | `accessibility-checklist.md` 공개 전 점검표에 Festival 항목을 덧붙인다 | BR6.1~BR6.3 |

질문 없이 정한 것(Inferred): 하객 Festival 화면은 C4 모드 화면 자리가 아니라 정원 그림 층 위에 얹는다(정원과 행동 모음이 그대로 보여야 해서다). 모드 탭 카운트다운은 관리자 휴대폰에서만 센다. 큰 화면 연결 상태는 큰 화면이 30초마다 보내는 살아 있음 알림으로 안다.

## 흐름

### W1. Festival 시작 (US6.1, US6.2, US6.3)

1. 관리자가 모드 탭을 연다. 탭은 U3 요약(모드, 접속 수, undoableUntil)과 U6 Festival 상태(준비 상태, 큰 화면 연결)를 읽는다(BR4.1, BR4.7).
2. 준비 상태가 막힘이면 시작 버튼을 막고 빠진 그림 ID를 보인다(BR5.1). 끝.
3. 관리자가 "길게 눌러 Festival 시작"을 2초 누른다(BR4.2). 손을 떼면 5초 카운트다운과 큰 "취소" 버튼이 나온다(BR4.3).
4. 5초가 지나면 탭이 U6 시작 API를 부른다. 서버는 출처, 관리자, 준비 상태를 확인하고 C2 changeMode(adminId, festival)를 부른다(BR5.3).
5. U3가 정원 설정을 바꾸고 모든 연결(하객, 큰 화면)에 gardenStateChanged를 보낸다(U3 BR2.5).
6. 하객 화면은 정원 상태가 festival이 되면 Festival 층을 띄운다. 환영 알림, 그다음 축하 액자 순서다(BR2.1, BR2.2). 큰 화면은 "곧 두 사람의 매화가 핍니다"에서 축하 액자로 바뀐다(BR3.4).
7. 모드 탭은 "(*) Festival 진행 중"과 "되돌리기 0:59"를 보인다(BR4.4).

실패: FESTIVAL_NOT_READY, MODE_TRANSITION_NOT_ALLOWED, NETWORK는 한 줄 안내 뒤 상태를 다시 읽는다(BR4.6). 바뀐 것이 없으면 바뀌었다고 보이지 않는다.

### W2. Festival 끝내기와 되돌리기 (US6.1)

1. 관리자가 "길게 눌러 Festival 끝내기"를 2초 누르고 5초 카운트다운을 넘긴다(BR4.2, BR4.3). 탭은 U3 모드 바꾸기 API(to normal)를 부른다. 준비 상태는 보지 않는다(BR4.8).
2. 시작하고 1분 안이면 U3가 시작 취소로 처리한다. 1분이 지났으면 festivalEndedAt이 생긴다(U3 BR2.3).
3. 하객 화면은 Festival 층을 지우고 평소 정원으로 돌아간다. 꽃과 메시지는 그대로다(BR2.3). 큰 화면은 알림으로 mode가 normal이 된 것을 알면 큰 화면 액자 읽기를 한 번 해 festivalEndedAt을 얻고, 그 값이 있으면 "와 주셔서 고맙습니다", 없으면(첫 시작을 1분 안에 취소) "곧 두 사람의 매화가 핍니다"를 보인다(BR3.4).
4. 되돌리기는 undoableUntil까지 보인다. 누르면 U3 되돌리기 API를 부르고, 지났으면 "되돌릴 수 있는 1분이 지났어요"를 보인다(BR4.4).

### W3. 축하 액자 한 바퀴 (US6.2, US6.3)

1. 화면이 액자 목록을 읽는다. 하객은 `/api/festival/frame`(하객 확인, BR7.1), 큰 화면은 `/admin/api/venue/frame`(관리자 확인, BR7.2)이다.
2. 서버는 C2로 모드를 확인한다. festival이 아니면 빈 목록을 준다(BR1.2). festival이면 C8에서 숨기지 않은 메시지, C9에서 승인된 사진을 모아 필요한 값만 담는다(BR1.1, BR7.3). C9가 실패하면 사진 없이 답한다(BR1.7).
3. 화면은 이번 순환에서 안 보인 것으로 최대 36개 바퀴를 만든다. 메시지와 사진을 번갈아 넣고, 사진이 떨어지면 사진을 처음부터 다시 돌린다(BR1.3).
4. 8초마다 다음으로 넘어간다. 하객은 멈추거나 밀어서 넘길 수 있다(BR1.5). 숨김 알림을 받으면 그 메시지를 바로 뺀다(BR1.6). 사진 차례에 그 주소가 8초 안에 끝나면 건너뛴다(BR1.4).
5. 바퀴가 끝나면 1로 돌아간다. 지난 읽기에서 30초가 안 지났으면 기다리지 않고 지난 목록으로 바퀴를 만든다(BR1.4). 넣을 것이 없으면 액자를 그리지 않고 30초 뒤 다시 읽는다(BR1.8).
6. 큰 화면은 1의 답에 실린 모드로 화면을 맞춘다. 실시간 알림을 놓쳤어도 여기서 맞춰진다(BR3.5).

바퀴 만들기(의사 코드):

```
build_round(pool, cycle):
  M = shuffle(unseen(pool.messages, cycle))
  P = shuffle(unseen(valid_until_round_end(pool.photos), cycle))
  if M empty and P empty: cycle.reset(); M = shuffle(pool.messages); P = shuffle(pool.photos)
  round = []; photoRefill = shuffle(pool.photos)
  while len(round) < 36 and (M or P):
    if M: round.add(M.pop())
    if len(round) < 36:
      if P: round.add(P.pop())
      elif M and photoRefill: round.add(photoRefill.next_not_same_as_last())
  cycle.markShown(round); return round
```

### W4. 큰 화면 열기 (US6.3)

1. 관리자가 모드 탭에서 "큰 화면 열기"를 누르면 `/admin/venue`가 새 창으로 열린다(BR4.1).
2. 서버는 페이지를 주기 전에 C6 requireAdmin을 한다. 실패하면 관리자 로그인 화면으로 보낸다(BR3.1).
3. 페이지는 U1 정원 화면을 큰 화면 방식(고정 카메라, 전체 보기, 내 아바타 없음)으로 띄우고, U4 꽃 층을 끼우고, 그 위에 U6 액자를 얹는다(BR3.3).
4. 실시간 연결은 `/admin/ws/garden`으로 연다. U6이 등록한 venue 확인(requireAdmin)만 거친다. 큰 화면은 받기만 하고 정원 인원에 세지 않는다(BR3.2). VenueOverlay는 큰 화면 방식 정원의 실시간 구독 자리로 gardenStateChanged와 messageHidden을 받는다(BR1.6, BR3.4, BR3.5).
5. 30초마다 살아 있음 알림을 보낸다. 모드 탭은 "큰 화면 연결됨"을 보인다(BR3.7).
6. 연결이 끊기면 마지막 화면을 유지하고 다시 연결을 시도한다(BR3.6).

### W5. Memory Garden으로 바꾸기 (US7.1)

1. 모드 탭은 mode normal이고 festivalEndedAt이 있거나 결혼식 다음 날이 지났을 때만 버튼을 연다. 아니면 이유와 함께 막는다(BR4.5).
2. 경고 문구를 보이고 2초 길게 누르기와 5초 취소를 거쳐 U3 모드 바꾸기 API(to memory)를 부른다.
3. U3가 바꾸고 알린다. 하객 화면의 U6 층은 숨고 U7 화면이 뜬다(BR2.4). 큰 화면은 "와 주셔서 고맙습니다"를 유지한다(BR3.4). 모드 탭에는 되돌리기가 없다.

### W6. 결혼식 전 시험 (US6.4)

1. 2027-02-15까지 미리보기에서 점검표의 Festival 항목을 4개 브라우저와 큰 화면으로 확인하고 기록한다(BR6.1).
2. FES-001~003이 승인되면 운영 준비 상태가 열린다. 운영에서 한 번 켜고 끄기를 확인한다(BR5.1).
3. 2027-02-20까지 청첩장 서비스만으로 예식 정보를 확인하고 적는다(BR6.2).
4. 결혼식 주간에 문제가 생기면 모드 탭에서 Festival을 끈다. 다시 배포하지 않는다(BR6.3).

## 상태 전환

### 정원 모드 (U3가 원본, U6은 따른다)

```mermaid
stateDiagram-v2
    [*] --> normal
    normal --> festival: Festival 시작
    festival --> normal: Festival 끝내기 또는 되돌리기
    normal --> festival: 끝낸 뒤 1분 안 되돌리기
    normal --> memory: Memory Garden 전환
    memory --> [*]
```

<!-- Text fallback: 정원은 normal에서 시작한다. normal에서 Festival 시작으로 festival이 된다. festival에서 끝내기나 되돌리기로 normal이 된다. 끝낸 뒤 1분 안에 되돌리면 다시 festival이 된다. normal에서 Memory Garden 전환으로 memory가 되고 거기서 끝난다(되돌리기 없음). 조건은 U3 BR2.1~BR2.3. -->

### 모드 탭 버튼 (ModeTabView, BR4.2~BR4.6)

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> pressing: 버튼 누름
    pressing --> idle: 2초 전에 손 뗌
    pressing --> countdown: 2초 채움
    countdown --> idle: 취소 또는 화면 떠남
    countdown --> requesting: 5초 지남
    requesting --> idle: 성공
    requesting --> failed: 오류
    failed --> idle: 상태 다시 읽음
```

<!-- Text fallback: idle에서 버튼을 누르면 pressing이 된다. 2초 전에 손을 떼면 idle로 돌아가고 안내를 보인다. 2초를 채우면 countdown이 된다. 취소하거나 화면을 떠나면 idle로, 5초가 지나면 requesting이 된다. 성공하면 idle로 돌아가 새 상태를 보이고, 오류면 failed가 되어 한 줄 안내를 보인 뒤 상태를 다시 읽고 idle로 간다. -->

| 상태 | 화면 |
|---|---|
| idle | 지금 모드에 맞는 버튼. 시작은 준비 상태가 막히면 비활성, Memory는 조건이 안 되면 비활성 |
| pressing | 막대가 찬다 |
| countdown | "5초 뒤에 시작해요"(끝내기는 "끝내요", Memory는 "바꿔요")와 가장 큰 "취소" |
| requesting | 버튼을 누를 수 없고 "바꾸는 중" |
| failed | BR4.6의 한 줄 안내 |

### 축하 액자 (FrameRound, BR1.3~BR1.8)

```mermaid
stateDiagram-v2
    [*] --> hidden
    hidden --> loading: Festival 시작
    loading --> playing: 넣을 것이 있음
    loading --> waiting: 넣을 것이 없음 또는 읽기 실패
    waiting --> loading: 30초 지남
    playing --> paused: 멈춤
    paused --> playing: 다시 보기
    paused --> loading: 바퀴 시작 4분 뒤 다시 보기
    playing --> loading: 바퀴 끝
    loading --> hidden: Festival 끝 또는 하객 확인 실패
    playing --> hidden: Festival 끝
    paused --> hidden: Festival 끝
    waiting --> hidden: Festival 끝
```

<!-- Text fallback: 액자는 숨은 채 시작한다. Festival이 시작되면 목록을 읽는다(loading). 넣을 것이 있으면 playing이 된다. 넣을 것이 없거나, 지난 목록도 없는데 읽기가 실패하면 waiting이 되고 30초 뒤 다시 읽는다. 지난 목록이 있으면 읽기가 실패해도 그 목록으로 playing을 이어 간다(BR1.4). playing에서 멈춤을 누르면 paused, 다시 보기를 누르면 playing으로 돌아간다. 바퀴 시작에서 4분이 지난 뒤 다시 보기를 누르면 다시 읽는다. 바퀴가 끝나면 다시 읽는다. Festival이 끝나면 어느 상태에서든 숨는다. 하객 확인이 실패하면(NOT_AUTHORIZED) 숨고, 정원 연결과 다시 들어오기는 U1·U2가 맡는다. paused는 하객 화면에만 있다. -->

### 큰 화면 (BR3.1~BR3.6)

```mermaid
stateDiagram-v2
    [*] --> locked
    locked --> before: 관리자 확인 통과, 시작 전
    locked --> festival: 관리자 확인 통과, Festival 중
    locked --> thanks: 관리자 확인 통과, 끝난 뒤
    before --> festival: Festival 시작
    festival --> thanks: normal이고 festivalEndedAt 있음
    festival --> before: normal이고 festivalEndedAt 없음
    thanks --> festival: 다시 시작 또는 1분 안 되돌리기
    before --> thanks: memory로 바뀜
```

<!-- Text fallback: 큰 화면은 관리자 확인 전에는 잠겨 있고, 확인에 실패하면 로그인 화면으로 간다. 통과하면 정원 상태에 따라 before("곧 두 사람의 매화가 핍니다"), festival(축하 액자), thanks("와 주셔서 고맙습니다")로 시작한다. before에서 Festival이 시작되면 festival이 된다. festival에서 mode가 normal이 되면 큰 화면 액자 읽기로 festivalEndedAt을 확인한다. 값이 있으면 thanks, 없으면(첫 시작을 1분 안에 취소) before가 된다. 끝낸 뒤 다시 시작하거나 1분 안에 되돌리면 thanks에서 festival로 간다. 결혼식 다음 날이 지나 before에서 바로 memory로 바꾸면 thanks가 된다. thanks에서 memory로 바뀌어도 thanks 그대로다. 연결이 끊겨도 지금 상태를 유지한다. -->

## 데이터 관계 (entities.md에서 옮김)

```mermaid
erDiagram
    GardenSettings ||--o{ FramePool : "모드를 실음"
    VisibleFlower ||--o| FrameItem : "숨기지 않은 메시지"
    ApprovedPhoto ||--o| FrameItem : "승인된 사진"
    FramePool ||--o{ FrameItem : "담음"
    FramePool ||--o{ FrameRound : "바퀴를 만듦"
    FrameCycle ||--o{ FrameRound : "안 보인 것을 고름"
    FestivalReadiness ||--|| ModeTabView : "시작 버튼을 막음"
    VenueLink ||--|| ModeTabView : "큰 화면 상태"
```

<!-- Text fallback: GardenSettings(U3)의 모드가 FramePool에 실린다. VisibleFlower(U4)의 숨기지 않은 메시지와 ApprovedPhoto(U5)의 승인된 사진이 각각 FrameItem이 되고 FramePool이 그것을 담는다. 화면은 FramePool과 FrameCycle(안 보인 것 기록)로 FrameRound를 만든다. FestivalReadiness는 모드 탭의 시작 버튼을, VenueLink는 모드 탭의 큰 화면 상태를 정한다. U6이 저장하는 것은 없다. -->

## 규칙 요약 (rules.md에서 옮김)

| 묶음 | 규칙 | 한 줄 |
|---|---|---|
| 축하 액자 | BR1.1~BR1.10 | 숨기지 않은 메시지·승인된 사진만, Festival 중에만, 36개 바퀴, 번갈아·사진 반복, 바퀴마다 다시 읽기, 숨김 즉시 빼기, 빈 액자 없음 |
| 하객 화면 | BR2.1~BR2.6 | 10초 안에 바뀜, 환영 한 번, 끝나면 평소 정원, Memory는 U7, 승인된 그림만, 동작 줄이기 |
| 큰 화면 | BR3.1~BR3.7 | 관리자만, /admin/ws/garden, 정원과 액자만, 전·중·뒤 글, 바퀴마다 상태 맞추기, 끊겨도 유지, 30초 알림 |
| 모드 탭 | BR4.1~BR4.8 | 미리보기, 2초 누르기, 5초 취소, 서버 시각 되돌리기, Memory 조건, 오류 한 줄, 10초 다시 읽기, 끝내기는 언제나 |
| 준비 상태 | BR5.1~BR5.3 | 운영은 FES-001~003 승인 뒤 시작, 모르는 환경은 운영, 시작은 U6 API |
| 점검 | BR6.1~BR6.3 | 2/15 리허설, 2/20 청첩장만으로 확인, 주간 문제는 끄기 |
| 접근 | BR7.1~BR7.3 | 하객 액자는 들어온 하객만, 관리 API는 관리자 먼저, 필요한 값만 |

## U6 API (브라우저-서버)

| 요청 | 확인 | 답 | 오류 |
|---|---|---|---|
| `GET /api/festival/frame` | 하객 접근 정보(C1) | FramePool(mode, messages, photos, photosUnavailable, readAt). festivalEndedAt 없음 | NOT_AUTHORIZED, INTERNAL |
| `GET /admin/venue` | requireAdmin | 큰 화면 페이지. 실패면 관리자 로그인 화면으로 보냄 | - |
| `GET /admin/api/venue/frame` | requireAdmin | FramePool(festivalEndedAt 포함) | NOT_ADMIN, SESSION_EXPIRED, INTERNAL |
| `POST /admin/api/venue/heartbeat` | 출처, requireAdmin | 빈 성공 | NOT_ADMIN, SESSION_EXPIRED |
| `GET /admin/api/festival/status` | requireAdmin | FestivalReadiness와 큰 화면 연결(connected, lastSeenAt) | NOT_ADMIN, SESSION_EXPIRED |
| `POST /admin/api/festival/start` | 출처, requireAdmin, 준비 상태 | C2 changeMode 결과(정원 상태) | NOT_ADMIN, SESSION_EXPIRED, FESTIVAL_NOT_READY, MODE_TRANSITION_NOT_ALLOWED, INTERNAL |
| `/admin/ws/garden` | venue 확인(requireAdmin) | C3 서버 메시지 전부 | 연결 닫음(NOT_AUTHORIZED) |

모드 탭의 끝내기, 되돌리기, Memory Garden 전환, 요약 읽기는 U3 API(`/admin/api/garden/mode`, `/admin/api/garden/mode/undo`, `/admin/api/summary`)를 그대로 쓴다. 모든 답은 계약의 Result 모양이고 함수는 예외를 던지지 않는다.

## 화면 조각

화면 조각의 자세한 상태와 문구는 `frontend-components.md`에 있다.

| 조각 | 끼우는 곳 | 하는 일 |
|---|---|---|
| FestivalLayer | 하객 앱 정원 그림 층(C4 registerGardenLayer, overlay) | Festival 칩, 환영 알림, 축하 액자. 승인되면 매화 만개와 꽃잎 |
| FestivalRealtime | 하객 앱 실시간 구독(C4 registerRealtimeSubscription) | messageHidden 받아 액자에서 빼기, 따라잡기 때 다시 읽기 |
| CelebrationFrame | FestivalLayer와 VenueOverlay 안 | 바퀴 만들기와 8초 넘김 |
| ModeTab | 관리 화면 탭(C5 adminTab "모드") | A6 |
| HoldToConfirmButton | ModeTab 안 | 2초 길게 누르기와 5초 취소 |
| VenuePage | `apps/web` 큰 화면 페이지 | U1 정원(큰 화면 방식), U4 꽃 층, VenueOverlay를 끼움 |
| VenueOverlay | VenuePage 정원 위 | 전·중·뒤 글과 축하 액자, 살아 있음 알림 |

## 자동 테스트로 확인할 것

team.md Testing Posture의 네 가지(공유 접점, 도메인 로직, 실시간, 접근 권한)에 맞췄다. 계약 테스트는 구현 전에 쓴다.

| 묶음 | 확인 | 규칙 |
|---|---|---|
| 공유 접점 | 액자 답에 숨긴 메시지(C8 message null)와 승인 전 사진이 없다. 답에 guestId가 없다 | BR1.1, BR7.3, AC6.2.2 |
| 공유 접점 | Festival이 아니면 빈 목록이다 | BR1.2 |
| 도메인 로직 | 바퀴는 36개를 넘지 않고, 번갈아 넣고, 사진이 떨어지면 반복하고, 다음 바퀴는 안 보인 것부터, 순환이 끝나면 새로 섞는다 | BR1.3 |
| 도메인 로직 | 30초 하한, 멈춘 뒤 4분이 지나 다시 보면 다시 읽기, 주소가 끝난 사진 빼기 | BR1.4 |
| 도메인 로직 | 준비 상태: production에서 FES 하나라도 미승인이면 막힘, preview·development는 열림, 모르는 환경은 production | BR5.1, BR5.2 |
| 도메인 로직 | 모드 탭 상태: 2초 전 손 떼기, 5초 취소, 화면 떠남 취소, 오류별 안내, Memory 버튼 조건 | BR4.2~BR4.6 |
| 실시간 | 두 하객 연결과 큰 화면 연결이 Festival 켜기·끄기를 받는다. 큰 화면은 정원 인원에 세지 않는다 | BR2.1, BR3.2, AC6.1.2 |
| 실시간 | messageHidden을 받으면 액자에서 바로 빠진다 | BR1.6, AC6.3.3 |
| 실시간 | 큰 화면이 알림 하나를 놓쳐도 바퀴 끝 읽기로 맞춰진다 | BR3.5, FR9.6 |
| 접근 권한 | 하객이나 로그인 없는 요청이 시작 API, 큰 화면 API, 큰 화면 페이지, `/admin/ws/garden`에서 거절된다. 하객 쿠키로 venue가 되지 않는다 | BR3.1, BR3.2, BR7.2, AC6.1.4, AC6.3.2, AC7.1.2 |
| 접근 권한 | 하객 접근 정보 없이 하객 액자를 읽을 수 없다 | BR7.1 |
| 실패 상황 | C9 STORAGE_UNAVAILABLE이면 메시지만으로 답한다. 메시지 읽기 실패는 INTERNAL이다 | BR1.7 |

손 점검(점검표): 10초 안 전환(AC6.1.2), 끈 뒤 꽃 그대로(AC6.1.3), 동작 줄이기(AC6.2.3), 빈 액자 없음(AC6.2.4), 큰 화면 가로 화면(AC6.3.1), 4개 브라우저 기록(AC6.4.1), 청첩장만으로 확인(AC6.4.2).

## Batch 04 에셋 (코드 생성 계획에 넣을 단계)

2026-12-15 두 사람이 정했다(인프라 설계 중 요청). U6 코드 생성 계획에 "Batch 04 에셋 생성과 검수 페이지" 단계를 넣는다. 에셋 생성과 승인은 따로 한다. AI가 만든 에셋도 자동으로 승인되지 않는다(project.md Asset Management Rules). 화면 코드는 카탈로그에 `status: approved`로 오른 에셋만 쓴다. 승인 전에는 Festival 모습(만개, 꽃잎, 장식, 신랑·신부)을 내보내지 않는다(FR13.1, FR13.2, BR2.5). [Q4] C는 그대로다. 미리보기에서는 그림 없이 Paper 판과 글자로 동작하고, 운영 시작은 FES-001~003 승인 뒤에 열린다(BR5.1).

| 에셋 | 정한 것 | 쓰는 곳 |
|---|---|---|
| 두 사람의 매화(피는 단계) | GAR-008과 같은 96x96, 봉오리·반개·만개 3단계. 피는 장면은 이 3장을 이어 붙인다. 동작 줄이기에서는 바로 만개 | G12 매화(BR2.2, BR2.6), 큰 화면 정원 |
| 꽃잎 | 흩날리는 꽃잎 조각, 길(GAR-002) 위에 쌓인 꽃잎 | G12, 큰 화면 정원 |
| 신부 아바타 | 피부 2, 검은 긴 머리 올림머리(승인된 bun-black), 아이보리 드레스, 긴 베일, 부케 | G12 정원(R3) |
| 신랑 아바타 | 피부 2, 짙은 갈색에 살짝 가르마를 탄 짧은 머리, 짙은 남색 턱시도, 흰 넥타이 | G12 정원(R3) |
| FES-001~003 | 에디토리얼 화풍. 화풍 시안 세 장(선화 매화 가지, 종이 오려 붙이기, 물자국 매화 테두리)을 FES-002 한 장으로 먼저 만든다. 두 사람이 하나를 고른 뒤 나머지를 만든다 | 환영 알림(FES-001), 메시지 배경(FES-002), 사진 액자(FES-003) |

- 두 아바타는 하객과 같은 몸체·비율·프레임(32x48, CHR-005)으로 만든다. 그러려고 `scripts/assets/generate-avatar-starter-kit.mjs`의 그리기 코드를 `scripts/assets/lib/avatar-kit.mjs`로 옮긴다. 옮긴 뒤 다시 실행해도 승인된 CHR 파일이 한 바이트도 바뀌지 않는지 확인한다(바뀌면 승인된 에셋을 바꾼 것이므로 멈춘다).
- 검수 자료는 `docs/asset-review/batch-04/`(README.md, index.html)에 둔다. Batch 01~03과 같은 방식이다.
- 카탈로그 등록은 두 사람이 승인한 뒤 `status: approved`로 한다. 새 ID(매화 단계, 꽃잎, 신랑·신부)는 코드 생성 계획에서 제안하고 두 사람이 정한다.
- U6 코드는 에셋 ID를 직접 쓰지 않고 그림 역할마다 자리표를 둔다. 승인된 ID는 승인 PR에서 채우고, 빈 자리는 그리지 않는다(인프라 설계 cicd-pipeline "세 번에 나눠 들어간다").
- 매화 96x96(3x3 타일) 그림을 정원 그림 층에 그리는 방법(칸마다 나눠 그릴지, 층에 큰 그림 그리기를 더할지)은 코드 생성 계획에서 정한다. 층을 넓히면 C4 변경이라 다른 한 사람이 확인한다.
- `scripts/assets/` 변경도 Unit 폴더 밖이므로 다른 한 사람에게 알리고 확인받는다(team.md Way of Working).

## 공유 계약과 다른 폴더에 필요한 변경

U6 코드와 PR을 나누고 다른 한 사람의 확인을 받는다(team.md Way of Working). 모두 더하는 변경이라 지금 화면과 동작은 그대로다.

1. **U1 정원 화면 큰 화면 방식**([Q5] A): U1 정원 화면을 큰 화면 방식으로 띄우는 선택지를 더한다. 카메라 고정, 36x18 전체를 가장 큰 정수 배율로 보기, 내 아바타 없음, 누름으로 걷기 없음, 연결 주소 `/admin/ws/garden`. 다른 하객 아바타는 그대로 그린다. U4 꽃 층은 하객 앱과 같은 정원 그림 층 등록으로 끼운다. 큰 화면에서 꽃을 눌러도 아무 일이 없다(꽃 층이 큰 화면 방식이면 누름을 처리하지 않는다).
2. **U1 실시간 연결 경로**([Q6] A): `/admin/ws/garden`을 더한다. 그 경로는 role venue 확인만, `/ws/garden`은 role guest 확인만 거친다. 출처 확인은 두 경로 모두 같다. venue 연결은 정원 인원과 C10에 세지 않는다(이미 그렇게 되어 있다). 경로마다 받는 역할을 나누는 일은 U1 안(연결 경로와 확인 목록)에서 끝낸다. 공유 계약 `garden-realtime.ts`의 모양(ChannelAuthorizer, ROLE_CAN_SEND)은 바꾸지 않는다. 큰 화면 방식 정원도 하객 앱과 같은 실시간 구독 등록 자리를 내줘야 VenueOverlay가 gardenStateChanged와 messageHidden을 받는다(변경 1에 포함).
3. **C4 정원 그림 층 overlay에 정원 상태 넘기기**: 지금 overlay는 값을 받지 않는다. Festival 층이 mode를 알아야 하므로 overlay가 `{ gardenState }`를 받게 더한다. 값을 쓰지 않는 기존 overlay는 그대로다(Inferred).
4. **C3 따라잡기 문구**([Q7] A): "큰 화면(venue)은 액자 한 바퀴가 끝날 때마다 정원 상태를 다시 읽는다"를 예외로 적는다. 하객 화면은 그대로 주기적으로 묻지 않는다.
5. **U5 문서 한 줄**([Q3] B): U5 rules.md의 "U6 액자 한 바퀴는 5분보다 짧아야 한다"에 "U6 BR1.3에서 최대 36개 x 8초 = 288초로 지킨다"를 덧붙인다.
6. **`apps/web`**: 큰 화면 페이지 입구를 더하고, 하객 앱·관리 화면·서버 조립 코드에 U6을 끼운다(U1~U5와 같은 방식).
7. **`accessibility-checklist.md`**([Q8] C): 공개 전 점검표에 Festival 리허설 항목(BR6.1~BR6.3)을 덧붙인다.
8. **요구사항·목업과 어긋나는 것**: 목업 V1의 판 네 개는 [Q1] B로 정원과 액자 하나로 좁혀졌다. 요구사항 FR9.3은 그대로다. 목업 문서를 고칠지는 두 사람이 정한다(project.md Corrections "제품 원본 자료와 충돌하면 두 사람의 검토").

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`: U6 범위, G12·A6·V1, MISSING_ASSETS 메모, 큰 화면 판 구성 미결
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-story-map.md`: US6.1~US6.4, US7.1 배정과 순서
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: AC6.1.1~AC6.4.3, AC7.1.1~AC7.1.3
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR9.1~FR9.6, FR10.1, FR12.1, FR12.2, FR13.1, FR13.2, MISSING_ASSETS(FES-001~003)
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: GardenOperations 모드 규칙, GuestApp 축하 액자 순서(Q8), AdminConsole, VenueScreen
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C1~C10, U6 열린 항목(C3 놓친 알림, C9 주소 유효 시간, C10·V1 판 구성)
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`: G12, A6, V1, MISSING_ASSETS
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/rules.md`: BR1.3~BR1.9, BR2.1~BR2.8, 열린 항목(큰 화면 연결 주소)
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md`: BR5.3(15분 서명, 5분 넘게 남음)
- 코드 확인: `shared/contracts/guest-app-slots.ts`(C4 overlay가 값을 받지 않음), `shared/contracts/garden-realtime.ts`(venue 역할, ROLE_CAN_SEND), `units/u1-first-slice/server/presence/garden-socket.ts`(`/ws/garden`), `units/u3-admin-core/server/http/admin-cookie.ts`(Path=/admin), `assets/asset-catalog.json`(FES 미등록, GAR-008 승인)
- `functional-design-questions.md` [Q1]~[Q8]

## Assumptions & Open Questions

- [assumption] [Q4] C는 FR13.2("승인 전 에셋이 필요한 기능은 화면에 나오지 않는다")를 운영의 하객 화면에 적용하는 것으로 읽었다. 미리보기는 두 사람이 시험하는 곳이라 그림 없이 Festival을 켤 수 있다.
- [assumption] 매화 그림(96x96, 3x3 타일)은 나무 칸 위에 그려야 한다. 지금 C4 그림 층은 32px 칸 하나씩 그린다. 칸마다 나눠 그릴지 층을 넓힐지는 코드 생성 계획에서 정한다("Batch 04 에셋").
- [assumption] 시작 확인은 U6 시작 API에만 있다. U3 모드 바꾸기 API로 직접 시작하면 확인을 거치지 않아 운영에서 FR13.2를 비켜 갈 수 있다. 관리자 두 명만 부를 수 있어 받아들였다(rules.md 참고). 막으려면 U3에 확인을 더해야 하고, 두 사람이 정할 일이다.
- [assumption] 액자는 `messageUpdated`를 구독하지 않는다. 메시지 고침, 하객 삭제, 사진 내림은 다음 바퀴 읽기(최대 약 5분)에 반영된다.
- [assumption] 준비 상태의 승인 여부는 서버가 시작할 때 배포에 실린 카탈로그로 정한다. 그림 승인은 다음 배포부터 반영된다.
- [assumption] 큰 화면 해상도를 아직 모른다. 1920x1080이면 정원이 1배로 작게 보인다(목업 V1 assumption). 리허설에서 확인한다.
- 환경 판단은 인프라 설계 [Q1] B로 정했다. Fly 앱 이름(`FLY_APP_NAME`)이 `ourday-preview`면 미리보기, 다른 값이면 운영, 없으면 `NODE_ENV`로 개발을 가린다(BR5.2).
- Unresolved: Festival을 누가 언제 누를지는 결혼식 운영 계획에서 정한다(목업 Open Questions).
- Unresolved: 목업 V1 문서를 [Q1] B에 맞게 고칠지 두 사람이 정한다.
