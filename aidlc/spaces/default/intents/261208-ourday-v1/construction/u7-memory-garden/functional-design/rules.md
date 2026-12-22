# U7 Memory Garden 업무 규칙

U7 하객 Memory Garden 화면, 보관 기한 뒤 작별 화면과 전체 지우기, Memory Garden 그림 규칙이다. Memory Garden으로 바꾸는 규칙(평소에서만, Festival을 끝낸 뒤나 결혼식 다음 날부터, 되돌리기 없음)은 U3 기능 설계 rules.md의 모드 바꾸기 묶음(규칙 2.1, 2.2)이 원본이고, 바꾸는 버튼은 U6 모드 탭에 있다. 지우기 순서와 다시 실행 규칙은 U3 하객 기록 지우기 묶음(규칙 4.1~4.9)이 원본이다. U7은 그 규칙을 부르고 따른다. 아래에서 다른 Unit의 규칙은 "U3 규칙 4.3"처럼 Unit 이름과 번호로 적고, BR로 시작하는 ID는 U7 자기 규칙에만 쓴다. 아래 YAML이 원본이고, 요약 표는 YAML을 옮긴 것이다.

- Unit 정의: `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`(U7), `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-story-map.md`
- 요구사항: `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`, 스토리: `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`
- 컴포넌트: `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`, 계약: `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`
- 데이터: `entities.md`, 이번 단계 답: `functional-design-questions.md` [Q1]~[Q5]

```yaml
rules:
  # ── BR1 Memory Garden으로 바뀔 때 하객 화면 (US7.1) ──
  - id: BR1.1
    statement: 정원 모드가 memory이면 하객 화면은 같은 정원을 그대로 두고 위에 안내 띠만 얹는다
    category: policy
    applies_to: U7 정원 층(MemoryLayer), C4 registerGardenLayer overlay
    trigger: 페이지를 처음 받을 때 mode가 memory이거나, gardenStateChanged로 mode가 memory가 된다
    logic: >
      C4 모드 화면 자리(registerModeScreen)는 쓰지 않는다. U7은 정원 층 하나를 등록하고, 그 overlay가 mode === memory일 때만
      위 안내 띠 "함께 가꾼 정원이 남아 있어요"를 그린다. 정원 그림, U4 꽃 층, 다른 하객 아바타, 실시간 연결은 그대로 둔다.
      쓰기 버튼(꽃 심기, 사진 올리기)은 U4·U5가 memory에서 숨긴다(BR2.2, BR2.3). 청첩장 보기는 U2 위 버튼을 그대로 쓴다
    violation: 해당 없음
    source: [Q1 A, FR10.1, AC7.1.1, 목업 G13, U6 기능 설계 Inferred(정원 층 방식)]

  - id: BR1.2
    statement: 모드가 바뀌어도 저장된 꽃, 메시지, 승인된 사진은 그대로다
    category: constraint
    applies_to: C2 changeMode(to memory), U7 수용 테스트
    trigger: 관리자가 Memory Garden으로 바꾼다
    logic: >
      U3 changeMode는 GardenSettings만 바꾼다. U7은 바꾸기 전과 뒤에 C8 countFlowers.planted, 숨기지 않은 메시지 수(C8 listVisibleFlowers에서
      message가 null이 아닌 것), 승인된 사진 수(U5 하객 사진 모음)를 세어 같음을 테스트로 확인한다
    violation: 수가 다르면 자동 테스트 실패
    source: [AC7.1.3, FR10.1]

  - id: BR1.3
    statement: 바꾸기 알림을 놓친 화면은 다시 연결하거나 화면으로 돌아올 때 따라잡는다
    category: policy
    applies_to: MemoryGardenView
    trigger: 연결이 다시 붙거나 앱 화면이 다시 보인다
    logic: C3 따라잡기 규칙을 그대로 따른다. U1 GardenScreen이 정원 상태를 다시 읽으면 overlay가 새 mode로 다시 그려진다. U7이 따로 주기적으로 묻지 않는다
    violation: 해당 없음
    source: [C3 따라잡기 규칙, FR10.1]

  - id: BR1.4
    statement: 관리자만 Memory Garden으로 바꿀 수 있다
    category: authorization
    applies_to: C2 changeMode, U6 모드 탭
    trigger: 관리자가 아닌 요청이 모드 바꾸기를 부른다
    logic: U3 규칙 2.4와 U6 모드 탭이 이미 막는다. U7은 새 입구를 만들지 않는다. 하객 접근 정보로 모드 바꾸기를 부르면 NOT_ADMIN이고 모드가 그대로인지 U7 수용 테스트에서도 확인한다
    violation: NOT_ADMIN(retryable false)
    source: [AC7.1.2, U3 규칙 2.4]

  # ── BR2 읽기 전용 Memory Garden (US7.2) ──
  - id: BR2.1
    statement: Memory Garden에서 하객은 꽃, 숨기지 않은 메시지, 승인된 사진을 본다
    category: authorization
    applies_to: U4 꽃 층과 꽃 카드, U5 사진 시트(모음)
    trigger: 링크로 들어온 하객이 정원을 본다
    logic: >
      꽃과 메시지는 U4 꽃 층이 C8로 그린다. 숨긴 메시지는 본문 없이 온다. 정원의 꽃을 누르면 꽃 카드가 열린다.
      사진은 U5 하객 사진 모음(최근 승인 200장, 질의에서 자름)으로 본다. 승인 전, 거절, 내린 사진은 나오지 않는다
    violation: 숨긴 메시지 본문이나 승인 전 사진이 하객 응답에 있으면 자동 테스트 실패
    source: [AC7.2.1, FR10.2, C8, Q3 A, project.md Mandated(목록 상한)]

  - id: BR2.2
    statement: Memory Garden 아래쪽에는 전체 보기, 사진 보기, 내 꽃 보기를 둔다
    category: policy
    applies_to: C4 actionDockButton
    trigger: mode가 memory다
    logic: >
      전체 보기: U7이 등록한다. 누르면 카메라가 정원 전체를 한 화면에 담고, 다시 누르면 내 아바타 따라가기로 돌아간다.
      사진 보기: U5 사진 버튼이 memory에서도 보이고 이름이 "사진 보기"가 된다. 누르면 올리기 없이 사진 모음만 있는 시트가 열린다(BR2.3).
      내 꽃 보기: U4 꽃 버튼이 memory에서 그 하객이 심은 꽃이 있을 때만 "내 꽃 보기"로 보인다. 누르면 그 꽃으로 카메라가 가고 꽃 카드가 열린다.
      꽃이 없는 하객에게는 보이지 않는다. 심기와 메시지 쓰기는 열리지 않는다
    violation: 해당 없음
    source: [Q2 A, 목업 G13, interaction-spec ActionDock memory]

  - id: BR2.3
    statement: Memory Garden 화면에는 꽃 심기, 메시지 쓰기·고치기, 사진 올리기가 없고 서버도 거절한다
    category: authorization
    applies_to: U4 꽃 서비스, U5 올리기 서비스, U5 사진 시트, U4 꽃 카드
    trigger: mode가 memory인데 쓰기 요청이 오거나 시트가 열린다
    logic: >
      서버: U4는 꽃 심기, 메시지 쓰기·고치기를, U5는 올리기를 MODE_CLOSED(409)로 거절한다. 이미 있는 동작이다.
      화면: U5 사진 시트는 memory에서 올리기 부분과 "지금은 사진을 받지 않습니다"를 그리지 않는다. U4 꽃 카드는 memory에서 고치기를 보이지 않는다.
      U7은 세 거절을 Memory Garden 수용 테스트로 묶어 확인한다
    violation: MODE_CLOSED(retryable false)
    source: [AC7.2.2, FR10.2, C2 rules]

  - id: BR2.4
    statement: Memory Garden에서도 예식 정보와 청첩장 링크가 보인다
    category: policy
    applies_to: U2 예식 정보 시트, 청첩장 보기 버튼
    trigger: 하객이 예식 정보 시트를 연다
    logic: U2 시트는 mode와 상관없이 C2 WeddingInfo의 날짜, 장소, 청첩장 주소를 보인다. U7은 memory 모드에서 이것이 열리는지 수용 테스트로 확인한다
    violation: 해당 없음
    source: [AC7.2.3, FR2.1]

  - id: BR2.5
    statement: Memory Garden에서도 새 하객은 들어와 둘러볼 수 있다
    category: policy
    applies_to: G1 입장, C3 정원 채널
    trigger: 보관 기한 전에 새 하객이 링크로 온다
    logic: 아치 앞 입장, 닉네임·아바타 고르기, 50명 제한, 서로 움직이는 모습은 평소와 같다. 쓰기만 막힌다(BR2.3)
    violation: 해당 없음
    source: [목업 G13, FR10.2]

  # ── BR3 Memory Garden 그림 ──
  - id: BR3.1
    statement: Memory Garden은 결혼식 날의 매화 만개, 신랑·신부, 길 위 꽃잎을 남긴다
    category: policy
    applies_to: MemoryLayer, GAR-009, GAR-010, CHR-008, CHR-009
    trigger: mode가 memory다
    logic: >
      GAR-009의 만개 칸을 커플 매화 자리(GARDEN_MAP.plumTrunk)에 바로 그린다. 피어나는 장면은 틀지 않는다.
      GAR-010 길 위 꽃잎(plum-petals-path.png)을 길 칸마다 그린다. 떨어지는 꽃잎은 그리지 않는다.
      그림마다 approved이고 usage에 memory가 있을 때만 그린다. 아니면 평소 나무(GAR-008)와 맨 길 그대로 두고, 신랑·신부는 세우지 않는다.
      신부(CHR-008)는 매화 줄기 왼쪽 아래 칸(x-1, y+1), 신랑(CHR-009)은 오른쪽 아래 칸(x+1, y+1)에 앞을 보고 가만히 서 있다. U6 Festival과 같은 칸이다. 그 칸에 하객 꽃이 있으면 신랑·신부가 꽃 앞에 그려진다. U6 Festival 층은 memory에서 아무것도 그리지 않으므로 겹치지 않는다
    violation: 해당 없음(승인 안 된 그림은 건너뛴다)
    source: [Q5 D(B), 목업 G13 "결혼식 날 모습 그대로", FR13.2, 신랑·신부는 2026-12-22 두 사람 결정(Q5 답을 바꿈)]

  - id: BR3.2
    statement: Memory Garden 전용 그림은 /impeccable 초안을 draft로 올리고, 두 사람이 승인하기 전에는 글자만 보인다
    category: policy
    applies_to: MEM-001 안내 띠 장식, MEM-002 작별 그림
    trigger: 그림이 카탈로그에 approved로 올라온다
    logic: >
      MEM-001은 화면 위쪽 전체 폭 안내 띠의 장식(띠 전체에 깔리고 글자 위아래로 가지가 한 줄씩 지난다. 띠의 위아래 안쪽 여백은 21px이다. 2026-12-22 코드 생성에서 양옆 장식 대신 전체 폭 띠로 맞춤), MEM-002는 작별 화면 위 그림이다. 초안은 /impeccable로 만들고 카탈로그에 status draft로 올린다.
      승인 전에는 안내 띠가 Paper 판과 글자로만, 작별 화면은 글자와 예식 정보로만 보인다. 승인 뒤 다음 배포부터 그림이 붙는다
    violation: 해당 없음
    source: [Q5 D(C), project.md Asset Management Rules, 작업 요청("더 필요한 asset은 /impeccable 사용")]

  - id: BR3.3
    statement: Memory Garden과 작별 화면은 approved이면서 usage에 memory가 있는 그림만 쓴다
    category: constraint
    applies_to: MemoryLayer, FarewellPage, 카탈로그
    trigger: 화면이 그림을 고른다, PR 에셋 검사가 돈다
    logic: >
      Memory Garden에서 다시 쓰는 기존 그림(GAR-001~010, CHR-001~009, INT-001·002, UI-001)의 usage에 memory를 더한다. 이 카탈로그 변경은 두 사람이 승인한다.
      U7 코드가 가리키는 그림은 PR마다 도는 에셋 검사(team.md Code Style)로 approved인지 확인한다
    violation: 검사 실패, PR 병합 안 함
    source: [Q5 A, FR13.1, project.md Forbidden]

  # ── BR4 보관 기한 뒤 (US7.3) ──
  - id: BR4.1
    statement: 보관 기한은 2028-02-27T15:00:00Z(한국 2028-02-28 0시)에 끝나고, 그 전에는 아무것도 지우지 않는다
    category: validation
    applies_to: RetentionWindow, 전체 지우기 API, 작별 화면
    trigger: 지우기 요청이나 /garden 요청이 온다
    logic: >
      closesAt = C2 WeddingInfo.retentionUntil의 한국 시간 다음 날 0시. 서버 시각이 closesAt보다 앞이면 전체 지우기를 RETENTION_NOT_REACHED로 거절하고
      C7을 부르지 않는다. 같거나 뒤면 지날 것으로 본다. 브라우저가 보낸 시각은 쓰지 않는다
    violation: RETENTION_NOT_REACHED(retryable false)
    source: [AC7.3.3, FR10.3, U1 entities.md 접근 정보 만료]

  - id: BR4.2
    statement: 전체 지우기는 관리자가 관리 화면에서 직접 실행한다
    category: authorization
    applies_to: U7 관리 API POST /admin/api/retention/delete-all, C6 requireAdmin, C7 runGuestDeletion
    trigger: 관리자가 "기록 보관" 탭에서 모두 지우기를 확인한다
    logic: >
      C6 requireAdmin을 먼저 부른다. 통과하기 전에는 저장소와 다른 Unit 함수를 부르지 않는다. BR4.1을 확인한 뒤
      C7 runGuestDeletion({ adminId, scope: all, guestId: null, requestedOn: RetentionWindow.requestedOn })을 부른다.
      자동 실행은 두지 않는다. C7과 U3은 고치지 않는다.
      (인프라 설계 Q2 A, 2026-12-22 코드 생성에서 맞춤) 요청은 C7을 기다리지 않는다. 서버 안 작업 하나가 C7을 부르고 요청은 바로
      202와 running 상태로 답한다. 작업이 도는 동안 또 누르면 새로 시작하지 않고 같은 running 상태를 준다. running 표시는 서버 메모리에만 있다.
      마지막 scope all 기록이 이미 끝났으면(completedAt 있음) 다시 누르거나 늦게 온 요청이 단계를 또 돌리지 않는다(기한 뒤에는 새 기록이 생기지 않는다)
    violation: NOT_ADMIN, SESSION_EXPIRED, RETENTION_NOT_REACHED
    source: [Q4 B, FR10.3, C6, C7, U3 규칙 4.8]

  - id: BR4.3
    statement: 모두 지우기는 무엇이 지워지는지 수를 보이고 길게 눌러 확인한다
    category: policy
    applies_to: 기록 보관 탭(RetentionTab)
    trigger: 관리자가 모두 지우기를 누른다
    logic: >
      확인 창에 "하객 n명, 꽃 n송이, 사진 n장을 모두 지워요. 되돌릴 수 없어요"를 보인다. 수는 BulkDeletionStatus.counts다.
      버튼은 U6 모드 탭과 같은 길게 누르기(2초)로만 실행된다. 수를 읽지 못하면 "수를 확인하지 못했어요"를 보이고 그래도 실행할 수 있다
    violation: 해당 없음
    source: [corner-checklist 되돌릴 수 없는 동작, 목업 A6 길게 누르기 패턴]

  - id: BR4.4
    statement: 지우기가 실패하면 멈춘 단계를 보이고 다시 누르면 남은 단계부터 이어 간다
    category: policy
    applies_to: 전체 지우기 API, RetentionTab
    trigger: C7이 STEP_FAILED를 돌려주거나 관리자가 다시 실행한다
    logic: >
      U3 규칙 4.3·4.4를 따른다. 같은 scope all의 끝나지 않은 기록이 있으면 그 deletionId로 이어 간다.
      탭은 failedStep과 "다시 실행"을 보인다. 두 관리자가 동시에 눌러도 U3 규칙 4.7의 줄 세우기로 단계는 한 번씩 돈다.
      끝났는데 stepsSkipped가 비어 있지 않으면 done이어도 "지우지 못한 기록이 있어요: <단계>"를 보인다(사진 저장소가 꺼져 사진 단계가 빠진 경우).
      (2026-12-22 코드 생성에서 맞춤) 진행은 C7 상태 읽기(GuestDeletionStatusReader.latestAllDeletion)로 읽는다. 끝나지 않은 기록이 있는데
      서버 안 작업이 돌고 있지 않으면 failed다. failedStep이 있으면 "<단계> 단계에서 멈췄어요", 없으면(서버가 도중에 내려간 경우) "지우다가 멈췄어요"다.
      "사진 단계가 빠진 경우"는 U5가 조립되지 않아 사진 단계가 등록되지 않은 때다(stepsSkipped에 photos.photos). U5는 있는데 사진 저장소 설정이
      없으면 사진 단계가 등록돼 있고 STORAGE_UNAVAILABLE로 실패하므로 failed(사진 단계에서 멈춤)로 보인다
    violation: STEP_FAILED(retryable true)
    source: [U3 규칙 4.2~4.4, U3 규칙 4.7, C7]

  - id: BR4.5
    statement: 보관 기한이 지나면 /garden은 누구에게나 작별 화면을 준다
    category: authorization
    applies_to: GET /garden(E1), FarewellPage
    trigger: closesAt 이후 /garden 요청이 온다
    logic: >
      지우기가 끝났는지와 정원 모드와 상관없이 날짜로 정한다. U7 서버 조각이 U1 정원 페이지보다 먼저 받아 작별 HTML을 돌려준다.
      작별 화면은 문구, 결혼식 날짜, 장소, 청첩장 링크만 싣는다. 정원 그림, 하객 이름, 꽃, 메시지, 사진, 접속 수는 싣지 않는다.
      응답은 Cache-Control no-store로 보내 예전 정원 페이지가 캐시에서 다시 보이지 않게 한다
    violation: 해당 없음
    source: [AC7.3.1, 목업 G13, FR10.3]

  - id: BR4.6
    statement: 보관 기한이 지나면 새 등록, 복구 코드 입장, 정원 연결, 하객 쓰기·읽기 요청을 받지 않는다
    category: authorization
    applies_to: 하객 쪽 서버 요청 전체(등록, 복구, 정원 채널 연결, 꽃·메시지·사진 읽기와 쓰기)
    trigger: closesAt 이후 하객 쪽 요청이 온다
    logic: >
      U7 서버 조각이 하객 쪽 주소 앞에서 410 RETENTION_ENDED로 거절한다. 관리 주소(/admin 아래)와 /healthz는 막지 않는다.
      이미 열려 있던 하객 화면은 MemoryGardenView.closesAt(서버 시각 기준)이 되면 페이지를 다시 읽어 작별 화면으로 간다.
      U1 접근 정보도 같은 시각에 만료되므로(CREDENTIAL_EXPIRED) 두 겹으로 막힌다
    violation: RETENTION_ENDED(410, retryable false)
    source: [AC7.3.1, FR10.3, U1 entities.md, Inferred(지운 뒤 새 기록이 생기지 않게)]

  - id: BR4.7
    statement: 전체 지우기가 끝나면 하객 기록과 사진 파일이 저장소에 하나도 남지 않는다
    category: constraint
    applies_to: C7 deleteAll 네 단계, U7 수용 테스트
    trigger: 전체 지우기가 done이 된다
    logic: >
      U1 접근 막기(모든 접근 정보 취소, 하객 연결 끊기), U4 꽃·메시지 전부, U5 사진 기록과 photos/ 아래 파일 전부(기록 없는 파일 포함),
      U1 신원 전부(Guest, GuestCredential, RecoveryLockout, RegistrationThrottle)가 지워진다. U7 수용 테스트가 각 표가 0행이고 사진 저장소 photos/가 비었음을 확인한다.
      DeletionRecord는 개인 정보가 없으므로 남긴다(U3 규칙 4.6)
    violation: 남은 행이나 파일이 있으면 자동 테스트 실패
    source: [AC7.3.2, FR10.3, U1 규칙 6.2·6.4, U4 규칙 6.2, U5 규칙 6.2, U2 기능 설계 열린 질문(RecoveryLockout)]

  - id: BR4.8
    statement: 기록 보관 탭은 7일 기한을 보이고, 넘기면 눈에 띄게 알린다
    category: policy
    applies_to: RetentionTab, BulkDeletionStatus
    trigger: 관리자가 관리 화면을 연다
    logic: >
      before: "2028-02-28부터 지울 수 있어요" 안내만 보이고 버튼은 막는다. open: "2028-03-06까지 지워야 해요"와 남은 날을 보인다.
      overdue: 같은 안내를 경고 모양(아이콘과 글자, 색만으로 알리지 않음)으로 바꾼다. 7일이 지나도 지우기는 된다(U3 규칙 4.5의 overSevenDays).
      done: 지운 날(completedAt)을 보인다. 자동 실행이 없으므로 두 사람이 기억해야 한다는 점은 공개 전 점검표에도 적는다(BR5.3)
    violation: 해당 없음
    source: [Q4 B, NFR7, AC8.2.4와 같은 7일 표시 방식]

  - id: BR4.9
    statement: 모드와 상관없이 지운다
    category: policy
    applies_to: 전체 지우기 API
    trigger: 정원이 아직 평소 모드나 Festival인데 보관 기한이 지났다
    logic: U3 규칙 4.9와 같다. memory로 바꾸지 않았어도 지우기와 작별 화면은 날짜만 본다
    violation: 해당 없음
    source: [U3 규칙 4.9, FR10.3]

  # ── BR5 권한과 운영 ──
  - id: BR5.1
    statement: U7 관리 API는 관리자 확인을 먼저 하고, 하객 접근 정보로는 통과하지 않는다
    category: authorization
    applies_to: GET /admin/api/retention, POST /admin/api/retention/delete-all
    trigger: U7 관리 API 요청이 들어온다
    logic: U3 규칙 1.5·1.9와 같다. 통과하기 전에는 저장소와 다른 Unit 함수를 부르지 않는다
    violation: NOT_ADMIN, SESSION_EXPIRED
    source: [C6, U3 규칙 1.9, FR11.2]

  - id: BR5.2
    statement: 기록 보관 탭과 응답에는 하객 이름이나 내용을 싣지 않는다
    category: constraint
    applies_to: BulkDeletionStatus, 로그
    trigger: 상태를 만들거나 로그를 남긴다
    logic: 수, 단계 ID, 날짜, deletionId만 싣는다. 로그도 같다
    violation: 해당 없음
    source: [U3 규칙 4.6, NFR6]

  - id: BR5.3
    statement: 공개 전 점검표에 Memory Garden 확인과 보관 기한 지우기 일정을 적는다
    category: policy
    applies_to: accessibility-checklist.md 공개 전 점검표
    trigger: R4 공개 전, 그리고 2028-02-28
    logic: >
      R4 공개 전: 4개 브라우저(iPhone Safari·카카오톡, Android Chrome·카카오톡)에서 memory 화면, 사진 보기, 내 꽃 보기, 쓰기 버튼 없음을 손으로 본다.
      2028-02-28~03-06: 관리 화면에서 모두 지우기를 실행하고 done과 stepsSkipped 없음을 확인한다. 두 사람이 날짜를 캘린더에 넣는다
    violation: 해당 없음
    source: [team.md Testing Posture(Q6 기기 목록), Q4 B, U6 Q8 C(같은 점검표)]
```

## 요약

| ID | 분류 | 내용 | 근거 |
|---|---|---|---|
| BR1.1 | 정책 | memory면 정원 위에 안내 띠만 | Q1 A, AC7.1.1 |
| BR1.2 | 제약 | 바꿔도 꽃·메시지·사진 수 그대로 | AC7.1.3 |
| BR1.3 | 정책 | 놓친 알림은 다시 연결 때 따라잡기 | C3 |
| BR1.4 | 권한 | 바꾸기는 관리자만 | AC7.1.2 |
| BR2.1 | 권한 | 숨기지 않은 메시지, 승인된 사진만 | AC7.2.1, Q3 A |
| BR2.2 | 정책 | 전체 보기, 사진 보기, 내 꽃 보기 | Q2 A |
| BR2.3 | 권한 | 쓰기 버튼 없음, 서버도 거절 | AC7.2.2 |
| BR2.4 | 정책 | 예식 정보와 청첩장 링크 | AC7.2.3 |
| BR2.5 | 정책 | 새 하객도 들어와 둘러봄 | 목업 G13 |
| BR3.1 | 정책 | 매화 만개, 신랑·신부, 길 꽃잎을 남김 | Q5 D, 2026-12-22 결정 |
| BR3.2 | 정책 | MEM 초안은 draft, 승인 전 글자만 | Q5 D |
| BR3.3 | 제약 | approved이고 usage memory인 그림만 | FR13.1 |
| BR4.1 | 검증 | 기한 끝은 2028-02-27T15:00Z, 전에는 안 지움 | AC7.3.3 |
| BR4.2 | 권한 | 관리자가 직접 실행, 자동 없음 | Q4 B |
| BR4.3 | 정책 | 수를 보이고 길게 눌러 확인 | 되돌릴 수 없는 동작 |
| BR4.4 | 정책 | 실패하면 남은 단계부터 | U3 규칙 4.3 |
| BR4.5 | 권한 | 기한 뒤 /garden은 작별 화면 | AC7.3.1 |
| BR4.6 | 권한 | 기한 뒤 하객 요청 거절 | AC7.3.1 |
| BR4.7 | 제약 | 지운 뒤 행과 파일 0 | AC7.3.2 |
| BR4.8 | 정책 | 7일 기한 표시 | NFR7, Q4 B |
| BR4.9 | 정책 | 모드와 상관없이 지움 | U3 규칙 4.9 |
| BR5.1 | 권한 | 관리 API는 관리자 먼저 | C6 |
| BR5.2 | 제약 | 상태와 로그에 개인 정보 없음 | NFR6 |
| BR5.3 | 정책 | 점검표에 Memory 확인과 지우기 일정 | Q4 B |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`: U7 범위와 메모
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: AC7.1.1~AC7.3.3
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR10.1~FR10.3, FR13, NFR6, NFR7
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: DataRetention, GuestApp
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C2~C9, E1
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`: G13, A6
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/rules.md`: 하객 삭제 단계 규칙 6.2, 6.4
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/rules.md`: 관리자 확인 규칙 1.9, 모드 바꾸기 규칙 2.1~2.5, 하객 기록 지우기 규칙 4.1~4.9
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u4-flowers-messages/functional-design/rules.md`: 하객 삭제 단계 규칙 6.2
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md`: 하객 삭제 단계 규칙 6.2
- `.claude/knowledge/aidlc-product-agent/corner-checklist.md`: 되돌릴 수 없는 동작, 작업 재실행, 기한 시각
- `functional-design-questions.md` [Q1]~[Q5]

## Assumptions & Open Questions

- [assumption] 보관 기한 뒤 하객 요청을 막는 일(BR4.6)은 U7 서버 조각이 `apps/web` 조립에서 하객 주소 앞에 끼어 처리한다. U1 폴더는 고치지 않는다. `apps/web`을 고치므로 다른 한 사람이 확인한다.
- [assumption] 열린 하객 화면이 closesAt에 다시 읽는 것은 페이지를 받을 때의 서버 시각 차이로 계산한다. 휴대폰이 잠들어 있었으면 깨어날 때 다시 읽는다(C3 화면 복귀 따라잡기).
- [assumption] 확인 창의 길게 누르기(2초)는 U6 모드 탭과 같은 방식이다. U7은 U6 코드를 가져다 쓰지 않고 같은 동작을 자기 폴더에 만든다.
- Unresolved: 운영 서버를 2028-03-06까지 켜 두는 비용과 방법(월 약 9,000원 유지)은 인프라 설계에서 확인한다.
