# U1 첫 조각 기능 명세

U1(u1-first-slice)이 어떤 순서로 동작하는지 적는다. 흐름과 상태 전환은 이 문서가 원본이다. 데이터 모양은 `entities.md`, 판단 규칙은 `rules.md`가 원본이고, 아래 ER 그림과 규칙 요약은 그 두 문서에서 옮겼다.

## 이 Unit이 만드는 스토리

`aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`의 스토리 가운데 아래 여덟 개다(`unit-of-work-story-map.md`).

| Story | 이 Unit이 맡는 것 |
|---|---|
| US1.1 링크로 정원 입구에 도착하기 | 고정 주소 하나로 아치 앞 화면(G1) 열기 |
| US2.1 닉네임 정하기 | 닉네임 정리, 길이 검사, 중복 판단 |
| US2.2 겹치는 닉네임 대신 제안 받기 | 제안 이름 |
| US2.3 아바타 고르기 | 승인된 프리셋과 부품만 받기, 에셋 승인 전 화면 잠금 |
| US3.1 손가락으로 아바타 움직이기 | 눌러서 걷기, 지도 |
| US3.2 다른 하객이 움직이는 모습 보기 | 실시간 연결, 전달, 떠난 하객 정리, 탭 두 개 |
| US3.5 이상한 움직임이 퍼지지 않게 하기 | 범위, 칸, 횟수, 속도 검사 |
| US8.2 요청 받은 하객 기록 지우기 | 하객 삭제 단계 중 접근 막기와 신원 지우기 |

맡지 않는 것: 같은 브라우저 다시 옴 화면, 복구 코드, 개인정보 안내, 예식 정보 시트, 연결 끊김 안내와 다시 연결, 정원 가득 참(U2), 관리자 기능과 삭제 실행 순서(U3).

## 흐름

### W1 처음 들어와 입장하기 (G1)

1. 하객이 청첩장 속 정원 링크(`/garden`)를 연다. 가입, 로그인, 설치 화면은 없다(BR1.1).
2. 정원 페이지 요청에는 접근 정보 쿠키가 있으면 함께 실린다(BR4.8). 서버가 하객 확인(BR4.5)을 해서 통과하면 하객 앱은 W2로 바로 간다. 쿠키가 없거나 확인에 실패하면 서버는 쿠키를 지우고 아치 앞 입장 화면을 보인다.
3. 카탈로그에 승인된 하객 아바타가 없으면 입장 시트 대신 "정원 준비 중이에요"만 보이고 여기서 멈춘다(BR3.3).
4. 하객이 프리셋 4개 중 하나를 고른다. 원하면 "모습 꾸미기"로 슬롯을 바꾼다. 바꾼 내용은 기기 안에만 있다.
5. 하객이 이름을 적는다. 화면은 앞뒤 공백을 뺀 글자 수가 2~8자일 때 주 버튼을 켠다. 이 검사는 안내용이고 서버가 다시 검사한다.
6. 하객이 "아치 지나 정원으로"를 누른다. 하객 앱은 이번 입장 시도의 등록 키를 만들고(이미 있으면 그대로 쓰고) 닉네임, 아바타 구성, 등록 키를 보낸다. 버튼은 "들어가는 중"으로 바뀐다(BR7.4).
7. 서버는 아래 순서로 처리한다.
   1. 요청 출처가 정원 서비스 주소가 아니면 거절한다(BR4.8).
   2. 같은 등록 키로 10분 안에 같은 닉네임 키의 하객이 있고 접근이 막히지 않았으면, 그 하객의 앞 접근 정보를 취소하고 새로 발급해 돌려준다(BR4.3, BR4.7). 8로 간다.
   3. 같은 인터넷 주소의 1분 등록 수를 확인한다(BR4.4).
   4. 닉네임을 정리하고 길이를 검사한다(BR2.1, BR2.2).
   5. 아바타 구성을 검사한다(BR3.1, BR3.2).
   6. Guest와 브라우저 접근 정보를 한 번에 저장한다. 닉네임 키가 겹치면 저장하지 않고 제안 이름을 만든다(BR2.3, BR2.4, BR4.1).
8. 성공하면 서버는 비밀값을 화면 코드가 읽을 수 없는 쿠키로 내려보내고(BR4.8), 응답 본문에는 하객 정보만 싣는다. 하객 앱은 등록 키를 지우고 아바타가 아치를 지나는 장면을 보인 뒤 W2로 간다.
9. 실패하면 입력한 이름과 모습을 남긴 채 이유를 보인다.

| 서버 응답 | 화면 |
|---|---|
| BLANK, TOO_SHORT, TOO_LONG | 이름 칸 아래 글자 수 안내 |
| NICKNAME_TAKEN + 제안 | "이미 쓰는 이름이에요. 이 이름은 어때요?"와 제안 버튼. 누르면 칸에 들어가고 주 버튼으로 포커스(BR2.5) |
| NICKNAME_TAKEN, 제안 없음 | "이미 쓰는 이름이에요. 다른 이름을 적어 주세요" |
| INVALID_AVATAR | "모습을 다시 골라 주세요"와 프리셋 줄로 포커스 |
| adjustedSlots가 있는 성공 | 입장하면서 "모습 일부를 기본으로 바꿨어요" |
| RATE_LIMITED | "잠시 뒤 다시 해 주세요" |
| FORBIDDEN_ORIGIN | "정원 링크로 다시 들어와 주세요" |
| AVATARS_UNAVAILABLE | "정원 준비 중이에요" |
| INTERNAL, 응답 없음 | "다시 시도" 버튼. 같은 등록 키로 다시 보낸다 |

### W2 정원에 연결하기 (G4)

1. 하객 앱이 garden 채널에 연결한다. 브라우저가 접근 정보 쿠키를 연결 요청에 자동으로 싣는다. 비밀값을 주소나 메시지에 싣지 않는다(BR4.8).
2. 서버는 연결 요청의 출처가 정원 서비스 주소인지 먼저 확인하고, 등록된 확인 함수를 차례로 부른다. U1의 guest 확인 함수는 C1 `getGuestFromRequest`다(BR5.1, BR4.5, BR4.8).
3. 확인에 실패하면 서버는 `sessionClosed(NOT_AUTHORIZED)`를 보내고 닫는다. 하객 앱은 정원 페이지(`/garden`)를 다시 연다. 서버가 그때 쿠키를 지우고 W1의 아치 앞 화면을 보인다.
4. 확인을 통과하면 세션이 active가 된다.
   - 그 하객의 다른 active 세션이 있으면 W4를 따른다.
   - 없으면 위치를 아치 앞 입장 위치로 두고 다른 연결에 `presenceJoined`를 보낸다(BR5.2).
5. 들어온 연결은 접속 현황(C10)과 정원 상태(C2)를 받아 다른 하객을 지금 위치에 그린다. 처음 들어온 하객이면 "눌러서 움직여요"를 보인다(BR7.3).
6. 상태 칩은 연결됨이면 보이지 않는다. 끊김과 다시 연결 중은 U2가 C4 statusChip 자리에 끼운다.

### W3 움직이기

1. 하객이 정원의 빈 곳을 누른다. 하객 앱은 지나갈 수 있는 칸으로 길을 찾고, 닿을 수 없으면 가장 가까운 닿을 수 있는 칸을 목표로 한다(BR7.1).
2. 아바타가 걷는 동안 하객 앱은 지금 위치를 `presenceMove`로 보낸다. 1초에 10번을 넘기지 않고, 멈추면 보내지 않는다.
3. 서버는 받은 움직임을 차례로 검사한다. 하나라도 걸리면 조용히 버린다.
   1. 보낸 연결이 guest 역할이고 좌표가 세계 범위 안의 정수인가(BR5.4)
   2. 그 칸이 지나갈 수 있는 칸인가(BR5.5)
   3. 최근 1초 안에 10번을 넘지 않았는가(BR5.6)
   4. 걸음 속도로 갈 수 있는 거리인가(BR5.7)
4. 통과하면 위치와 시각을 바꾸고 순번을 붙여 다른 모든 연결에 `presenceMoved`를 보낸다(BR5.8).
5. 받는 기기는 같은 하객의 움직임 가운데 순번이 더 작은 것을 버리고 아바타를 새 위치로 걸어가게 그린다.

### W4 같은 하객이 탭을 하나 더 열기

1. 하객이 같은 브라우저에서 정원을 하나 더 연다. 새 탭이 W2의 1~3을 통과한다.
2. 서버는 앞 세션에 `sessionClosed(OPENED_ELSEWHERE)`를 보내고 닫는다(BR5.3).
3. 새 세션 위치는 아치 앞 입장 위치다. 다른 연결에는 `presenceMoved`로 알린다. 아바타는 하나뿐이다.
4. 앞 탭은 다시 연결하지 않고 "다른 창에서 정원을 열었어요"와 "여기서 다시 열기" 버튼을 보인다.
5. 앞 탭에서 "여기서 다시 열기"를 누르면 그 탭이 W2를 다시 하고 1~4가 반대로 일어난다.

### W5 정원을 떠나기

1. 탭을 닫거나 다른 페이지로 가면 연결이 닫힌다. 서버는 바로 `presenceLeft`를 보낸다(BR5.9).
2. 신호가 조용히 끊긴 경우(전원 꺼짐, 터널): 하객 앱은 10초마다 살아 있음 신호를 보낸다. 서버가 25초 동안 아무것도 받지 못하면 연결을 닫고 `presenceLeft`를 보낸다.
3. 위치는 버린다. 다시 들어오면 아치 앞에서 시작한다(BR5.11).

### W6 하객 삭제 단계 (U3이 실행)

U1은 C7 하객 삭제 단계 두 개를 등록한다. 실행 순서와 삭제 기록은 U3이 맡는다.

| order | 단계 | 한 명(deleteOne) | 모두(deleteAll) |
|---|---|---|---|
| 10 | identity.revoke-access | 그 하객에 접근 막힘 표시를 넣고, 접근 정보를 모두 취소하고, 모든 연결을 `CREDENTIAL_REVOKED`로 닫고, 다른 연결에 `presenceLeft`(BR6.1) | 모든 하객에 막힘 표시, 모든 접근 정보 취소, guest 연결 모두 닫기(BR6.2) |
| 90 | identity.delete | 그 하객의 접근 정보와 Guest를 지워 닉네임을 비운다(BR6.3) | Guest, GuestCredential, RecoveryLockout, RegistrationThrottle 전부(BR6.4) |

1. U3이 한 하객의 삭제를 시작하면 10을 먼저 부른다. 10이 성공해야 다음 단계로 간다. 이때부터 90이 끝날 때까지 그 하객은 입장 재시도, 복구 코드, 하객 확인 어느 길로도 다시 들어오지 못한다(BR4.7).
2. U4·U5 단계(40, 50)가 등록돼 있으면 그다음에 불린다. 없으면 건너뛴다.
3. 마지막에 90이 불린다. 이때부터 다른 하객이 그 닉네임을 쓸 수 있다(AC8.2.2).
4. 두 단계 모두 다시 불러도 결과가 같다. 이미 처리된 것은 removed 0으로 성공한다.
5. 삭제된 하객의 기기가 남은 비밀값으로 다시 연결하면 W2의 3에 따라 아치 앞 화면으로 간다.

## 상태 전환

### 하객(Guest)과 접근 정보(GuestCredential)

```mermaid
stateDiagram-v2
    [*] --> Registered: 등록 저장(W1)
    Registered --> AccessRevoked: identity.revoke-access / accessBlockedAt
    AccessRevoked --> [*]: identity.delete
    state Credential {
        [*] --> Active: 발급
        Active --> Revoked: 취소(삭제 단계, 등록 재시도)
        Active --> Expired: expiresAt 지남
        Revoked --> [*]: identity.delete
        Expired --> [*]: identity.delete
    }
```

<!-- Text fallback: 하객은 등록 저장으로 Registered가 되고, 접근 막기 단계에서 AccessRevoked가 되고, 신원 지우기 단계에서 사라진다. 접근 정보는 발급되면 Active이고, 삭제 단계나 등록 재시도로 Revoked가 되거나, 보관 기한이 지나 Expired가 된다. Revoked와 Expired는 신원 지우기 단계에서 사라진다. -->

| 상태 | 뜻 | 하객 확인(BR4.5) |
|---|---|---|
| Registered + Active | 보통 하객 | 통과 |
| Registered + Expired | 보관 기한이 지남 | CREDENTIAL_EXPIRED |
| AccessRevoked | 삭제 진행 중(accessBlockedAt 있음). 새 접근 정보도 발급하지 않는다 | CREDENTIAL_REVOKED |
| 기록 없음 | 지워졌거나 처음 | NO_CREDENTIAL |

### 실시간 세션(PresenceSession)

```mermaid
stateDiagram-v2
    [*] --> Authorizing: 연결
    Authorizing --> Closed: 확인 실패 / NOT_AUTHORIZED
    Authorizing --> Active: 확인 통과
    Active --> Closed: 탭 닫기
    Active --> Closed: 25초 무신호
    Active --> Closed: 같은 하객 새 연결 / OPENED_ELSEWHERE
    Active --> Closed: 접근 막기 / CREDENTIAL_REVOKED
    Closed --> [*]
```

<!-- Text fallback: 연결하면 Authorizing이다. 확인에 실패하면 NOT_AUTHORIZED로 Closed가 되고 통과하면 Active가 된다. Active는 탭 닫기, 25초 무신호, 같은 하객의 새 연결(OPENED_ELSEWHERE), 접근 막기(CREDENTIAL_REVOKED) 중 하나로 Closed가 된다. -->

| 닫히는 이유 | 다른 하객에게 | 닫힌 기기 화면 |
|---|---|---|
| 확인 실패(NOT_AUTHORIZED) | 아무것도 안 감 | 정원 페이지를 다시 열어 쿠키가 지워지고 아치 앞 |
| 탭 닫기, 25초 무신호 | presenceLeft | 해당 없음(U2가 다시 연결을 더한다) |
| 같은 하객 새 연결(OPENED_ELSEWHERE) | 새 연결의 presenceMoved | "다른 창에서 정원을 열었어요" |
| 접근 막기(CREDENTIAL_REVOKED) | presenceLeft | 정원 페이지를 다시 열어 쿠키가 지워지고 아치 앞 |

### 입장 시트(EntrySheet)

```mermaid
stateDiagram-v2
    [*] --> Locked: 아바타 에셋 미승인
    [*] --> Default: 아바타 에셋 승인됨
    Default --> Ready: 프리셋 선택 + 이름 2~8자
    Ready --> Default: 이름 지움
    Ready --> Submitting: 주 버튼
    Submitting --> Passing: 서버 성공
    Submitting --> Error: 검증 실패, 저장 실패, 횟수 제한
    Submitting --> Conflict: NICKNAME_TAKEN
    Error --> Ready: 입력 고침
    Conflict --> Ready: 제안 버튼 또는 이름 고침
    Passing --> [*]: 정원(W2)
```

<!-- Text fallback: 아바타 에셋이 승인되지 않았으면 Locked에서 멈춘다. 승인됐으면 Default에서 시작해, 프리셋을 고르고 이름이 2~8자면 Ready가 된다. 주 버튼을 누르면 Submitting이 된다. 서버가 성공하면 Passing을 거쳐 정원으로 간다. 검증 실패, 저장 실패, 횟수 제한이면 Error, 닉네임이 겹치면 Conflict가 되고, 입력을 고치거나 제안을 누르면 Ready로 돌아온다. -->

## 하객 앱 뼈대 (C4 자리)

U1이 하객 앱의 화면 틀과 아래 자리를 만든다. 자리는 비어 있어도 화면이 깨지지 않는다.

| 자리 | U1이 두는 것 | 끼우는 Unit |
|---|---|---|
| actionDockButton | 화면 아래 행동 모음 틀. 버튼이 없으면 숨긴다 | U4 꽃, U5 사진 |
| sheet | 아래 시트 틀(dialog, Escape로 닫기, 포커스 가두기) | U2, U4, U5 |
| topButton | 오른쪽 위 버튼 자리 | U2 청첩장 보기, 내 정보 |
| modeScreen | 모드별 화면 자리. 등록이 없으면 평소 정원(BR8.1) | U6, U7 |
| statusChip | 왼쪽 위 칩 자리. U1은 연결됨(숨김)만 | U2 |

## 데이터 관계 (entities.md에서 옮김)

```mermaid
erDiagram
    Guest ||--|{ GuestCredential : has
    Guest ||--o| PresenceSession : "is shown by"
    Guest ||--|| AvatarConfig : wears
    PresenceSession ||--o| Position : at
    GardenMap ||--|| Position : "entry position"
```

<!-- Text fallback: 하객 한 명은 접근 정보를 하나 이상 가진다. 하객 한 명은 active 실시간 세션을 0개 또는 1개 가진다. 하객은 아바타 구성 하나를 가진다. 세션은 위치를 0개 또는 1개 가진다. 정원 지도는 입장 위치 하나를 가진다. RecoveryLockout과 RegistrationThrottle은 하객을 가리키지 않아 그림에 없다. -->

## 규칙 요약 (rules.md에서 옮김)

| 묶음 | 규칙 | 핵심 |
|---|---|---|
| 입장 | BR1.1, BR1.2 | 고정 주소 하나, 가입 없음, 한국어 |
| 닉네임 | BR2.1~BR2.6 | 정리 → 2~8자 → NFC·대소문자 무시 하나뿐 → 제안 이름, 글자로만 그리기 |
| 아바타 | BR3.1~BR3.3 | 승인된 프리셋만, 승인 안 된 부품은 프리셋 값, 에셋 승인 전 입장 잠금 |
| 등록과 접근 정보 | BR4.1~BR4.8 | 함께 저장, 해시만, 보관 기한까지 유효, 재시도는 같은 하객, 주소당 1분 30명, 확인 먼저, 막힌 하객은 새 발급 없음, 읽을 수 없는 쿠키와 출처 확인 |
| 실시간 | BR5.1~BR5.11 | 확인한 연결만, 아치 앞 시작, 하객당 하나, 범위·칸·1초 10번·속도 검사, 순번, 30초 안에 정리, 위치 저장 안 함 |
| 삭제 단계 | BR6.1~BR6.4 | 접근 막기(10)와 신원 지우기(90), 한 명과 모두, 다시 실행해도 같음 |
| 하객 화면 | BR7.1~BR7.5 | 눌러서 걷기, 이어진 지도, 첫 안내, 서버 확인 뒤 성공 표시, 4종 손 점검 |
| 정원 상태 | BR8.1 | 읽기만, 평소 화면만 |

## U1 안의 브라우저-서버 동작

계약서는 Unit 사이 경계만 적었다. U1 안에서 브라우저와 서버가 주고받는 동작은 아래 셋이다. 주소와 전송 방식은 Code Generation에서 정한다.

| 동작 | 보내는 것 | 받는 것 | 오류 |
|---|---|---|---|
| 하객 등록 | nickname, avatar(AvatarConfig), registrationKey | GuestProfile, adjustedSlots. secret은 본문이 아니라 쿠키로 | BLANK, TOO_SHORT, TOO_LONG, NICKNAME_TAKEN(+suggestion), INVALID_AVATAR, AVATARS_UNAVAILABLE, RATE_LIMITED, FORBIDDEN_ORIGIN, INTERNAL |
| garden 채널 연결 | 쿠키(브라우저가 자동으로 실음) | C3 메시지, C10 접속 현황, C2 정원 상태 | sessionClosed(NOT_AUTHORIZED, OPENED_ELSEWHERE, CREDENTIAL_REVOKED) |
| 살아 있음 신호 | 없음 | 없음 | 없음 |

오류 코드는 계약의 공통 모양(`Result`, `AppError`)을 따르고, 화면 문구는 하객 앱이 코드에 맞춰 한국어로 고른다.

## 자동 테스트로 확인할 것

team.md Testing Posture의 네 가지 가운데 U1 몫이다. 공유 접점 테스트는 구현 전에 쓴다.

- 공유 접점: C1 `getGuestFromRequest`의 네 결과, C3 메시지 모양(OPENED_ELSEWHERE 포함), C7 단계 두 개의 한 명·모두·다시 실행, C10 하객 단위 세기
- 도메인 로직: BR2.1~BR2.5 경계(1자, 2자, 8자, 9자, 공백만, 이모지, 폭 없는 공백, "Minji"와 "minji", 8자 겹침 제안), BR3.1~BR3.2, BR4.3, BR4.4, BR5.4~BR5.7, BR7.2 지도 연결
- 두 클라이언트 실시간: 한쪽 움직임이 다른 쪽에 닿음, 탭 두 개면 아바타 하나, 나중에 들어온 하객이 지금 위치를 받음, 연결 닫기 뒤 presenceLeft
- 접근 권한: 비밀값 없음·취소·만료·지운 하객 거절, 확인 전 메시지 본문 없음, 동시 같은 닉네임 등록은 하나만 성공, 다른 출처의 실시간 연결과 등록 거절, 주소에 실은 비밀값은 무시, 접근 막힌 하객의 등록 재시도와 접근 정보 발급 거절, 등록 응답 본문에 비밀값 없음

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: US1.1, US2.1~US2.3, US3.1, US3.2, US3.5, US8.2와 수용 기준
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`, `unit-of-work-story-map.md`: U1 범위와 Unit 안 차례
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C1~C4, C7, C10, E1
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: GuestIdentity, GardenPresence, GuestApp
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/interaction-spec.md`: 처음 들어오기 흐름, ArchEntryScene, EntrySheet, GardenViewport
- `aidlc/spaces/default/memory/team.md`: Walking Skeleton, Testing Posture
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/functional-design-questions.md`: [Q1]~[Q5]

## Assumptions & Open Questions

- [assumption] U1만 있을 때 같은 브라우저로 다시 열면 다시 옴 화면 없이 바로 정원에 들어간다(W1의 2). 같은 하객이 두 번 등록되는 일을 막으려는 것이다. U2가 G2 다시 옴 화면으로 바꾼다.
- [assumption] 화면 설계(interaction-spec)의 처음 들어오기 흐름은 입장 뒤 복구 코드(G14)를 한 번 보인다. 복구 코드는 U2 몫이라 U1에서는 입장 뒤 바로 정원으로 간다.
- [assumption] 이 Unit의 종류는 `service`라서 화면 컴포넌트 문서를 따로 두지 않았다. 화면 동작은 이 문서의 흐름과 상태, 그리고 interaction-spec을 따른다.
- Unresolved: 하객 아바타 에셋(CHR-001~005)이 아직 카탈로그에 없다. 승인 전에는 입장 화면이 잠겨 첫 조각을 손 점검할 수 없다(BR3.3). Code Generation 전에 에셋 일정을 확인해야 한다.
- Unresolved: 정원 지도의 지나갈 수 있는 칸과 입장 위치(entities.md GardenMap).
- Unresolved: `sessionClosed`에 `OPENED_ELSEWHERE`를 더한 계약 변경은 contract-summary.md C3에 반영했다(2026-12-11). 공유 계약이라 PR에서 다른 한 사람이 확인해야 병합할 수 있다.
- Unresolved: team.md Walking Skeleton은 닉네임·아바타를 첫 조각에서 빼라고 적었고 unit-of-work.md는 넣었다. 이 설계는 승인된 unit-of-work.md를 따랐다. 두 사람이 팀 문서를 맞춘다.
