# OUR DAY v1 계약 요약

Unit 7개가 서로 주고받는 약속(계약)과 바깥에서 들어오는 경계를 적는다. 계약은 경계를 넘는 데이터의 모양, 주고받는 방식, 실패했을 때의 동작이다. 여기 적은 모양을 먼저 고정하면 두 사람이 각자 Unit을 동시에 만들 수 있다. 계약 테스트는 해당 Unit 구현 전에 먼저 쓴다(team.md Testing Posture).

근거는 `unit-of-work-dependency.md`의 의존 15개와 연결 지점 9개, `components.md`의 데이터 주인과 공유 접점, `requirements.md`의 FR·NFR, 이번 단계 답 [Q1]~[Q9], [F1], [F2]다.

## 정한 방식

- Unit 사이 서버 쪽 계약은 공유 폴더의 타입 계약으로 정한다. 공유 폴더(예: `shared/contracts/`)에 함수 모양과 데이터 모양(TypeScript 타입과 검증 스키마)을 두고, 제공 Unit이 구현하며 쓰는 Unit은 그 모양만 가져다 쓴다. 모든 Unit이 웹 앱 하나로 함께 배포되므로 이 호출은 네트워크를 건너지 않는다([Q1], [Q2]).
- 계약서에는 Unit 사이 경계와 바깥에서 들어오는 경계만 적는다. Unit 안쪽의 브라우저-서버 주소는 각 Unit의 Functional Design에서 정한다([Q3]).
- 실시간 메시지는 움직임을 픽셀 좌표로, 모드 변경과 새 꽃은 바뀐 내용 전체를 싣는다([Q5]). 숨긴 메시지 본문은 어떤 실시간 메시지에도 싣지 않는다([F1]). 움직임은 움직이는 동안만 보내고 1초 최대 횟수는 설정값으로 둔다(기본 10번, [F2]).
- 실시간 알림을 놓치면 다시 연결될 때와 앱 화면이 다시 보일 때 전체 상태를 다시 읽어 따라잡는다. 주기적 확인은 두지 않는다([Q6]).
- Unit 사이 호출은 예외를 던지지 않고 결과 값으로 돌려준다([Q7]).
- 하객 삭제 단계는 "한 명"과 "모두"를 갖는다. 다시 실행해도 결과가 같다. 접근 막기가 맨 앞이고 신원 지우기가 맨 뒤다([Q8]).
- 계약은 버전 번호 없이 한 PR에서 바꾼다([Q9]).

## Contracts

| # | Provider Unit | Consumer | Mechanism | Owner |
|---|---|---|---|---|
| C1 | U1 u1-first-slice | U2, U3, U4, U5 | 서버 안 호출(공유 타입) | U1 |
| C2 | U3 u3-admin-core (모양은 U1이 정함) | U2, U4, U5, U6, U7 | 서버 안 호출(공유 타입) + C3의 `garden.state.changed` | U1(모양), U3(값과 바꾸기 규칙) |
| C3 | U1 u1-first-slice (채널, 구독 확인), U3·U4 (각자 메시지 발행) | 하객 앱(U1·U2·U4·U6·U7 화면), U6 큰 화면(관리자 확인 함수 등록) | 실시간 메시지 | U1 |
| C4 | U1 u1-first-slice | U2, U4, U5, U6, U7 | 화면 조각 끼우기 | U1 |
| C5 | U3 u3-admin-core | U4, U5, U6, U7 | 화면 조각 끼우기, 하객별 기록 수 등록 | U3 |
| C6 | U3 u3-admin-core | U4, U5, U6, U7 | 서버 안 호출(공유 타입) | U3 |
| C7 | U3 u3-admin-core (실행, 상태 읽기), U1 (모양) | U1, U4, U5가 단계 등록, U7이 전체 삭제 요청과 상태 읽기 | 서버 안 등록과 호출(공유 타입) | U1(모양), U3(실행 순서) |
| C8 | U4 u4-flowers-messages | U6, U7 | 서버 안 호출(공유 타입) | U4 |
| C9 | U5 u5-photos | U6, U7 | 서버 안 호출(공유 타입) | U5 |
| C10 | U1 u1-first-slice | U6 | 서버 안 호출(공유 타입) | U1 |
| E1 | U1 u1-first-slice | External: 청첩장 서비스의 정원 링크, External: 예식장 큰 화면 입장 QR | HTTP 링크 | U1 |

`unit-of-work-dependency.md`의 의존 15개는 모두 위 계약 중 하나 이상을 거친다. U2→U3은 C2, U3→U1은 C1·C7, U4→U1은 C1·C3·C4·C7, U4→U3은 C2·C5·C6, U5→U1은 C1·C4·C7, U5→U3은 C2·C5·C6, U6→U1은 C3·C4·C10, U6→U3은 C2·C5·C6, U6→U4는 C8, U6→U5는 C9, U7→U1은 C3·C4, U7→U3은 C2·C5·C6·C7, U7→U4는 C8, U7→U5는 C9, U2→U1은 C1·C3·C4를 쓴다.

## 공통 모양

모든 서버 안 호출 계약이 같은 결과 모양을 쓴다([Q7]). 쓰는 쪽은 `code`만 보고 처리하고 `retryable`이 참이면 같은 요청을 다시 보내도 된다.

```yaml
shared-schema: common
owner: U1
types:
  Result<T>:
    oneOf:
      - { ok: true, value: T }
      - { ok: false, error: AppError }
  AppError:
    code: string        # 계약마다 정한 오류 코드. 아래 각 계약의 errors 참고
    retryable: boolean  # 같은 요청을 다시 보내도 되는가
    message: string     # 개발용 설명. 화면에 그대로 보이지 않는다(화면 문구는 한국어, NFR5)
  GuestId: string       # 서버가 만든 불투명 ID. 하객이 고르거나 바꿀 수 없다
  AdminId: string
  Mode: [normal, festival, memory]   # 평소, Festival, Memory Garden
rules:
  - "계약 함수는 예외를 던지지 않는다. 예상하지 못한 오류도 { ok: false, error: { code: INTERNAL, retryable: true } }로 바꿔 돌려준다"
  - 쓰는 쪽은 모르는 필드를 무시한다
  - 모든 시각은 ISO 8601 UTC 문자열이다
```

## C1 하객 정보

U1이 GuestIdentity의 데이터(Guest, GuestCredential, RecoveryLockout)를 만든다. U2는 같은 데이터에 재입장과 복구 코드를 더하므로 접근 정보 발급과 확인 함수를 쓴다. 브라우저 접근 정보는 원문을 저장하지 않고 해시만 저장한다(ADR-008).

```yaml
shared-schema: guest-identity
owner: U1
types:
  GuestProfile:
    guestId: GuestId
    nickname: string     # 2~8자, 앞뒤 공백 제거, 화면 글자 기준(FR3.1)
    avatar: AvatarConfig # 승인된 아바타 구성만(FR3.4)
    createdAt: string
  AvatarConfig:
    presetId: string     # assets/asset-catalog.json의 승인된 CHR-* ID
    parts: "Record<slot, partId>"   # 슬롯별 승인된 부품 ID
  CredentialKind: [browser, recovery]
functions:
  getGuestFromRequest:
    in: { request: HttpRequest }
    out: 'Result<GuestProfile>'
    errors: [NO_CREDENTIAL, CREDENTIAL_REVOKED, CREDENTIAL_EXPIRED]
    note: 하객 확인. 모든 Unit의 하객 쪽 서버 동작이 맨 먼저 부른다(FR11.2, NFR2)
  getGuest:
    in: { guestId: GuestId }
    out: 'Result<GuestProfile>'
    errors: [NOT_FOUND]
  listGuests:
    in: { adminId: AdminId }   # C6 requireAdmin을 통과한 뒤에만 부른다
    out: 'Result<GuestProfile[]>'
    errors: [NOT_ADMIN]
  issueCredential:
    in: { guestId: GuestId, kind: CredentialKind }
    out: 'Result<{ secret: string, expiresAt: string | null }>'   # secret은 이 응답에서 한 번만 나온다
    errors: [NOT_FOUND]
    note: U2가 복구 코드 발급에 쓴다(FR3.6)
  verifyCredential:
    in: { kind: CredentialKind, secret: string }
    out: 'Result<{ guestId: GuestId }>'
    errors: [INVALID_CREDENTIAL, CREDENTIAL_REVOKED, LOCKED]
    note: 잠금 규칙(FR3.7, 5번·10분 제안값)은 U2가 RecoveryLockout으로 판단하고 이 함수 앞에서 막는다
  revokeCredentials:
    in: { guestId: GuestId }
    out: 'Result<{ revoked: number }>'
    note: C7의 "접근 막기" 단계가 쓴다
```

## C2 정원 상태

모양은 U1이 첫 조각에서 고정하고 값과 바꾸기 규칙은 U3의 GardenOperations가 갖는다. 다른 Unit은 읽기만 한다. 바꾸기 함수는 C6의 관리자 확인을 통과해야 부를 수 있다(FR11.2).

```yaml
shared-schema: garden-state
owner: U1(모양), U3(값)
types:
  GardenState:
    mode: Mode
    photoUploadsOpen: boolean
    modeChangedAt: string | null
    undoableUntil: string | null   # 되돌리기 시한(1분)
    festivalEndedAt: string | null # Memory Garden 전환 규칙에 쓴다
    weddingInfo: WeddingInfo
  WeddingInfo:
    weddingDate: string      # 2027-02-27
    venueName: string
    invitationUrl: string    # 청첩장 서비스 주소(D-014)
    retentionUntil: string   # 보관 기한 2028-02-27(FR10.3)
    deletionContact: string  # 2026-12-11 결정: 신랑·신부에게 직접(X-10)
functions:
  getGardenState:
    in: {}
    out: 'Result<GardenState>'
    note: 하객 앱 페이지에 함께 실어 정원 서버가 멈춰도 예식 정보가 보이게 한다(FR1.4, FR2.1)
  changeMode:
    in: { adminId: AdminId, to: Mode }
    out: 'Result<GardenState>'
    errors: [NOT_ADMIN, MODE_TRANSITION_NOT_ALLOWED, UNDO_WINDOW_CLOSED]
    note: U6의 A6 모드 탭이 부른다. 성공하면 C3 garden.state.changed를 발행한다(FR9.1, FR9.4, FR10.1)
  setPhotoUploadsOpen:
    in: { adminId: AdminId, open: boolean }
    out: 'Result<GardenState>'
    errors: [NOT_ADMIN]
    note: U5의 A4 화면이 부른다(FR8.6)
  updateWeddingInfo:
    in: { adminId: AdminId, info: WeddingInfo }
    out: 'Result<GardenState>'
    errors: [NOT_ADMIN, INVALID_INPUT]
    note: U3 안에서만 쓴다(FR2.2)
rules:
  - Memory Garden 모드에서는 쓰기 동작(꽃, 메시지, 사진)을 거절한다. 각 Unit은 getGardenState().mode를 보고 MODE_CLOSED를 돌려준다(FR10.2)
  - 사진 받기 스위치가 꺼져 있으면 U5는 UPLOADS_CLOSED를 돌려준다(FR8.6)
```

## C3 실시간 메시지

U1이 실시간 채널과 메시지 봉투 모양을 정한다. 각 메시지는 그 데이터의 주인 Unit이 서버에서 발행한다. 하객 브라우저가 보내는 메시지는 움직임 하나뿐이다. 나머지는 모두 서버가 보낸다.

```yaml
asyncapi: 3.0.0
info:
  title: OUR DAY garden realtime
  version: v1   # 버전 번호는 문서 표기일 뿐 계약을 나누지 않는다([Q9])
channels:
  garden:
    address: garden   # 정원은 하나다(웨딩 ID 없음)
    messages:
      presenceMove: { $ref: '#/components/messages/presenceMove' }
      presenceJoined: { $ref: '#/components/messages/presenceJoined' }
      presenceMoved: { $ref: '#/components/messages/presenceMoved' }
      presenceLeft: { $ref: '#/components/messages/presenceLeft' }
      flowerPlanted: { $ref: '#/components/messages/flowerPlanted' }
      messageUpdated: { $ref: '#/components/messages/messageUpdated' }
      messageHidden: { $ref: '#/components/messages/messageHidden' }
      messageShown: { $ref: '#/components/messages/messageShown' }
      gardenStateChanged: { $ref: '#/components/messages/gardenStateChanged' }
      sessionClosed: { $ref: '#/components/messages/sessionClosed' }
operations:
  sendMove:
    action: send
    channel: { $ref: '#/channels/garden' }
    messages: [{ $ref: '#/channels/garden/messages/presenceMove' }]
    description: 하객 브라우저 → 서버. 움직이는 동안만 보낸다. 1초 최대 횟수는 설정값 maxMovesPerSecond(기본 10)이고 넘는 메시지는 서버가 버린다(FR4.7, [F2])
  receiveGarden:
    action: receive
    channel: { $ref: '#/channels/garden' }
    messages:
      - { $ref: '#/channels/garden/messages/presenceJoined' }
      - { $ref: '#/channels/garden/messages/presenceMoved' }
      - { $ref: '#/channels/garden/messages/presenceLeft' }
      - { $ref: '#/channels/garden/messages/flowerPlanted' }
      - { $ref: '#/channels/garden/messages/messageUpdated' }
      - { $ref: '#/channels/garden/messages/messageHidden' }
      - { $ref: '#/channels/garden/messages/messageShown' }
      - { $ref: '#/channels/garden/messages/gardenStateChanged' }
      - { $ref: '#/channels/garden/messages/sessionClosed' }
    description: 서버 → 하객 브라우저와 큰 화면. 아래 구독 규칙의 확인을 통과한 연결만 받는다
components:
  schemas:
    Envelope:
      type: object
      required: [type, seq, sentAt, payload]
      properties:
        type: { type: string }
        seq: { type: integer, description: 서버가 매기는 순번. 같은 하객의 움직임은 순번이 작은 것을 버린다 }
        sentAt: { type: string, format: date-time }
        payload: { type: object }
    Position:
      type: object
      required: [x, y]
      properties:
        x: { type: integer, minimum: 0, maximum: 1151, description: 세계 art px. 36타일 x 32px }
        y: { type: integer, minimum: 0, maximum: 575, description: 세계 art px. 18타일 x 32px }
  messages:
    presenceMove:
      payload: { $ref: '#/components/schemas/Position' }
      description: 서버는 floor(x/32), floor(y/32) 칸이 갈 수 있는 칸인지 확인하고 아니면 버린다(FR4.7). 보낸 하객은 C1 getGuestFromRequest로 확인한다
    presenceJoined:
      payload: { guestId: GuestId, nickname: string, avatar: AvatarConfig, position: Position }
      description: 같은 하객의 두 번째 접속은 새 아바타를 만들지 않는다(FR4.6)
    presenceMoved:
      payload: { guestId: GuestId, position: Position }
      description: 2초 안에 다른 하객에게 닿아야 한다(FR4.2)
    presenceLeft:
      payload: { guestId: GuestId }
      description: 끊긴 하객은 30초 안에 정리한다(FR4.5, U2)
    flowerPlanted:
      payload: { flowerId: string, spotId: string, tileX: integer, tileY: integer, guestId: GuestId, nickname: string, message: '{ messageId, text } | null' }
      description: U4가 발행한다. 새 메시지는 숨김 상태가 아니므로 본문을 싣는다. text는 1~60자(2026-12-14 두 사람 합의, U4 기능 설계 Q1·Q6)
    messageUpdated:
      payload: { messageId: string, flowerId: string, text: string }
      description: U4가 발행한다. 숨긴 메시지를 고친 경우에는 발행하지 않는다. text는 1~60자(2026-12-14 두 사람 합의, U4 기능 설계 Q1·Q6)
    messageHidden:
      payload: { messageId: string, flowerId: string }
      description: U4가 발행한다. 본문(text)을 싣지 않는다(FR7.2, [F1])
    messageShown:
      payload: { messageId: string, flowerId: string, text: string }
      description: U4가 발행한다. 다시 보이기는 본문을 다시 싣는다([F1]). text는 1~60자(2026-12-14 두 사람 합의, U4 기능 설계 Q1·Q6)
    gardenStateChanged:
      payload: { mode: Mode, photoUploadsOpen: boolean, modeChangedAt: string, undoableUntil: string | null }
      description: U3이 발행한다. 하객 화면은 10초 안에 바뀐다(FR9.4, FR10.1). 예식 정보는 싣지 않는다
    sessionClosed:
      payload: { reason: 'CREDENTIAL_REVOKED | GARDEN_FULL | NOT_AUTHORIZED | OPENED_ELSEWHERE' }
      description: 서버가 그 연결 하나에만 보내고 곧바로 연결을 닫는다. 하객 앱은 GARDEN_FULL이면 G7(정원이 가득 참), CREDENTIAL_REVOKED·NOT_AUTHORIZED면 G1(처음 입장)으로 간다. OPENED_ELSEWHERE는 같은 하객이 다른 창에서 정원을 열었을 때 앞 연결에 보낸다. 하객 앱은 "다른 창에서 정원을 열었어요" 안내와 "여기서 다시 열기" 버튼을 보인다(U1 BR5.3). 어느 이유든 자동으로 다시 연결하지 않는다. "여기서 다시 열기"는 하객이 직접 누를 때만 다시 연결한다
```

구독 규칙:

`garden` 채널은 연결할 때 신원을 확인한 쪽만 구독할 수 있다. 확인을 통과하지 못하면 `sessionClosed`를 보내고 연결을 닫는다. 메시지 본문(닉네임, 위치, 꽃 메시지)은 확인을 통과한 연결에만 간다(NFR2).

```yaml
shared-schema: garden-channel-access
owner: U1
types:
  ChannelRole: [guest, venue]
  ChannelAuthorizer:
    role: ChannelRole
    authorize: '(request: HttpRequest) => Promise<Result<{ role: ChannelRole, guestId: GuestId | null }>>'
functions:
  registerChannelAuthorizer:
    in: { authorizer: ChannelAuthorizer }
    out: 'Result<void>'
    errors: [DUPLICATE_ROLE]
  disconnectGuest:
    in: { guestId: GuestId, reason: 'CREDENTIAL_REVOKED' }
    out: 'Result<{ closed: integer }>'
    note: U1 안에서 C7 identity.revoke-access 단계가 부른다. 그 하객의 모든 연결에 sessionClosed를 보내고 닫는다
authorizers:
  - { role: guest, unit: U1, check: C1 getGuestFromRequest }
  - { role: venue, unit: U6, check: C6 requireAdmin }
roles:
  guest: { canSend: [presenceMove], receives: 모든 서버 메시지 }
  venue: { canSend: [], receives: 모든 서버 메시지, note: 큰 화면은 보기만 하고 아바타로 나타나지 않는다 }
rules:
  - 연결할 때 등록된 확인 함수를 차례로 부르고 처음 통과한 역할로 구독한다. 아무것도 통과하지 못하면 NOT_AUTHORIZED로 닫는다
  - U1은 C6을 직접 부르지 않는다. U6이 requireAdmin을 감싼 확인 함수를 등록한다. 그래서 U1은 U3에 기대지 않는다(의존 방향 유지)
  - 하객 연결이 50명이면 새 하객 연결은 GARDEN_FULL로 닫는다(FR4.3). 같은 하객의 두 번째 연결은 숫자에 넣지 않는다(FR4.6). 대기 안내 화면(G7)은 U2가 만든다
  - 접근 정보가 취소되면(C7 order 10) 그 하객의 연결을 CREDENTIAL_REVOKED로 닫는다. 닫힌 뒤 같은 접근 정보로 다시 연결하면 NOT_AUTHORIZED다
  - 같은 하객이 새로 연결하면 앞 연결을 OPENED_ELSEWHERE로 닫는다. 아바타는 하나만 남는다. presenceLeft와 새 presenceJoined는 보내지 않고 presenceMoved만 보낸다(U1 BR5.3)
```

따라잡기 규칙([Q6]):

- 하객 앱은 다시 연결될 때와 앱 화면이 다시 보일 때(앱 전환 뒤 돌아왔을 때) 전체 상태를 다시 읽는다. 전체 상태는 C2 `getGardenState`, C10 `getPresenceSnapshot`, C8 `listVisibleFlowers`로 만든다.
- 주기적으로 다시 읽지는 않는다. 그래서 화면이 켜진 채로 알림 하나를 놓치면 다음 다시 연결이나 화면 복귀 때까지 따라잡지 못한다(Open questions 참고).
- 사진 승인과 거절은 v1 실시간 메시지에 없다. U6 축하 액자와 큰 화면은 한 바퀴를 돌 때마다 C9 목록을 다시 읽는다.

## C4 하객 앱 화면 자리

U1이 하객 앱 뼈대에 자리를 열어 두고 기능 Unit이 자기 화면 조각을 끼운다([Q4] Units Generation). 화면 조각은 다른 Unit의 화면 조각을 직접 부르지 않는다.

```yaml
shared-schema: guest-app-slots
owner: U1
slots:
  actionDockButton:
    register: { id: string, order: integer, label: string, icon: AssetId, opensSheet: string, visibleWhen: '(state: GardenState) => boolean', labelWhen?: '(state: GardenState) => string' }
    users: [U4 꽃 버튼, U5 사진 버튼, U7 전체 보기 버튼]
    note: labelWhen은 정원 상태에 따라 버튼 이름을 바꾼다(U7 BR2.2). 보이는 이름은 조각이 updateActionDockButton으로 바꾼 이름, labelWhen(state), label 순서로 고른다. U5 사진 버튼이 Memory Garden에서 "사진 보기"가 된다
  sheet:
    register: { id: string, component: SheetComponent }
    users: [U2 예식 정보 시트·내 정보, U4 PlantFlowerSheet·FlowerCard, U5 PhotoSheet]
  topButton:
    register: { id: string, order: integer, label: string, opensSheet: string }
    users: [U2 InvitationButton, U2 내 정보]
  modeScreen:
    register: { mode: Mode, component: ScreenComponent }
    users: [U6 festival 화면(G12), U7 memory 화면(G13)]
  gardenLayer:
    register: { id: string, attach: '(host: GardenLayerHost) => GardenTapHandler', detach?: '() => void', overlay?: OverlayComponent }
    users: [U4 꽃 층, U6 Festival 층, U7 Memory 층]
    note: host의 showWholeGarden(on)은 선택 메서드다(U7 BR2.2). 켜면 하객 화면 카메라가 아바타 따라가기를 멈추고 정원 전체를 한 화면에 담는다. 끄거나 층이 떨어지면 배율 2와 따라가기로 돌아온다. 켜 둔 동안 focusTile을 부르면 배율 2로 그 칸을 보이고, 아바타가 다시 걸으면 정원 전체로 돌아온다(2026-12-17 두 사람 결정). 큰 화면(U6)은 이 메서드를 무시한다
  statusChip:
    states: [connected, disconnected, reconnecting]
    users: [U1 connected, U2 disconnected·reconnecting]
rules:
  - icon과 그림은 assets/asset-catalog.json에서 status가 approved인 ID만 쓴다(FR13.1)
  - 화면 문구는 한국어만 쓴다(NFR5)
  - 조각은 C2의 GardenState를 읽기만 한다
```

## C5 관리 화면 탭 자리

U3이 관리 화면 틀(A2 관리 홈)에 탭 자리를 열어 두고 U4·U5·U6·U7이 탭을 끼운다. U3은 Contract Design이 끝나면 이 모양을 다른 Unit보다 먼저 내놓는다(`unit-of-work-dependency.md`).

```yaml
shared-schema: admin-console-slots
owner: U3
slots:
  adminTab:
    register: { id: string, order: integer, label: string, component: TabComponent }
    users: [U4 메시지 탭(A2), U5 사진 검토(A4), U6 모드 탭(A6), U7 기록 보관 탭]
  guestRecordCount:
    register:
      id: string
      order: integer
      label: string   # 예: 꽃, 메시지, 사진
      countByGuest: '(guestIds: GuestId[]) => Promise<Result<{ [guestId: string]: integer }>>'
    users: [U4 꽃·메시지 수(C8 countRecordsByGuest), U5 사진 수(C9 countPhotosByGuest)]
    note: A5 하객 기록 화면이 하객 목록(C1 listGuests) 옆에 등록된 수를 칸으로 보인다(components.md AdminConsole "하객 목록과 하객별 기록 수")
rules:
  - 탭 조각의 서버 동작은 C6 requireAdmin을 먼저 부른다
  - 탭은 관리자 로그인한 기기에서만 그려진다
  - U3은 U4·U5 코드를 부르지 않는다. U4·U5가 기록 수 함수를 등록하고 U3은 등록된 것만 부른다. 아직 없는 Unit의 칸은 보이지 않는다(C7 삭제 단계와 같은 방식)
  - 기록 수 함수는 requireAdmin을 통과한 요청 안에서만 불린다
```

## C6 관리자 확인

관리 기능은 서버가 관리자인지 확인한 뒤에만 실행한다(FR11.2). 확인 규칙은 U3의 AdminAccess 한 곳에 있다.

```yaml
shared-schema: admin-access
owner: U3
functions:
  requireAdmin:
    in: { request: HttpRequest }
    out: 'Result<{ adminId: AdminId }>'
    errors: [NOT_ADMIN, SESSION_EXPIRED]
    note: 하객 접근 정보로는 절대 통과하지 않는다. 관리자 가입 화면은 없다(FR11.1)
users:
  - U4 메시지 숨기기·다시 보이기(FR7.1)
  - U5 사진 승인·거절·승인 취소, 사진 받기 스위치(FR8.4, FR8.6)
  - U6 모드 바꾸기, 큰 화면 열기(FR9.1, FR9.3)
  - U7 보관 기한 뒤 모두 지우기와 그 상태 읽기(FR10.3, 관리자 실행, U7 기능 설계 [Q4] B)
```

## C7 하객 삭제 단계

U1이 단계의 모양을 정한다. U1·U4·U5가 자기 데이터를 지우는 단계를 등록하고 U3이 정해진 순서로 실행한다(ADR-003, [Q8]). 각 단계는 자기 데이터만 지운다. Domain Design 리뷰 R-01(삭제 중 접근 정보가 살아 있는 틈)과 R-04("모두 지우기" 없음)를 이 계약에서 닫는다.

```yaml
shared-schema: guest-deletion
owner: U1(모양), U3(실행)
types:
  DeletionScope: [one, all]
  DeletionStep:
    id: string
    order: integer
    deleteOne: '(guestId: GuestId) => Promise<Result<{ removed: number }>>'
    deleteAll: '() => Promise<Result<{ removed: number }>>'
  GuestDeletionRunView:   # 하객 ID와 관리자 ID는 싣지 않는다(U7 BR5.2)
    deletionId: string
    startedAt: string
    completedAt: string | null
    stepsDone: string[]
    stepsSkipped: string[]   # 등록되지 않아 돌지 않은 단계. 끝난 뒤에만 채워진다
    failedStep: string | null
    overSevenDays: boolean
steps:
  - { order: 10, id: identity.revoke-access, unit: U1, does: "접근 정보 취소, 연결 끊기, 새 접속 막기" }
  - { order: 40, id: records.flowers-messages, unit: U4, does: 그 하객의 꽃과 메시지 }
  - { order: 50, id: photos.photos, unit: U5, does: 그 하객의 사진 기록과 저장소 파일 }
  - { order: 90, id: identity.delete, unit: U1, does: Guest, GuestCredential, RecoveryLockout }
functions:
  registerDeletionStep:
    in: { step: DeletionStep }
    out: 'Result<void>'
    errors: [DUPLICATE_STEP]
  runGuestDeletion:
    in: { adminId: AdminId, scope: DeletionScope, guestId: GuestId | null, requestedOn: string }
    out: 'Result<{ deletionId: string, stepsDone: string[] }>'
    errors: [NOT_ADMIN, STEP_FAILED, NOT_FOUND]
    note: U3이 실행한다. U7은 보관 기한 뒤 관리자가 누르면 scope all로 부른다(FR10.3, U7 [Q4] B)
  latestAllDeletion:
    in: {}
    out: 'Result<GuestDeletionRunView | null>'
    errors: [INTERNAL]
    note: U3이 자기 DeletionRecord를 읽어 답한다(U7 기능 설계 검토 R-02). 끝나지 않은 scope all 기록이 있으면 그것, 없으면 가장 늦게 시작한 scope all 기록, 그것도 없으면 null이다. scope one 기록은 보지 않는다. C6 requireAdmin을 통과한 요청 안에서만 부른다
rules:
  - 같은 요청을 다시 실행해도 결과가 같다(멱등). 이미 지운 것은 removed 0으로 성공한다
  - 접근 막기(order 10)가 끝나기 전에는 다음 단계로 가지 않는다(R-01)
  - 단계가 실패하면 그 자리에서 멈추고 DeletionRecord.stepsDone에 끝난 단계까지 남긴다. 같은 deletionId로 다시 실행하면 남은 단계부터 이어 간다
  - 아직 없는 Unit의 단계는 등록되지 않은 채로 건너뛴다. U4·U5가 없을 때는 U1 단계만 실행된다
  - 요청 받은 날부터 7일 안에 끝낸다(NFR7). DeletionRecord에 requestedOn과 completedAt을 남긴다
```

## C8 숨기지 않은 꽃과 메시지 목록

U4가 제공하고 U6(축하 액자, 큰 화면)과 U7(Memory Garden)이 읽는다. 숨긴 메시지 본문은 이 목록에 들어가지 않는다(FR7.2, FR9.5).

```yaml
shared-schema: garden-records-read
owner: U4
types:
  VisibleFlower:
    flowerId: string
    spotId: string
    tileX: integer
    tileY: integer
    nickname: string
    plantedAt: string
    message: '{ messageId: string, text: string } | null'   # 숨긴 메시지는 null. text는 1~60자(2026-12-14 두 사람 합의, U4 기능 설계 Q1·Q6)
functions:
  listVisibleFlowers:
    in: {}
    out: 'Result<VisibleFlower[]>'
  countRecordsByGuest:
    in: { guestIds: 'GuestId[]' }
    out: 'Result<{ [guestId: string]: integer }>'
    note: 하객별 꽃과 메시지 수. 숨긴 메시지도 센다. C5 guestRecordCount에 등록한다
  countFlowers:
    in: {}
    out: 'Result<{ planted: integer, spots: integer }>'   # spots는 360(FR5.1)
rules:
  - 하객 앱, 축하 액자, 큰 화면, Memory Garden 어디에도 숨긴 메시지 본문을 보내지 않는다(계약 테스트로 확인)
```

## C9 승인된 사진 목록

U5가 제공하고 U6과 U7이 읽는다. 승인 전 사진은 이 목록에 나오지 않는다(FR8.5, FR9.5).

```yaml
shared-schema: photos-read
owner: U5
types:
  ApprovedPhoto:
    photoId: string
    nickname: string
    approvedAt: string
    url: string        # 짧게 유효한 서명된 주소(FR8.4)
    urlExpiresAt: string
functions:
  countPhotosByGuest:
    in: { guestIds: 'GuestId[]' }
    out: 'Result<{ [guestId: string]: integer }>'
    note: 하객별 사진 수. 승인 전·거절 사진도 센다. C5 guestRecordCount에 등록한다
  listApprovedPhotos:
    in: {}
    out: 'Result<ApprovedPhoto[]>'
    errors: [STORAGE_UNAVAILABLE]
    note: STORAGE_UNAVAILABLE은 retryable true다. U6은 사진 없이 메시지 액자만 돌린다
rules:
  - 승인 전, 거절, 승인 취소된 사진은 목록에 없다
  - 비공개 저장소의 영구 주소를 내보내지 않는다
```

## C10 접속 현황

U1이 제공하고 U6 큰 화면(V1의 "꽃·접속 수" 판)과 하객 앱의 따라잡기가 읽는다.

```yaml
shared-schema: presence-read
owner: U1
types:
  PresenceSnapshot:
    count: integer      # 지금 정원에 있는 하객 수, 최대 50(FR4.3)
    guests: '{ guestId: GuestId, nickname: string, avatar: AvatarConfig, position: Position }[]'
functions:
  getPresenceSnapshot:
    in: {}
    out: 'Result<PresenceSnapshot>'
rules:
  - 같은 하객의 접속이 둘이어도 한 명으로 센다(FR4.6)
```

## E1 정원 링크

청첩장 서비스(별도 서비스, D-014)에 넣는 정원 링크와 예식장 큰 화면의 입장 QR은 같은 고정 주소 하나다([Q4]). 웨딩 ID와 출처 표시는 붙이지 않는다.

```yaml
openapi: 3.1.0
info:
  title: OUR DAY garden entry
  version: v1
servers:
  - url: https://{domain}
    variables:
      domain:
        default: example.invalid   # Unresolved: 호스팅과 도메인은 인프라 설계에서 정한다
paths:
  /garden:
    get:
      summary: 정원 입장 페이지
      description: >
        회원가입이나 앱 설치 없이 열린다. 브라우저 접근 정보가 있으면 G2(다시 옴),
        없으면 G1(처음)으로 간다. 예식 정보는 정원 서버가 멈춰도 보이도록 페이지에 함께 싣는다(FR1.4, FR2.1).
      parameters: []
      responses:
        '200':
          description: 하객 앱 페이지(HTML)
          content:
            text/html: {}
```

## Contract ownership rules

- 각 계약의 주인 Unit은 위 표의 Owner 칸이다. 주인 Unit 담당자가 공유 폴더의 타입과 계약 테스트를 쓴다.
- 공유 폴더를 바꾸는 PR은 다른 한 사람이 확인한 뒤 병합한다(team.md Way of Working).
- 필드를 더하는 변경은 주인 Unit 담당자가 한다. 쓰는 쪽은 모르는 필드를 무시하므로 다른 Unit을 고치지 않아도 된다([Q9]).
- 필드를 빼거나 뜻을 바꾸는 변경은 두 사람이 합의한다. 쓰는 Unit 코드와 계약 테스트까지 같은 PR에서 고친다. 웹 앱 하나로 함께 배포되므로 옛 모양을 남겨 두지 않는다([Q9]).
- 데이터베이스 구조는 더하는 방향으로만 바꾼다. 앱을 되돌려도 데이터가 깨지지 않게 하기 위해서다(team.md Deployment).
- 계약 테스트는 해당 Unit 구현 전에 쓰고 PR마다 돌린다(team.md Testing Posture).

## Open questions

| Contract | Question | Blocks |
|---|---|---|
| C3, C8 | 정함: `text`는 1~60자(2026-12-14 두 사람 합의, U4 기능 설계 Q1·Q6). 화면 설계 60자와 요구사항 FR6.2 100자가 달랐던 문제(Domain Design 리뷰 R-03)는 FR6.2를 60자로 고쳐 맞췄다 | U4 |
| C3 | 실시간 서비스를 고르고 1초 최대 횟수(기본 10)로 비용을 계산해야 한다. 월 3만 원(NFR4)을 넘으면 설정값을 낮춘다([F2]) | U1, U6 |
| C3 | 화면이 켜진 채로 `gardenStateChanged` 하나를 놓치면 다음 다시 연결이나 화면 복귀 때까지 Festival 전환이 늦는다([Q6] A의 한계). 결혼식 전 시험(FR9.6)에서 확인한다 | U6 |
| C7 | 정함: 보관 기한 뒤 전체 삭제는 관리자가 실행한다(U7 기능 설계 [Q4] B). 관리 화면 "기록 보관" 탭에서 누르고 기한 전에는 막는다. U7은 C6으로 관리자를 확인하고, 진행 상태는 C7 `latestAllDeletion`으로 읽는다 | U7 |
| C9 | 서명된 주소의 유효 시간을 정해야 한다. 큰 화면 액자 한 바퀴보다 길어야 한다 | U5, U6 |
| C2 | 삭제 요청 연락 창구(`deletionContact`) 문구: 2026-12-11 "기록을 지우고 싶으면 신랑이나 신부에게 카카오톡으로 알려 주세요."로 정했다(X-10). 값은 Fly 환경 변수 `DELETION_CONTACT`에 둔다 | U2 |
| C10, V1 | 큰 화면 판 구성이 FR9.3의 "같은 내용"보다 넓다(Refined Mockups 리뷰 R-01, Domain Design 리뷰 R-03). 접속 현황에 무엇을 보일지 정해야 한다 | U6 |
| E1 | 2026-12-11 정함: Fly.io, 주소는 `https://ourday-prod.fly.dev/garden`(X-03). 청첩장 서비스에 링크 넣기만 남았다 | U1 |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-design-questions.md`: [Q1]~[Q9], [F1], [F2]
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`: U1~U7의 만드는 것과 구현 메모
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-dependency.md`: 의존 15개, Unit 사이 연결 지점 9개
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: 데이터 주인(Guest, GuestCredential, RecoveryLockout, PresenceSession, FlowerSpot, Flower, FlowerMessage, Photo, GardenSettings, WeddingInfo, AdminAccount, DeletionRecord), 공유 접점
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/decisions.md`: ADR-003(삭제 순서), ADR-008(접근 정보 해시)
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR1.4, FR2.1, FR2.2, FR3.1, FR3.4, FR3.6, FR3.7, FR4.2~FR4.7, FR5.1, FR6.2, FR7.1, FR7.2, FR8.4~FR8.6, FR9.1, FR9.3~FR9.6, FR10.1~FR10.3, FR11.1, FR11.2, FR13.1, NFR2, NFR4, NFR5, NFR7
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/design-system-mapping.md`: 세계 크기 36×18 타일, 1152×576 art px
- `aidlc/spaces/default/memory/team.md`: Way of Working, Testing Posture, Deployment

## Assumptions & Open Questions

- [assumption] 타일 한 칸은 32 art px다. 세계 1152×576 art px를 36×18 타일로 나눈 값이다(`refined-mockups/design-system-mapping.md`).
- [assumption] 서버 안 호출은 자동으로 다시 시도하지 않는다. `retryable`이 참인 오류는 화면까지 올려 하객이나 관리자가 다시 누르게 한다. 각 Unit의 Functional Design에서 바꿀 수 있다.
- [assumption] 실시간 서비스 요금은 보통 전달 메시지 수로 매겨진다. 비용 계산은 NFR·인프라 설계에서 한다([F2]).
- [assumption] 사진 승인 알림은 v1 실시간 메시지에 넣지 않는다. 축하 액자와 큰 화면이 한 바퀴마다 목록을 다시 읽으면 충분하다고 보았다.
- [assumption] 공유 폴더 이름 `shared/contracts/`는 예시다. 실제 폴더 구조는 Code Generation에서 정한다.
- Unresolved: 위 Open questions 표의 8건.
