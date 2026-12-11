# U3 관리자 기본 업무 규칙

U3이 지키는 규칙이다. 아래 YAML이 원본이고 맨 아래 표는 YAML을 옮긴 것이다. 시각은 모두 UTC로 저장하고, 날짜 경계(오늘, 결혼식 다음 날, 7일)는 한국 시간(Asia/Seoul)으로 센다.

```yaml
rules:
  # ── BR1 관리자 로그인과 확인 (AdminAccess) ──
  - id: BR1.1
    statement: 관리자는 아이디와 비밀번호로 로그인하고, 아이디가 없든 비밀번호가 틀리든 같은 답을 받는다
    category: authorization
    applies_to: A1 로그인
    trigger: 관리자가 아이디와 비밀번호를 보낸다
    logic: >
      아이디는 앞뒤 공백을 지우고 NFC 정규화한 뒤 소문자로 접어 loginIdKey를 만든다.
      loginIdKey가 64자를 넘으면 잠금 기록을 만들지 않고 비밀번호도 비교하지 않은 채 INVALID_LOGIN을 돌려준다(계정 아이디는 32자까지라 맞을 수 없다).
      그다음 BR1.2 잠금을 본다. 잠겨 있지 않으면 그 loginIdKey의 계정을 찾아 비밀번호를 느린 해시로 비교한다. 계정이 없을 때도 같은 비용의 비교를 한 번 해서 걸리는 시간이 같게 한다.
      느린 비교는 서버 전체에서 동시에 2개까지만 돌린다. 이미 2개가 돌고 있으면 비교하지 않고 LOGIN_BUSY를 돌려주며 실패로 세지 않는다.
      둘 다 맞으면 BR1.3 세션을 만든다. 하나라도 틀리면 INVALID_LOGIN을 돌려주고 BR1.2 실패를 센다.
      화면 문구는 "아이디나 비밀번호가 맞지 않아요" 하나다
    violation: INVALID_LOGIN(retryable false), LOGIN_BUSY(retryable true). LOGIN_BUSY 화면 문구 "로그인 요청이 많아요. 잠시 뒤에 다시 해 주세요"
    source: [FR11.1, AC8.1.1, Q1, U3 게이트 결정(2026-12-11) 로그인 남용 막기]

  - id: BR1.2
    statement: 같은 아이디로 비밀번호를 5번 연달아 틀리면 15분 동안 로그인을 막는다
    category: authorization
    applies_to: A1 로그인
    trigger: 로그인 실패, 또는 잠긴 아이디로 로그인 시도
    logic: >
      실패하면 그 loginIdKey의 failedCount를 1 올린다. 없는 아이디도 똑같이 센다. failedCount가 5가 되면 lockedUntil = 지금 + 15분.
      lockedUntil이 지나기 전의 시도는 비밀번호를 비교하지 않고 LOCKED를 돌려준다. 맞는 비밀번호여도 같다.
      lockedUntil이 지난 뒤 첫 시도는 failedCount 0에서 다시 센다. 성공하면 그 기록을 지운다.
      같은 아이디로 동시에 들어온 실패는 하나씩 센다(빠뜨리지 않는다).
      잠금 기록은 1,000줄까지만 둔다. 새 기록을 만들 때 1,000줄이 넘으면 lastFailedAt이 가장 오래된 기록부터 지워 1,000줄에 맞춘다
    violation: LOCKED(retryable true). 화면 문구 "로그인을 잠시 막았어요. 15분 뒤에 다시 해 주세요"
    source: [Q2, U3 게이트 결정(2026-12-11) 로그인 남용 막기]

  - id: BR1.3
    statement: 로그인에 성공하면 60일 동안 쓸 수 있는 관리자 세션을 화면 코드가 읽을 수 없는 쿠키로 준다
    category: authorization
    applies_to: A1 로그인 성공 응답
    trigger: BR1.1을 통과한다
    logic: >
      128비트 이상의 난수 비밀값을 만들고 그 해시만 AdminSession에 저장한다. expiresAt = 지금 + 60일이고 쓸 때마다 늘리지 않는다.
      쿠키는 관리자 전용 이름을 쓰고 HttpOnly, Secure, SameSite Lax, Path /admin, Max-Age 60일이다. Domain 속성은 두지 않는다.
      비밀값을 응답 본문, 주소(query), 화면 코드가 읽는 저장 공간에 두지 않는다
    violation: 해당 없음
    source: [Q2, Q3, U1 infrastructure-specification(쿠키), U1 쿠키·출처 규칙]

  - id: BR1.4
    statement: 관리자 확인(requireAdmin)은 관리자 세션 쿠키만 보고, 하객 접근 정보로는 절대 통과하지 않는다
    category: authorization
    applies_to: C6 requireAdmin, 모든 관리 API
    trigger: 관리 기능 요청이 들어온다
    logic: >
      요청의 Cookie 머리글에서 관리자 쿠키만 읽는다. 하객 쿠키나 다른 머리글은 보지 않는다.
      쿠키가 없거나, 해시가 맞는 세션이 없거나, revokedAt이 있거나, 계정이 없으면 NOT_ADMIN이다.
      expiresAt이 지났으면 SESSION_EXPIRED다. 통과하면 { adminId }를 돌려준다.
      저장소에 닿지 못하면 INTERNAL(retryable true)이고 통과시키지 않는다
    violation: NOT_ADMIN(retryable false), SESSION_EXPIRED(retryable false)
    source: [C6, FR11.2, AC8.1.3]

  - id: BR1.5
    statement: 관리 기능의 쓰기 요청은 허용된 출처에서 온 것만 처리한다
    category: authorization
    applies_to: 로그인, 로그아웃, 모드 바꾸기, 되돌리기, 사진 받기 스위치, 하객 기록 지우기
    trigger: 관리 API에 읽기가 아닌 요청이 들어온다
    logic: >
      요청의 Origin이 ALLOWED_ORIGINS에 있을 때만 처리한다. 없거나 목록에 없으면 NOT_ADMIN으로 거절한다. 읽기 요청은 상태를 바꾸지 않는다
    violation: NOT_ADMIN(retryable false)
    source: [U1 쿠키·출처 규칙, FR11.2]

  - id: BR1.6
    statement: 로그아웃하면 그 세션을 취소하고, 끝난 세션과 잠금 기록은 하루에 한 번 지운다
    category: policy
    applies_to: 로그아웃, 정리 작업
    trigger: 관리자가 로그아웃한다, 또는 하루 한 번 정리
    logic: >
      로그아웃은 그 세션에 revokedAt을 넣고 쿠키를 지운다. 이미 취소됐거나 쿠키가 없어도 성공으로 답한다.
      정리 작업은 expiresAt이 지나거나 revokedAt이 있는 세션과, 잠겨 있지 않고 마지막 실패가 15분 넘게 지난 잠금 기록을 지운다
    violation: 해당 없음
    source: [Q2]

  - id: BR1.7
    statement: 관리자 계정은 서버에서 돌리는 명령으로만 만들고 바꾸며, 계정은 두 개까지다
    category: policy
    applies_to: 계정 만들기 명령, 비밀번호 바꾸기 명령
    trigger: 운영자가 서버에서 명령을 돌린다
    logic: >
      비밀번호는 명령 인자가 아니라 화면에 보이지 않는 입력으로 받는다(셸 기록에 남지 않게). 12자 이상이어야 한다.
      계정이 이미 두 개면 새로 만들지 않는다. loginIdKey가 겹치면 만들지 않는다.
      비밀번호를 바꾸면 그 계정의 세션을 모두 취소한다. 휴대폰을 잃어버렸을 때도 이 명령으로 세션을 모두 끊는다
    violation: 명령이 이유를 말하고 아무것도 바꾸지 않는다
    source: [Q1, FR11.1]

  - id: BR1.8
    statement: 관리자 가입, 비밀번호 찾기, 계정 바꾸기를 하는 웹 화면과 API는 없다
    category: authorization
    applies_to: 관리 화면 전체
    trigger: 누군가 그런 주소를 연다
    logic: 해당 주소가 없으므로 404다. A1 화면에도 가입·비밀번호 찾기 링크를 두지 않는다
    violation: 404
    source: [AC8.1.2, FR11.1]

  - id: BR1.9
    statement: 모든 관리 API는 다른 일을 하기 전에 관리자 확인부터 한다
    category: authorization
    applies_to: 하객 목록, 하객별 기록 수, 모드 바꾸기, 되돌리기, 사진 받기 스위치, 하객 기록 지우기, 지운 기록 목록
    trigger: 관리 API 요청이 들어온다
    logic: >
      BR1.5 출처 확인(쓰기만)과 BR1.4 requireAdmin을 먼저 통과해야 한다. 통과하기 전에는 C1 listGuests, 기록 수 함수, 삭제 단계를 부르지 않고 저장소도 읽지 않는다.
      관리 API는 모두 /admin/api 아래에 둔다. 그래야 Path /admin 쿠키가 함께 간다(BR1.3). 다른 Unit(U4·U5·U6)의 관리 API도 같은 경로 아래에 둔다
    violation: BR1.4의 오류
    source: [C5, C6, Domain Design 리뷰 R-02, AC6.1.4, AC7.1.2, AC8.1.3]

  - id: BR1.10
    statement: 로그에 비밀번호, 세션 비밀값, 입력된 아이디를 남기지 않는다
    category: policy
    applies_to: 로그인, requireAdmin, 계정 명령
    trigger: 로그를 쓴다
    logic: 로그인 실패는 사건 이름과 결과 코드만 남긴다. 성공은 adminId만 남긴다. 입력된 아이디는 비밀번호를 잘못 넣은 것일 수 있어 남기지 않는다
    violation: 해당 없음
    source: [project.md Forbidden(비밀값), U1 monitoring 설계]

  # ── BR2 모드 바꾸기 (GardenOperations) ──
  - id: BR2.1
    statement: 모드는 정해진 길로만 바뀐다
    category: policy
    applies_to: C2 changeMode
    trigger: 관리자가 모드 바꾸기를 요청한다
    logic: >
      normal → festival(Festival 시작), festival → normal(Festival 끝내기), normal → memory(BR2.2 조건)만 된다.
      festival → memory는 안 된다(먼저 끝내야 한다). memory에서는 어디로도 못 간다.
      지금 모드와 같은 모드로 바꾸라는 요청은 아무것도 바꾸지 않고 지금 상태를 성공으로 돌려준다(두 번 누름, 두 관리자가 같은 일을 함).
      Festival 끝내기는 festivalEndedAt = 지금을 넣는다. 다만 시작하고 1분 안의 끝내기는 시작 취소로 처리하고 festivalEndedAt을 새로 넣지 않는다(BR2.3).
      Festival 시작은 festivalEndedAt을 건드리지 않는다
    violation: MODE_TRANSITION_NOT_ALLOWED(retryable false)
    source: [FR9.1, FR10.1, AC6.1.1, C2, 목업 A6, U3 게이트 결정(2026-12-11) Festival 오조작 막기]

  - id: BR2.2
    statement: Memory Garden으로는 Festival을 끝낸 뒤나 결혼식 다음 날부터 평소 정원에서 바꿀 수 있고, 바꾼 뒤에는 되돌릴 수 없다
    category: policy
    applies_to: C2 changeMode(to memory)
    trigger: 관리자가 Memory Garden으로 바꾸기를 요청한다
    logic: >
      지금 모드가 normal이고, festivalEndedAt이 있거나 지금이 2027-02-28 0시(한국 시간, 2027-02-27T15:00:00Z) 이후일 때만 바꾼다.
      결혼식 날짜는 WeddingInfo.weddingDate에서 계산한다. 바꾼 뒤 undoableUntil과 undoSnapshot을 함께 비우고 되돌리기를 받지 않는다
    violation: MODE_TRANSITION_NOT_ALLOWED(retryable false)
    source: [Q5, FR10.1, 목업 A6, DL-27]

  - id: BR2.3
    statement: Festival 시작과 끝내기는 1분 동안 되돌릴 수 있다
    category: policy
    applies_to: 되돌리기(U3 관리 API), C2 changeMode
    trigger: Festival 시작·끝내기가 성공한다, 또는 관리자가 되돌리기를 누른다
    logic: >
      Festival 시작이나 끝내기가 성공하면 undoSnapshot = 바꾸기 전 { mode, festivalEndedAt }, undoableUntil = 바꾼 시각 + 60초를 넣는다.
      되돌리기는 지금 ≤ undoableUntil일 때만 된다. undoSnapshot으로 mode와 festivalEndedAt을 돌려놓고 undoableUntil과 undoSnapshot을 비운다(되돌리기를 다시 되돌리지 않는다).
      undoableUntil이 없거나 지났으면 UNDO_WINDOW_CLOSED다. 되돌리기도 BR2.4·BR2.5를 따른다.
      Festival을 시작하고 1분 안에(지금 ≤ undoableUntil이고 undoSnapshot.mode가 normal) Festival 끝내기를 누르면 끝내기가 아니라 시작 취소로 처리한다.
      되돌리기와 똑같이 undoSnapshot으로 돌려놓고 undoableUntil과 undoSnapshot을 비운다. festivalEndedAt은 새로 생기지 않으므로 잘못 누른 시작·끝내기로 Memory Garden 전환 조건(BR2.2)이 열리지 않는다.
      Festival을 끝내고 1분 안에 다시 시작하면 지금처럼 시작으로 처리한다(festivalEndedAt은 그대로 남는다)
    violation: UNDO_WINDOW_CLOSED(retryable false)
    source: [목업 A6, festival.md, C2, components.md GardenOperations, U3 게이트 결정(2026-12-11) Festival 오조작 막기]

  - id: BR2.4
    statement: 모드와 사진 받기 스위치는 관리자만 바꾸고, 누가 언제 바꿨는지 남긴다
    category: authorization
    applies_to: C2 changeMode, setPhotoUploadsOpen, 되돌리기
    trigger: 바꾸기 요청이 들어온다
    logic: >
      관리 API에서 BR1.9를 통과한 adminId만 넘긴다. 서버 안에서 부를 때도 adminId가 비어 있으면 NOT_ADMIN이다.
      모드가 실제로 바뀌면 modeChangedAt = 서버 시각, modeChangedBy = adminId를 넣는다
    violation: NOT_ADMIN(retryable false)
    source: [FR9.1, FR11.2, AC6.1.4, AC7.1.2, AC8.1.3, C2]

  - id: BR2.5
    statement: 정원 상태가 실제로 바뀌면 10초 안에 모든 정원 화면에 알린다
    category: policy
    applies_to: C2 changeMode, setPhotoUploadsOpen, 되돌리기
    trigger: 바꾼 내용이 저장된다
    logic: >
      저장이 끝난 뒤 C3 gardenStateChanged { mode, photoUploadsOpen, modeChangedAt, undoableUntil }를 정원 채널의 모든 연결(하객, 큰 화면)에 보낸다.
      아무것도 바뀌지 않은 요청(BR2.1의 같은 모드, BR3.1의 같은 값)은 보내지 않는다.
      보내기가 실패해도 바꾼 내용은 그대로 두고 오류를 로그에 남긴다. 화면은 다시 연결할 때 C2를 다시 읽어 맞춘다(U1 몫)
    violation: 해당 없음
    source: [FR9.4, AC6.1.2, AC7.1.1, C3]

  - id: BR2.6
    statement: 두 관리자가 동시에 바꿔도 하나씩 차례로 처리한 것과 결과가 같다
    category: constraint
    applies_to: C2 changeMode, setPhotoUploadsOpen, 되돌리기
    trigger: 바꾸기 요청이 겹친다
    logic: >
      GardenSettings 하나를 잠그고 읽은 뒤 규칙을 판단하고 version을 1 올려 저장한다. 뒤에 온 요청은 앞 요청이 저장한 상태를 보고 판단한다.
      그래서 한 사람이 Festival을 끝낸 직후 다른 사람이 되돌리기를 누르면 그 끝내기가 되돌려진다
    violation: 해당 없음
    source: [corner-checklist 동시 작업]

  - id: BR2.7
    statement: 정원 설정은 서버가 처음 뜰 때 평소 모드와 사진 받기 꺼짐으로 만들어진다
    category: constraint
    applies_to: 서버 시작, C2 getGardenState
    trigger: 서버가 시작한다
    logic: >
      GardenSettings가 없으면 mode normal, photoUploadsOpen false, modeChangedAt = 지금, 나머지는 비운 채로 하나 만든다. 이미 있으면 건드리지 않는다.
      서버는 시작할 때 이 기록을 읽어 두고 바꿀 때마다 저장한 값으로 갱신한다(서버가 한 대라서 맞다). getGardenState는 이 값과 WeddingInfo를 합쳐 돌려준다.
      시작할 때 저장소에 닿지 못하면 서버를 띄우지 않는다
    violation: 해당 없음
    source: [C2, bolt-plan F1, U1 infrastructure-specification(서버 한 대)]

  - id: BR2.8
    statement: 모드를 바꿔도 꽃, 메시지, 사진은 바뀌지 않는다
    category: constraint
    applies_to: C2 changeMode, 되돌리기
    trigger: 모드가 바뀐다
    logic: U3은 GardenSettings만 바꾼다. 다른 Unit의 데이터를 지우거나 옮기지 않는다. 쓰기 거절은 각 Unit이 mode를 보고 한다(C2 rules)
    violation: 해당 없음
    source: [AC6.1.3, AC7.1.3, FR10.2]

  # ── BR3 사진 받기 스위치와 예식 정보 ──
  - id: BR3.1
    statement: 사진 받기 스위치는 관리자가 켜고 끄며, 같은 값으로 바꾸면 아무 일도 없다
    category: policy
    applies_to: C2 setPhotoUploadsOpen
    trigger: 관리자가 사진 받기를 멈추거나 다시 받는다
    logic: >
      BR2.4를 통과하면 photoUploadsOpen을 바꾸고 BR2.5로 알린다. 지금과 같은 값이면 바꾸지 않고 지금 상태를 성공으로 돌려준다.
      모드와 상관없이 바꿀 수 있다. Memory Garden에서 사진을 받지 않는 것은 U5가 mode를 보고 정한다
    violation: NOT_ADMIN(retryable false)
    source: [FR8.6, C2]

  - id: BR3.2
    statement: 정원 상태 읽기는 관리자 확인 없이 누구나 할 수 있고 예식 정보를 함께 준다
    category: policy
    applies_to: C2 getGardenState
    trigger: 하객 앱이나 다른 Unit이 정원 상태를 읽는다
    logic: 서버가 가진 GardenSettings 값과 WeddingInfo를 합쳐 돌려준다. undoSnapshot과 modeChangedBy는 싣지 않는다
    violation: 해당 없음
    source: [C2, FR2.1, FR1.4]

  - id: BR3.3
    statement: 예식 정보는 서버가 시작할 때 환경 변수에서 한 번 읽고, 틀린 값이면 서버를 띄우지 않는다
    category: validation
    applies_to: 서버 시작
    trigger: 서버가 시작한다
    logic: >
      WEDDING_VENUE_NAME(60자 이하), INVITATION_URL(비어 있거나 https 주소), DELETION_CONTACT(100자 이하)를 읽는다. 날짜 두 개는 코드에 고정한 값을 쓴다.
      틀리면 변수 이름과 기대하는 모양만 말하고 값은 말하지 않는다
    violation: 서버 시작 실패
    source: [FR2.2, Q4]

  - id: BR3.4
    statement: R1에는 예식 정보를 바꾸는 관리 화면과 관리 API가 없다
    category: policy
    applies_to: C2 updateWeddingInfo
    trigger: 서버 안에서 updateWeddingInfo를 부른다
    logic: 계약의 모양은 지키되 아무것도 바꾸지 않고 NOT_SUPPORTED를 돌려준다. 어떤 관리 API도 이 함수에 이어 두지 않는다
    violation: NOT_SUPPORTED(retryable false)
    source: [Q4, FR2.2]

  # ── BR4 하객 기록 지우기 (DataRetention) ──
  - id: BR4.1
    statement: 하객 한 명 지우기는 관리자만 하고, 대상 하객이 있어야 시작한다
    category: authorization
    applies_to: C7 runGuestDeletion(scope one), A5 지우기
    trigger: 관리자가 하객 기록 지우기를 확인한다
    logic: >
      BR1.9를 통과한 adminId여야 한다. scope one이면 guestId가 있어야 하고 scope all이면 guestId가 없어야 한다. 아니면 INVALID_INPUT이다.
      그 하객의 끝나지 않은 DeletionRecord가 있으면 BR4.3으로 이어 간다. 없으면 C1 getGuest로 하객이 있는지 보고 없으면 NOT_FOUND다
    violation: NOT_ADMIN, INVALID_INPUT, NOT_FOUND(모두 retryable false)
    source: [FR11.3, C7, AC8.1.3]

  - id: BR4.2
    statement: 등록된 삭제 단계를 order가 작은 것부터 차례로 돌리고, 접근 막기 단계가 끝나야 다음으로 간다
    category: policy
    applies_to: C7 runGuestDeletion
    trigger: 지우기가 시작되거나 이어진다
    logic: >
      등록된 단계를 order 오름차순으로 돌린다. stepsDone에 이미 있는 단계는 건너뛴다.
      identity.revoke-access(10)가 성공해야 그다음 단계를 돌린다.
      DELETION_STEP_ORDER에 있지만 등록되지 않은 단계(아직 없는 Unit)는 돌리지 않고 그 id를 stepsSkipped에 남긴다. stepsDone에는 넣지 않는다.
      지우기 응답과 지운 기록 목록은 건너뛴 단계를 함께 보여서, 꽃·메시지나 사진이 지워지지 않은 채 "지웠어요"로만 끝나지 않게 한다.
      단계 등록 때 order가 DELETION_STEP_ORDER의 값과 다르면 등록을 거절한다
    violation: 해당 없음
    source: [C7, Domain Design 리뷰 R-01, ADR-003, U3 게이트 결정(2026-12-11) 삭제 단계 누락 막기]

  - id: BR4.3
    statement: 지우기는 다시 돌려도 결과가 같고, 실패한 곳부터 이어 간다
    category: constraint
    applies_to: C7 runGuestDeletion
    trigger: 같은 하객(또는 전체)에 대해 다시 돌린다
    logic: >
      같은 대상의 끝나지 않은 DeletionRecord가 있으면 새로 만들지 않고 그 deletionId로 남은 단계부터 돌린다. 이때 requestedOn은 처음 값을 그대로 둔다.
      대상의 기록이 이미 끝났고 하객도 없으면 NOT_FOUND다(두 번 지우기)
    violation: 해당 없음
    source: [C7, corner-checklist 작업 재실행]

  - id: BR4.4
    statement: 단계 하나가 실패하면 거기서 멈추고 끝난 단계를 남긴다
    category: policy
    applies_to: C7 runGuestDeletion
    trigger: 단계가 오류를 돌려주거나 예외를 낸다
    logic: >
      실패한 단계 id를 failedStep에 넣고, 그 전까지 끝난 단계는 stepsDone에 둔 채 STEP_FAILED(retryable true)를 돌려준다. 오류 내용에 그 단계 id를 담는다.
      completedAt은 비워 둔다. 다시 돌려 모두 끝나면 failedStep을 비우고 completedAt을 넣는다
    violation: STEP_FAILED(retryable true)
    source: [C7, ADR-003]

  - id: BR4.5
    statement: 삭제 요청 받은 날은 비울 수 있고, 오늘보다 뒤의 날짜는 받지 않으며, 7일이 지났어도 지우되 표시해 둔다
    category: validation
    applies_to: C7 runGuestDeletion, A5 지우기
    trigger: 지우기를 시작한다
    logic: >
      requestedOn은 비어 있거나 YYYY-MM-DD 날짜다. 한국 시간 오늘보다 뒤면 INVALID_INPUT이다.
      한국 시간 오늘 - requestedOn > 7일이면 그래도 지우고 overSevenDays = true를 남긴다. 확인 창은 "요청 받은 지 7일이 지났어요"를 함께 보인다
    violation: INVALID_INPUT(retryable false)
    source: [Q6, NFR7, AC8.2.4, 목업 A5]

  - id: BR4.6
    statement: 지운 기록에는 하객을 알아볼 내용을 담지 않는다
    category: constraint
    applies_to: DeletionRecord, 지운 기록 목록
    trigger: DeletionRecord를 만들거나 고친다
    logic: deletionId, scope, subjectGuestId, 날짜와 시각, 단계 id, performedBy만 담는다. 닉네임, 아바타, 메시지, 사진, 인터넷 주소는 담지 않는다. 로그도 같다
    violation: 해당 없음
    source: [components.md DataRetention, NFR6]

  - id: BR4.7
    statement: 같은 하객을 동시에 지워도 단계는 한 번씩만 돈다
    category: constraint
    applies_to: C7 runGuestDeletion
    trigger: 같은 대상의 지우기 요청이 겹친다
    logic: >
      대상별 끝나지 않은 기록은 하나뿐이다(entities 제약). 뒤에 온 요청은 앞 요청이 끝날 때까지 기다린 뒤 그 결과를 보고 판단한다.
      앞 요청이 다 끝냈으면 하객이 이미 없으므로 뒤 요청은 NOT_FOUND를 받고(BR4.3), 화면은 "이미 지운 하객이에요"를 보인 뒤 목록을 새로 읽는다
    violation: 해당 없음
    source: [corner-checklist 동시 작업]

  - id: BR4.8
    statement: R1에는 전체 지우기(scope all)를 부르는 화면과 관리 API가 없다
    category: policy
    applies_to: C7 runGuestDeletion(scope all)
    trigger: 해당 없음
    logic: >
      scope all은 각 단계의 deleteAll을 같은 규칙(BR4.2~BR4.4, BR4.7)으로 돌리게 만들어 둔다. 언제, 누가 부를지는 U7이 정한다.
      U3의 관리 API는 scope one만 받는다
    violation: 해당 없음
    source: [C7, FR10.3, contract-summary 열린 질문(C7)]

  - id: BR4.9
    statement: 하객 기록 지우기는 모드와 상관없이 된다
    category: policy
    applies_to: C7 runGuestDeletion
    trigger: Festival이나 Memory Garden 중에 지운다
    logic: 모드 때문에 거절하지 않는다. Memory Garden에서도 삭제 요청은 7일 안에 처리해야 한다
    violation: 해당 없음
    source: [NFR7, FR10.2]

  # ── BR5 관리 화면 틀 (AdminConsole) ──
  - id: BR5.1
    statement: 관리 화면 탭은 order, 같으면 id 순서로 놓이고, 아직 없는 Unit의 탭은 보이지 않는다
    category: policy
    applies_to: A2 관리 홈 탭, C5 adminTab
    trigger: 관리 화면을 연다
    logic: >
      U3의 하객 탭과 등록된 탭을 order 오름차순, 같으면 id 사전순으로 놓는다. 처음 여는 탭은 순서상 첫 탭이다.
      등록은 서버를 띄울 때 한다. 같은 id는 DUPLICATE_ID로 거절하고 서버를 띄우지 않는다
    violation: DUPLICATE_ID
    source: [C5, 목업 A2]

  - id: BR5.2
    statement: 관리 화면은 관리자 세션이 있을 때만 그려지고, 세션이 끝나면 로그인 화면으로 간다
    category: authorization
    applies_to: A2 관리 홈, 모든 탭
    trigger: 관리 화면 주소를 열거나 관리 API가 NOT_ADMIN·SESSION_EXPIRED를 돌려준다
    logic: >
      /admin을 열면 먼저 세션을 확인한다. 없으면 A1 로그인 화면을 보인다. SESSION_EXPIRED면 "로그인이 끝났어요. 다시 로그인해 주세요"를 함께 보인다.
      로그인하면 보던 탭으로 돌아온다. 지우기 확인 창에 넣던 날짜는 버린다(되돌릴 수 없는 일이라 다시 확인받는다)
    violation: 해당 없음
    source: [C5, C6]

  - id: BR5.3
    statement: 하객 목록은 관리자 확인 뒤에만 읽고, 기록 수는 등록된 함수만 불러 칸으로 보인다
    category: authorization
    applies_to: A5 하객 기록
    trigger: 관리자가 하객 탭을 연다
    logic: >
      BR1.9를 통과한 뒤 C1 listGuests를 부르고, 받은 guestId 목록으로 등록된 countByGuest를 order 순서로 부른다.
      목록은 들어온 시각이 늦은 하객부터, 같으면 guestId 순서다. 이름으로 찾기는 NFC 정규화하고 소문자로 접은 닉네임에 입력 글자가 들어 있는지로 거른다.
      U3은 U4·U5 코드를 직접 부르지 않는다
    violation: BR1.4의 오류
    source: [C1, C5, Domain Design 리뷰 R-02, 목업 A5]

  - id: BR5.4
    statement: 기록 수 함수 하나가 실패해도 목록은 보이고, 그 칸만 모른다고 표시한다
    category: policy
    applies_to: A5 하객 기록
    trigger: countByGuest가 오류를 돌려주거나 5초 안에 답하지 않는다
    logic: 그 칸은 모든 하객에 "?"로 보이고 목록 위에 "일부 수를 불러오지 못했어요 [다시 불러오기]"를 보인다. 0과 모름을 섞지 않는다
    violation: 해당 없음
    source: [corner-checklist 일부 실패, C5]

  - id: BR5.5
    statement: 관리 화면의 모든 문구는 한국어이고 픽셀 그림을 쓰지 않는다
    category: policy
    applies_to: A1, A2, A5
    trigger: 화면을 그린다
    logic: Ivory 바탕, Paper 카드, Pretendard만 쓴다. 오류 코드나 개발용 메시지를 화면에 그대로 보이지 않는다
    violation: 해당 없음
    source: [NFR5, 목업 A1, common.ts AppError]
```

## 규칙 요약

| ID | 분류 | 한 줄 | 출처 |
|---|---|---|---|
| BR1.1 | authorization | 아이디·비밀번호 로그인, 틀리면 같은 답, 아이디 64자·동시 비교 2개 상한 | FR11.1, Q1 |
| BR1.2 | authorization | 같은 아이디 5번 실패면 15분 잠금, 기록은 1,000줄까지 | Q2 |
| BR1.3 | authorization | 60일 세션, HttpOnly 쿠키, Path /admin | Q2, Q3 |
| BR1.4 | authorization | requireAdmin은 관리자 쿠키만 본다 | C6, AC8.1.3 |
| BR1.5 | authorization | 관리 쓰기 요청은 허용된 출처만 | U1 출처 규칙 |
| BR1.6 | policy | 로그아웃과 하루 한 번 정리 | Q2 |
| BR1.7 | policy | 계정은 서버 명령으로만, 두 개까지 | Q1, FR11.1 |
| BR1.8 | authorization | 가입·비밀번호 찾기 화면 없음 | AC8.1.2 |
| BR1.9 | authorization | 관리 API는 관리자 확인부터, 경로는 /admin/api | C5, C6, R-02 |
| BR1.10 | policy | 로그에 비밀번호·비밀값·입력 아이디 없음 | project.md |
| BR2.1 | policy | 모드는 정해진 길로만 | FR9.1, FR10.1 |
| BR2.2 | policy | Memory는 Festival 끝난 뒤나 결혼식 다음 날부터, 되돌릴 수 없음 | Q5 |
| BR2.3 | policy | Festival 시작·끝은 1분 되돌리기, 시작 1분 안의 끝내기는 시작 취소 | 목업 A6 |
| BR2.4 | authorization | 관리자만 바꾸고 누가 언제 바꿨는지 남김 | FR9.1, FR11.2 |
| BR2.5 | policy | 바뀌면 10초 안에 모든 정원 화면에 알림 | FR9.4, AC6.1.2 |
| BR2.6 | constraint | 동시에 바꿔도 차례로 처리한 것과 같음 | corner-checklist |
| BR2.7 | constraint | 처음엔 평소 모드, 사진 받기 꺼짐 | C2, F1 |
| BR2.8 | constraint | 모드를 바꿔도 꽃·메시지·사진은 그대로 | AC6.1.3, AC7.1.3 |
| BR3.1 | policy | 사진 받기 스위치, 같은 값이면 아무 일 없음 | FR8.6 |
| BR3.2 | policy | 정원 상태 읽기는 누구나, 예식 정보 포함 | C2, FR2.1 |
| BR3.3 | validation | 예식 정보는 시작할 때 환경 변수에서 확인 | FR2.2, Q4 |
| BR3.4 | policy | 예식 정보 바꾸기는 R1에 없음 | Q4 |
| BR4.1 | authorization | 한 명 지우기는 관리자만, 대상이 있어야 | FR11.3, C7 |
| BR4.2 | policy | 등록된 단계를 순서대로, 접근 막기 먼저, 건너뛴 단계는 기록하고 보임 | C7, R-01 |
| BR4.3 | constraint | 다시 돌려도 같고 실패한 곳부터 이어 감 | C7 |
| BR4.4 | policy | 실패하면 멈추고 끝난 단계를 남김 | C7, ADR-003 |
| BR4.5 | validation | 요청 받은 날은 비울 수 있고 미래 날짜는 안 받음, 7일 넘김 표시 | Q6, NFR7 |
| BR4.6 | constraint | 지운 기록에 하객을 알아볼 내용 없음 | NFR6 |
| BR4.7 | constraint | 같은 하객 동시 지우기도 단계는 한 번씩 | corner-checklist |
| BR4.8 | policy | 전체 지우기는 R1 관리 API에 없음 | C7, FR10.3 |
| BR4.9 | policy | 지우기는 모드와 상관없이 | NFR7 |
| BR5.1 | policy | 탭 순서, 없는 Unit의 탭은 안 보임 | C5 |
| BR5.2 | authorization | 세션이 있어야 관리 화면, 끝나면 로그인으로 | C5, C6 |
| BR5.3 | authorization | 하객 목록은 관리자 확인 뒤, 기록 수는 등록된 것만 | C1, C5, R-02 |
| BR5.4 | policy | 기록 수 하나가 실패해도 목록은 보임 | C5 |
| BR5.5 | policy | 관리 화면은 한국어, 픽셀 그림 없음 | NFR5 |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR2.1, FR2.2, FR8.6, FR9.1, FR9.4, FR10.1~FR10.3, FR11.1~FR11.4, NFR5~NFR7
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: US6.1, US7.1, US8.1, US8.2와 수용 기준
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C1, C2, C3, C5, C6, C7과 열린 질문
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`, `decisions.md`: AdminAccess, GardenOperations, DataRetention, AdminConsole, ADR-003, 리뷰 R-01·R-02
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`: A1, A2, A5, A6
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/rules.md`: 접근 막기, 쿠키·출처, 하객 삭제 단계 규칙
- `.claude/knowledge/aidlc-product-agent/corner-checklist.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/functional-design-questions.md`: [Q1]~[Q6]

## Assumptions & Open Questions

- [assumption] 되돌리기는 changeMode와 다른 U3 안의 동작으로 두었다(BR2.3). 2026-12-11 게이트 결정으로 시작하고 1분 안의 끝내기는 시작 취소로 처리하므로, festivalEndedAt은 Festival이 1분 넘게 열려 있었을 때만 남는다. 그래서 C2 changeMode는 UNDO_WINDOW_CLOSED를 돌려주지 않고 이 코드는 되돌리기가 쓴다. 계약 모양은 바꾸지 않는다.
- [assumption] SameSite는 Strict가 아니라 Lax로 두었다(BR1.3). 카카오톡에서 관리 주소를 눌러 열 때도 로그인이 유지되게 하려는 것이다. 쓰기 요청은 출처 확인(BR1.5)으로 막는다.
- [assumption] 비밀번호 12자 이상, 기록 수 함수 5초 제한은 이번에 처음 정한 값이다.
- Unresolved: `updateWeddingInfo`가 돌려주는 NOT_SUPPORTED와 지우기 입력 확인의 INVALID_INPUT은 계약 C2·C7에 없는 오류 코드다. 계약에서 `updateWeddingInfo`를 빼거나 오류 코드를 더할지 두 사람이 정한다.
- Unresolved: [Q6] A로 삭제 요청 받은 날을 비울 수 있게 했다. 그런데 `shared/contracts/guest-deletion.ts`의 `requestedOn`은 빈 값을 받지 않는 `string`이다. `string | null`로 넓히는 공유 계약 변경이 필요하고, PR에서 다른 한 사람이 확인한다(team.md Way of Working).
- Unresolved: 큰 화면(V1)의 실시간 연결을 U6이 관리자 확인으로 열려면 그 연결 주소가 /admin 아래에 있어야 관리자 쿠키가 간다(BR1.3, [Q3] A). U6 기능 설계에서 정한다.
