# U6 Festival 업무 규칙

U6 축하 액자, 하객 Festival 화면, 예식장 큰 화면, 모드 탭, Festival 준비 상태, 결혼식 전 점검의 규칙이다. 모드를 바꾸는 규칙(어느 모드에서 어디로 갈 수 있는지, 1분 되돌리기, 누가 바꿨는지 남기기)은 U3 기능 설계 rules.md의 모드 바꾸기 묶음이 원본이다. U6은 그 규칙을 화면과 시작 확인에서 따른다. 아래 YAML이 원본이고, 요약 표는 YAML을 옮긴 것이다.

- Unit 정의: `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`(U6), `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-story-map.md`
- 요구사항: `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`, 스토리: `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`
- 컴포넌트: `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`, 계약: `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`
- 데이터: `entities.md`, 이번 단계 답: `functional-design-questions.md` [Q1]~[Q8]

```yaml
rules:
  # ── BR1 축하 액자 (하객 화면과 큰 화면 공통) ──
  - id: BR1.1
    statement: 축하 액자에는 숨기지 않은 메시지와 승인된 사진만 넣는다
    category: authorization
    applies_to: 하객 액자 읽기, 큰 화면 액자 읽기, FramePool
    trigger: 서버가 액자 목록을 만든다
    logic: >
      메시지는 C8 listVisibleFlowers에서 message가 null이 아닌 꽃만 쓴다. 숨긴 메시지와 메시지 없는 꽃은 들어가지 않는다.
      사진은 C9 listApprovedPhotos가 준 것만 쓴다. 대기, 거절, 내린 사진은 C9가 주지 않는다.
      U6은 U4·U5 저장소를 직접 읽지 않는다
    violation: 해당 없음(걸러서 내준다). 숨긴 메시지나 승인 전 사진이 답에 있으면 자동 테스트 실패
    source: [FR9.2, FR9.5, AC6.2.2, C8, C9]

  - id: BR1.2
    statement: 액자 내용은 Festival 중에만 내준다
    category: authorization
    applies_to: 하객 액자 읽기, 큰 화면 액자 읽기
    trigger: 액자 목록 요청이 들어온다
    logic: >
      C2 getGardenState의 mode가 festival일 때만 messages와 photos를 채운다.
      normal이나 memory면 mode와 빈 목록을 돌려준다. 화면은 빈 목록이면 액자를 그리지 않는다
    violation: 해당 없음(빈 목록)
    source: [FR9.2, FR9.5, Inferred 최소 노출]

  - id: BR1.3
    statement: 한 바퀴는 최대 36개이고, 메시지와 사진을 번갈아 보이며, 사진이 떨어지면 사진을 처음부터 다시 돌린다
    category: policy
    applies_to: FrameRound, FrameCycle
    trigger: 화면이 새 바퀴를 만든다
    logic: >
      FramePool에서 이번 순환에 아직 안 보인 메시지(M)와 안 보인 사진(P)을 각각 섞는다.
      M과 P가 모두 있으면 메시지, 사진 순으로 번갈아 넣는다. P가 떨어져도 M이 남았으면 사진 전체를 다시 섞어 처음부터 이어 넣는다(사진은 한 바퀴에 여러 번 나올 수 있다).
      다시 돌리는 사진은 사진이 두 장 이상이면 바로 앞에 넣은 사진과 같은 것을 연달아 넣지 않는다.
      M이 떨어지면 남은 안 보인 사진만 이어 넣는다. 36개가 차거나 넣을 것이 없으면 바퀴를 닫는다.
      넣은 것은 FrameCycle에 보인 것으로 적는다. 안 보인 메시지와 사진이 모두 없으면 FrameCycle을 비우고 새 순환을 시작한다.
      바퀴 도중 새로 들어온 메시지·사진은 다음 바퀴를 만들 때 안 보인 것으로 들어간다
    violation: 해당 없음
    source: [FR9.2, ADR-007, components.md Q8, Q2 C, Q3 B]

  - id: BR1.4
    statement: 바퀴를 시작할 때마다 액자 목록을 다시 읽되, 30초보다 자주 읽지 않는다
    category: constraint
    applies_to: FrameRound, 하객 액자 읽기, 큰 화면 액자 읽기
    trigger: 바퀴가 끝난다, 멈춤을 푼다
    logic: >
      바퀴가 끝나면 목록을 다시 읽고 새 바퀴를 만든다. 지난 읽기에서 30초가 안 지났으면 기다리지 않고 지난 목록으로 바퀴를 만든다(다음 바퀴 끝에 읽는다).
      한 바퀴는 36개 x 8초 = 288초를 넘지 않아, 바퀴 시작 때 막 읽은 사진 주소(5분 넘게 남음)는 대개 바퀴 끝까지 열린다.
      다만 지난 목록을 다시 쓰거나 멈춤이 끼면 이 계산이 맞지 않으므로, 사진 차례가 올 때마다 그 사진의 urlExpiresAt을 본다.
      남은 시간이 띄울 시간(8초)보다 짧으면 그 차례를 건너뛴다. 바퀴를 만들 때도 urlExpiresAt이 바퀴 끝 예상 시각보다 이른 사진은 넣지 않는다.
      하객이 멈춘 뒤 바퀴 시작에서 4분이 지나 멈춤을 풀면 남은 차례를 버리고 목록을 다시 읽어 새 바퀴를 만든다.
      다시 읽기가 실패하면 지난 목록으로 다음 바퀴를 만들고(위 만료 규칙 적용), 다음 바퀴 끝에 다시 시도한다
    violation: 해당 없음
    source: [Q3 B, U5 BR5.3, C3 "U6 액자와 큰 화면은 바퀴마다 C9를 다시 읽는다"]

  - id: BR1.5
    statement: 액자는 8초마다 다음으로 넘어가고, 하객은 멈추거나 밀어서 넘길 수 있다
    category: policy
    applies_to: 하객 액자, 큰 화면 액자
    trigger: 8초가 지난다, 하객이 멈춤·밀기를 한다
    logic: >
      하객 화면에는 "멈춤"(누르면 "다시 보기")과 "3 / 24" 같은 차례 표시를 두고, 판을 밀면 같은 바퀴 안에서 앞뒤로 넘어간다. 바퀴 처음과 끝을 넘어가지는 않는다.
      큰 화면에는 조작이 없다. 동작 줄이기 설정이면 넘김 움직임 없이 바로 바뀐다(BR2.6)
    violation: 해당 없음
    source: [목업 G12, 목업 V1, AC6.2.3]

  - id: BR1.6
    statement: 숨긴 메시지는 알림을 받으면 남은 차례에서 바로 빠진다
    category: authorization
    applies_to: FrameRound
    trigger: 실시간 messageHidden을 받는다
    logic: >
      하객 앱은 FestivalRealtime 구독(C4)으로, 큰 화면은 큰 화면 방식 정원의 같은 실시간 구독 자리로 messageHidden을 받는다.
      그 messageId를 남은 차례에서 뺀다. 지금 그 메시지를 보이는 중이면 바로 다음 차례로 넘긴다.
      다시 보이기(messageShown)는 다음 바퀴의 목록 읽기에서 들어온다. 화면이 알림을 놓쳐도 다음 바퀴 읽기에서 빠진다(BR1.1)
    violation: 해당 없음
    source: [AC6.3.3, FR9.5, C3 messageHidden]

  - id: BR1.7
    statement: 사진을 읽지 못하면 메시지만으로 액자를 돌린다
    category: constraint
    applies_to: 액자 목록 읽기, FrameRound
    trigger: C9가 STORAGE_UNAVAILABLE이나 INTERNAL을 답한다, 사진 한 장을 불러오지 못한다
    logic: >
      서버는 photos를 비우고 photosUnavailable true로 답하고 오류를 로그에 남긴다. 메시지 읽기가 실패하면 답 전체가 실패다(INTERNAL, retryable).
      화면에서 사진 한 장을 불러오지 못하면 그 차례를 건너뛰고 다음으로 넘어간다. 하객에게 오류를 보이지 않는다
    violation: 해당 없음
    source: [C9 STORAGE_UNAVAILABLE, construction.md Error Handling]

  - id: BR1.8
    statement: 액자에 넣을 것이 없으면 액자 판을 그리지 않는다
    category: policy
    applies_to: 하객 액자, 큰 화면 액자
    trigger: 바퀴를 만들려는데 넣을 것이 없다
    logic: 빈 액자 판은 없다. 하객 화면은 환영 알림만, 큰 화면은 정원만 보인다. 다음 바퀴 시각(30초 뒤)에 다시 읽는다
    violation: 해당 없음
    source: [AC6.2.4, 목업 G12]

  - id: BR1.9
    statement: 메시지와 닉네임은 글자로만 그린다
    category: validation
    applies_to: 하객 액자, 큰 화면 액자
    trigger: 액자에 메시지나 사진 이름을 띄운다
    logic: 메시지 본문과 "- 닉네임"을 HTML로 해석하지 않고 글자로 넣는다. 사진은 C9 주소만 그림으로 연다
    violation: 해당 없음
    source: [FR6.4, U4 BR3.5]

  - id: BR1.10
    statement: 화면마다 따로 섞는다
    category: policy
    applies_to: FrameCycle, FrameRound
    trigger: 화면이 바퀴를 만든다
    logic: 하객 휴대폰과 큰 화면, 하객 휴대폰끼리 순서를 맞추지 않는다. 서버는 순서를 정하지 않고 목록만 준다
    violation: 해당 없음
    source: [ADR-007]

  # ── BR2 하객 Festival 화면 ──
  - id: BR2.1
    statement: 관리자가 Festival을 켜거나 끄면 정원에 있던 하객 화면이 새로 고침 없이 10초 안에 바뀐다
    category: policy
    applies_to: 하객 Festival 화면
    trigger: 실시간 gardenStateChanged를 받는다, 다시 연결되거나 화면으로 돌아와 정원 상태를 다시 읽는다
    logic: >
      U6은 정원 위에 얹는 층으로 Festival 화면을 그린다. 정원 상태의 mode가 festival이면 보이고 아니면 사라진다.
      정원은 그대로 보이고 행동 모음(꽃 심기, 사진)도 그대로 남는다
    violation: 해당 없음
    source: [FR9.4, AC6.1.2, 목업 G12, C3]

  - id: BR2.2
    statement: 환영 알림은 Festival이 시작될 때 화면마다 한 번 보인다
    category: policy
    applies_to: 하객 Festival 화면
    trigger: Festival 화면이 처음 보인다
    logic: >
      "지금 두 사람의 매화가 피었어요" Paper 알림을 띄우고 5초 뒤 접는다(누르면 바로 접힌다). 같은 modeChangedAt의 Festival에서는 이 화면(브라우저 탭)에서 다시 띄우지 않는다.
      매화 피는 장면(약 2초)은 시작을 지켜본 화면에서만, 그림이 승인됐을 때만 보인다. 나중에 들어온 하객은 처음부터 만개한 정원을 본다
    violation: 해당 없음
    source: [목업 G12, festival.md]

  - id: BR2.3
    statement: Festival이 끝나면 평소 정원으로 돌아가고 꽃과 메시지는 그대로다
    category: constraint
    applies_to: 하객 Festival 화면
    trigger: mode가 festival에서 normal이 된다
    logic: Festival 층과 액자를 지우고 만개 그림을 평소 모습으로 돌린다. U6은 꽃·메시지·사진 데이터를 건드리지 않는다
    violation: 해당 없음
    source: [AC6.1.3, U3 rules.md 모드 바꿔도 데이터 그대로]

  - id: BR2.4
    statement: Memory Garden에서는 U6 하객 화면이 아무것도 그리지 않는다
    category: policy
    applies_to: 하객 Festival 화면
    trigger: mode가 memory다
    logic: 하객 Memory Garden 화면은 U7 몫이다. U6 층은 숨는다
    violation: 해당 없음
    source: [unit-of-work.md U7, US7.2]

  - id: BR2.5
    statement: Festival 그림은 승인된 것만 그리고, 없으면 Paper 판과 글자로 그린다
    category: constraint
    applies_to: 하객 Festival 화면, 큰 화면
    trigger: Festival 화면을 그린다
    logic: >
      매화 피는 단계(봉오리·반개·만개), 흩날리는 꽃잎과 길 위 쌓인 꽃잎, 환영 장식(FES-001), 메시지 배경(FES-002), 사진 액자(FES-003), 신랑·신부 아바타는 카탈로그에서 approved일 때만 그린다(Batch 04, functional-spec.md "Batch 04 에셋").
      피는 장면은 세 단계 그림을 이어 붙여 보이고, 한 단계라도 승인되지 않았으면 피는 장면 없이 승인된 만개만(만개도 없으면 평소 모습) 보인다.
      승인 전에는 매화는 평소 모습(GAR-008), 액자와 알림은 Paper 판과 Ink 글자로 그린다. 임시 그림은 그리지 않는다
    violation: 해당 없음
    source: [FR13.1, FR13.2, Q4 C, 목업 MISSING_ASSETS]

  - id: BR2.6
    statement: 동작 줄이기 설정이면 움직임을 뺀다
    category: policy
    applies_to: 하객 Festival 화면, 큰 화면
    trigger: 기기의 동작 줄이기 설정이 켜져 있다
    logic: 꽃잎 흩날림, 매화 피는 장면, 액자 넘김 움직임을 그리지 않는다. 매화는 바로 만개 상태, 액자는 바로 바뀐다
    violation: 해당 없음
    source: [AC6.2.3, NFR4]

  # ── BR3 예식장 큰 화면 ──
  - id: BR3.1
    statement: 큰 화면 페이지는 관리자 로그인한 기기에서만 열린다
    category: authorization
    applies_to: 큰 화면 페이지(/admin/venue), 큰 화면 액자 읽기, 살아 있음 알림
    trigger: 누군가 큰 화면 주소를 연다
    logic: >
      페이지 요청에서 C6 requireAdmin을 먼저 한다. NOT_ADMIN이나 SESSION_EXPIRED면 페이지를 주지 않고 관리자 로그인 화면(A1)으로 보낸다.
      큰 화면의 API도 /admin/api 아래에 두고 requireAdmin을 먼저 한다(U3 BR1.9)
    violation: NOT_ADMIN, SESSION_EXPIRED → 로그인 화면으로
    source: [FR9.3, AC6.3.2, C6, U3 BR1.3, Q6 A]

  - id: BR3.2
    statement: 큰 화면의 실시간 연결은 /admin/ws/garden으로 열고 관리자 확인만 통과한다
    category: authorization
    applies_to: 정원 채널 venue 연결
    trigger: 큰 화면이 실시간 연결을 연다
    logic: >
      U6은 C3 registerChannelAuthorizer로 role venue 확인을 등록한다. 확인 내용은 C6 requireAdmin이다.
      /admin/ws/garden으로 들어온 연결은 venue 확인만, /ws/garden으로 들어온 연결은 guest 확인만 거친다(U1 변경).
      venue 연결은 모든 서버 메시지를 받고 아무것도 보내지 못한다. 정원 인원과 접속 현황(C10)에 세지 않는다
    violation: NOT_AUTHORIZED로 연결을 닫는다
    source: [C3 garden-channel-access, ROLE_CAN_SEND, Q6 A, U1 presence-hub]

  - id: BR3.3
    statement: 큰 화면은 정원 전체와 축하 액자 하나만 보인다
    category: policy
    applies_to: 큰 화면
    trigger: 큰 화면이 그려진다
    logic: >
      가로 16:9 전체 화면, 소리 없음. 36x18 정원 전체를 들어가는 가장 큰 정수 배율로 Ivory 액자 안에 고정 카메라로 그린다.
      하객 아바타 움직임과 꽃은 하객 앱과 같은 조각으로 그린다([Q5] A). 축하 액자 판(Paper, 2px forest-deep 테두리, 글자 34px 이상)을 하나 얹는다.
      날짜·장소, 꽃·접속 수, 입장 QR 판은 두지 않는다([Q1] B)
    violation: 해당 없음
    source: [FR9.3, AC6.3.1, Q1 B, Q5 A, 목업 V1]

  - id: BR3.4
    statement: 큰 화면은 Festival 전, 중, 뒤에 다른 글을 보인다
    category: policy
    applies_to: 큰 화면
    trigger: 정원 상태가 바뀐다
    logic: >
      mode normal이고 festivalEndedAt이 비었으면 액자 자리에 "곧 두 사람의 매화가 핍니다".
      mode festival이면 축하 액자(BR1.3~BR1.8).
      mode normal이고 festivalEndedAt이 있거나 mode memory면 "와 주셔서 고맙습니다" 정지 화면.
      고르는 기준은 언제나 그때의 mode와 festivalEndedAt이다. 그래서 끝낸 뒤 다시 시작했다가 1분 안에 취소하면 festivalEndedAt이 남아 있어 "와 주셔서 고맙습니다"로 돌아간다.
      실시간 gardenStateChanged에는 festivalEndedAt이 없으므로, 큰 화면은 그 알림으로 mode가 normal이 되면 곧바로 큰 화면 액자 읽기를 한 번 해서 festivalEndedAt을 얻은 뒤 글을 고른다. 읽기가 실패하면 마지막 화면을 유지하고 다음 시도(BR3.5)에서 맞춘다
    violation: 해당 없음
    source: [목업 V1, U3 BR2.1, U3 BR2.3, C3 gardenStateChanged]

  - id: BR3.5
    statement: 큰 화면은 액자 한 바퀴가 끝날 때마다 정원 상태도 다시 읽어 맞춘다
    category: constraint
    applies_to: 큰 화면
    trigger: 바퀴가 끝난다, 액자를 그리지 않는 동안 30초가 지난다, 다시 연결된다, 화면이 다시 보인다
    logic: >
      큰 화면은 큰 화면 방식 정원의 실시간 구독 자리로 gardenStateChanged와 messageHidden을 받는다(BR1.6, BR3.4).
      그와 별개로 큰 화면 액자 읽기 답에 실린 mode와 festivalEndedAt으로 화면을 맞춘다. 실시간 알림 하나를 놓쳐도 다음 바퀴 끝(최대 약 5분) 안에 맞춰진다.
      하객 화면은 C3 따라잡기 규칙(다시 연결, 화면 복귀)만 쓰고 주기적으로 묻지 않는다
    violation: 해당 없음
    source: [Q7 A, FR9.6, C3 따라잡기]

  - id: BR3.6
    statement: 큰 화면은 연결이 끊겨도 마지막 화면을 유지하고 오류를 보이지 않는다
    category: constraint
    applies_to: 큰 화면
    trigger: 실시간 연결이나 액자 읽기가 실패한다
    logic: >
      마지막 화면을 그대로 두고 지난 목록으로 액자를 계속 돌린다(BR1.4). 연결은 스스로 다시 시도한다.
      로그인이 끝나(SESSION_EXPIRED, NOT_ADMIN) 다시 연결이 거절돼도 화면은 유지한다. 모드 탭에는 "큰 화면 끊김"이 보인다(BR3.7)
    violation: 해당 없음
    source: [목업 V1, 목업 A6]

  - id: BR3.7
    statement: 큰 화면은 30초마다 살아 있다고 알리고, 모드 탭은 60초 안의 알림이 있으면 "큰 화면 연결됨"이라 보인다
    category: policy
    applies_to: 살아 있음 알림, VenueLink, 모드 탭
    trigger: 30초가 지난다
    logic: >
      큰 화면은 /admin/api/venue/heartbeat에 알린다(requireAdmin, 출처 확인). 서버는 lastSeenAt = 서버 시각으로 둔다.
      모드 탭은 lastSeenAt이 60초 안이면 "큰 화면 연결됨", 지났으면 "큰 화면 끊김 · N분 전", 비었으면 "큰 화면 안 열림"을 보인다
    violation: NOT_ADMIN, SESSION_EXPIRED(알림을 받지 않는다)
    source: [목업 A6 "큰 화면 연결 상태를 늘 보인다", Inferred]

  # ── BR4 모드 탭 ──
  - id: BR4.1
    statement: 모드 탭은 관리 화면의 "모드" 탭이고, 지금 모드와 바뀌는 것을 먼저 보인다
    category: policy
    applies_to: 모드 탭
    trigger: 관리자가 모드 탭을 연다
    logic: >
      C5 adminTab으로 등록한다. 위에 지금 모드 칩, 지금 정원의 하객 수(U3 요약의 접속 수), 큰 화면 상태(BR3.7)를 둔다.
      평소 정원이면 "Festival을 켜면 바뀌는 것"(하객 휴대폰: 매화 만개, 축하 액자 / 큰 화면: 정원과 축하 액자)을 보인다.
      위쪽에 "큰 화면 열기" 링크를 두고 누르면 큰 화면 페이지를 새 창으로 연다
    violation: 해당 없음
    source: [목업 A6, C5, Q1 B]

  - id: BR4.2
    statement: Festival 시작, Festival 끝내기, Memory Garden 전환은 2초 길게 눌러야 한다
    category: policy
    applies_to: 모드 탭 버튼
    trigger: 관리자가 버튼을 누른다
    logic: >
      누르는 동안 막대가 찬다. 2초 전에 손을 떼면 아무 일도 없고 "2초 동안 누르고 있어 주세요"를 보인다. 끝내기는 시작보다 작은 보조 버튼이다
    violation: 해당 없음
    source: [목업 A6, DESIGN.md Irreversible admin actions]

  - id: BR4.3
    statement: 길게 누른 뒤 5초 동안 취소할 수 있고, 그동안 화면을 떠나면 취소된다
    category: policy
    applies_to: 모드 탭 버튼
    trigger: 2초 길게 누르기가 끝난다
    logic: >
      5초 카운트다운을 보이고 이때 화면에서 가장 큰 버튼은 "취소"다. 5초가 지나면 요청을 보낸다.
      카운트다운은 관리자 휴대폰에서만 센다. 탭을 옮기거나 화면을 닫거나 화면이 가려지면 취소로 보고 요청을 보내지 않는다
    violation: 해당 없음
    source: [목업 A6, Inferred]

  - id: BR4.4
    statement: Festival 시작과 끝 뒤에는 서버가 정한 시각까지 되돌리기를 보인다
    category: policy
    applies_to: 모드 탭
    trigger: 시작·끝내기가 성공한다, 정원 상태에 undoableUntil이 있다
    logic: >
      undoableUntil까지 "되돌리기 0:48"처럼 남은 시간과 함께 둔다. 시간은 서버 값으로 센다. 누르면 U3 되돌리기 API를 부른다.
      끝내기 버튼과 겹쳐 보이지 않게 한다. 시작하고 1분 안에 끝내기를 누르면 U3가 시작 취소로 처리한다(U3 BR2.3)
    violation: UNDO_WINDOW_CLOSED → "되돌릴 수 있는 1분이 지났어요"
    source: [목업 A6, U3 BR2.3, C2 undoModeChange]

  - id: BR4.5
    statement: Memory Garden 전환 버튼은 서버가 받을 수 있을 때만 눌리고, 바꾸기 전에 경고를 보인다
    category: policy
    applies_to: 모드 탭 Memory Garden 버튼
    trigger: 모드 탭을 그린다, 관리자가 버튼을 누른다
    logic: >
      mode normal이고 festivalEndedAt이 있거나 결혼식 다음 날(한국 시간 2027-02-28 0시)이 지났을 때만 누를 수 있다(U3 BR2.2와 같은 조건). 아니면 "Festival을 끝낸 뒤에 바꿀 수 있어요"와 함께 막는다.
      버튼 위에 "바꾸면 하객이 꽃을 심거나 메시지를 쓸 수 없어요. 되돌릴 수 없어요"를 보인다. 길게 누르기와 5초 취소(BR4.2, BR4.3)를 거쳐 U3 모드 바꾸기(to memory)를 부른다. 되돌리기는 없다
    violation: MODE_TRANSITION_NOT_ALLOWED → 정원 상태를 다시 읽고 "지금은 바꿀 수 없어요"
    source: [US7.1, AC7.1.1, AC7.1.3, 목업 A6, U3 BR2.2]

  - id: BR4.6
    statement: 모드 탭 요청이 실패하면 이유를 한 줄로 보이고 정원 상태를 다시 읽는다
    category: constraint
    applies_to: 모드 탭
    trigger: 요청이 오류로 끝난다
    logic: >
      NOT_ADMIN, SESSION_EXPIRED는 관리 화면이 로그인 화면으로 보낸다(C5).
      MODE_TRANSITION_NOT_ALLOWED는 "다른 관리자가 먼저 바꿨거나 지금은 바꿀 수 없어요".
      FESTIVAL_NOT_READY는 "Festival 그림이 승인되기 전이라 운영에서는 시작할 수 없어요".
      NETWORK, INTERNAL은 "연결이 불안정해요. 다시 눌러 주세요". 어느 경우든 바뀐 것이 없으면 바뀌었다고 보이지 않는다
    violation: 해당 없음
    source: [construction.md Error Handling, C2, C6]

  - id: BR4.7
    statement: 모드 탭은 요청 뒤와 탭이 보이는 동안 10초마다 상태를 다시 읽는다
    category: constraint
    applies_to: 모드 탭
    trigger: 요청이 끝난다, 10초가 지난다, 탭이 다시 보인다
    logic: U3 요약(모드, 접속 수, undoableUntil)과 U6 Festival 상태(준비 상태, 큰 화면 연결)를 읽는다. 다른 관리자가 바꾼 것도 이렇게 보인다. 탭이 가려지면 읽지 않는다
    violation: 해당 없음
    source: [U3 BR2.6 두 관리자, Inferred]

  - id: BR4.8
    statement: Festival 끝내기와 되돌리기는 준비 상태와 상관없이 언제나 된다
    category: constraint
    applies_to: 모드 탭, Festival 시작 API
    trigger: 관리자가 끝내기나 되돌리기를 누른다
    logic: 준비 상태(BR5.1)는 시작에만 쓴다. 결혼식 주간에 문제가 생기면 끄는 길이 늘 열려 있어야 한다
    violation: 해당 없음
    source: [AC6.4.3, DL-27, team.md Deployment]

  # ── BR5 Festival 준비 상태 ──
  - id: BR5.1
    statement: 운영에서는 FES-001~003이 모두 승인돼야 Festival을 시작할 수 있다. 미리보기와 개발에서는 언제나 시작할 수 있다
    category: policy
    applies_to: FestivalReadiness, Festival 시작 API, 모드 탭
    trigger: 모드 탭이 준비 상태를 읽는다, 관리자가 시작한다
    logic: >
      environment가 production이고 FES-001, FES-002, FES-003 가운데 approved가 아닌 것이 있으면 startAllowed false다.
      모드 탭은 시작 버튼을 막고 빠진 그림 ID를 보인다. 매화 만개, 꽃잎, 신랑·신부 아바타는 시작 조건이 아니다(승인되면 그린다)
    violation: FESTIVAL_NOT_READY(retryable false)
    source: [Q4 C, FR13.2, AC6.4.1]

  - id: BR5.2
    statement: 환경은 Fly 앱 이름으로 정하고, 모르면 운영으로 본다
    category: validation
    applies_to: FestivalReadiness
    trigger: 서버가 시작한다
    logic: >
      FLY_APP_NAME이 ourday-preview면 preview, 다른 값이면 production이다.
      FLY_APP_NAME이 없으면(각자 컴퓨터, CI) NODE_ENV가 production이 아닐 때만 development, production이면 production이다.
      앱 이름이 바뀌어도 막는 쪽(production)으로 틀린다
    violation: 해당 없음
    source: [Q4 C, 인프라 설계 Q1 B, Inferred 안전한 쪽]

  - id: BR5.3
    statement: Festival 시작은 U6 시작 API를 거친다
    category: authorization
    applies_to: Festival 시작 API(/admin/api/festival/start)
    trigger: 모드 탭의 시작 카운트다운이 끝난다
    logic: >
      출처 확인(U3 BR1.5), C6 requireAdmin, 준비 상태(BR5.1) 순서로 확인한 뒤 C2 changeMode(adminId, festival)를 부른다. 그 결과를 그대로 돌려준다.
      끝내기, 되돌리기, Memory Garden 전환은 U3 관리 API를 그대로 쓴다
    violation: NOT_ADMIN, SESSION_EXPIRED, FESTIVAL_NOT_READY, MODE_TRANSITION_NOT_ALLOWED
    source: [Q4 C, C2, C6, U3 BR1.5, U3 BR1.9]

  # ── BR6 결혼식 전 점검 ──
  - id: BR6.1
    statement: 공개 전 점검표에 Festival 리허설 항목을 둔다
    category: policy
    applies_to: accessibility-checklist.md 공개 전 점검표
    trigger: R3 공개 전, 결혼식 전 시험
    logic: >
      2027-02-15까지 iPhone Safari·카카오톡, Android Chrome·카카오톡과 큰 화면에서 다음을 확인하고 날짜·기기·결과·확인한 사람을 적는다.
      Festival 켜기·끄기·다시 켜기가 두 기기에서 10초 안에 바뀜, 끈 뒤 꽃·메시지 그대로, 액자에 숨긴 메시지·승인 전 사진 없음, 넣을 것이 없을 때 환영만, 동작 줄이기,
      큰 화면이 로그인 없이 열리지 않음, 큰 화면에서 숨긴 메시지가 다음 차례에 빠짐, 큰 화면 연결을 끊었다 붙여도 맞춰짐(알림 놓침), 운영 준비 상태(FES 승인)
    violation: 점검을 마치지 않으면 운영에서 Festival을 켜지 않는다(두 사람 약속)
    source: [US6.4, AC6.4.1, FR9.6, Q8 C]

  - id: BR6.2
    statement: 2027-02-20까지 청첩장 서비스만으로 예식 정보를 확인할 수 있는지 점검한다
    category: policy
    applies_to: 공개 전 점검표
    trigger: 결혼식 주간 전
    logic: 정원을 열지 않고 청첩장 서비스만으로 날짜·장소·오시는 길을 확인할 수 있는지 보고 적는다
    violation: 해당 없음
    source: [AC6.4.2, FR12.1]

  - id: BR6.3
    statement: 결혼식 주간에 문제가 생기면 다시 배포하지 않고 관리 화면에서 Festival을 끈다
    category: policy
    applies_to: 공개 전 점검표, 모드 탭
    trigger: 2027-02-20~02-27에 Festival 화면 문제가 생긴다
    logic: 모드 탭에서 Festival 끝내기로 끈다. 꼭 필요한 수정만 배포한다(배포 멈춤 기간). 점검표에 이 절차를 적는다
    violation: 해당 없음
    source: [AC6.4.3, FR12.2, FR9.1, team.md Deployment 배포 멈춤 기간]

  # ── BR7 접근 권한 ──
  - id: BR7.1
    statement: 하객 액자 읽기는 정원에 들어온 하객만 할 수 있다
    category: authorization
    applies_to: 하객 액자 읽기(/api/festival/frame)
    trigger: 하객 화면이 액자 목록을 읽는다
    logic: C1 getGuestFromRequest로 하객 접근 정보를 먼저 확인한다. 통과하기 전에는 C2·C8·C9를 부르지 않는다
    violation: NOT_AUTHORIZED(retryable false)
    source: [FR9.5, C1, NFR3]

  - id: BR7.2
    statement: U6 관리 API는 /admin/api 아래에 두고 관리자 확인을 먼저 하며, 쓰기는 출처도 확인한다
    category: authorization
    applies_to: 큰 화면 액자 읽기, 살아 있음 알림, Festival 상태 읽기, Festival 시작
    trigger: U6 관리 API 요청이 들어온다
    logic: U3 BR1.5, BR1.9와 같다. 통과하기 전에는 저장소와 다른 Unit 함수를 부르지 않는다
    violation: NOT_ADMIN, SESSION_EXPIRED
    source: [U3 BR1.5, U3 BR1.9, AC6.1.4, AC7.1.2]

  - id: BR7.3
    statement: 액자 답에는 액자에 필요한 값만 싣는다
    category: authorization
    applies_to: 하객 액자 읽기, 큰 화면 액자 읽기
    trigger: 서버가 답을 만든다
    logic: 메시지는 messageId, nickname, text, 사진은 photoId, nickname, url, urlExpiresAt만 싣는다. guestId, 꽃 위치, 승인한 관리자는 싣지 않는다. 하객 답에는 festivalEndedAt도 싣지 않는다
    violation: 해당 없음
    source: [NFR3, project.md Mandated 개인정보 보호]
```

## 규칙 요약

| ID | 분류 | 내용 | 근거 |
|---|---|---|---|
| BR1.1 | 권한 | 숨기지 않은 메시지와 승인된 사진만 | FR9.5, AC6.2.2 |
| BR1.2 | 권한 | 액자 내용은 Festival 중에만 | FR9.2 |
| BR1.3 | 정책 | 한 바퀴 최대 36개, 번갈아, 사진 반복 | Q2 C, Q3 B |
| BR1.4 | 제약 | 바퀴마다 다시 읽기, 30초 간격 하한 | Q3 B, U5 BR5.3 |
| BR1.5 | 정책 | 8초 넘김, 하객은 멈춤·밀기 | G12, V1 |
| BR1.6 | 권한 | 숨김 알림을 받으면 바로 뺌 | AC6.3.3 |
| BR1.7 | 제약 | 사진 못 읽으면 메시지만 | C9 |
| BR1.8 | 정책 | 빈 액자 없음 | AC6.2.4 |
| BR1.9 | 검증 | 글자로만 그림 | FR6.4 |
| BR1.10 | 정책 | 화면마다 따로 섞음 | ADR-007 |
| BR2.1 | 정책 | 10초 안에 새로 고침 없이 바뀜 | FR9.4, AC6.1.2 |
| BR2.2 | 정책 | 환영 알림 한 번 | G12 |
| BR2.3 | 제약 | 끝나면 평소 정원, 데이터 그대로 | AC6.1.3 |
| BR2.4 | 정책 | Memory Garden은 U7 몫 | US7.2 |
| BR2.5 | 제약 | 승인된 그림만, 없으면 Paper와 글자 | FR13, Q4 C |
| BR2.6 | 정책 | 동작 줄이기 | AC6.2.3 |
| BR3.1 | 권한 | 큰 화면은 관리자만 | FR9.3, AC6.3.2 |
| BR3.2 | 권한 | /admin/ws/garden, venue 확인 | Q6 A |
| BR3.3 | 정책 | 정원 전체와 액자 하나만 | Q1 B, Q5 A |
| BR3.4 | 정책 | 전, 중, 뒤 글 | V1 |
| BR3.5 | 제약 | 바퀴마다 정원 상태 다시 읽기 | Q7 A, FR9.6 |
| BR3.6 | 제약 | 끊겨도 마지막 화면 유지 | V1 |
| BR3.7 | 정책 | 30초 알림, 60초 안이면 연결됨 | A6 |
| BR4.1 | 정책 | 모드 탭과 미리보기, 큰 화면 열기 | A6 |
| BR4.2 | 정책 | 2초 길게 누르기 | A6 |
| BR4.3 | 정책 | 5초 취소, 떠나면 취소 | A6 |
| BR4.4 | 정책 | 서버 시각까지 되돌리기 | U3 BR2.3 |
| BR4.5 | 정책 | Memory 버튼 조건과 경고 | US7.1, U3 BR2.2 |
| BR4.6 | 제약 | 오류 한 줄과 다시 읽기 | C2, C6 |
| BR4.7 | 제약 | 10초마다 다시 읽기 | U3 BR2.6 |
| BR4.8 | 제약 | 끝내기·되돌리기는 언제나 | AC6.4.3 |
| BR5.1 | 정책 | 운영은 FES-001~003 승인 뒤 시작 | Q4 C |
| BR5.2 | 검증 | 모르는 환경은 운영 | Q4 C |
| BR5.3 | 권한 | 시작은 U6 API를 거침 | Q4 C, C2 |
| BR6.1 | 정책 | 점검표에 Festival 리허설 | US6.4, Q8 C |
| BR6.2 | 정책 | 2/20 청첩장만으로 정보 확인 | AC6.4.2, FR12.1 |
| BR6.3 | 정책 | 결혼식 주간 문제는 Festival 끄기 | AC6.4.3, FR12.2 |
| BR7.1 | 권한 | 하객 액자는 들어온 하객만 | FR9.5 |
| BR7.2 | 권한 | 관리 API는 관리자 먼저 | U3 BR1.9 |
| BR7.3 | 권한 | 액자 답은 필요한 값만 | NFR3 |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`: U6 범위와 메모
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-story-map.md`: U6 스토리 순서
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: AC6.1.1~AC6.4.3, AC7.1.1~AC7.1.3
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR9, FR10.1, FR12, FR13, NFR3, NFR4
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: GardenOperations, GuestApp, AdminConsole, VenueScreen
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C1~C10
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`: G12, A6, V1, MISSING_ASSETS
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/rules.md`: 관리자 확인 묶음과 모드 바꾸기 묶음
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md`: BR5.3
- `functional-design-questions.md` [Q1]~[Q8]

## Assumptions & Open Questions

- [assumption] 시작 확인(BR5.1)은 U6 시작 API에만 있다. U3의 모드 바꾸기 API를 직접 부르면 확인 없이 시작할 수 있다. 관리자가 둘뿐이고 모드 탭이 U6 API만 쓰므로 받아들인다. 막으려면 U3에 확인을 넣어야 한다(두 사람이 정할 일).
- [assumption] 숨김 알림은 AC6.3.3("다음 차례부터")보다 엄격하게 바로 뺀다. 지금 보이는 메시지도 바로 넘긴다.
- [assumption] 환영 알림은 5초 뒤 접는다. 목업에 시간이 없어 정했다.
- [assumption] 액자는 `messageUpdated`를 구독하지 않는다. 메시지 고침, 하객 삭제, 사진 내림은 다음 바퀴 읽기(최대 약 5분)에 반영된다. 숨김만 바로 반영한다(BR1.6).
- [assumption] 준비 상태(BR5.1)의 승인 여부는 서버가 시작할 때 배포에 실린 카탈로그로 한 번 정한다. 그림을 승인하면 다음 배포부터 시작 버튼이 열린다.
- 환경 판단은 인프라 설계 [Q1] B(Fly 앱 이름)로 정했다(BR5.2).
