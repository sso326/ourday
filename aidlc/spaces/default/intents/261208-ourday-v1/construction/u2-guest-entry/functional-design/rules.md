# U2 하객 입장 완성 업무 규칙

U2(하객 입장 완성)의 규칙이다. 아래 YAML이 원본이고 맨 아래 표는 YAML을 옮긴 요약이다. 규칙 번호는 묶음별로 매겼다. BR1 입장 화면 고르기와 개인정보 안내, BR2 예식 정보, BR3 복구 코드 발급과 보기, BR4 복구 코드로 이어 하기, BR5 복구 코드 잠금, BR6 정원 인원 제한, BR7 연결 상태와 다시 연결이다.

근거는 `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`(U2 만드는 것), `unit-of-work-story-map.md`(U2 스토리 8개), `inception/user-stories/stories.md`(수용 기준), `inception/requirements-analysis/requirements.md`(FR1.3, FR1.4, FR2.1, FR2.2, FR3.5~FR3.7, FR4.3~FR4.5), `inception/domain-design/components.md`(GuestIdentity, GardenPresence), `inception/contract-design/contract-summary.md`(C1, C2, C3, C4, E1)와 이번 단계의 답(`functional-design-questions.md` [Q1]~[Q6])이다.

값 가운데 (Proposed)는 앞 단계에서 제안값으로 남았고 이번 설계에서도 그대로 쓰는 값이다. 두 사람이 게이트에서 고칠 수 있다.

```yaml
rules:
  # BR1 입장 화면 고르기와 개인정보 안내
  - id: BR1.1
    statement: 정원 링크를 열면 브라우저 접근 정보에 따라 G2(다시 옴) 또는 G1(처음)을 보인다
    category: policy
    applies_to: 정원 입장 페이지(E1 /garden)와 하객 앱 첫 화면
    trigger: 하객 앱이 페이지에 실린 처음 데이터(U1 BootData)를 읽는다
    logic: >
      IF 처음 데이터에 하객 프로필이 있다 THEN G2를 보인다. "다시 오셨네요, <닉네임>님"과 지난 모습을 보이고 닉네임을 묻지 않는다.
      IF 하객 프로필이 없다 THEN G1을 보인다. 쿠키가 맞지 않아 U1이 쿠키를 지운 경우(관리자가 지운 하객, 만료)도 G1이고 옛 이름은 보이지 않는다
    violation: 해당 없음
    source: [FR3.5, AC2.4.1, AC2.4.3]
  - id: BR1.2
    statement: 브라우저 저장 공간이 지워졌고 복구 코드도 없는 하객은 새 하객으로 시작한다
    category: policy
    applies_to: G1
    trigger: 접근 정보 쿠키가 없는 브라우저가 정원 링크를 연다
    logic: IF 쿠키가 없다 THEN G1이다. 옛 기록을 찾거나 합치지 않는다. 옛 기록은 관리자 삭제(U3 A5)로 처리한다
    violation: 해당 없음
    source: [AC2.4.2]
  - id: BR1.3
    statement: G1의 닉네임 칸보다 앞에 개인정보 안내 세 가지를 보인다
    category: policy
    applies_to: G1 EntrySheet의 개인정보 안내 자리(U1이 연 자리에 U2가 끼운다)
    trigger: G1이 나온다
    logic: >
      안내는 1) 저장하는 것: 닉네임, 아바타, 꽃·메시지·사진 2) 보관 기한: GardenState.weddingInfo.retentionUntil(2028-02-27)까지
      3) 삭제 요청 방법: GardenState.weddingInfo.deletionContact 문구를 보인다.
      IF 처음 데이터에 GardenState가 없다(정원 상태를 읽지 못했다) THEN 보관 기한과 연락 창구 값을 지어내지 않고 G8로 간다(BR1.6)
    violation: 해당 없음. 문구는 설정값에서 오고 화면이 고쳐 쓰지 않는다
    source: [FR1.3, AC1.2.1, AC1.2.2]
  - id: BR1.4
    statement: 다시 들어온 하객에게는 개인정보 안내가 가로막지 않는다. 예식 정보 시트에서 언제든 다시 연다
    category: policy
    applies_to: G2, G5
    trigger: G2가 나오거나 하객이 예식 정보 시트를 연다
    logic: IF G2다 THEN 안내를 띄우지 않는다. 예식 정보 시트(G5)와 내 정보(G14)의 "이 정원에 남는 것과 지우는 날 [보기]"로 BR1.3과 같은 안내를 연다
    violation: 해당 없음
    source: [AC1.2.3]
  - id: BR1.5
    statement: 불러오는 중, 불러오지 못함(G8), 빈 정원은 서로 다른 화면이고 각각 무슨 일인지 문구로 말한다
    category: policy
    applies_to: 하객 앱 첫 화면 상태
    trigger: 하객 앱이 정원을 불러온다
    logic: >
      불러오는 중은 U1의 G1 불러오는 중 화면, 실패는 G8, 빈 정원은 U1의 G1·G4 빈 정원 문구를 쓴다.
      세 상태는 같은 문구를 쓰지 않는다
    violation: 해당 없음
    source: [AC1.4.4]
  - id: BR1.6
    statement: G8(정원을 불러오지 못함)은 페이지는 열렸지만 정원을 불러오지 못한 때 보인다([Q4] A)
    category: policy
    applies_to: G8
    trigger: 페이지가 열린 뒤 정원 불러오기가 실패한다
    logic: >
      IF 아래 중 하나다 THEN G8을 보인다. a) 정원 페이지가 정원에 잠시 들어갈 수 없다는 응답(U1 503 페이지)을 받았다
      b) 처음 데이터에 GardenState가 없다 c) 정원 화면 그림이나 스크립트를 받지 못했다 d) 아치를 지나 처음 실시간 연결이 열리지 않은 채 10초가 지났다.
      G8은 "정원을 불러오지 못했어요"와 "다시 시도"를 보이고 예식 날짜·장소·청첩장 링크를 화면 안에 함께 보인다.
      "다시 시도"는 페이지를 다시 불러온다. 성공하면 BR1.1에 따라 G1 또는 G2가 나온다.
      네트워크가 완전히 끊긴 채 처음 여는 경우는 페이지를 받지 못하므로 브라우저 기본 화면이 나온다. 이 경우는 G8 범위 밖이다
    violation: 해당 없음
    source: [FR1.4, AC1.4.1, AC1.4.2, AC1.4.3]

  # BR2 예식 정보
  - id: BR2.1
    statement: 예식 날짜, 장소, 청첩장 링크는 정원 서버와 상관없이 페이지에 실린 값으로 보인다
    category: policy
    applies_to: G5 예식 정보 시트, G8
    trigger: 하객이 "청첩장 보기"를 누르거나 G8이 나온다
    logic: >
      값은 C2 GardenState.weddingInfo(weddingDate, venueName, invitationUrl)를 읽는다. U1이 정원 페이지에 함께 싣는 처음 데이터에서 읽고 실시간 연결을 기다리지 않는다.
      하객 앱은 처음 받은 예식 정보를 기기에 저장해 두고, 연결이 끊긴 동안(G6)에는 저장한 값으로 시트를 연다
    violation: 해당 없음
    source: [FR2.1, FR1.4, AC1.4.2]
  - id: BR2.2
    statement: 예식 정보 버튼은 아치 앞, 정원 안, Festival, Memory Garden 어느 화면에서든 한 번 눌러 열린다
    category: policy
    applies_to: InvitationButton(C4 topButton), G5
    trigger: 하객 앱 화면이 나온다
    logic: >
      U2는 C4 topButton 자리에 "청첩장 보기" 버튼을 등록하고 sheet 자리에 예식 정보 시트를 등록한다.
      G1, G2, G4, G6, G7, G12, G13 어디서든 한 번 누르면 시트가 열린다. G8에서는 시트 없이 화면 안에 같은 내용을 둔다
    violation: 해당 없음
    source: [FR2.1, AC1.3.1]
  - id: BR2.3
    statement: 청첩장 링크는 GardenState.weddingInfo.invitationUrl을 연다
    category: policy
    applies_to: G5, G8의 "청첩장 열기"
    trigger: 하객이 청첩장 열기를 누른다
    logic: IF invitationUrl이 https 주소다 THEN 그 주소를 연다. 아니면 버튼을 보이지 않는다(설정 오류로 본다)
    violation: 버튼을 숨기고 서버 기록에 남긴다
    source: [FR2.1, AC1.3.2]
  - id: BR2.4
    statement: 예식 정보 시트는 글자 크기 200%에서도 날짜, 장소, 링크가 잘리거나 겹치지 않는다
    category: constraint
    applies_to: G5, G8
    trigger: 기기 글자 크기가 커진다
    logic: 시트는 세로로 늘어나고 넘치면 시트 안에서 스크롤한다. 날짜·장소 글자를 줄임표로 자르지 않는다
    violation: 손 점검에서 고친다
    source: [AC1.3.3]
  - id: BR2.5
    statement: R1에서 예식 정보는 설정값이다. 하객 앱과 관리 화면 어디에도 편집 기능이 없다
    category: policy
    applies_to: WeddingInfo
    trigger: 해당 없음
    logic: U2는 WeddingInfo를 읽기만 한다. 값을 바꾸는 C2 updateWeddingInfo는 부르지 않는다
    violation: 해당 없음
    source: [FR2.2, AC1.3.4]

  # BR3 복구 코드 발급과 보기
  - id: BR3.1
    statement: 복구 코드는 영문 대문자와 숫자 8자이고 0, O, 1, I는 쓰지 않는다 (Proposed)
    category: validation
    applies_to: GuestCredential(kind recovery)의 비밀값
    trigger: 복구 코드를 만든다
    logic: >
      글자 모음은 "23456789ABCDEFGHJKLMNPQRSTUVWXYZ" 32자다. 암호학적으로 안전한 난수로 8자를 고른다(약 40비트).
      화면에는 4자마다 하이픈을 넣어 "ABCD-2345"처럼 보인다. 하이픈은 코드의 일부가 아니다
    violation: 해당 없음
    source: [FR3.6, AC2.5.2]
  - id: BR3.2
    statement: 복구 코드는 서버 비밀 키를 섞은 해시로만 저장한다
    category: constraint
    applies_to: GuestCredential(kind recovery).secretHash
    trigger: 복구 코드를 저장하거나 확인한다
    logic: >
      secretHash = 서버 비밀 키로 만든 HMAC-SHA256(정규화한 코드). 서버 비밀 키는 호스팅 환경 변수에만 둔다.
      8자 코드는 경우의 수가 적어 일반 해시만 저장하면 저장소가 새었을 때 원문을 되찾을 수 있으므로 키 없는 해시는 쓰지 않는다.
      원문은 발급 응답에서 한 번만 나가고 서버 기록에 남기지 않는다
    violation: 해당 없음
    source: [FR3.6, NFR3, ADR-008]
  - id: BR3.3
    statement: 한 하객의 쓸 수 있는 복구 코드는 언제나 하나다
    category: constraint
    applies_to: GuestCredential(kind recovery)
    trigger: 복구 코드를 새로 발급한다
    logic: >
      IF 그 하객에게 취소되지 않은 복구 코드가 있다 THEN 새 코드를 저장하는 같은 일 단위 안에서 옛 코드를 취소한다(revokedAt).
      브라우저 접근 정보(kind browser)는 건드리지 않는다
    violation: 해당 없음
    source: [FR3.6, "[Q1]"]
  - id: BR3.4
    statement: 처음 참여를 마친 하객이 정원에 들어가면 복구 코드를 한 번 보여 주고 다시 볼 자리를 알려 준다
    category: policy
    applies_to: G14 내 정보
    trigger: 하객이 처음 아치를 지나 정원(G4)에 들어간다
    logic: >
      하객 앱은 그 하객의 코드를 기기에 저장해 두지 않았다면 복구 코드 발급을 요청한다(BR3.5). 받은 코드를 기기에 저장하고 내 정보 시트를 연 상태로 보인다.
      문구는 "다른 기기에서 이어 하려면 이 코드가 필요해요. 내 정보에서 언제든 다시 볼 수 있어요."다
    violation: 발급이 실패하면 시트 대신 "코드를 받지 못했어요. 내 정보에서 다시 받을 수 있어요"를 보이고 정원은 그대로 쓴다
    source: [AC2.5.1]
  - id: BR3.5
    statement: 복구 코드 발급은 접근 정보가 확인된 하객 본인만 요청한다
    category: authorization
    applies_to: 복구 코드 발급 요청
    trigger: 하객 앱이 복구 코드 발급을 요청한다
    logic: >
      서버는 C1 getGuestFromRequest로 요청한 하객을 확인한다. IF 확인되지 않는다 THEN 발급하지 않는다.
      확인되면 BR3.3에 따라 그 하객의 새 코드를 발급하고 원문과 코드 번호(credentialId)를 돌려준다. 요청에 하객 ID를 받지 않는다
    violation: NO_CREDENTIAL, CREDENTIAL_REVOKED, CREDENTIAL_EXPIRED(모두 retryable false). 하객 앱은 G1로 간다
    source: [FR3.6, NFR2]
  - id: BR3.6
    statement: 복구 코드 원문은 받은 브라우저의 저장 공간에만 둔다. 내 정보는 그 값을 다시 보인다([Q1] A)
    category: policy
    applies_to: 기기에 저장한 복구 코드, G14
    trigger: 하객이 내 정보를 연다
    logic: >
      기기에 저장한 값은 { guestId, credentialId, code }다. IF 저장한 guestId가 지금 하객과 같고 서버가 알려 준 지금 코드 번호와 credentialId가 같다 THEN 코드를 보인다.
      IF 저장한 값이 없거나 하객이 다르다 THEN 코드 대신 "이 기기에는 코드가 없어요"와 "새 코드 받기"를 보인다.
      IF 코드 번호가 다르다(다른 기기에서 새 코드를 받았다) THEN "이 코드는 더 이상 쓰이지 않아요"와 "새 코드 받기"를 보인다.
      지금 코드 번호는 접근 정보가 확인된 하객 본인에게만 알려 준다. 원문은 알려 주지 않는다
    violation: 해당 없음
    source: [FR3.6, AC2.5.1, "[Q1]"]
  - id: BR3.7
    statement: 새 코드 받기는 옛 코드를 바로 못 쓰게 한다는 것을 누르기 전에 알린다
    category: policy
    applies_to: G14 "새 코드 받기"
    trigger: 하객이 새 코드 받기를 누른다
    logic: >
      IF 그 하객에게 쓸 수 있는 코드가 있다 THEN 먼저 "새 코드를 받으면 전에 받은 코드는 쓸 수 없어요"를 보이고 한 번 더 확인 받는다.
      확인하면 BR3.5로 발급하고 기기에 새 값을 저장한다
    violation: 해당 없음
    source: ["[Q1]"]

  # BR4 복구 코드로 이어 하기
  - id: BR4.1
    statement: 넣은 코드는 대소문자, 하이픈, 공백을 정리한 뒤에 확인한다
    category: validation
    applies_to: 복구 코드 입력(G3)
    trigger: 서버가 복구 코드를 받는다
    logic: >
      IF 입력이 64자를 넘는다 THEN 정리하지 않고 INVALID_CODE다. 아니면 하이픈과 공백을 지우고 영문을 대문자로 바꾼다.
      IF 결과가 BR3.1의 글자 모음 8자가 아니다 THEN INVALID_CODE다. 형식이 틀린 입력은 잠금 횟수(BR5.2)에 센다
    violation: INVALID_CODE(retryable false). 화면은 넣은 코드를 칸에 남긴다
    source: [FR3.6, AC2.5.4]
  - id: BR4.2
    statement: 맞는 코드를 넣으면 그 기기가 같은 하객으로 이어진다
    category: policy
    applies_to: 복구 코드로 이어 하기
    trigger: BR5.1 잠금 확인을 통과한 코드가 들어온다
    logic: >
      서버는 C1 verifyCredential(recovery, 정리한 코드)로 하객을 찾는다. IF 찾았다 THEN C1 issueCredential(guestId, browser)로 이 기기의 브라우저 접근 정보를 새로 발급해 쿠키로 보낸다.
      하객 앱은 정원 페이지를 다시 열어 G2를 거쳐 같은 닉네임·아바타·꽃으로 정원에 들어간다. 넣은 코드는 이 기기에도 저장한다(BR3.6)
    violation: 해당 없음
    source: [FR3.6, AC2.5.3]
  - id: BR4.3
    statement: 틀린 코드, 취소된 코드, 지운 하객의 코드는 모두 같은 "맞지 않는 코드" 응답이다
    category: validation
    applies_to: 복구 코드로 이어 하기
    trigger: verifyCredential이 실패한다
    logic: >
      IF verifyCredential이 INVALID_CREDENTIAL 또는 CREDENTIAL_REVOKED다 THEN 하객에게는 INVALID_CODE 하나로 돌려준다. 어느 경우인지 알려 주지 않는다.
      잠금 횟수(BR5.2)를 하나 올린다
    violation: INVALID_CODE(retryable false). 화면은 "맞지 않는 코드예요. 다시 확인해 주세요"와 넣은 코드를 남긴다
    source: [FR3.6, AC2.5.4]
  - id: BR4.4
    statement: 코드로 이어 한 뒤에도 두 기기 모두 같은 하객으로 계속 들어온다. 코드도 보관 기한까지 계속 쓸 수 있다([Q3] A)
    category: policy
    applies_to: 복구 코드로 이어 하기
    trigger: BR4.2가 성공한다
    logic: >
      원래 기기의 브라우저 접근 정보와 복구 코드는 취소하지 않는다. 두 기기가 함께 정원을 열면 U1의 하객당 연결 하나 규칙에 따라 마지막에 연 쪽 아바타 하나만 남는다
    violation: 해당 없음
    source: [FR3.6, FR4.6, "[Q3]"]
  - id: BR4.5
    statement: 이미 다른 하객으로 들어와 있던 기기에서 코드를 넣으면 그 기기는 코드의 하객으로 바뀐다
    category: policy
    applies_to: 복구 코드로 이어 하기
    trigger: 접근 정보 쿠키가 있는 기기에서 BR4.2가 성공한다
    logic: >
      G3은 G1(처음)에서만 열리므로 보통은 쿠키가 없는 기기다. IF 쿠키가 있었다 THEN 새 접근 정보로 쿠키를 바꾼다. 전 하객의 기록은 그대로 남고 그 하객의 복구 코드로 다시 이어 갈 수 있다.
      기기에 저장한 전 하객의 복구 코드 값은 지우지 않는다(BR3.6이 guestId로 가려 보인다)
    violation: 해당 없음
    source: [FR3.6]

  # BR5 복구 코드 잠금
  - id: BR5.1
    statement: 복구 코드 입력의 "한 기기"는 잠금용 쿠키로 가린다([Q2] A)
    category: policy
    applies_to: RecoveryLockout, 잠금용 쿠키
    trigger: 서버가 복구 코드 입력을 받는다
    logic: >
      IF 요청에 잠금용 쿠키가 없거나 형식이 맞지 않는다 THEN 새 무작위 값을 만들어 쿠키로 보내고 그 값을 쓴다.
      lockKey = 서버 비밀 키로 만든 HMAC-SHA256(잠금용 쿠키 값). IF 그 lockKey의 lockedUntil이 지금보다 뒤다 THEN 코드를 확인하지 않고 LOCKED와 남은 초를 돌려준다
    violation: LOCKED(retryable true, 남은 초 포함). 화면은 칸과 버튼을 막고 남은 시간을 1초마다 줄여 보인다
    source: [FR3.7, AC2.6.1]
  - id: BR5.2
    statement: 같은 기기에서 맞지 않는 코드를 5번 연달아 넣으면 10분 동안 코드 입력을 막는다 (Proposed)
    category: constraint
    applies_to: RecoveryLockout
    trigger: BR4.1 또는 BR4.3에서 INVALID_CODE가 된다
    logic: >
      failedCount를 하나 올린다. IF failedCount가 5가 된다 THEN lockedUntil = 지금 + 10분, failedCount = 0으로 바꾼다.
      같은 lockKey의 두 요청이 동시에 와도 횟수를 하나도 잃지 않게 저장소에서 원자적으로 올린다
    violation: 다섯 번째 실패의 응답부터 LOCKED와 남은 초(600초)를 돌려준다
    source: [FR3.7, AC2.6.1]
  - id: BR5.3
    statement: 맞는 코드를 넣으면 그 기기의 틀린 횟수를 지운다
    category: constraint
    applies_to: RecoveryLockout
    trigger: BR4.2가 성공한다
    logic: 그 lockKey의 failedCount를 0으로, lockedUntil을 비운다. "연달아"는 성공 사이의 실패만 센다는 뜻이다
    violation: 해당 없음
    source: [FR3.7]
  - id: BR5.4
    statement: 잠금이 풀린 뒤에는 처음처럼 다시 넣을 수 있다
    category: constraint
    applies_to: RecoveryLockout
    trigger: lockedUntil이 지난 기기가 코드를 넣는다
    logic: IF lockedUntil이 지났다 THEN 막지 않는다. 맞는 코드면 들어가고(BR4.2), 틀리면 0부터 다시 센다
    violation: 해당 없음
    source: [FR3.7, AC2.6.3]
  - id: BR5.5
    statement: 막히는 것은 코드 입력뿐이다
    category: policy
    applies_to: G3, G1, G5
    trigger: 기기가 잠겨 있다
    logic: 잠긴 동안에도 새 닉네임으로 참여하기(U1 등록)와 예식 정보 보기는 된다. 하객 등록과 예식 정보는 잠금을 확인하지 않는다
    violation: 해당 없음
    source: [AC2.6.2]
  - id: BR5.6
    statement: 잠금용 쿠키를 지우면 다시 넣을 수 있다는 한계를 받아들인다([Q2] A)
    category: policy
    applies_to: RecoveryLockout
    trigger: 해당 없음
    logic: >
      잠금은 남의 코드를 손으로 마구 넣어 보는 것을 막는 장치다. 쿠키를 지우며 자동으로 시도하는 공격은 막지 못한다.
      코드 경우의 수(32의 8제곱, 약 1조)가 커서 특정 하객의 코드를 맞히려면 매우 많은 요청이 필요하다
    violation: 해당 없음
    source: ["[Q2]", FR3.7]

  # BR6 정원 인원 제한
  - id: BR6.1
    statement: 정원에는 하객 50명까지 함께 있다. 51번째 하객의 연결은 GARDEN_FULL로 닫는다
    category: constraint
    applies_to: 정원 실시간 연결(C3 guest 역할)
    trigger: 신원 확인을 통과한 하객 연결이 들어온다
    logic: >
      센 수 = 지금 정원에 있는 서로 다른 하객 수(C10 PresenceSnapshot.count와 같은 수). 큰 화면(venue 역할) 연결은 세지 않는다.
      IF 들어오는 하객이 이미 정원에 있다(같은 하객의 다른 탭이나 기기) THEN 세지 않고 U1의 하객당 연결 하나 규칙대로 받는다.
      IF 들어오는 하객이 새 하객이고 센 수가 50이다 THEN C3 sessionClosed(GARDEN_FULL)를 보내고 연결을 닫는다. 아바타를 만들지 않는다.
      자리 확인과 자리 차지는 한 번에 한다. 두 하객이 마지막 한 자리에 동시에 들어와도 한 명만 들어간다
    violation: GARDEN_FULL. 하객 앱은 G7로 간다
    source: [FR4.3, AC3.4.2, C3]
  - id: BR6.2
    statement: 끊긴 하객의 자리는 비워 두지 않는다([Q6] A)
    category: policy
    applies_to: 정원 인원 제한
    trigger: 하객 연결이 닫힌다
    logic: 연결이 닫히는 즉시(U1의 25초 무응답 정리 포함) 자리가 빈다. 먼저 연결하는 하객이 그 자리를 가진다
    violation: 해당 없음
    source: [FR4.3, "[Q6]"]
  - id: BR6.3
    statement: G7에서는 30초마다 저절로 다시 들어가 본다 (Proposed)
    category: policy
    applies_to: G7 정원이 가득 참
    trigger: GARDEN_FULL을 받는다
    logic: >
      남은 초를 30부터 1초마다 줄여 보이고 0이 되면 다시 연결한다. 자리가 나면 하객이 아무것도 누르지 않아도 정원에 들어간다.
      처음 온 하객은 G7 동안에도 G1의 이름 정하기와 모습 고르기를 할 수 있다. 예식 정보는 그대로 보인다.
      GARDEN_FULL은 U1의 "어느 이유든 자동으로 다시 연결하지 않는다" 규칙의 예외다. 이 30초 재시도만 허용한다
    violation: 해당 없음
    source: [AC3.4.2, AC3.4.3, C3]
  - id: BR6.4
    statement: 50명 기준의 연결 수와 전송량이 호스팅 한도와 월 3만 원 안에 있는지는 인프라 설계 문서의 계산으로 확인한다
    category: constraint
    applies_to: 정원 인원 제한
    trigger: 해당 없음
    logic: U2는 50이라는 상한을 설정값(maxGuests, 기본 50)으로 두고 코드에 박지 않는다. 계산은 U2 인프라 설계 단계에서 U1 인프라 설계의 값을 확인한다
    violation: 해당 없음
    source: [FR4.3, AC3.4.1, NFR4]

  # BR7 연결 상태와 다시 연결
  - id: BR7.1
    statement: 연결이 끊기면 바로 "다시 연결하는 중"을 글자와 아이콘으로 보이고 저절로 다시 연결한다
    category: policy
    applies_to: StatusChip(C4 statusChip reconnecting), G4
    trigger: 실시간 연결이 이유 없이 닫힌다(sessionClosed 없이 끊김)
    logic: >
      칩은 "다시 연결하는 중"과 원형 화살표 아이콘을 함께 보인다. 색만으로 상태를 알리지 않는다.
      끊긴 동안 정원 안에서 내 아바타는 움직일 수 있지만 서버로 보내지 않는다. 다른 하객은 마지막 자리에 멈춘다
    violation: 해당 없음
    source: [FR4.4, AC3.3.1, AC3.3.3]
  - id: BR7.2
    statement: 다시 연결은 10초마다 시도하고, 화면이 다시 보이거나 기기가 네트워크를 되찾으면 바로 한 번 더 시도한다
    category: policy
    applies_to: 하객 앱 다시 연결
    trigger: BR7.1의 끊김
    logic: >
      끊긴 직후 한 번 시도하고 그 뒤 10초마다 시도한다. 페이지가 열려 있는 동안 멈추지 않는다.
      IF 브라우저가 네트워크를 되찾았다고 알리거나 화면이 다시 보인다 THEN 기다리지 않고 바로 시도한다.
      시도할 때마다 같은 브라우저 접근 정보로 연결하므로 같은 하객으로 이어진다
    violation: 해당 없음
    source: [FR4.4, AC3.3.2]
  - id: BR7.3
    statement: 30초 넘게 다시 연결하지 못하면 G6(연결 끊김)을 보인다
    category: policy
    applies_to: G6, StatusChip(disconnected)
    trigger: 끊긴 뒤 30초가 지나도 연결되지 않는다
    logic: >
      칩을 "연결 끊김"으로 바꾸고 정원을 흐리게 한 뒤 G6 시트를 띄운다. G6은 "10초마다 다시 연결하고 있어요", "지금 다시 연결하기", "예식 정보 보기"를 보인다.
      "지금 다시 연결하기"는 기다리지 않고 바로 시도한다. 다시 연결 시도는 BR7.2대로 계속한다
    violation: 해당 없음
    source: [FR4.4, AC3.3.1]
  - id: BR7.4
    statement: 다시 연결되면 안내를 걷고 전체 상태를 다시 읽어 같은 닉네임으로 이어진다
    category: policy
    applies_to: 하객 앱 다시 연결
    trigger: 다시 연결이 성공한다
    logic: >
      G6 시트와 끊김 칩을 걷고 "다시 연결됐어요"를 3초 보인다. C3 따라잡기 규칙대로 C2 getGardenState, C10 getPresenceSnapshot(U4가 있으면 C8 listVisibleFlowers)을 다시 읽어 화면을 맞춘다.
      다른 하객 화면에는 U1의 하객당 연결 하나 규칙대로 내 아바타가 하나만 보인다
    violation: 해당 없음
    source: [FR4.4, AC3.3.2, AC3.3.4, C3]
  - id: BR7.5
    statement: 서버가 이유를 알리고 닫은 연결은 다시 연결하지 않고 이유에 맞는 화면으로 간다
    category: policy
    applies_to: 하객 앱 다시 연결
    trigger: sessionClosed를 받는다
    logic: >
      GARDEN_FULL이면 G7(BR6.3). CREDENTIAL_REVOKED와 NOT_AUTHORIZED면 정원 페이지를 다시 열어 G1로 간다(관리자가 지운 하객).
      OPENED_ELSEWHERE면 U1의 "다른 창에서 정원을 열었어요" 안내를 그대로 둔다. 이 경우들은 BR7.2의 자동 다시 연결을 하지 않는다
    violation: 해당 없음
    source: [FR4.4, C3]
  - id: BR7.6
    statement: 끊긴 하객의 아바타는 다른 하객 화면에서 30초 안에 사라진다. 정리는 U1의 무응답 정리를 그대로 쓴다
    category: constraint
    applies_to: 정원 실시간 연결
    trigger: 하객의 연결이 조용해진다
    logic: >
      U1의 무응답 정리 규칙(10초마다 살아 있다는 신호, 25초 무응답이면 연결을 닫고 presenceLeft)이 30초 안에 정리한다. U2는 이 값을 바꾸지 않는다.
      U2의 다시 연결 간격(BR7.2)은 이 규칙과 상관없다
    violation: 해당 없음
    source: [FR4.5, AC3.2.2]
```

## 규칙 요약

| ID | 규칙 | 종류 | 근거 |
|---|---|---|---|
| BR1.1 | 접근 정보가 있으면 G2, 없으면 G1 | policy | FR3.5 |
| BR1.2 | 저장 공간이 지워졌고 코드도 없으면 새 하객 | policy | AC2.4.2 |
| BR1.3 | G1 닉네임 칸 앞에 개인정보 안내 세 가지 | policy | FR1.3 |
| BR1.4 | 다시 온 하객에게 안내를 띄우지 않고 시트에서 다시 연다 | policy | AC1.2.3 |
| BR1.5 | 불러오는 중, 실패, 빈 정원은 다른 화면 | policy | AC1.4.4 |
| BR1.6 | G8은 페이지가 열린 뒤 정원을 못 불러올 때 | policy | FR1.4, [Q4] |
| BR2.1 | 예식 정보는 페이지에 실린 값, 끊겨도 보인다 | policy | FR2.1 |
| BR2.2 | 모든 화면에서 한 번 눌러 예식 정보 | policy | AC1.3.1 |
| BR2.3 | 청첩장 링크는 invitationUrl | policy | AC1.3.2 |
| BR2.4 | 글자 크기 200%에서도 잘리지 않음 | constraint | AC1.3.3 |
| BR2.5 | 예식 정보 편집 기능 없음 | policy | FR2.2 |
| BR3.1 | 복구 코드 8자, 0·O·1·I 없음 | validation | AC2.5.2 |
| BR3.2 | 복구 코드는 서버 키를 섞은 해시로만 저장 | constraint | ADR-008, NFR3 |
| BR3.3 | 하객당 쓸 수 있는 코드는 하나 | constraint | [Q1] |
| BR3.4 | 처음 정원에 들어가면 코드를 한 번 보여 줌 | policy | AC2.5.1 |
| BR3.5 | 코드 발급은 확인된 본인만 | authorization | NFR2 |
| BR3.6 | 코드 원문은 받은 브라우저에만 저장해 다시 보임 | policy | [Q1] |
| BR3.7 | 새 코드 받기 전에 옛 코드가 막힌다고 알림 | policy | [Q1] |
| BR4.1 | 입력 코드는 대소문자·하이픈·공백 정리 뒤 확인 | validation | AC2.5.4 |
| BR4.2 | 맞는 코드면 이 기기에 새 접근 정보 | policy | AC2.5.3 |
| BR4.3 | 틀림·취소·지운 하객은 모두 같은 응답 | validation | AC2.5.4 |
| BR4.4 | 두 기기 모두 유지, 코드도 계속 | policy | [Q3] |
| BR4.5 | 다른 하객이던 기기는 코드의 하객으로 바뀜 | policy | FR3.6 |
| BR5.1 | 한 기기는 잠금용 쿠키로 가림 | policy | [Q2] |
| BR5.2 | 5번 연달아 틀리면 10분 막음 | constraint | AC2.6.1 |
| BR5.3 | 맞으면 틀린 횟수를 지움 | constraint | FR3.7 |
| BR5.4 | 잠금이 풀리면 다시 넣을 수 있음 | constraint | AC2.6.3 |
| BR5.5 | 막히는 것은 코드 입력뿐 | policy | AC2.6.2 |
| BR5.6 | 쿠키를 지우면 다시 넣을 수 있는 한계를 받아들임 | policy | [Q2] |
| BR6.1 | 하객 50명까지, 51번째는 GARDEN_FULL | constraint | FR4.3 |
| BR6.2 | 끊긴 하객의 자리는 비워 두지 않음 | policy | [Q6] |
| BR6.3 | G7에서 30초마다 자동 재시도 | policy | AC3.4.3 |
| BR6.4 | 50명 상한은 설정값, 비용은 인프라 설계에서 확인 | constraint | AC3.4.1 |
| BR7.1 | 끊기면 바로 글자와 아이콘으로 다시 연결 중 | policy | AC3.3.1 |
| BR7.2 | 10초마다, 화면 복귀·네트워크 복귀 때 바로 시도 | policy | FR4.4 |
| BR7.3 | 30초 넘으면 G6 | policy | FR4.4 |
| BR7.4 | 다시 연결되면 전체 상태를 다시 읽음 | policy | AC3.3.2 |
| BR7.5 | 이유가 있는 닫힘은 다시 연결하지 않음 | policy | C3 |
| BR7.6 | 끊긴 아바타 정리는 U1의 무응답 정리 | constraint | FR4.5 |
