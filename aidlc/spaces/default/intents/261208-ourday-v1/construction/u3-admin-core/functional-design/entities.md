# U3 관리자 기본 데이터 모델

U3이 만들거나 값을 정하는 데이터다. 어떤 저장소나 언어로 만들지는 정하지 않는다. 아래 YAML이 원본이고, 그 아래 요약은 YAML을 옮긴 것이다.

- 컴포넌트와 데이터 주인: `inception/domain-design/components.md`(AdminAccess, GardenOperations, DataRetention, AdminConsole)
- 공유 모양: `inception/contract-design/contract-summary.md`(C2 정원 상태, C5 관리 화면 탭 자리, C6 관리자 확인, C7 하객 삭제 단계)
- 이번 단계 답: `functional-design-questions.md` [Q1]~[Q6]

```yaml
entities:
  - name: AdminAccount
    owner: AdminAccess
    description: 관리자 한 명. 신부와 진용 두 계정만 있다(FR11.1)
    stored: true
    attributes:
      - { name: adminId, type: opaque-id, required: true, unique: true, note: '서버가 만든다. 모드 바꾼 사람과 삭제한 사람 기록에 쓴다' }
      - { name: loginId, type: text, required: true, min: 3, max: 32, note: '로그인 화면에 넣는 아이디. 화면에 보이는 그대로 둔다' }
      - { name: loginIdKey, type: text, required: true, unique: true, note: 'loginId의 앞뒤 공백을 지우고 NFC 정규화한 뒤 소문자로 접은 값. 로그인 비교에만 쓴다(BR1.1)' }
      - { name: displayName, type: text, required: true, max: 20, note: '관리 화면 위쪽에 보이는 이름' }
      - { name: passwordHash, type: hash, required: true, note: '느린 해시(솔트 포함, 비용 설정 가능). 원문은 저장하지 않는다([Q1] A)' }
      - { name: passwordChangedAt, type: instant-utc, required: true }
      - { name: createdAt, type: instant-utc, required: true }
    constraints:
      - 계정은 서버에서 돌리는 계정 만들기 명령으로만 만든다. 웹으로 만드는 길은 없다(BR1.7, BR1.8)
      - 계정은 최대 두 개다(BR1.7)

  - name: AdminSession
    owner: AdminAccess
    description: 로그인한 브라우저 하나. 60일 동안 쓸 수 있다([Q2])
    stored: true
    attributes:
      - { name: sessionId, type: opaque-id, required: true, unique: true }
      - { name: adminId, type: reference, references: AdminAccount.adminId, required: true }
      - { name: secretHash, type: hash, required: true, unique: true, note: '쿠키에 든 비밀값의 한 방향 해시. 원문은 저장하지 않는다' }
      - { name: createdAt, type: instant-utc, required: true }
      - { name: expiresAt, type: instant-utc, required: true, note: 'createdAt + 60일. 쓸 때마다 늘리지 않는다(BR1.3)' }
      - { name: revokedAt, type: instant-utc, required: false, note: '로그아웃이나 비밀번호 바꾸기 때 넣는다' }
    constraints:
      - 비밀값은 추측할 수 없는 128비트 이상의 난수다. 화면 코드가 읽을 수 없는 쿠키로만 브라우저에 전해진다(BR1.3)
      - expiresAt이 지난 세션은 하루에 한 번 지운다(BR1.6)

  - name: AdminLoginThrottle
    owner: AdminAccess
    description: 같은 아이디로 비밀번호를 연달아 틀린 횟수와 잠금([Q2])
    stored: true
    attributes:
      - { name: loginIdKey, type: text, required: true, unique: true, note: '입력된 아이디의 loginIdKey. 없는 아이디도 같은 방식으로 센다(BR1.2)' }
      - { name: failedCount, type: integer, required: true, min: 0, default: 0 }
      - { name: lastFailedAt, type: instant-utc, required: false }
      - { name: lockedUntil, type: instant-utc, required: false, note: '5번째 실패 시각 + 15분' }
    constraints:
      - 로그인에 성공하면 그 아이디의 기록을 지운다
      - 마지막 실패에서 15분이 지났고 잠겨 있지 않은 기록은 하루에 한 번 지운다
      - 기록은 1,000줄까지만 둔다. 넘으면 lastFailedAt이 가장 오래된 기록부터 지운다. 64자가 넘는 입력 아이디는 기록을 만들지 않는다(BR1.1, BR1.2)

  - name: GardenSettings
    owner: GardenOperations
    description: 정원의 모드와 사진 받기 스위치. 정원은 하나라서 이 기록도 하나다
    stored: true
    attributes:
      - { name: mode, type: enum, allowed: [normal, festival, memory], required: true, default: normal }
      - { name: photoUploadsOpen, type: boolean, required: true, default: false, note: 'R1 배포 때 꺼 둔다(bolt-plan [F1])' }
      - { name: modeChangedAt, type: instant-utc, required: true, note: '기록을 처음 만들 때는 만든 시각을 넣는다. 그래서 C3 gardenStateChanged에 늘 값이 있다(BR2.7)' }
      - { name: modeChangedBy, type: reference, references: AdminAccount.adminId, required: false, note: '처음 만든 기록은 비어 있다' }
      - { name: undoableUntil, type: instant-utc, required: false, note: 'Festival 시작·끝 뒤 1분. 그 밖에는 비어 있다(BR2.3)' }
      - { name: undoSnapshot, type: object, required: false, note: '되돌리면 돌아갈 { mode, festivalEndedAt }. undoableUntil과 함께 넣고 함께 비운다. U3 안에서만 쓰고 계약 C2에는 싣지 않는다' }
      - { name: festivalEndedAt, type: instant-utc, required: false, note: '마지막으로 Festival을 끝낸 시각. Memory Garden 전환 조건에 쓴다(BR2.2)' }
      - { name: version, type: integer, required: true, min: 0, note: '바꿀 때마다 1씩 는다. 두 관리자가 동시에 바꿀 때 하나씩 차례로 처리하는 데 쓴다(BR2.6)' }
    constraints:
      - 기록은 하나뿐이다. 서버가 시작할 때 없으면 기본값으로 만든다(BR2.7)
      - mode가 memory가 되면 다시 바뀌지 않는다(BR2.2)

  - name: WeddingInfo
    owner: GardenOperations
    description: 예식 정보. R1에서는 서버 설정(환경 변수)으로만 두고 저장소에 넣지 않는다([Q4] A, FR2.2)
    stored: config
    attributes:
      - { name: weddingDate, type: date, required: true, note: '2027-02-27로 코드에 고정한다' }
      - { name: venueName, type: text, required: false, max: 60, note: 'WEDDING_VENUE_NAME. 비어 있으면 화면이 빈칸 대신 안내 문구를 보인다(U1·U2 화면 몫)' }
      - { name: invitationUrl, type: url, required: false, note: 'INVITATION_URL. https 주소만 받는다(BR3.3)' }
      - { name: retentionUntil, type: date, required: true, note: '2028-02-27로 코드에 고정한다(FR10.3)' }
      - { name: deletionContact, type: text, required: false, max: 100, note: 'DELETION_CONTACT. 문구는 Unresolved' }
    constraints:
      - 서버가 시작할 때 한 번 읽고 확인한다. 값이 틀리면 서버를 띄우지 않고 변수 이름을 말한다(BR3.3)
      - 바꾸려면 호스팅 비밀값을 바꾸고 서버를 다시 띄운다. 관리 화면과 관리 API는 없다([Q4] A)

  - name: DeletionRecord
    owner: DataRetention
    description: 하객 기록 지우기 한 번. 언제 요청받아 언제 끝냈는지와 끝난 단계를 남긴다(NFR7, AC8.2.4)
    stored: true
    attributes:
      - { name: deletionId, type: opaque-id, required: true, unique: true }
      - { name: scope, type: enum, allowed: [one, all], required: true }
      - { name: subjectGuestId, type: opaque-id, required: false, note: 'scope one일 때만 있다. 하객을 지운 뒤에도 남는 값이고 닉네임은 담지 않는다(components.md DataRetention)' }
      - { name: requestedOn, type: date, required: false, note: '한국 시간 기준 날짜. 부적절한 이름 때문에 지울 때는 비어 있다([Q6] A)' }
      - { name: startedAt, type: instant-utc, required: true }
      - { name: completedAt, type: instant-utc, required: false, note: '등록된 단계를 모두 끝낸 시각. 건너뛴 단계가 있어도 넣고, 건너뛴 단계는 stepsSkipped로 따로 보인다' }
      - { name: stepsDone, type: list-of-text, required: true, default: [], note: '끝난 단계 id. 끝난 차례대로 쌓인다' }
      - { name: stepsSkipped, type: list-of-text, required: true, default: [], note: 'DELETION_STEP_ORDER에 있지만 등록되지 않아 돌리지 않은 단계 id(BR4.2). 비어 있지 않으면 지운 기록 목록에 "건너뛴 단계 있음"을 보인다' }
      - { name: failedStep, type: text, required: false, note: '마지막으로 실패한 단계 id. 다시 돌려 성공하면 비운다' }
      - { name: performedBy, type: reference, references: AdminAccount.adminId, required: false, note: '관리자가 실행한 경우. U7이 자동으로 돌리면 비어 있을 수 있다(Unresolved)' }
      - { name: overSevenDays, type: boolean, required: true, default: false, note: '시작할 때 requestedOn에서 7일이 지났으면 true(BR4.5)' }
    constraints:
      - 같은 하객(scope one)이나 전체(scope all)에 대해 끝나지 않은 기록은 하나뿐이다. 다시 돌리면 그 기록을 이어 간다(BR4.3)
      - 닉네임, 아바타, 메시지 본문, 사진처럼 하객을 알아볼 수 있는 내용은 담지 않는다(BR4.6)
      - 보관 기한 전체 삭제 뒤에도 남는다. 지운 날을 확인하는 데 쓴다(Unresolved: 기록 자체의 보관 기간)

registries:
  - name: AdminTabRegistry
    owner: AdminConsole
    description: 관리 화면 탭 자리(C5 adminTab). 서버를 띄울 때 각 Unit이 등록한다. 저장하지 않는다
    item: { id: text, order: integer, label: text, component: 화면 조각 }
    constraints:
      - 같은 id를 두 번 등록하면 DUPLICATE_ID로 거절한다
      - U3의 하객 탭(id guests, order 30)이 미리 들어 있다

  - name: GuestRecordCountRegistry
    owner: AdminConsole
    description: 하객별 기록 수 칸(C5 guestRecordCount). U4·U5가 등록한다. 저장하지 않는다
    item: { id: text, order: integer, label: text, countByGuest: 함수 }
    constraints:
      - 같은 id를 두 번 등록하면 DUPLICATE_ID로 거절한다

  - name: DeletionStepRegistry
    owner: DataRetention
    description: 하객 삭제 단계(C7). U1·U4·U5가 등록한다. 저장하지 않는다
    item: { id: text, order: integer, deleteOne: 함수, deleteAll: 함수 }
    constraints:
      - 같은 id를 두 번 등록하면 DUPLICATE_STEP으로 거절한다(C7)
      - order가 DELETION_STEP_ORDER에 적힌 값과 다르면 등록을 거절한다(BR4.2)
```

## 요약

| 데이터 | 주인 | 저장 | 핵심 |
|---|---|---|---|
| AdminAccount | AdminAccess | 저장 | 두 계정만. 비밀번호는 느린 해시로만. 계정 만들기 명령으로만 만든다 |
| AdminSession | AdminAccess | 저장 | 비밀값 해시, 로그인 뒤 60일, 늘리지 않음 |
| AdminLoginThrottle | AdminAccess | 저장 | 아이디별 5번 실패면 15분 잠금 |
| GardenSettings | GardenOperations | 저장(하나) | 모드, 사진 받기 스위치, 되돌리기 1분, 마지막 Festival 끝난 시각 |
| WeddingInfo | GardenOperations | 설정 | 환경 변수로만. 날짜 두 개는 코드에 고정 |
| DeletionRecord | DataRetention | 저장 | 요청 받은 날(비울 수 있음), 시작·끝 시각, 끝난 단계, 7일 넘김 |
| AdminTabRegistry, GuestRecordCountRegistry, DeletionStepRegistry | AdminConsole, DataRetention | 저장 안 함 | 서버를 띄울 때 다른 Unit이 등록하는 자리 |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: AdminAccess, GardenOperations, DataRetention, AdminConsole의 데이터
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C2, C5, C6, C7
- `shared/contracts/garden-state.ts`, `shared/contracts/guest-deletion.ts`: 이미 정해진 모양
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/infrastructure-specification.md`: 비밀값과 환경 변수, 관리 화면 경로는 U3이 정함
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/functional-design-questions.md`: [Q1]~[Q6]

## Assumptions & Open Questions

- [assumption] [Q2] 답 "60일, 5번틀리면 잠금"의 잠금 시간은 질문 A에 적힌 15분으로 읽었다.
- [assumption] 아이디 길이 3~32자, 표시 이름 20자는 이번에 처음 정한 값이다. 계정이 두 개뿐이라 넉넉하게 잡았다.
- [assumption] 계정을 두 개로 막는 것은 FR11.1의 "관리자 계정 두 개"를 따른 것이다. 늘려야 하면 설정값 하나를 바꾼다.
- Unresolved: DeletionRecord 자체를 언제까지 둘지 정하지 않았다. 하객을 알아볼 내용이 없어 보관 기한 뒤에도 남겨 둔다고 보았다.
- Unresolved: deletionContact 문구(requirements.md Unresolved).
