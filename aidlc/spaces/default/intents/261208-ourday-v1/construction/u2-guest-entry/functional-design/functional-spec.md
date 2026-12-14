# U2 하객 입장 완성 기능 명세

U2(u2-guest-entry, 하객 입장 완성)가 만드는 동작의 순서와 상태 바뀜을 적는다. 이 문서가 흐름과 상태 기계의 원본이다. 데이터 모양의 원본은 같은 폴더의 `entities.md`, 결정 규칙의 원본은 `rules.md`이고, 아래 관계 그림과 규칙 요약은 그 두 문서에서 옮긴 것이다.

## 근거

- Unit 범위: `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`의 U2
- 맡은 스토리: `inception/units-generation/unit-of-work-story-map.md`의 U2 줄. 스토리와 수용 기준은 `inception/user-stories/stories.md`의 US1.2, US1.3, US1.4, US2.4, US2.5, US2.6, US3.3, US3.4
- 요구사항: `inception/requirements-analysis/requirements.md`의 FR1.3, FR1.4, FR2.1, FR2.2, FR3.5, FR3.6, FR3.7, FR4.3, FR4.4, FR4.5
- 컴포넌트와 데이터 주인: `inception/domain-design/components.md`의 GuestIdentity, GardenPresence, GuestApp
- 계약: `inception/contract-design/contract-summary.md`의 C1 하객 정보, C2 정원 상태, C3 실시간 메시지, C4 하객 앱 화면 자리, C10 접속 현황, E1 정원 링크
- 화면: `inception/refined-mockups/mockups.md`의 G1(개인정보 안내), G2, G3, G5, G6, G7, G8, G14
- 이번 단계 답: 같은 폴더의 `functional-design-questions.md` [Q1]~[Q6]

## 만드는 것과 나누는 선

| 구분 | U2가 만드는 것 | 이미 있는 것(U1) |
|---|---|---|
| 같은 브라우저 재입장 | G2 다시 옴 화면 | 쿠키 확인, 맞지 않는 쿠키 지우기, 처음 데이터에 하객 싣기 |
| 복구 코드 | 8자 형식 발급, 보기, 이어 하기, 잠금 | C1 `issueCredential`, `verifyCredential`, RecoveryLockout 표 모양 |
| 예식 정보 | 예식 정보 시트(G5), 청첩장 보기 버튼, G8 안의 예식 정보 | 처음 데이터에 GardenState 싣기 |
| 개인정보 안내 | G1 EntrySheet 안의 안내 | EntrySheet와 안내 자리 |
| 인원 제한 | 50명 제한, G7 | `GARDEN_FULL` 닫힘 코드, U1의 하객당 연결 하나 규칙 |
| 연결 상태 | 다시 연결, 다시 연결 중·끊김 칩, G6 | connected 칩, 살아 있다는 신호와 25초 무응답 정리(U1의 무응답 정리 규칙) |

[Q5] A에 따라 U1 폴더의 코드 두 곳을 U2 작업 안에서 함께 고친다. 공유 접점과 다른 Unit의 코드를 건드리므로 그 PR은 다른 한 사람이 확인한 뒤 병합한다(team.md Way of Working).

1. **복구 코드 발급 형식**: C1 `issueCredential(guestId, 'recovery')`이 BR3.1 형식 8자를 만들고 BR3.2의 키 있는 해시로 저장하고, BR3.3에 따라 같은 하객의 옛 복구 코드를 같은 일 단위 안에서 취소한다. `verifyCredential('recovery', code)`도 같은 키 있는 해시로 찾는다. browser 종류는 지금 그대로다. C1 함수의 입력과 출력 모양은 바뀌지 않는다.
2. **정원 인원 제한**: U1의 정원 접속 처리에 BR6.1의 자리 확인을 더한다. C3 구독 규칙("하객 연결이 50명이면 새 하객 연결은 GARDEN_FULL로 닫는다")을 구현하는 것이므로 계약 문서는 바뀌지 않는다.

복구 코드 하나의 "지금 코드 번호"를 하객 앱에 알려 주려면 그 하객의 살아 있는 복구 코드의 credentialId를 읽을 수 있어야 한다. C1에는 이 함수가 없다. U2는 GuestIdentity 안에서만 쓰는 읽기 함수(그 하객의 살아 있는 복구 코드 번호 하나)를 U1 코드에 더한다. 다른 Unit이 쓰지 않으므로 공유 계약에는 넣지 않는다.

## 브라우저와 서버 사이 동작

U2가 더하는 서버 동작이다. 모두 같은 웹 앱 안에 있다. 경로 이름은 Code Generation에서 정한다. 응답 모양은 C1 공통 모양(`Result`, `AppError`)을 따른다.

| 동작 | 누가 | 입력 | 성공 | 실패 |
|---|---|---|---|---|
| 복구 코드 받기 | 접근 정보가 확인된 하객 | 없음(하객은 쿠키로 확인) | `{ code, credentialId }` | NO_CREDENTIAL, CREDENTIAL_REVOKED, CREDENTIAL_EXPIRED, INTERNAL |
| 지금 코드 번호 보기 | 접근 정보가 확인된 하객 | 없음 | `{ credentialId \| null }` | NO_CREDENTIAL, CREDENTIAL_REVOKED, CREDENTIAL_EXPIRED, INTERNAL |
| 코드로 이어 하기 | 누구나(접근 정보 필요 없음) | `{ code }` | `{ guest: GuestProfile }`와 새 접근 정보 쿠키 | INVALID_CODE, LOCKED(남은 초), FORBIDDEN_ORIGIN, INTERNAL |

- 세 동작은 U1 등록과 같은 방식으로 다른 사이트에서 온 요청을 거절한다(FORBIDDEN_ORIGIN, U1 등록의 출처 확인과 같다).
- 응답에는 캐시하지 말라는 머리글을 붙인다(U1 `no-store`와 같다).
- 복구 코드 원문, 잠금용 쿠키 값, 접근 정보 쿠키 값은 서버 기록에 남기지 않는다.

## 흐름

### W1 정원 입장 화면 고르기 (US2.4, US1.4)

1. 하객이 정원 링크(E1 `/garden`)를 연다.
2. 페이지가 열리지 않으면(네트워크가 완전히 끊김) 브라우저 기본 화면이 나온다. U2 범위 밖이다([Q4] A, BR1.6).
3. U1이 페이지에 처음 데이터(하객 프로필 또는 없음, GardenState 또는 없음)를 싣는다. U1이 정원에 잠시 들어갈 수 없다고 답하면(503) 하객 앱은 G8로 간다(BR1.6 a).
4. 하객 앱이 처음 데이터를 읽는다.
   - GardenState가 없으면 G8(BR1.6 b).
   - 하객 프로필이 있으면 G2(BR1.1). "다시 오셨네요, <닉네임>님", 지난 모습, 날짜 한 줄. 개인정보 안내는 띄우지 않는다(BR1.4).
   - 하객 프로필이 없으면 G1(BR1.1, BR1.2). U1 화면에 U2의 개인정보 안내가 닉네임 칸보다 앞에 끼워진다(BR1.3).
5. 받은 예식 정보를 기기에 저장한다(BR2.1).
6. 정원 화면 그림이나 스크립트를 받지 못하면 G8(BR1.6 c).
7. G2에서 "정원으로 들어가기", 또는 G1에서 등록을 마치고 아치를 지나면 실시간 연결을 연다. 10초 안에 처음 연결이 열리지 않으면 G8(BR1.6 d). `GARDEN_FULL`로 닫히면 W7.

### W2 G8에서 다시 시도 (US1.4)

1. G8은 "정원을 불러오지 못했어요", "인터넷 연결을 확인하고 다시 시도해 주세요", "다시 시도", 그리고 화면 안에 예식 날짜·장소·청첩장 열기를 보인다(BR1.6, BR2.1). 예식 정보는 처음 데이터나 기기에 저장한 값에서 읽는다. 둘 다 없으면 그 부분만 비운다.
2. "다시 시도"를 누르면 페이지를 다시 불러와 W1의 1로 간다. 성공하면 G1 또는 G2다.

### W3 예식 정보 보기 (US1.3, US1.2)

1. U2는 하객 앱이 열릴 때 C4 `topButton`에 "청첩장 보기"를, C4 `sheet`에 예식 정보 시트를 등록한다(BR2.2).
2. 하객이 어느 화면에서든 "청첩장 보기"를 누르면 시트가 열린다. 날짜, 장소, "청첩장 열기", "이 정원에 남는 것과 지우는 날 [보기]", 삭제 요청 연락 창구를 보인다(BR2.1, BR1.4).
3. "청첩장 열기"는 `invitationUrl`이 https 주소일 때만 보이고 그 주소를 연다(BR2.3).
4. "[보기]"는 개인정보 안내 세 가지를 시트 안에 펼친다(BR1.3과 같은 내용).
5. 연결이 끊긴 동안(G6)에는 기기에 저장한 예식 정보로 연다(BR2.1).

### W4 복구 코드 처음 보이기와 다시 보기 (US2.5)

1. 하객이 처음 아치를 지나 정원(G4)에 들어간다.
2. 하객 앱은 기기에 이 하객(guestId)의 StoredRecoveryCode가 없으면 "복구 코드 받기"를 요청한다(BR3.4).
3. 서버는 C1 `getGuestFromRequest`로 하객을 확인한다(BR3.5). 확인되면 `issueCredential(guestId, 'recovery')`로 새 코드를 만든다. 옛 코드가 있으면 같은 일 단위 안에서 취소한다(BR3.3). 원문과 credentialId를 돌려준다.
4. 하객 앱은 `{ guestId, credentialId, code, savedAt }`을 기기에 저장하고 내 정보(G14) 시트를 연 상태로 코드를 보인다(BR3.4, BR3.6).
5. 발급이 실패하면 시트 대신 "코드를 받지 못했어요. 내 정보에서 다시 받을 수 있어요"를 보이고 정원은 그대로 쓴다(BR3.4).
6. 나중에 하객이 내 정보를 열면 하객 앱은 "지금 코드 번호 보기"를 요청해 서버가 아는 지금 코드 번호를 받는다.
   - 저장한 값의 guestId와 credentialId가 둘 다 맞으면 코드를 보인다(BR3.6).
   - 저장한 값이 없거나 다른 하객의 값이면 "이 기기에는 코드가 없어요"와 "새 코드 받기"를 보인다.
   - 코드 번호가 다르면 "이 코드는 더 이상 쓰이지 않아요"와 "새 코드 받기"를 보인다.
   - 지금 코드 번호 요청이 실패하면 저장한 코드를 보이되 "지금도 쓰이는 코드인지 확인하지 못했어요"를 함께 보인다.
7. "새 코드 받기"를 누르면, 서버가 아는 살아 있는 코드가 있을 때 "새 코드를 받으면 전에 받은 코드는 쓸 수 없어요"로 한 번 더 확인 받고(BR3.7) 3~4를 다시 한다.

### W5 복구 코드로 이어 하기 (US2.5)

1. 하객이 G1에서 "코드로 이어 하기"를 눌러 G3 시트를 연다.
2. 하객이 코드를 넣는다. 화면은 대문자로 바꾸고 4자마다 하이픈을 넣어 보인다. 화면에서도 BR4.1 형식이 아니면 보내기 전에 "8자리 코드를 넣어 주세요"를 보이고 서버로 보내지 않는다. 서버로 보내지 않은 입력은 횟수에 세지 않는다.
3. 서버가 받으면 W6의 잠금 확인을 먼저 한다(BR5.1). 잠겨 있으면 LOCKED와 남은 초를 돌려준다.
4. 서버가 입력을 정리하고 형식을 확인한다(BR4.1). 형식이 틀리면 INVALID_CODE이고 횟수를 올린다(BR5.2).
5. 서버가 `verifyCredential('recovery', 정리한 코드)`를 부른다.
   - 실패하면(INVALID_CREDENTIAL, CREDENTIAL_REVOKED) INVALID_CODE 하나로 돌려주고 횟수를 올린다(BR4.3, BR5.2).
   - 성공하면 그 기기의 실패 횟수를 지우고(BR5.3) `issueCredential(guestId, 'browser')`로 새 접근 정보를 만들어 쿠키로 보낸다(BR4.2). 원래 기기의 접근 정보와 복구 코드는 그대로 둔다(BR4.4). 이 기기에 다른 하객의 쿠키가 있었으면 바꾼다(BR4.5).
6. 하객 앱은 성공하면 넣은 코드를 잠시 기억해 두고 정원 페이지를 다시 연다. 다시 열린 페이지에서 "지금 코드 번호 보기"로 credentialId를 받아 `{ guestId, credentialId, code, savedAt }`으로 저장한다(BR3.6). 그 뒤 W1을 거쳐 G2로 같은 닉네임·아바타·꽃으로 정원에 들어간다(AC2.5.3).
7. INVALID_CODE면 "맞지 않는 코드예요. 다시 확인해 주세요"를 보이고 넣은 코드를 칸에 남긴다(AC2.5.4).
8. LOCKED면 W6의 잠긴 화면으로 간다.

### W6 복구 코드 잠금 (US2.6)

1. 서버는 복구 코드 입력 요청에서만 잠금용 쿠키를 읽는다. 없거나 형식이 틀리면 새로 만들어 응답에 쿠키로 보낸다(BR5.1).
2. lockKey = 키 있는 해시(잠금용 쿠키 값). RecoveryLockout을 읽는다.
3. lockedUntil이 지금보다 뒤면 코드를 확인하지 않고 LOCKED(남은 초)다(BR5.1).
4. 맞지 않는 코드면 failedCount를 원자적으로 하나 올린다. 5가 되면 lockedUntil = 지금 + 10분, failedCount = 0으로 바꾸고 LOCKED(600초)를 돌려준다(BR5.2).
5. 맞는 코드면 failedCount 0, lockedUntil 비움(BR5.3).
6. 하객 앱은 LOCKED를 받으면 G3의 칸과 버튼을 막고 "코드를 여러 번 틀려 10분 동안 쉬어요"와 남은 시간을 1초마다 줄여 보인다. "새 이름으로 들어가기"와 예식 정보는 그대로 된다(BR5.5). 남은 시간이 0이 되면 칸과 버튼을 다시 연다(BR5.4).

### W7 정원이 가득 참 (US3.4)

1. 신원 확인을 통과한 하객 연결이 들어온다(C3 구독 규칙, U1).
2. 정원 접속 처리가 자리 확인과 차지를 한 번에 한다(BR6.1).
   - 이미 정원에 있는 하객이면 세지 않고 U1의 하객당 연결 하나 규칙대로 앞 연결을 닫고 받는다.
   - 새 하객이고 지금 하객 수가 maxGuests(50) 미만이면 받는다.
   - 새 하객이고 50이면 `sessionClosed(GARDEN_FULL)`을 보내고 닫는다. 아바타를 만들지 않고 다른 하객에게 아무것도 보내지 않는다.
3. 하객 앱은 `GARDEN_FULL`을 받으면 G7로 간다. 아치 장면 위에 "지금은 정원이 가득 찼어요", "잠시 뒤 다시 들어와 주세요", 남은 초(30부터 1초마다 줄어듦), "예식 정보 보기"를 보인다(BR6.3).
4. 처음 온 하객은 G7 동안에도 이름 정하기와 모습 고르기를 할 수 있다. 등록은 실시간 연결과 상관없는 U1 동작이라 인원 제한을 받지 않는다.
5. 남은 초가 0이 되면 다시 연결한다. 자리가 있으면 정원(G4)에 들어간다. 없으면 3으로 돌아간다(BR6.3).
6. 하객 연결이 닫히면(정원을 닫음, 25초 무응답, 다른 창에서 엶) 자리가 바로 빈다(BR6.2).

### W8 연결 끊김과 다시 연결 (US3.3)

1. 실시간 연결이 `sessionClosed` 없이 닫힌다.
2. 하객 앱은 바로 상태를 reconnecting으로 바꾸고 칩에 "다시 연결하는 중"과 원형 화살표 아이콘을 보인다(BR7.1). 꽃 심기 버튼은 U4 규칙대로 막힌다(화면 설계 [Q8]).
3. 끊긴 직후 한 번 다시 연결한다. 그 뒤 10초마다 시도한다. 브라우저가 네트워크를 되찾았다고 알리거나 화면이 다시 보이면 바로 시도한다(BR7.2).
4. 30초가 지나도 연결되지 않으면 상태를 disconnected로 바꾸고 칩을 "연결 끊김"으로, 정원을 흐리게, G6 시트를 띄운다(BR7.3). 시도는 계속한다. "지금 다시 연결하기"는 바로 시도한다.
5. 연결되면 G6과 칩을 걷고 "다시 연결됐어요"를 3초 보인다. C2 `getGardenState`, C10 `getPresenceSnapshot`(U4가 있으면 C8 `listVisibleFlowers`)으로 화면을 다시 맞춘다(BR7.4).
6. 서버가 끊긴 하객의 연결을 25초 무응답으로 닫으면 다른 하객 화면에서 그 아바타가 사라진다(U1의 무응답 정리 규칙, BR7.6). 다시 연결한 하객은 새로 나타나고, 같은 하객의 연결은 하나만 남아 아바타가 두 개로 보이지 않는다(U1의 하객당 연결 하나 규칙, AC3.3.4).
7. `sessionClosed`를 받으면 다시 연결하지 않고 이유별로 간다(BR7.5). GARDEN_FULL은 W7, CREDENTIAL_REVOKED·NOT_AUTHORIZED는 페이지를 다시 열어 G1, OPENED_ELSEWHERE는 U1 안내를 그대로 둔다.

## 상태 기계

### S1 하객 앱 첫 화면

```mermaid
stateDiagram-v2
    [*] --> Loading
    Loading --> G8: 503 또는 GardenState 없음 또는 화면 파일 실패
    Loading --> G2: 하객 프로필 있음
    Loading --> G1: 하객 프로필 없음
    G1 --> G3: 코드로 이어 하기
    G3 --> G1: 닫기
    G3 --> Reload: 코드 맞음
    Reload --> G2
    G1 --> Connecting: 등록 뒤 아치 지남
    G2 --> Connecting: 정원으로 들어가기
    Connecting --> G4: 연결 열림
    Connecting --> G7: GARDEN_FULL
    Connecting --> G8: 10초 안에 열리지 않음
    G7 --> Connecting: 30초 뒤
    G8 --> Loading: 다시 시도
```

<!-- Text fallback: 하객 앱은 불러오는 중에서 시작한다. 503을 받았거나 정원 상태가 없거나 화면 파일을 받지 못하면 G8, 하객 프로필이 있으면 G2, 없으면 G1이다. G1에서 코드로 이어 하기를 누르면 G3, 닫으면 G1로 돌아온다. 코드가 맞으면 페이지를 다시 열어 G2로 간다. G1에서 등록하고 아치를 지나거나 G2에서 들어가기를 누르면 연결을 연다. 연결이 열리면 G4, GARDEN_FULL이면 G7, 10초 안에 열리지 않으면 G8이다. G7은 30초 뒤 다시 연결하고 G8은 다시 시도로 불러오는 중으로 돌아간다. -->

### S2 연결 상태(ConnectionStatus)

```mermaid
stateDiagram-v2
    [*] --> connected
    connected --> reconnecting: 이유 없이 끊김
    reconnecting --> connected: 다시 연결됨
    reconnecting --> disconnected: 30초 지남
    disconnected --> connected: 다시 연결됨
    connected --> closedByServer: sessionClosed
    reconnecting --> closedByServer: sessionClosed
    disconnected --> closedByServer: sessionClosed
    closedByServer --> [*]
```

<!-- Text fallback: 연결됨에서 이유 없이 끊기면 다시 연결 중이 된다. 다시 연결되면 연결됨으로 돌아가고 30초가 지나면 연결 끊김(G6)이 된다. 연결 끊김에서도 다시 연결되면 연결됨이다. 어느 상태에서든 서버가 이유를 알리고 닫으면 자동 다시 연결을 멈추고 이유별 화면으로 간다. -->

| 상태 | 칩 문구 | 다시 연결 | 화면 |
|---|---|---|---|
| connected | (U1) | 하지 않음 | G4 |
| reconnecting | 다시 연결하는 중 | 바로 한 번, 그 뒤 10초마다, 네트워크·화면 복귀 때 바로 | G4, 다른 하객 멈춤 |
| disconnected | 연결 끊김 | reconnecting과 같음 | G4 흐리게 + G6 |
| closedByServer | 없음 | 하지 않음(GARDEN_FULL만 G7의 30초 재시도) | G7, G1, 또는 U1 다른 창 안내 |

### S3 기기 잠금(RecoveryLockout)

```mermaid
stateDiagram-v2
    [*] --> Open
    Open --> Counting: 맞지 않는 코드
    Counting --> Counting: 맞지 않는 코드 4번째까지
    Counting --> Locked: 5번째 맞지 않는 코드
    Counting --> Open: 맞는 코드
    Locked --> Open: 10분 지남
    Open --> Open: 맞는 코드
```

<!-- Text fallback: 잠기지 않은 기기에서 맞지 않는 코드를 넣으면 세기 시작한다. 4번째까지는 계속 세고 5번째에 10분 잠긴다. 세는 동안 맞는 코드가 들어오면 횟수를 지운다. 10분이 지나면 다시 잠기지 않은 상태로, 0부터 센다. -->

### S4 복구 코드(GuestCredential kind recovery)

| 상태 | 들어오는 때 | 나가는 때 |
|---|---|---|
| 살아 있음 | 발급(W4 3) | 같은 하객의 새 코드 발급(BR3.3), 하객 삭제(C7 identity.revoke-access), 보관 기한 지남 |
| 취소됨 | revokedAt을 적음 | 없음. 하객 삭제(C7 identity.delete) 때 행이 지워진다 |
| 만료됨 | expiresAt 지남 | 없음 |

취소됨과 만료됨 코드로 이어 하기를 하면 INVALID_CODE다(BR4.3).

## 관계 그림 (entities.md에서 옮김)

```mermaid
erDiagram
    Guest ||--o{ GuestCredential : "has"
    GuestCredential ||--o{ StoredRecoveryCode : "shown on device as"
    DeviceLockCookie ||--o| RecoveryLockout : "keyed by hash"
    GardenAdmission ||--o{ PresenceSession : "admits up to 50"
    Guest ||--o| PresenceSession : "connects as"
```

<!-- Text fallback: 하객 한 명은 접근 정보와 복구 코드를 여러 개 가진다(복구 코드는 살아 있는 것이 하나). 복구 코드는 받은 기기에 저장한 값으로 보인다. 잠금용 쿠키는 해시를 열쇠로 기기 잠금 기록 하나와 이어진다. 정원 인원 제한은 접속을 50개까지 받는다. 하객 한 명은 정원에 접속 하나로 있다. -->

## 규칙 요약 (rules.md에서 옮김)

| 묶음 | 규칙 | 핵심 |
|---|---|---|
| BR1 입장 화면과 안내 | BR1.1~BR1.6 | 접근 정보가 있으면 G2, 없으면 G1. G1에만 개인정보 안내. G8은 페이지가 열린 뒤 실패만 |
| BR2 예식 정보 | BR2.1~BR2.5 | 페이지에 실린 값, 모든 화면에서 한 번, 끊겨도 보임, 편집 없음 |
| BR3 복구 코드 발급과 보기 | BR3.1~BR3.7 | 8자, 키 있는 해시, 하객당 하나, 받은 브라우저에만 원문 |
| BR4 이어 하기 | BR4.1~BR4.5 | 정리 뒤 확인, 맞으면 새 접근 정보, 실패는 한 가지 응답, 두 기기 유지 |
| BR5 잠금 | BR5.1~BR5.6 | 잠금용 쿠키 기준 5번에 10분, 막히는 것은 코드 입력뿐 |
| BR6 인원 제한 | BR6.1~BR6.4 | 하객 50명, 자리 비워 두지 않음, G7에서 30초마다 |
| BR7 연결 상태 | BR7.1~BR7.6 | 바로 다시 연결 중, 10초마다, 30초 넘으면 G6, 이유 있는 닫힘은 다시 연결 안 함 |

## 화면 조각

U2 Unit의 종류는 `service`라 따로 `frontend-components.md`를 두지 않고 화면 조각을 여기에 적는다. 모든 문구는 한국어다(NFR5). 그림과 아이콘은 `assets/asset-catalog.json`에서 `status: approved`인 것만 쓴다(FR13.1). 승인된 아이콘이 없으면 글자만 보인다.

| 조각 | 끼우는 자리(C4) | 상태와 입력 | 규칙 |
|---|---|---|---|
| PrivacyNotice | U1 G1 EntrySheet 안의 안내 자리, G5와 G14의 펼침 | GardenState.weddingInfo의 retentionUntil, deletionContact | BR1.3, BR1.4 |
| ReturningEntry(G2) | U1 아치 앞 화면 | 하객 프로필(닉네임, 아바타) | BR1.1 |
| InvitationButton | topButton | 없음 | BR2.2 |
| WeddingInfoSheet(G5) | sheet | weddingDate, venueName, invitationUrl, 기기에 저장한 값 | BR2.1~BR2.5 |
| LoadFailedScreen(G8) | 하객 앱 첫 화면(게임 화면 없이) | 예식 정보, 다시 시도 | BR1.6 |
| RecoveryCodeEntry(G3) | U1 G1의 "코드로 이어 하기" | 코드 입력, INVALID_CODE, LOCKED 남은 초 | BR4.1~BR4.5, BR5.1~BR5.5 |
| MyInfoSheet(G14) | topButton과 sheet | StoredRecoveryCode, 지금 코드 번호, 새 코드 받기 확인 | BR3.4~BR3.7 |
| ReconnectStatus | statusChip(reconnecting, disconnected) | ConnectionStatus | BR7.1~BR7.3 |
| DisconnectedSheet(G6) | sheet | 다시 연결 시도, 지금 다시 연결하기 | BR7.3 |
| GardenFullScreen(G7) | 아치 장면 위 | 남은 초, 예식 정보 | BR6.3 |

- 내 정보의 "꽃 1송이 · 사진 2장"처럼 다른 Unit의 수는 U4·U5가 생긴 뒤 각 Unit의 읽기 계약으로 더한다. U2는 닉네임과 복구 코드 부분만 만든다.
- 복구 코드는 글자 사이를 띄워 크게 보이고 "복사"를 누르면 "복사했어요"를 3초 보인다(화면 설계 G14).
- 다시 연결 중과 연결 끊김은 색만이 아니라 글자와 아이콘으로 알린다(AC3.3.3).

## 시험할 것

team.md Testing Posture의 네 가지 자동 테스트 가운데 U2 몫이다. 계약 테스트는 구현 전에 쓴다.

| 종류 | 무엇 | 규칙 |
|---|---|---|
| 공유 접점 | `issueCredential(recovery)`가 BR3.1 형식을 돌려주고 옛 코드를 취소한다. `verifyCredential(recovery)`가 키 있는 해시로 찾는다 | BR3.1~BR3.3 |
| 공유 접점 | 51번째 새 하객 연결이 `sessionClosed(GARDEN_FULL)`을 받고 닫힌다. 같은 하객의 두 번째 연결은 세지 않는다. venue는 세지 않는다 | BR6.1 |
| 도메인 로직 | 코드 정리(소문자, 하이픈, 공백, 64자 넘음), 5번째 실패에 잠금, 맞으면 횟수 지움, 10분 뒤 다시 넣기, 동시 실패 두 개를 모두 셈 | BR4.1, BR5.2~BR5.4 |
| 도메인 로직 | 저장한 코드 보이기 판단(하객 다름, 코드 번호 다름, 요청 실패) | BR3.6 |
| 접근 권한 | 접근 정보 없이 복구 코드 받기와 지금 코드 번호 보기가 거절된다. 다른 하객의 코드 번호를 볼 방법이 없다. 다른 사이트에서 온 이어 하기 요청이 거절된다 | BR3.5, NFR2 |
| 실시간 | 마지막 한 자리에 두 하객이 동시에 들어오면 한 명만 들어간다. 끊긴 뒤 다시 연결한 하객이 같은 닉네임으로 보이고 아바타가 하나다 | BR6.1, BR7.4 |

손 점검(지원 브라우저 4종)은 G2 재입장, 카카오톡에서 받은 코드를 Safari에 넣기, 30초 끊었다 되살리기, 글자 크기 200% 예식 정보, 페이지를 연 뒤 네트워크를 끊고 정원에 들어가기(G8, [Q4] A)다.

## Assumptions & Open Questions

- [assumption] 복구 코드와 잠금용 쿠키의 해시에 쓸 서버 비밀 키는 호스팅 환경 변수에 새로 둔다. U1의 `CLIENT_IP_HASH_SECRET`과 같은 키를 쓸지 따로 둘지는 Code Generation에서 정한다. 새 비밀값이면 Fly 비밀값 설정에 하나가 더 생긴다(`docs/setup/u1-infra-setup.md`).
- [assumption] U1이 이미 발급한 복구 코드는 없다고 보았다. U1은 등록 때 브라우저 접근 정보만 발급한다. 그래서 키 없는 해시로 저장된 옛 복구 코드를 옮길 일이 없다.
- [assumption] 50명 상한을 넘는지 계산(AC3.4.1)은 U1 인프라 설계에서 한 비용 계산을 U2 인프라 설계에서 확인한다(BR6.4).
- Unresolved: [Q4] A에 따라 AC1.4.1 손 점검을 "페이지를 연 뒤 네트워크를 끊고 정원에 들어가기"로 바꾼다. 수용 기준 문구를 바꾸는 일이므로 두 사람이 확인한다(project.md Corrections).
- Unresolved: RecoveryLockout은 하객과 이어지지 않아 하객 한 명 삭제(C7 scope one)로 지울 수 없다. 기기 해시와 실패 횟수만 있어 개인정보는 아니라고 보았다. 보관 기한 뒤 전체 삭제(U7, scope all)에서 지우는지 U7 기능 설계에서 확인한다.
- Unresolved: [Q2] A의 한계(잠금용 쿠키를 지우며 자동으로 시도하는 공격, BR5.6)를 받아들였다. 서버 전체의 시도 횟수 제한은 두지 않는다.
