# U4 꽃·메시지 업무 규칙

U4가 지키는 규칙이다. 아래 YAML이 원본이고 맨 아래 표는 YAML을 옮긴 것이다. 시각은 모두 UTC로 저장하고, 날짜 표시(D-n)는 한국 시간(Asia/Seoul)으로 센다. 모든 서버 동작은 계약의 공통 결과 모양 `Result`로 답하고 예외를 던지지 않는다(contract-summary.md 공통 모양). 화면 문구는 한국어만 쓴다(NFR5).

근거 문서: `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-story-map.md`, `functional-design-questions.md` [Q1]~[Q6].

```yaml
rules:
  # ── BR1 꽃 자리 (FlowerSpot) ──
  - id: BR1.1
    statement: 꽃 자리 360개는 공유 정원 지도의 풀밭 칸 가운데 매화 나무에서 가까운 360칸이다
    category: calculation
    applies_to: FlowerSpot 목록(서버 시작 때 한 번, 하객 화면도 같은 계산을 한다)
    trigger: 서버 시작, 하객 앱 시작
    logic: >
      공유 지도에서 '.' 칸(풀밭)만 후보로 고른다. ',' 꽃 장식 칸, 길, 막힌 칸은 뺀다.
      키 큰 그림이 덮는 칸(GardenMap.coveredTiles)도 뺀다. 매화 나무(GAR-008, 3x3)는 밑동 칸의 위 두 줄과 양옆을, 나무(GAR-004, 2x2)는 밑동 줄 바로 윗줄을 덮는다.
      그런 칸의 꽃은 그림 뒤에 가려 보이지도 눌리지도 않기 때문이다. 지금 지도에서는 풀밭 394칸 가운데 14칸이 빠져 후보가 380칸이다.
      각 후보 칸과 매화 나무 밑동(M) 칸 사이의 제곱 거리 (dx x dx + dy x dy)를 정수로 잰다(소수 계산을 쓰지 않아 서버와 화면이 같은 순서를 얻는다).
      제곱 거리가 작은 순서로 늘어놓고, 같으면 tileY가 작은 칸, 그다음 tileX가 작은 칸을 앞에 둔다.
      앞에서 360칸이 꽃 자리이고 그 순서가 fillOrder(1~360)다. spotId는 "t{tileX}-{tileY}"다.
      서버와 하객 화면이 같은 지도와 같은 계산을 쓰므로 자리 목록을 따로 주고받지 않는다
    violation: 후보가 360칸보다 적으면 서버가 시작하지 않고 이유를 로그에 남긴다(조용히 줄여 쓰지 않는다)
    source: [FR5.4, AC4.1.4, Q4]

  - id: BR1.2
    statement: 자리마다 꽃 종류(튤립, 데이지, 프리지어)가 정해져 있고 하객은 고르지 않는다
    category: calculation
    applies_to: FlowerSpot.kind, 꽃 그림
    trigger: 자리 목록 계산
    logic: >
      kind = (tileX + 2 x tileY)를 3으로 나눈 나머지. 0은 튤립, 1은 데이지, 2는 프리지어(INT-001의 0·1·2번 그림).
      이 계산이면 가로·세로로 붙은 두 자리는 늘 종류가 다르다. 같은 자리는 언제나 같은 종류다
    violation: 해당 없음(계산 규칙)
    source: [FR5.2, AC4.1.2]

  - id: BR1.3
    statement: 꽃은 걸음을 막지 않는다
    category: constraint
    applies_to: 정원 걷기(U1 걷기 검사), 꽃 그림
    trigger: 하객이 꽃이 있는 칸으로 움직인다
    logic: >
      꽃 자리는 지도의 걸을 수 있는 칸을 바꾸지 않는다. U1의 걷기 검사는 꽃을 모른 채 그대로 둔다.
      그림은 아래쪽 칸이 앞에 오도록 그려 아바타가 꽃 앞뒤를 자연스럽게 지나간다
    violation: 해당 없음
    source: [Q4]

  - id: BR1.4
    statement: 빈 자리 표시는 매화 나무에서 가까운 빈 자리 24개에만 보인다
    category: policy
    applies_to: G9 자리 고르기 화면
    trigger: 하객이 "꽃 심기"를 누른다
    logic: >
      비어 있는 자리 가운데 fillOrder가 작은 24개에 점선 고리와 + 표시를 그린다. 그래서 정원은 매화 나무에서 바깥쪽으로 찬다.
      카메라는 그 24개 가운데 내 아바타에서 가장 가까운 자리로 옮긴다. 서버는 이 24개 제한을 검사하지 않는다(BR2.4는 빈 자리면 받는다).
      그래서 다른 하객이 막 심어 화면이 늦게 바뀌어도 하객은 실패하지 않는다
    violation: 해당 없음(화면 규칙)
    source: [AC4.1.1, FR5.4]

  - id: BR1.5
    statement: 지도가 바뀌어 이미 심은 꽃의 자리가 꽃 자리 목록에서 빠지면 서버가 시작하지 않는다
    category: constraint
    applies_to: 서버 시작
    trigger: 서버 시작 때 저장된 Flower.spotId를 BR1.1 목록과 맞춰 본다
    logic: >
      저장된 꽃의 spotId가 모두 목록에 있으면 시작한다. 하나라도 없으면 그 spotId들을 로그에 남기고 시작하지 않는다.
      지도를 고치는 PR은 이 검사를 테스트로 확인한다
    violation: 서버 시작 실패(배포 뒤 확인에서 드러난다). 저장소에 닿지 못한 경우(BR1.6)와 달리 다시 시도해도 결과가 같으므로 꽃 기능만 끄지 않고 시작을 멈춘다
    source: [FR5.2, team.md Deployment "데이터 구조는 더하는 방향으로만"]

  - id: BR1.6
    statement: 서버 시작 때 꽃 목록을 읽지 못하면 정해진 횟수만큼 다시 읽고, 그래도 못 읽으면 꽃 기능만 끈 채 서버를 띄운다
    category: policy
    applies_to: 서버 시작, 꽃 기능이 꺼진 동안의 모든 U4 동작
    trigger: 서버 시작 때 저장소에서 꽃과 메시지를 읽는 일이 실패한다
    logic: >
      간격을 두고 정해진 횟수까지 다시 읽는다(횟수와 간격은 인프라 설계가 정한다). 그 안에 읽으면 BR1.5를 거쳐 평소대로 뜬다.
      끝까지 못 읽으면 U4는 "꺼짐"으로 조립되고 오류 기록을 남긴다. 정원, 입장, 움직임, 관리 화면 같은 다른 Unit의 기능은 그대로 뜬다.
      꺼진 동안 꽃 목록을 빈 목록으로 답하지 않는다. 빈 정원으로 보이면 꽃이 모두 사라진 것처럼 보이고, 비어 보이는 자리에 심은 꽃이 저장소에서 자리 충돌로 실패하기 때문이다.
      하객 꽃 읽기·심기·메시지 쓰기와 관리 메시지 목록·숨기기·다시 보이기는 하객·관리자 확인(BR2.1, BR4.1)을 거친 뒤 FLOWERS_UNAVAILABLE로 답한다. 실시간 알림은 보내지 않는다.
      C8 세 함수와 C5 기록 수는 계약대로 INTERNAL(retryable true)로 답한다(U6·U3 화면이 그 칸을 비워 보인다).
      C7 삭제 단계(BR6.1, BR6.2)는 메모리 목록 없이 저장소에서 바로 지운다. 하객 삭제 요청이 꽃 기능이 꺼졌다는 이유로 멈추지 않게 하려는 것이다.
      꺼진 상태는 서버를 다시 시작할 때까지 이어진다. 꺼진 채 저절로 다시 켜지지 않는다
    violation: FLOWERS_UNAVAILABLE(retryable true). 하객 화면은 꽃 없이 정원을 보이고 "꽃 심기"를 누를 수 없게 한다(BR7.1). 관리 메시지 탭 문구 "지금은 메시지를 불러올 수 없어요"
    source: [NFR7, project.md Testing Posture "결혼식 당일 네트워크·서버 장애에 대비한 대체 운영 방안", infrastructure-design R-01 반영(2026-12-15 두 사람 요청)]

  # ── BR2 꽃 심기 ──
  - id: BR2.1
    statement: 꽃 심기와 메시지 쓰기는 하객 확인을 먼저 통과해야 한다
    category: authorization
    applies_to: 꽃 심기, 메시지 쓰기·고치기, 하객용 꽃 읽기
    trigger: 하객 쪽 요청이 들어온다
    logic: >
      맨 먼저 C1 getGuestFromRequest를 부른다. 실패하면 그 오류(NO_CREDENTIAL, CREDENTIAL_REVOKED, CREDENTIAL_EXPIRED)를 그대로 돌려주고 아무것도 하지 않는다.
      쓰기 요청은 U1과 같은 방식으로 요청 출처를 확인한다. 다른 출처면 FORBIDDEN_ORIGIN이다.
      요청 몸통에 든 guestId는 믿지 않는다. 하객은 늘 확인 결과의 guestId다
    violation: NO_CREDENTIAL·CREDENTIAL_REVOKED·CREDENTIAL_EXPIRED(retryable false), FORBIDDEN_ORIGIN(retryable false). 하객 앱은 처음 입장(G1)으로 보낸다
    source: [FR6.5, FR11.2, NFR2, C1]

  - id: BR2.2
    statement: 정원이 Memory Garden 모드이면 꽃 심기와 메시지 쓰기를 거절한다
    category: policy
    applies_to: 꽃 심기, 메시지 쓰기·고치기
    trigger: BR2.1을 통과한 쓰기 요청
    logic: >
      C2 getGardenState().mode를 읽는다. memory이면 MODE_CLOSED를 돌려준다. normal과 festival은 받는다.
      모드를 읽지 못하면 INTERNAL(retryable true)로 돌려주고 쓰지 않는다(모르는 채 받지 않는다)
    violation: MODE_CLOSED(retryable false). 화면 문구 "지금은 꽃을 심거나 메시지를 남길 수 없어요"
    source: [FR10.2, C2 rules]

  - id: BR2.3
    statement: 하객 한 명은 꽃을 한 송이만 심는다. 이미 심은 하객이 다시 심으면 새 꽃을 만들지 않고 이미 심은 꽃을 성공으로 돌려준다
    category: constraint
    applies_to: 꽃 심기
    trigger: 꽃 심기 요청
    logic: >
      그 guestId의 꽃이 이미 있으면 아무것도 저장하지 않고 성공 결과 { flower: 그 꽃(VisibleFlower), alreadyPlanted: true }를 돌려준다.
      보낸 자리와 메시지는 무시하고 flowerPlanted도 발행하지 않는다. 새로 심었을 때는 alreadyPlanted가 false다.
      공통 오류 모양(AppError)은 code, retryable, message만 가지므로 꽃을 실을 수 없다. 그래서 이 경우를 오류가 아니라 성공으로 답한다(계약 변경 없음).
      응답을 못 받고 다시 누른 하객도 자기 꽃을 바로 본다. 동시에 들어온 두 요청은 저장소의 guestId 한 줄 제한으로 하나만 저장되고, 늦은 쪽은 저장된 꽃을 읽어 같은 성공 결과를 돌려준다.
      화면은 꽃이 있는 하객에게 "꽃 심기" 대신 "내 꽃 보기"를 보인다
    violation: 해당 없음(오류가 아니다). alreadyPlanted가 true면 화면은 문구 없이 내 꽃으로 카메라를 옮기고 꽃 카드를 연다
    source: [FR5.1, AC4.1.3, U4 기능 설계 검토 반영(2026-12-14)]

  - id: BR2.4
    statement: 고른 자리가 꽃 자리이고 비어 있어야 심는다. 같은 자리에 동시에 심으면 먼저 저장된 하나만 성공한다
    category: validation
    applies_to: 꽃 심기
    trigger: 꽃 심기 요청
    logic: >
      spotId가 BR1.1 목록에 없으면 SPOT_NOT_FOUND다.
      꽃과 메시지를 한 번에 저장한다. 저장소의 spotId 한 줄 제한에 걸리면 SPOT_TAKEN이다. 먼저 확인하고 나중에 쓰는 방식이 아니라 저장 자체가 판정한다
    violation: SPOT_NOT_FOUND(retryable false), SPOT_TAKEN(retryable false). SPOT_TAKEN 화면 문구 "다른 분이 먼저 심었어요. 다른 자리를 골라 주세요". 시트를 닫고 빈 자리 표시로 돌아가며 적은 메시지는 남긴다
    source: [FR5.3, AC4.2.1, AC4.2.2]

  - id: BR2.5
    statement: 꽃 자리 360개가 다 차면 더 심지 않는다
    category: constraint
    applies_to: 꽃 심기, 행동 모음 꽃 버튼
    trigger: 꽃 심기 요청, 하객 화면이 꽃 목록을 받는다
    logic: >
      심은 꽃이 360송이이면 서버는 FLOWERS_FULL을 돌려준다(BR2.3을 먼저 본다).
      하객 화면은 꽃이 없는 하객의 "꽃 심기" 버튼 자리에 "정원이 꽃으로 가득 찼어요"를 보이고 누를 수 없게 한다
    violation: FLOWERS_FULL(retryable false)
    source: [AC4.2.3]

  - id: BR2.6
    statement: 꽃은 메시지 없이도 심을 수 있고, 메시지와 함께 심으면 둘이 함께 저장되거나 함께 실패한다
    category: policy
    applies_to: 꽃 심기
    trigger: 꽃 심기 요청
    logic: >
      메시지 칸이 비었거나 빠졌으면 꽃만 심는다. 메시지가 있으면 BR3.1·BR3.3 검사를 먼저 하고 통과해야 꽃과 함께 저장한다.
      메시지 검사가 실패하면 꽃도 심지 않고 그 오류를 돌려준다. 하객 화면은 고른 자리와 적은 메시지를 그대로 둔다.
      저장 자체가 실패하면 INTERNAL(retryable true)이고 화면 문구는 "꽃을 심지 못했어요. 다시 시도해 주세요"다
    violation: BR3.1·BR3.3의 오류, INTERNAL(retryable true)
    source: [FR6.1, AC4.3.1, AC4.3.2]

  - id: BR2.7
    statement: 꽃을 심으면 저장된 뒤 다른 하객에게 실시간으로 알린다
    category: policy
    applies_to: 꽃 심기 성공
    trigger: 꽃(과 메시지) 저장 완료
    logic: >
      저장이 끝난 뒤 C3 flowerPlanted를 발행한다. 싣는 것은 flowerId, spotId, tileX, tileY, guestId, 닉네임(C1 getGuest), 메시지({ messageId, text } 또는 null)다.
      새 메시지는 숨김 상태가 아니므로 본문을 싣는다. 발행이 실패해도 심기는 성공으로 답하고 실패를 로그에 남긴다.
      다른 하객은 다시 연결할 때나 앱으로 돌아올 때 따라잡는다(C3 따라잡기 규칙)
    violation: 해당 없음(발행 실패는 로그만)
    source: [FR5.2, FR6.3, AC4.1.2, AC4.3.3, C3 flowerPlanted]

  # ── BR3 메시지 쓰기와 고치기 ──
  - id: BR3.1
    statement: 메시지는 정리한 뒤 보이는 글자 기준 1~60자여야 하고 공백만 있으면 거절한다
    category: validation
    applies_to: 꽃 심기의 메시지, 메시지 쓰기·고치기
    trigger: 메시지가 든 요청
    logic: >
      줄바꿈 \r\n과 \r을 \n으로 바꾸고 NFC로 정규화한 뒤 앞뒤 공백과 줄바꿈을 지운다.
      남은 글이 비었으면 MESSAGE_BLANK다(꽃 심기에서 처음부터 빈 칸이면 BR2.6에 따라 메시지 없음이다).
      줄바꿈(\n)과 탭 말고 제어 문자가 있으면 MESSAGE_INVALID다. 탭은 공백 하나로 바꾼다.
      보이는 글자(글자 묶음, 이모지 하나는 1자) 수를 줄바꿈까지 넣어 센다. 61자 이상이면 MESSAGE_TOO_LONG이다.
      정리와 글자 세기는 서버와 하객 화면이 같은 U4 도메인 코드 하나를 쓴다. 브라우저마다 글자 묶음 셈이 다를 수 있으므로 판정은 늘 서버가 하고, 화면의 글자 수는 안내용이다.
      합친 이모지(가족, 피부색), 국기, 한글 자모 조합, \r\n을 60자·61자 경계에서 테스트한다.
      HTML 태그나 스크립트처럼 보이는 글도 거절하지 않고 글자 그대로 저장한다(BR3.5가 보여 주는 쪽을 맡는다)
    violation: MESSAGE_BLANK, MESSAGE_INVALID, MESSAGE_TOO_LONG(모두 retryable false). 화면은 입력한 글을 남기고 "메시지를 적어 주세요" / "쓸 수 없는 글자가 있어요" / "60자까지 적을 수 있어요"를 보인다
    source: [FR6.2, AC4.3.2, Q1, Q6]

  - id: BR3.2
    statement: 하객은 자기 꽃의 메시지만 쓰고 고친다
    category: authorization
    applies_to: 메시지 쓰기·고치기
    trigger: BR2.1·BR2.2를 통과한 메시지 요청
    logic: >
      요청은 꽃이나 메시지 ID를 받지 않는다. 서버가 확인된 guestId의 꽃을 찾는다. 꽃이 없으면 NO_FLOWER다.
      다른 하객의 flowerId나 messageId를 실어 보내도 무시되고 언제나 자기 꽃에만 쓴다(그래서 남의 메시지를 고칠 길이 없다).
      꽃에 메시지가 없으면 새로 붙이고, 있으면 고친다
    violation: NO_FLOWER(retryable false). 화면 문구 "먼저 꽃을 심어 주세요"
    source: [FR6.1, FR6.5, AC4.3.4, NFR2]

  - id: BR3.3
    statement: 한 하객은 1분 안에 메시지를 5번까지 쓰거나 고칠 수 있다
    category: policy
    applies_to: 메시지 쓰기·고치기, 메시지와 함께 꽃 심기
    trigger: 메시지가 든 쓰기 요청이 BR3.1을 통과한다
    logic: >
      그 guestId의 MessageWrite 가운데 지금부터 60초 안의 것이 5개 이상이면 TOO_MANY_WRITES를 돌려주고 쓰지 않는다.
      아니면 저장이 성공한 뒤 MessageWrite 하나를 더한다. 횟수 확인, 메시지 저장, 기록 추가는 한 하객 단위로 한 번에 처리한다(같은 하객의 요청은 앞 요청이 답을 받을 때까지 기다린다). 그래서 동시에 들어온 여러 요청이 함께 5번을 넘지 못한다.
      실패한 요청(검증 실패, 거절, 저장 실패)은 세지 않는다.
      메시지 없이 꽃만 심는 요청은 세지 않는다.
      MessageWrite는 저장소에 두지 않고 서버 메모리에만 둔다(인프라 설계 [Q1] A). 서버를 다시 시작하면 0부터 다시 센다.
      하객 단위의 차례는 서버 한 대 안에서만 지켜진다(운영 서버 한 대, 인프라 설계 가정)
    violation: TOO_MANY_WRITES(retryable true). 화면 문구 "잠시 뒤 다시 해 주세요". 적은 글은 남긴다
    source: [AC4.3.5]

  - id: BR3.4
    statement: 관리자가 숨긴 메시지는 하객이 고칠 수 없다
    category: authorization
    applies_to: 메시지 고치기
    trigger: 자기 꽃의 메시지가 숨김 상태일 때 고치기 요청
    logic: >
      고치기 저장은 "hidden이 거짓인 동안에만 바꾼다"는 조건을 건 한 번의 저장이다. 먼저 읽고 나중에 쓰는 방식을 쓰지 않는다.
      조건 때문에 바뀐 줄이 없으면 MESSAGE_HIDDEN을 돌려주고 messageUpdated를 발행하지 않는다.
      그래서 관리자의 숨기기와 하객의 고치기가 동시에 들어와도, 숨긴 뒤의 본문이 실시간으로 나가는 일이 없다(BR4.4).
      숨기기가 고치기보다 늦게 저장되면 고친 본문이 숨겨지고 messageHidden이 뒤따른다.
      숨긴 본문은 글쓴이에게도 보내지 않으므로(BR4.4) 글쓴이 화면에는 메시지가 없는 꽃으로 보이고 "메시지 붙이기"를 누르면 이 거절을 받는다
    violation: MESSAGE_HIDDEN(retryable false). 화면 문구 "이 메시지는 지금 고칠 수 없어요"
    source: [FR7.1, FR7.2, C3 messageUpdated "숨긴 메시지를 고친 경우에는 발행하지 않는다"]

  - id: BR3.5
    statement: 메시지는 어느 화면에서나 글자 그대로 보이고 HTML이나 스크립트로 해석되지 않는다
    category: constraint
    applies_to: G10 꽃 카드, A2 메시지 탭, 화면 밖 꽃 목록(스크린 리더)
    trigger: 메시지를 그린다
    logic: >
      메시지는 글자 노드로만 넣는다. HTML 문자열로 끼워 넣는 방법을 쓰지 않는다.
      줄바꿈은 줄바꿈으로 보이고 이모지는 깨지지 않는다. 띄어쓰기 없이 긴 글도 카드 폭 안에서 줄을 바꾼다
    violation: 해당 없음(화면 규칙, 자동 테스트로 확인)
    source: [FR6.4, AC4.4.1, AC4.4.2, AC4.4.3]

  - id: BR3.6
    statement: 메시지를 쓰거나 고치면 저장된 뒤 다른 하객에게 실시간으로 알린다
    category: policy
    applies_to: 메시지 쓰기·고치기 성공
    trigger: 저장 완료
    logic: >
      BR3.4의 조건부 저장이 실제로 줄을 바꾼 경우에만 C3 messageUpdated(messageId, flowerId, text)를 발행한다. 꽃에 처음 붙인 메시지도 같은 메시지로 알린다.
      한 꽃에 대한 메시지 쓰기·고치기, 숨기기, 다시 보이기, 하객 삭제는 꽃 단위로 하나씩 차례로 처리한다. 저장, 메모리 바꾸기, 알림 보내기가 모두 끝나야 같은 꽃의 다음 요청을 시작한다.
      그래서 같은 꽃의 알림은 저장된 순서대로 나간다. 숨기기(BR4.2)보다 먼저 저장된 고치기의 messageUpdated는 messageHidden보다 앞서 나가고, 숨기기보다 늦게 들어온 고치기는 BR3.4로 거절돼 알림이 없다.
      하객 단위 차례(BR3.3)와 함께 쓸 때는 하객 단위를 먼저 잡고 꽃 단위를 잡는다. 순서를 늘 같게 해서 서로 기다리다 멈추는 일이 없게 한다.
      이 차례도 서버 한 대 안에서만 지켜진다(BR3.3과 같은 가정).
      발행이 실패해도 쓰기는 성공으로 답하고 로그에 남긴다
    violation: 해당 없음
    source: [FR6.3, AC4.3.3, C3 messageUpdated]

  # ── BR4 메시지 숨기기와 다시 보이기 ──
  - id: BR4.1
    statement: 메시지 숨기기, 다시 보이기, 관리 메시지 목록은 관리자 확인을 먼저 통과해야 한다
    category: authorization
    applies_to: A2 메시지 탭의 모든 서버 동작
    trigger: 관리 메시지 요청
    logic: >
      맨 먼저 C6 requireAdmin을 부른다. 실패하면 NOT_ADMIN이나 SESSION_EXPIRED를 그대로 돌려준다.
      하객 접근 정보로는 통과하지 않는다. 쓰기 요청은 관리 API와 같은 방식으로 출처를 확인한다
    violation: NOT_ADMIN, SESSION_EXPIRED, FORBIDDEN_ORIGIN(retryable false)
    source: [FR7.1, FR11.2, AC4.5.4, AC8.1.3, C5, C6]

  - id: BR4.2
    statement: 관리자는 어떤 메시지든 숨길 수 있고, 숨긴 메시지는 바로 모든 하객 화면에서 사라진다
    category: policy
    applies_to: 메시지 숨기기
    trigger: BR4.1을 통과한 숨기기 요청
    logic: >
      messageId가 없으면 MESSAGE_NOT_FOUND다. 이미 숨김이면 아무것도 바꾸지 않고 성공으로 답한다(알림도 다시 보내지 않는다).
      아니면 hidden = 참, hiddenAt = 지금, hiddenBy = adminId로 저장하고 C3 messageHidden(messageId, flowerId)을 발행한다. 본문은 싣지 않는다.
      숨기기는 BR3.6의 꽃 단위 차례 안에서 처리한다. 그래서 messageHidden이 나간 뒤에는 다시 보이기(BR4.3)의 messageShown 전까지 그 메시지의 본문이 담긴 실시간 알림(messageUpdated)이 나가지 않는다.
      관리 화면에는 숨긴 순간을 기다리지 않고 바로 답하지만, 같은 꽃의 앞선 쓰기가 끝날 때까지는 기다린다
    violation: MESSAGE_NOT_FOUND(retryable false)
    source: [FR7.1, AC4.5.1, C3 messageHidden]

  - id: BR4.3
    statement: 관리자는 숨긴 메시지를 다시 보이게 할 수 있다
    category: policy
    applies_to: 메시지 다시 보이기, A2의 "숨겼어요 [되돌리기]" 5초 안내
    trigger: BR4.1을 통과한 다시 보이기 요청
    logic: >
      messageId가 없으면 MESSAGE_NOT_FOUND다. 이미 보이는 상태면 아무것도 바꾸지 않고 성공으로 답한다.
      아니면 hidden = 거짓, hiddenAt과 hiddenBy를 비우고 C3 messageShown(messageId, flowerId, text)을 발행한다.
      다시 보이기도 BR3.6의 꽃 단위 차례 안에서 처리한다.
      관리 화면의 5초 "되돌리기"도 이 동작이다
    violation: MESSAGE_NOT_FOUND(retryable false)
    source: [FR7.3, AC4.5.3, C3 messageShown]

  - id: BR4.4
    statement: 숨긴 메시지의 본문은 하객과 큰 화면 쪽으로 어떤 길로도 나가지 않는다
    category: constraint
    applies_to: 하객용 꽃 읽기, C8 listVisibleFlowers, C3 실시간 메시지, 꽃 심기·쓰기 응답
    trigger: 하객이나 큰 화면에 꽃과 메시지를 보낸다
    logic: >
      하객용 읽기와 C8 목록은 hidden인 메시지를 null로 바꿔 보낸다. 글쓴이 본인에게도 같다.
      messageHidden에는 본문이 없다. 숨긴 메시지를 다루는 어떤 응답도 하객 쪽에는 본문을 넣지 않는다.
      관리 메시지 목록(BR4.5)만 숨긴 본문을 보인다
    violation: 해당 없음(자동 테스트로 확인)
    source: [FR7.2, FR9.5, AC4.5.2, NFR2, C8 rules]

  - id: BR4.5
    statement: 관리 메시지 목록은 숨긴 것을 포함해 모든 메시지를 최근에 쓴 것부터 보인다
    category: policy
    applies_to: A2 메시지 탭
    trigger: 관리자가 메시지 탭을 연다
    logic: >
      메시지마다 messageId, 닉네임(C1 getGuest), 본문, 숨김 여부, 숨긴 시각, updatedAt을 updatedAt이 늦은 것부터 보낸다.
      "숨긴 것만" 거르기는 화면에서 한다. 메시지는 많아야 360개라 나눠 받지 않는다
    violation: 해당 없음
    source: [FR7.1, FR7.3, AC4.5.1]

  # ── BR5 읽기 ──
  - id: BR5.1
    statement: 하객 화면은 정원에 들어올 때와 따라잡을 때 꽃 목록 전체와 내 꽃을 한 번에 읽는다
    category: policy
    applies_to: 하객용 꽃 읽기
    trigger: 정원 입장, 다시 연결, 앱 화면이 다시 보임(C3 따라잡기 규칙)
    logic: >
      BR2.1을 통과한 하객에게 C8 listVisibleFlowers와 같은 목록, 내 flowerId(없으면 null), 쓰기를 받는지(모드가 memory가 아닌지)를 보낸다.
      내 메시지가 숨김이 아니면 그 본문은 목록 안에 이미 있다. 받은 목록으로 화면의 꽃을 통째로 바꾼다(지운 하객의 꽃은 이때 사라진다, [Q2] B)
    violation: BR2.1의 오류, INTERNAL(retryable true). 화면은 꽃 없이 정원을 보이고 다음 따라잡기 때 다시 읽는다
    source: [FR5.2, AC4.1.2, Q2, C3 따라잡기 규칙, C8]

  - id: BR5.2
    statement: 하객별 기록 수는 꽃과 메시지를 숨긴 것까지 센다
    category: calculation
    applies_to: C8 countRecordsByGuest, C5 guestRecordCount 등록
    trigger: A5 하객 기록 화면이 수를 묻는다
    logic: >
      guestId마다 (꽃 수 0 또는 1) + (메시지 수 0 또는 1)을 돌려준다. 꽃이 없는 하객은 0이다.
      이 함수는 requireAdmin을 통과한 요청 안에서만 불린다(C5 rules). 칸 이름은 "꽃·메시지"다
    violation: INTERNAL(retryable true). U3 화면은 그 칸을 비워 보인다
    source: [C5 guestRecordCount, C8 countRecordsByGuest]

  - id: BR5.3
    statement: 꽃 수 요약은 심은 꽃 수와 자리 수(360)를 돌려준다
    category: calculation
    applies_to: C8 countFlowers
    trigger: U6 큰 화면과 관리 홈 숫자 요약이 묻는다
    logic: >
      { planted: 지금 저장된 꽃 수, spots: 360 }을 돌려준다
    violation: INTERNAL(retryable true)
    source: [C8 countFlowers]

  # ── BR6 하객 삭제 단계 ──
  - id: BR6.1
    statement: 하객 한 명을 지우면 그 하객의 메시지, 꽃, 쓰기 기록을 지우고 자리를 비운다. 다시 실행해도 결과가 같다
    category: policy
    applies_to: C7 단계 records.flowers-messages(order 40) deleteOne
    trigger: U3이 하객 삭제를 실행한다(접근 막기 order 10이 끝난 뒤)
    logic: >
      그 guestId의 메시지와 꽃을 저장소에서 한 번에 지우고, 성공하면 메모리의 꽃과 MessageWrite도 지운다. 지운 줄 수를 removed로 돌려준다. 이미 없으면 removed 0으로 성공한다.
      하객 단위, 그다음 꽃 단위 차례 안에서 처리한다(BR3.6). 꽃 기능이 꺼져 있으면(BR1.6) 저장소에서만 지운다.
      실시간 알림은 보내지 않는다. 이미 정원에 있는 다른 하객 화면에서는 따라잡을 때 사라지고, 저장소와 새로 읽는 화면에서는 바로 없다([Q2] B).
      AC8.2.1에 이 단서를 붙였다(2026-12-14).
      비운 자리는 다른 하객이 다시 심을 수 있다
    violation: 저장 실패면 STEP_FAILED 판단을 U3이 하도록 INTERNAL(retryable true)을 돌려준다
    source: [FR11.3, AC8.2.1, Q2, C7, U4 기능 설계 검토 반영(2026-12-14)]

  - id: BR6.2
    statement: 모든 하객을 지우면 모든 메시지, 꽃, 쓰기 기록을 지운다
    category: policy
    applies_to: C7 단계 records.flowers-messages deleteAll
    trigger: U7이 보관 기한(2028-02-27) 뒤 전체 삭제를 요청한다
    logic: >
      U4의 세 데이터를 모두 지우고 지운 줄 수를 돌려준다. 다시 실행하면 removed 0으로 성공한다
    violation: INTERNAL(retryable true)
    source: [FR10.3, C7 DeletionScope all]

  # ── BR7 화면에 내보내는 조건 ──
  - id: BR7.1
    statement: 꽃 그림(INT-001)이 승인돼 있고 정원이 Memory Garden이 아닐 때만 행동 모음에 꽃 버튼이 있다
    category: policy
    applies_to: 행동 모음 꽃 버튼, G9
    trigger: 하객 앱이 화면을 그린다
    logic: >
      INT-001이 카탈로그에서 approved가 아니면 버튼을 등록하지 않는다(꽃 그림도 그리지 않는다).
      모드가 memory이면 버튼이 없다. 버튼 이름은 꽃이 없는 하객에게 "꽃 심기", 꽃이 있는 하객에게 "내 꽃 보기"다.
      꽃이 없고 자리가 다 찼으면 "정원이 꽃으로 가득 찼어요"를 보이고 누를 수 없다(BR2.5).
      실시간 연결이 끊긴 동안 "꽃 심기"는 누를 수 없고 "연결되면 심을 수 있어요"를 보인다.
      꽃 목록을 아직 한 번도 받지 못했으면(읽는 중이거나 읽기가 실패했으면, BR1.6 포함) "꽃 심기"는 누를 수 없고 "꽃을 불러오면 심을 수 있어요"를 보인다. 비어 보이는 자리가 정말 빈 자리인지 모르기 때문이다
    violation: 해당 없음
    source: [FR13.1, FR13.2, FR10.2, AC4.1.3, AC4.2.3]

  - id: BR7.2
    statement: 꽃 카드의 말풍선 꼬리(INT-002)는 승인돼 있을 때만 붙이고, 없어도 카드는 보인다
    category: policy
    applies_to: G10 꽃 카드
    trigger: 꽃 카드를 연다
    logic: >
      INT-002가 approved면 꽃 쪽을 가리키는 꼬리(아래, 위, 옆)를 붙인다. 아니면 꼬리 없는 Paper 카드만 보인다
    violation: 해당 없음
    source: [FR13.1, FR13.2]

  - id: BR7.3
    statement: 꽃 카드는 이름, 메시지, 심은 날을 보이고 메시지 고치기는 내 꽃에만 있다
    category: policy
    applies_to: G10 꽃 카드
    trigger: 하객이 꽃을 누른다
    logic: >
      이름(닉네임), 메시지(없거나 숨긴 것이면 줄 없음), 심은 날을 보인다. 심은 날은 결혼식(2027-02-27, 한국 시간) 기준 "D-n에 심음", 결혼식 날은 "D-day에 심음", 뒤는 "D+n에 심음"이다.
      내 꽃이고 모드가 memory가 아니면 "메시지 고치기"(메시지가 없으면 "메시지 붙이기")가 있다
    violation: 해당 없음
    source: [AC4.3.3, FR6.5, FR10.2]
```

## 규칙 요약

| ID | 규칙 | 종류 | 오류 코드 |
|---|---|---|---|
| BR1.1 | 꽃 자리 = 그림에 덮이지 않은 풀밭 가운데 매화 나무에서 가까운 360칸(정수 제곱 거리) | calculation | 서버 시작 실패 |
| BR1.2 | 자리가 꽃 종류를 정한다 | calculation | 없음 |
| BR1.3 | 꽃은 걸음을 막지 않는다 | constraint | 없음 |
| BR1.4 | 빈 자리 표시는 가까운 빈 자리 24개 | policy | 없음 |
| BR1.5 | 심은 꽃의 자리가 목록에서 빠지면 시작 안 함 | constraint | 서버 시작 실패 |
| BR1.6 | 시작 때 목록을 못 읽으면 몇 번 다시 읽고, 그래도 안 되면 꽃 기능만 끄고 뜸 | policy | FLOWERS_UNAVAILABLE, C8·C5는 INTERNAL |
| BR2.1 | 하객 확인 먼저 | authorization | NO_CREDENTIAL, CREDENTIAL_REVOKED, CREDENTIAL_EXPIRED, FORBIDDEN_ORIGIN |
| BR2.2 | Memory Garden이면 쓰기 거절 | policy | MODE_CLOSED |
| BR2.3 | 한 사람 한 송이, 다시 심으면 이미 심은 꽃을 성공으로 | constraint | 없음(alreadyPlanted 표시) |
| BR2.4 | 빈 꽃 자리만, 동시면 먼저 저장된 하나 | validation | SPOT_NOT_FOUND, SPOT_TAKEN |
| BR2.5 | 360송이면 그만 | constraint | FLOWERS_FULL |
| BR2.6 | 메시지는 선택, 함께 저장 | policy | 메시지 오류, INTERNAL |
| BR2.7 | 심은 뒤 flowerPlanted 발행 | policy | 없음 |
| BR3.1 | 정리 후 1~60자, 공백만은 거절 | validation | MESSAGE_BLANK, MESSAGE_INVALID, MESSAGE_TOO_LONG |
| BR3.2 | 자기 꽃의 메시지만 | authorization | NO_FLOWER |
| BR3.3 | 1분 5번, 하객 단위로 차례로, 쓰기 기록은 메모리에만 | policy | TOO_MANY_WRITES |
| BR3.4 | 숨긴 메시지는 못 고침(조건부 저장) | authorization | MESSAGE_HIDDEN |
| BR3.5 | 글자 그대로 보이기 | constraint | 없음 |
| BR3.6 | 쓴 뒤 messageUpdated 발행, 같은 꽃의 일은 하나씩 차례로 | policy | 없음 |
| BR4.1 | 관리자 확인 먼저 | authorization | NOT_ADMIN, SESSION_EXPIRED, FORBIDDEN_ORIGIN |
| BR4.2 | 숨기기, 본문 없는 messageHidden, 숨긴 뒤 본문 알림 없음 | policy | MESSAGE_NOT_FOUND |
| BR4.3 | 다시 보이기, messageShown | policy | MESSAGE_NOT_FOUND |
| BR4.4 | 숨긴 본문은 하객·큰 화면으로 안 나감 | constraint | 없음 |
| BR4.5 | 관리 목록은 전부, 최근 것부터 | policy | 없음 |
| BR5.1 | 입장·따라잡기 때 전체 읽기 | policy | INTERNAL |
| BR5.2 | 하객별 기록 수 | calculation | INTERNAL |
| BR5.3 | 꽃 수 요약 | calculation | INTERNAL |
| BR6.1 | 한 명 지우기, 알림 없음 | policy | INTERNAL |
| BR6.2 | 모두 지우기 | policy | INTERNAL |
| BR7.1 | 꽃 버튼 노출 조건(목록을 받기 전엔 심기 불가) | policy | 없음 |
| BR7.2 | 말풍선 꼬리 노출 조건 | policy | 없음 |
| BR7.3 | 꽃 카드 내용 | policy | 없음 |

## Sources

- `functional-design-questions.md`: [Q1] 60자, [Q2] 따라잡기 때 사라짐, [Q3] C4 확장, [Q4] 지도를 공유 계약으로, [Q6] 요구사항 변경 합의
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR5.1~FR5.4, FR6.1~FR6.5, FR7.1~FR7.3, FR10.2, FR10.3, FR11.2, FR11.3, FR13.1, FR13.2, NFR2, NFR5
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: AC4.1.1~AC4.5.4, AC8.1.3, AC8.2.1
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: 공통 모양, C1, C2 rules, C3(flowerPlanted, messageUpdated, messageHidden, messageShown, 따라잡기 규칙), C5, C6, C7, C8
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`: G9, G10, A2 문구와 상태

## Assumptions & Open Questions

- [assumption] 빈 자리 표시를 가까운 빈 자리 24개로 묶는 것(BR1.4)은 "자리는 매화 나무에서 바깥쪽으로 찬다"(G9)를 지키려는 제안(Proposed)이다. 숫자 24는 휴대폰 한 화면에 들어오는 정도로 잡았다.
- [assumption] 숨긴 메시지를 하객이 고칠 수 없게 한 것(BR3.4)은 제안(Proposed)이다. 계약 C3은 숨긴 메시지를 고친 경우를 언급하지만, 숨긴 본문이 글쓴이에게도 가지 않으므로 고치기를 막는 쪽이 단순하다.
- [assumption] 하객이 자기 메시지를 지우는 동작은 v1에 넣지 않았다(Proposed). 요구사항에 없고, 고치기와 관리자 숨기기로 충분하다고 보았다.
- [assumption] 꽃 기능이 꺼진 뒤 저절로 다시 켜지지 않게 한 것(BR1.6)은 제안(Proposed)이다. 꺼진 상태에서 몰래 다시 켜면 그 사이 쌓인 하객 화면 상태와 맞추는 일이 늘어난다. 서버를 다시 시작하면 다시 켜진다.
- [assumption] 꽃 종류 계산식(BR1.2)은 제안(Proposed)이다. 붙은 자리끼리 종류가 다르기만 하면 다른 식으로 바꿔도 된다.
