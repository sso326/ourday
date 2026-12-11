# U1 첫 조각 업무 규칙

첫 조각의 규칙이다. 아래 YAML이 원본이고 맨 아래 표는 YAML을 옮긴 요약이다. 규칙 번호는 묶음별로 매겼다. BR1 입장, BR2 닉네임, BR3 아바타, BR4 등록과 접근 정보, BR5 실시간 접속, BR6 하객 삭제 단계, BR7 하객 화면, BR8 정원 상태다.

값 가운데 (Proposed)는 이번 설계에서 처음 제안한 값이다. 두 사람이 게이트에서 고칠 수 있다.

```yaml
rules:
  # BR1 입장
  - id: BR1.1
    statement: 정원은 고정 주소 하나(/garden)로 열리고 가입, 로그인, 앱 설치, 하객별 링크, 입장 확인 질문이 없다
    category: policy
    applies_to: 정원 입장 페이지
    trigger: 누군가 정원 링크를 연다
    logic: IF 브라우저에 쓸 수 있는 접근 정보가 없다 THEN 아치 앞 입장 화면(G1)을 보인다. IF 쓸 수 있는 접근 정보가 있다 THEN 그 하객으로 정원에 바로 들어간다(U2가 G2 다시 옴 화면으로 바꾼다)
    violation: 해당 없음. 누구든 같은 주소로 아치 앞에 도착한다
    source: [FR1.1, FR1.2, E1]
  - id: BR1.2
    statement: U1이 만드는 하객 화면의 모든 문구는 한국어다
    category: policy
    applies_to: G1, G4, 하객 앱 뼈대
    trigger: 화면 문구를 쓴다
    logic: IF 화면에 보이는 문구다 THEN 한국어 "~해요"체로 쓴다. Festival, Memory Garden은 고유 이름이라 그대로 쓴다
    violation: 리뷰에서 고친다
    source: [NFR5]

  # BR2 닉네임
  - id: BR2.1
    statement: 닉네임 입력은 정해진 순서로 정리한 뒤에 검사한다([Q1] A)
    category: validation
    applies_to: 하객 등록
    trigger: 서버가 닉네임을 받는다
    logic: >
      IF 입력이 64 코드 단위를 넘는다 THEN 정리하지 않고 TOO_LONG으로 거절한다.
      아니면 1) 유니코드 NFC로 정규화하고 2) 제어 문자와 보이지 않는 글자(폭 없는 공백, 방향 바꿈 표시 등)를 지우되
      이모지 하나를 이루는 이음 글자와 모양 선택 글자는 남기고 3) 안쪽에서 이어지는 공백은 공백 하나로 줄이고 4) 앞뒤 공백을 지운다
    violation: TOO_LONG(retryable false). 화면은 입력을 그대로 남기고 글자 수 안내를 보인다
    source: [FR3.1, corner-checklist Text]
  - id: BR2.2
    statement: 정리한 닉네임은 화면 글자 기준 2~8자다. 공백만 있던 입력은 거절한다
    category: validation
    applies_to: 하객 등록
    trigger: BR2.1 정리가 끝난다
    logic: >
      글자 수는 화면에 보이는 글자(grapheme) 하나를 1자로 센다. 이모지 하나도 1자다.
      IF 정리 결과가 빈 문자열 THEN BLANK. IF 1자 THEN TOO_SHORT. IF 9자 이상 THEN TOO_LONG. 2~8자면 받는다
    violation: BLANK, TOO_SHORT, TOO_LONG(모두 retryable false). 화면은 입력한 글자를 지우지 않고 칸 아래에 이유를 적는다
    source: [FR3.1]
  - id: BR2.3
    statement: 닉네임은 하나만 쓸 수 있다. 같은지는 NFC 정규화와 대소문자 접기 뒤의 키로 판단한다
    category: constraint
    applies_to: Guest.nicknameKey
    trigger: 하객 등록을 저장한다
    logic: >
      nicknameKey = 정리한 닉네임을 NFC 정규화하고 언어 설정과 상관없는 유니코드 대소문자 접기를 한 값.
      IF 같은 nicknameKey가 이미 있다 THEN 저장하지 않는다. 두 요청이 동시에 오면 저장소의 하나뿐 조건으로 먼저 저장된 하나만 성공한다
    violation: NICKNAME_TAKEN(retryable false)과 BR2.4의 제안 이름
    source: [FR3.2]
  - id: BR2.4
    statement: 닉네임이 겹치면 지금 쓸 수 있는 제안 이름을 하나 돌려준다
    category: calculation
    applies_to: NICKNAME_TAKEN 응답
    trigger: BR2.3에서 거절한다
    logic: >
      n = 2부터 999까지 차례로 정리한 닉네임 뒤에 숫자 n을 붙인다. IF 붙인 결과가 8자를 넘는다 THEN 닉네임의 끝 글자를 숫자가 들어갈 만큼 뗀다.
      그 키가 비어 있는 첫 이름을 제안한다. 제안 이름은 맡아 두지 않는다. 999까지 없으면 제안 없이 거절한다
    violation: 해당 없음
    source: [FR3.3]
  - id: BR2.5
    statement: 제안 이름을 그대로 눌러도 일반 등록과 똑같이 검사한다
    category: constraint
    applies_to: 하객 등록
    trigger: 하객이 제안 이름 버튼을 누른다
    logic: IF 그사이 다른 하객이 먼저 그 이름을 가져갔다 THEN BR2.3에 따라 거절하고 BR2.4로 새 제안을 준다
    violation: NICKNAME_TAKEN과 새 제안 이름
    source: [FR3.3]
  - id: BR2.6
    statement: 닉네임은 어디서든 글자로만 그린다
    category: policy
    applies_to: 하객 앱의 이름판, 다른 하객 목록
    trigger: 화면에 닉네임을 그린다
    logic: 닉네임 안의 꺾쇠, 따옴표 같은 표시는 HTML로 해석하지 않고 글자 그대로 보인다
    violation: 자동 테스트에서 실패로 잡는다
    source: [NFR2, components.md GuestApp]

  # BR3 아바타
  - id: BR3.1
    statement: 아바타는 카탈로그에서 status approved인 프리셋과 부품만 받는다
    category: validation
    applies_to: 하객 등록의 AvatarConfig
    trigger: 서버가 아바타 구성을 받는다
    logic: IF presetId가 승인된 프리셋이 아니다 THEN INVALID_AVATAR로 거절한다. 슬롯 6개가 모두 있어야 하고 모르는 슬롯은 무시한다
    violation: INVALID_AVATAR(retryable false)
    source: [FR3.4, FR13.1]
  - id: BR3.2
    statement: 승인되지 않은 부품 값은 그 슬롯만 프리셋 값으로 바꿔 저장하고 바꾼 슬롯을 알려 준다
    category: validation
    applies_to: 하객 등록의 AvatarConfig.parts
    trigger: BR3.1을 통과한 구성에 승인 목록에 없는 슬롯 값이 있다
    logic: 그 슬롯을 고른 프리셋의 값으로 바꾸고 응답의 adjustedSlots에 슬롯 이름을 담는다. 화면은 "모습 일부를 기본으로 바꿨어요"를 보인다
    violation: 해당 없음. 등록은 성공한다
    source: [garden-avatar.md §1 실패할 때, FR3.4]
  - id: BR3.3
    statement: 하객 아바타 에셋(CHR-001~005)이 승인되기 전에는 프리셋 줄, 꾸미기, 입장 버튼을 보이지 않고 임시 그림도 쓰지 않는다
    category: policy
    applies_to: G1, G4
    trigger: 하객 앱을 만들거나 배포한다
    logic: IF 카탈로그에 승인된 하객 아바타가 없다 THEN 아치 앞 화면은 입장 시트 대신 "정원 준비 중이에요" 안내만 보이고 서버도 등록을 받지 않는다(AVATARS_UNAVAILABLE)
    violation: PR 자동 검사가 승인되지 않은 에셋 참조를 막는다
    source: [FR13.1, FR13.2]

  # BR4 등록과 접근 정보
  - id: BR4.1
    statement: 하객 등록은 Guest와 브라우저 접근 정보 하나를 함께 저장하고, 둘 중 하나라도 실패하면 둘 다 남기지 않는다
    category: constraint
    applies_to: 하객 등록
    trigger: BR2와 BR3을 통과한다
    logic: 128비트 이상의 추측할 수 없는 비밀값을 만든다. 해시만 저장하고 원문은 BR4.8의 쿠키로만 브라우저에 보낸다. 응답 본문에는 싣지 않는다
    violation: 저장 실패는 INTERNAL(retryable true). 화면은 이름과 모습을 남기고 "다시 시도"를 보인다
    source: [FR3.5, ADR-008, NFR3]
  - id: BR4.2
    statement: 브라우저 접근 정보는 보관 기한 끝(2028-02-27T15:00:00Z)까지 유효하다([Q3] A)
    category: policy
    applies_to: GuestCredential(kind browser)
    trigger: 브라우저 접근 정보를 발급한다
    logic: expiresAt = WeddingInfo.retentionUntil 날의 한국 시간 끝. 쓸 때마다 늘리지 않는다. 그 전에는 관리자 삭제(BR6.1)로만 쓸 수 없게 된다
    violation: 기한이 지나면 BR4.5가 CREDENTIAL_EXPIRED를 돌려준다
    source: [FR10.3, Q3]
  - id: BR4.3
    statement: 입장 저장 응답을 못 받고 다시 누른 하객은 같은 하객으로 이어진다
    category: constraint
    applies_to: 하객 등록
    trigger: 같은 등록 키로 등록 요청이 다시 온다
    logic: >
      브라우저는 입장을 시도할 때마다 추측할 수 없는 등록 키를 만들어 성공할 때까지 같은 키를 보낸다. 서버는 키의 해시를 Guest에 10분 동안 둔다.
      IF 10분 안에 같은 키와 같은 nicknameKey로 다시 온다 THEN 새 Guest를 만들지 않고, 그 하객의 앞서 발급한 browser 접근 정보를 취소한 뒤 새로 하나 발급해 같은 하객을 돌려준다.
      단 그 하객에 accessBlockedAt이 있으면 이어 주지 않는다(BR4.7)
    violation: 키가 다르거나 접근이 막힌 하객이면 일반 등록으로 보고 BR2.3이 적용된다
    source: [corner-checklist Screens 두 번 누르기, Network 재시도]
  - id: BR4.4
    statement: 같은 인터넷 주소에서 새 하객 등록은 1분에 30명까지 받는다([Q5] A)
    category: policy
    applies_to: 하객 등록
    trigger: 등록 요청이 온다(BR4.3 재시도는 세지 않는다)
    logic: >
      sourceKey = 인터넷 주소를 서버 비밀값으로 해시한 값. 주소를 알 수 없으면 "unknown" 한 칸으로 센다.
      IF 그 칸의 1분 창 안에서 이미 30명이 등록했다 THEN 거절한다. 1분이 지나면 창과 기록을 버린다
    violation: RATE_LIMITED(retryable true). 화면은 "잠시 뒤 다시 해 주세요"와 입력 유지
    source: [FR1.2, Q5]
  - id: BR4.5
    statement: 하객 확인은 요청에 실린 비밀값의 해시로 접근 정보를 찾아 판단한다
    category: authorization
    applies_to: C1 getGuestFromRequest
    trigger: 하객 쪽 서버 동작이나 실시간 연결이 시작된다
    logic: >
      비밀값은 BR4.8의 쿠키에서만 읽는다. 주소(query)나 요청 본문에 실린 값은 보지 않는다.
      IF 비밀값이 없다 THEN NO_CREDENTIAL. 해시가 어느 접근 정보와도 맞지 않으면(지운 하객 포함) NO_CREDENTIAL.
      IF revokedAt이 있거나 그 하객에 accessBlockedAt이 있다 THEN CREDENTIAL_REVOKED. IF expiresAt이 지났다 THEN CREDENTIAL_EXPIRED. 모두 아니면 그 하객의 GuestProfile을 돌려준다.
      비교는 비밀값을 해시한 뒤 저장된 해시로 찾는다. 원문과 쿠키 헤더를 기록이나 오류 메시지에 남기지 않는다
    violation: 위 오류 코드(retryable false). 서버는 응답에서 쿠키를 지우고, 하객 앱은 아치 앞 입장(G1)으로 간다
    source: [C1, FR11.2, NFR2]
  - id: BR4.6
    statement: U1의 하객 쪽 서버 동작은 등록을 빼고 모두 BR4.5 하객 확인을 먼저 통과해야 한다
    category: authorization
    applies_to: 실시간 연결, 하객 정보 읽기
    trigger: 하객 쪽 요청이 온다
    logic: IF BR4.5가 실패한다 THEN 요청을 실행하지 않는다. 하객은 자기 Guest 기록만 읽고 다른 하객 기록은 공개 프로필(닉네임, 아바타)만 실시간 메시지로 받는다
    violation: 요청 거절, 실시간 연결은 NOT_AUTHORIZED로 닫힌다
    source: [NFR2, FR11.2]
  - id: BR4.7
    statement: 접근이 막힌 하객(accessBlockedAt 있음)에게는 어떤 길로도 새 접근 정보를 만들지 않는다
    category: authorization
    applies_to: 등록 재시도(BR4.3), C1 issueCredential, C1 verifyCredential
    trigger: 접근 정보를 새로 만들거나 복구 코드로 이어 주려 한다
    logic: >
      IF 대상 하객에 accessBlockedAt이 있다 THEN 만들지 않는다. C1 issueCredential은 NOT_FOUND를, verifyCredential은 CREDENTIAL_REVOKED를 돌려준다.
      U2의 복구 코드 발급과 확인도 이 함수를 거치므로 같은 규칙을 따른다. 계약 C1의 오류 코드는 바꾸지 않는다
    violation: 위 오류 코드(retryable false)
    source: [FR11.3, C7 접근 막기, Domain Design 리뷰 R-01]
  - id: BR4.8
    statement: 브라우저 접근 정보는 화면 코드가 읽을 수 없는 쿠키로만 주고받고, 요청 출처를 확인한다
    category: authorization
    applies_to: 하객 등록 응답, 정원 페이지 요청, 실시간 연결
    trigger: 접근 정보를 브라우저에 주거나 브라우저에서 받는다
    logic: >
      쿠키는 화면 코드 접근 금지(HttpOnly), 암호화 연결에서만(Secure), 같은 사이트 요청에만(SameSite Lax), 정원 서비스 주소 전체 경로, 만료는 expiresAt이다.
      실시간 연결과 하객 등록은 요청의 출처(Origin)가 허용 목록(정원 서비스 주소)에 있을 때만 처리한다. IF 출처가 없거나 목록에 없다 THEN 실시간 연결은 NOT_AUTHORIZED로 닫고 등록은 거절한다.
      비밀값을 주소(query), 화면 코드가 읽는 저장 공간, 응답 본문에 두지 않는다
    violation: NOT_AUTHORIZED(실시간), FORBIDDEN_ORIGIN(등록, retryable false)
    source: [NFR2, NFR3, ADR-008, 설계 리뷰 1회차]

  # BR5 실시간 접속
  - id: BR5.1
    statement: garden 채널은 등록된 확인 함수를 통과한 연결만 구독한다
    category: authorization
    applies_to: 실시간 연결
    trigger: 기기가 garden 채널에 연결한다
    logic: 등록된 확인 함수를 차례로 부르고 처음 통과한 역할(guest 또는 venue)로 구독한다. IF 아무것도 통과하지 못한다 THEN sessionClosed(NOT_AUTHORIZED)를 보내고 닫는다. 확인 전에는 어떤 메시지 본문도 보내지 않는다
    violation: 연결 닫힘
    source: [C3 구독 규칙, NFR2]
  - id: BR5.2
    statement: 새로 들어온 하객은 아치 앞 입장 위치에 서고, 이미 있던 하객의 지금 위치를 받는다
    category: policy
    applies_to: 실시간 연결(guest)
    trigger: 하객 연결이 active가 된다
    logic: >
      IF 그 하객의 다른 active 세션이 없다 THEN 위치를 GardenMap.entryPosition으로 두고 다른 연결에 presenceJoined(닉네임, 아바타, 위치)를 보낸다.
      들어온 연결에는 C10 getPresenceSnapshot으로 지금 정원의 하객과 위치를 준다
    violation: 해당 없음
    source: [FR4.2, AC3.2.4, ADR-006]
  - id: BR5.3
    statement: 같은 하객의 새 연결이 active가 되면 앞 연결을 닫고 아바타는 하나만 둔다([Q2] A)
    category: constraint
    applies_to: 실시간 연결(guest)
    trigger: 이미 active 세션이 있는 하객이 새로 연결한다
    logic: >
      앞 세션에 sessionClosed(OPENED_ELSEWHERE)를 보내고 닫는다. presenceLeft나 새 presenceJoined는 보내지 않는다.
      새 세션 위치는 entryPosition이고 다른 연결에는 presenceMoved로 알린다. 닫힌 탭은 저절로 다시 연결하지 않고
      "다른 창에서 정원을 열었어요"와 "여기서 다시 열기" 버튼을 보인다. 버튼을 누르면 그 탭이 새 연결이 되어 같은 규칙이 적용된다
    violation: 해당 없음
    source: [FR4.6, AC3.2.3, Q2]
  - id: BR5.4
    statement: 움직임 메시지는 정수 좌표이고 세계 범위 안이어야 한다
    category: validation
    applies_to: presenceMove
    trigger: 서버가 움직임을 받는다
    logic: IF 보낸 연결의 역할이 guest가 아니다 THEN 버린다. IF x가 0~1151, y가 0~575 정수가 아니거나 모양이 맞지 않는다 THEN 버린다
    violation: 조용히 버린다. 다른 하객에게 전하지 않는다
    source: [FR4.7, C3 Position]
  - id: BR5.5
    statement: 움직임의 목표 칸은 지나갈 수 있는 칸이어야 한다
    category: validation
    applies_to: presenceMove
    trigger: BR5.4를 통과한다
    logic: 칸 = (floor(x/32), floor(y/32)). IF GardenMap.walkable에서 그 칸이 false THEN 버린다
    violation: 조용히 버린다
    source: [FR4.7, AC3.1.3, AC3.5.1]
  - id: BR5.6
    statement: 한 하객의 움직임은 최근 1초 안에 10번까지만 받는다
    category: constraint
    applies_to: presenceMove
    trigger: BR5.5를 통과한다
    logic: 하객별로 최근 1초 동안 받아들인 움직임 수를 센다. IF 이미 10번이다 THEN 버린다. 1초가 지나면 다시 받는다(설정값 maxMovesPerSecond, 기본 10)
    violation: 조용히 버린다. 정상 속도로 돌아오면 자동으로 다시 반영된다
    source: [FR4.7, AC3.5.2, AC3.5.3, C3 F2]
  - id: BR5.7
    statement: 걸음 속도로 갈 수 없는 거리를 한 번에 건너뛰는 움직임은 버린다([Q4] A)
    category: validation
    applies_to: presenceMove
    trigger: BR5.6을 통과한다
    logic: >
      허용 거리 = 걸음 속도 × 마지막으로 받아들인 뒤 지난 시간 × 1.5 + 32px.
      걸음 속도는 초당 4칸(128px)이다(Proposed). 시간은 서버가 받은 시각을 되돌아가지 않는 시계로 잰다.
      IF 마지막으로 받아들인 위치와의 직선 거리가 허용 거리를 넘는다 THEN 버린다. 받아들이면 위치와 시각을 바꾼다
    violation: 조용히 버린다. 다음 움직임은 버리지 않은 마지막 위치와 비교한다
    source: [US3.5, FR4.7, Q4]
  - id: BR5.8
    statement: 받아들인 움직임은 서버 순번을 붙여 다른 모든 연결에 보낸다
    category: policy
    applies_to: presenceMoved
    trigger: BR5.7까지 통과한다
    logic: 순번(seq)은 서버가 늘려 가며 매긴다. 받는 쪽은 같은 하객의 움직임 중 순번이 더 작은 것을 버린다. 보낸 연결에는 다시 보내지 않는다. 손 점검 합격선은 다른 기기에 2초 안에 보이는 것이다
    violation: 해당 없음
    source: [FR4.2, AC3.2.1, C3 Envelope]
  - id: BR5.9
    statement: 하객이 정원을 떠나면 30초 안에 다른 화면에서 아바타가 사라진다
    category: policy
    applies_to: 실시간 연결(guest)
    trigger: 연결이 닫히거나 신호가 끊긴다
    logic: >
      IF 연결이 닫혔다(탭 닫기, 페이지 이동) THEN 바로 presenceLeft를 보낸다.
      하객 앱은 10초마다 살아 있음 신호를 보낸다. IF 서버가 25초 동안 아무것도 받지 못했다 THEN 그 연결을 닫고 presenceLeft를 보낸다(Proposed)
    violation: 해당 없음
    source: [FR4.5, AC3.2.2]
  - id: BR5.10
    statement: 접속 현황은 하객을 한 번씩만 센다
    category: calculation
    applies_to: C10 getPresenceSnapshot
    trigger: 접속 현황을 읽는다
    logic: count = active guest 세션을 가진 서로 다른 guestId 수. venue 연결은 세지 않는다. guests에는 하객마다 닉네임, 아바타, 마지막 위치를 하나씩 담는다
    violation: 해당 없음
    source: [FR4.6, C10]
  - id: BR5.11
    statement: 아바타 위치는 저장하지 않는다
    category: policy
    applies_to: PresenceSession
    trigger: 연결이 닫힌다
    logic: 세션과 위치를 메모리에서 버린다. 다시 들어오면 entryPosition에서 시작한다
    violation: 해당 없음
    source: [ADR-006]

  # BR6 하객 삭제 단계(C7)
  - id: BR6.1
    statement: 접근 막기 단계(identity.revoke-access, order 10)는 그 하객의 접근 정보를 모두 취소하고 연결을 끊는다
    category: policy
    applies_to: C7 deleteOne
    trigger: U3이 하객 한 명 삭제를 실행한다
    logic: >
      먼저 그 하객의 Guest에 accessBlockedAt을 넣어 새 접근 정보 발급을 막는다(BR4.7).
      그 하객의 아직 취소되지 않은 접근 정보(browser, recovery)에 revokedAt을 넣는다. 그다음 C3 disconnectGuest로 모든 연결에 sessionClosed(CREDENTIAL_REVOKED)를 보내고 닫는다.
      다른 연결에는 presenceLeft를 보낸다. removed = 취소한 접근 정보 수. 이미 모두 취소됐으면 removed 0으로 성공한다
    violation: 저장 실패는 STEP_FAILED(retryable true). U3이 같은 deletionId로 다시 실행한다
    source: [FR11.3, FR11.4, C7, R-01]
  - id: BR6.2
    statement: 접근 막기 단계의 모두 지우기(deleteAll)는 모든 하객의 접근 정보를 취소하고 모든 하객 연결을 끊는다
    category: policy
    applies_to: C7 deleteAll
    trigger: U7이 보관 기한 뒤 전체 삭제를 요청한다
    logic: 모든 Guest에 accessBlockedAt을 넣고, 취소되지 않은 접근 정보 전부에 revokedAt을 넣고, guest 역할 연결을 모두 CREDENTIAL_REVOKED로 닫는다. venue 연결은 닫지 않는다
    violation: STEP_FAILED(retryable true)
    source: [FR10.3, C7]
  - id: BR6.3
    statement: 신원 지우기 단계(identity.delete, order 90)는 그 하객의 Guest와 접근 정보를 지워 닉네임을 다시 쓸 수 있게 한다
    category: policy
    applies_to: C7 deleteOne
    trigger: 앞 단계가 모두 끝난다
    logic: 그 하객의 GuestCredential을 모두 지우고 Guest를 지운다. removed = 지운 행 수. 이미 없으면 removed 0으로 성공한다
    violation: STEP_FAILED(retryable true)
    source: [FR11.3, AC8.2.2, C7]
  - id: BR6.4
    statement: 신원 지우기 단계의 모두 지우기는 Guest, GuestCredential, RecoveryLockout, RegistrationThrottle을 모두 지운다
    category: policy
    applies_to: C7 deleteAll
    trigger: 앞 단계가 모두 끝난다
    logic: 네 데이터를 모두 지운다. removed = 지운 행 수
    violation: STEP_FAILED(retryable true)
    source: [FR10.3, C7]

  # BR7 하객 화면
  - id: BR7.1
    statement: 정원의 빈 곳을 누르면 아바타가 지나갈 수 있는 길로 걸어간다
    category: policy
    applies_to: G4 GardenViewport
    trigger: 하객이 정원을 누른다
    logic: >
      누른 칸까지 지나갈 수 있는 칸으로만 길을 찾는다. IF 누른 칸이 지나갈 수 없는 칸이거나 닿을 수 없다 THEN 그 칸에 가장 가까운 닿을 수 있는 칸까지 간다.
      걷는 동안에만 움직임을 보내고 1초에 10번을 넘기지 않는다
    violation: 해당 없음
    source: [FR4.1, AC3.1.1, AC3.1.3]
  - id: BR7.2
    statement: 정원 지도의 지나갈 수 있는 칸은 모두 이어져 있고 네 가장자리 쪽에 닿는다
    category: constraint
    applies_to: GardenMap
    trigger: 지도 설정을 만들거나 바꾼다
    logic: 입장 위치에서 터치 이동만으로 지나갈 수 있는 모든 칸과 동서남북 가장자리 가까운 칸에 닿을 수 있다. 지도 설정을 자동 테스트로 확인한다
    violation: 자동 테스트 실패
    source: [FR4.1, AC3.1.2]
  - id: BR7.3
    statement: 처음 정원에 들어온 하객에게 "눌러서 움직여요" 한 줄 안내를 보인다
    category: policy
    applies_to: G4
    trigger: 하객이 처음 정원에 들어온다
    logic: 첫 터치 이동이 끝나면 안내를 감춘다. 긴 튜토리얼은 없다
    violation: 해당 없음
    source: [AC3.1.4]
  - id: BR7.4
    statement: 입장 성공 표시는 서버가 저장을 확인한 뒤에만 보인다
    category: policy
    applies_to: G1 EntrySheet
    trigger: 하객이 "아치 지나 정원으로"를 누른다
    logic: 누르면 주 버튼은 "들어가는 중"으로 바뀌고 비활성이 된다. 서버 응답이 성공일 때만 아치를 지나는 장면으로 간다. 실패하면 입력을 남기고 이유를 보인다
    violation: 해당 없음
    source: [interaction-spec 저장 표시, corner-checklist Screens]
  - id: BR7.5
    statement: 첫 조각을 공개하기 전에 지원 브라우저 4종으로 손 점검표를 돌린다
    category: policy
    applies_to: 배포된 미리보기 주소
    trigger: 첫 조각 완료 확인, 공개 전
    logic: iPhone Safari, iPhone 카카오톡, Android Chrome, Android 카카오톡에서 링크 열기, 입장, 두 기기가 서로 움직이는 모습 보기를 확인하고 결과를 남긴다
    violation: 하나라도 실패하면 공개하지 않는다
    source: [NFR1, AC1.1.4, team.md Walking Skeleton]

  # BR8 정원 상태
  - id: BR8.1
    statement: U1은 정원 상태를 읽기만 하고 평소(normal) 화면만 그린다
    category: policy
    applies_to: 하객 앱 뼈대, C2 GardenState
    trigger: 하객 앱이 정원 상태를 읽는다
    logic: IF mode가 normal이 아니다 THEN C4 modeScreen 자리에 등록된 화면을 그린다. 등록된 화면이 없으면 평소 정원을 그린다. U1은 정원 상태를 바꾸지 않는다
    violation: 해당 없음
    source: [C2, C4]
```

## 규칙 요약

| ID | 종류 | 규칙 | 근거 |
|---|---|---|---|
| BR1.1 | policy | 고정 주소 하나, 가입·설치·하객별 링크 없음 | FR1.1, FR1.2 |
| BR1.2 | policy | 화면 문구는 한국어만 | NFR5 |
| BR2.1 | validation | 닉네임 정리 순서: 길이 상한, NFC, 보이지 않는 글자 지우기, 공백 줄이기, 앞뒤 공백 | FR3.1, [Q1] |
| BR2.2 | validation | 화면 글자 2~8자, 공백만은 거절 | FR3.1 |
| BR2.3 | constraint | NFC와 대소문자 접기 키로 하나만, 동시 등록은 하나만 성공 | FR3.2 |
| BR2.4 | calculation | 숫자를 붙인 8자 이내 제안 이름 | FR3.3 |
| BR2.5 | constraint | 제안 이름도 다시 검사, 뺏기면 새 제안 | FR3.3 |
| BR2.6 | policy | 닉네임은 글자로만 그린다 | NFR2 |
| BR3.1 | validation | 승인된 프리셋만 받는다 | FR3.4 |
| BR3.2 | validation | 승인 안 된 부품은 그 슬롯만 프리셋 값으로 | FR3.4 |
| BR3.3 | policy | 아바타 에셋 승인 전에는 입장 화면을 열지 않는다 | FR13.1, FR13.2 |
| BR4.1 | constraint | 하객과 접근 정보를 함께 저장, 비밀값은 해시만 | FR3.5, ADR-008 |
| BR4.2 | policy | 접근 정보는 보관 기한 끝까지 | FR10.3, [Q3] |
| BR4.3 | constraint | 응답을 못 받은 재시도는 같은 하객으로 | 두 번 누르기 |
| BR4.4 | policy | 같은 인터넷 주소에서 1분 30명 | [Q5] |
| BR4.5 | authorization | 비밀값 해시로 하객 확인 | C1, NFR2 |
| BR4.6 | authorization | 하객 쪽 동작은 확인을 먼저 | NFR2, FR11.2 |
| BR4.7 | authorization | 접근 막힌 하객에게 새 접근 정보 없음 | FR11.3, R-01 |
| BR4.8 | authorization | 접근 정보는 읽을 수 없는 쿠키로만, 출처 확인 | NFR2, NFR3 |
| BR5.1 | authorization | 확인을 통과한 연결만 구독 | C3 |
| BR5.2 | policy | 아치 앞에서 시작, 다른 하객 지금 위치 받기 | FR4.2 |
| BR5.3 | constraint | 같은 하객 새 연결이 앞 연결을 닫는다 | FR4.6, [Q2] |
| BR5.4 | validation | 정수 좌표, 세계 범위 | FR4.7 |
| BR5.5 | validation | 지나갈 수 있는 칸만 | FR4.7 |
| BR5.6 | constraint | 1초 10번까지 | FR4.7 |
| BR5.7 | validation | 걸음 속도 넘는 건너뛰기 버림 | US3.5, [Q4] |
| BR5.8 | policy | 순번 붙여 다른 연결에 전달, 2초 합격선 | FR4.2 |
| BR5.9 | policy | 떠난 하객 30초 안에 사라짐 | FR4.5 |
| BR5.10 | calculation | 접속 수는 하객 단위 | FR4.6 |
| BR5.11 | policy | 위치 저장 안 함 | ADR-006 |
| BR6.1 | policy | 접근 막기: 막힘 표시, 취소, 끊기 | FR11.3, C7 |
| BR6.2 | policy | 접근 막기 모두 | FR10.3, C7 |
| BR6.3 | policy | 신원 지우기: 닉네임 다시 쓸 수 있게 | FR11.3 |
| BR6.4 | policy | 신원 지우기 모두 | FR10.3 |
| BR7.1 | policy | 눌러서 길 따라 걷기 | FR4.1 |
| BR7.2 | constraint | 지도는 모두 이어지고 가장자리에 닿는다 | FR4.1 |
| BR7.3 | policy | 첫 안내 한 줄 | AC3.1.4 |
| BR7.4 | policy | 성공 표시는 서버 확인 뒤 | interaction-spec |
| BR7.5 | policy | 공개 전 4종 손 점검 | NFR1 |
| BR8.1 | policy | 정원 상태는 읽기만, 평소 화면만 | C2, C4 |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR1.1, FR1.2, FR3.1~FR3.5, FR4.1~FR4.7, FR10.3, FR11.2~FR11.4, FR13.1, FR13.2, NFR1~NFR3, NFR5
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: US1.1, US2.1~US2.3, US3.1, US3.2, US3.5, US8.2
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C1, C2, C3, C4, C7, C10, E1
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/decisions.md`: ADR-006, ADR-008, 리뷰 R-01
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/interaction-spec.md`: EntrySheet, GardenViewport, 저장 표시
- `.impeccable/surfaces/garden-avatar.md`, `.claude/knowledge/aidlc-product-agent/corner-checklist.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/functional-design-questions.md`: [Q1]~[Q5]

## Assumptions & Open Questions

- [assumption] 걸음 속도 초당 4칸, 허용 배율 1.5, 여유 32px는 이번에 처음 정한 값이다(BR5.7). 정원 화면의 실제 걷기 애니메이션 속도가 정해지면 그 값에 맞춘다.
- [assumption] 살아 있음 신호 10초, 끊김 판단 25초는 30초 합격선(AC3.2.2) 안에 들어오도록 정한 값이다(BR5.9). 실시간 서비스가 자체 끊김 감지를 주면 그것으로 바꿔도 된다.
- [assumption] 등록 재시도 키를 10분 동안 둔다(BR4.3). 입장 버튼을 누르고 10분 넘게 응답을 못 받는 경우는 드물다고 보았다.
- Unresolved: `sessionClosed`의 이유 값에 `OPENED_ELSEWHERE`를 더했다(BR5.3). contract-summary.md C3에는 2026-12-11에 반영했다. 공유 계약(C3)을 바꾸는 일이라 PR에서 다른 한 사람이 확인한 뒤 병합한다(team.md Way of Working).
- [assumption] 실시간 연결이 정원 페이지와 같은 사이트 주소에서 열린다고 보았다. 그래야 쿠키가 함께 간다(BR4.8). 인프라 설계에서 실시간 서비스를 다른 주소에 두게 되면, 쿠키로 확인된 요청이 짧게(1분) 유효한 1회용 연결 표를 받아 실시간 연결의 첫 메시지로 보내는 방식으로 바꾼다. 이때도 비밀값은 주소에 싣지 않는다.
- Unresolved: 정원 50명 제한(FR4.3)과 다시 연결 유예는 U2가 만든다. U1만 있을 때는 인원 제한 없이 동작한다.
