# OUR DAY v1 컴포넌트 카탈로그

OUR DAY v1을 이루는 컴포넌트 10개와 각 데이터의 주인을 정한다. 컴포넌트는 직접 만드는 코드 덩어리이고 데이터베이스·실시간 서비스·파일 저장소·인증 서비스는 컴포넌트가 쓰는 외부 도구로 본다. 어떤 기술로 만들지, 컴포넌트를 몇 개의 배포 단위로 묶을지는 여기서 정하지 않는다(Units Generation과 인프라 설계에서 정한다).

아래 문서를 근거로 삼았다.

- 요구사항: `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`(FR1~FR13, NFR1~NFR7)
- 스토리: `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`(US1.1~US8.2)
- 화면 설계: `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`
- 팀 방식: `aidlc/spaces/default/intents/261208-ourday-v1/inception/practices-discovery/team-practices.md`(Unit당 담당자 한 명, 공유 접점을 먼저 고정)
- 이번 단계 답: `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/domain-design-questions.md` [Q1]~[Q8]

결정마다의 이유와 버린 대안은 `decisions.md`(ADR-001~ADR-008)에 적었다.

## 카탈로그

아래 YAML이 원본이고 그 아래 표와 그림은 이 YAML에서 옮긴 것이다. 속성의 자료형, 허용 값, 관계 수는 기능 설계(Functional Design)에서 정한다.

```yaml
components:
  - name: GuestIdentity
    summary: 하객 신원. 닉네임, 아바타, 같은 브라우저 기억, 복구 코드를 맡는다
    behaviour: >
      닉네임은 앞뒤 공백을 지운 뒤 화면 글자 기준 2~8자만 받는다(FR3.1).
      같은지 판단은 NFC 정규화와 대소문자 무시 뒤 비교하고, 동시에 같은 닉네임이 들어오면 하나만 성공한다(FR3.2).
      겹치면 8자 이내의 제안 이름을 돌려준다(FR3.3).
      아바타 구성은 에셋 카탈로그에서 status approved인 부위와 색만 받는다(FR3.4, FR13.1).
      처음 등록할 때 브라우저용 접근 정보와 추측하기 어려운 복구 코드를 함께 발급한다.
      둘 다 비밀값의 해시만 저장하고 만료와 취소 규칙을 둔다(FR3.5, FR3.6, Q1).
      복구 코드를 연달아 틀리면 일정 시간 막는다. 횟수와 시간은 화면 설계 G3의 5번, 10분을 제안값으로 둔다(FR3.7).
      다른 컴포넌트가 하객 요청을 받으면 이 컴포넌트에 접근 정보를 넘겨 하객 ID를 확인받는다.
      닉네임과 아바타는 믿을 수 없는 입력으로 다루고 서버에서 검증한다(Q1).
      하객 삭제 요청을 받으면 그 하객의 신원, 접근 정보, 복구 코드를 지우고 닉네임을 다시 쓸 수 있게 한다(FR11.3).
    responsibilities:
      - 닉네임 검증, 중복 판단, 제안 이름 만들기
      - 승인된 아바타 구성만 받기
      - 브라우저 접근 정보와 복구 코드 발급, 확인, 만료, 취소
      - 복구 코드 잠금
      - 다른 컴포넌트에 하객 ID와 공개 프로필(닉네임, 아바타) 알려 주기
      - 하객 한 명의 신원 기록 지우기
    depends_on: []
    dependents:
      - component: GardenPresence
        interaction: 접속하는 하객이 누구인지 확인하고 닉네임과 아바타를 받는다
      - component: GardenRecords
        interaction: 꽃 심기와 메시지 요청을 보낸 하객을 확인한다
      - component: PhotoSharing
        interaction: 사진 올리기 요청을 보낸 하객을 확인한다
      - component: DataRetention
        interaction: 하객 한 명 또는 전체의 신원 기록을 지운다
      - component: GuestApp
        interaction: 닉네임 등록, 다시 들어오기, 복구 코드 입력
      - component: AdminConsole
        interaction: 관리자가 하객 목록과 하객별 기록 수를 본다
    external_dependencies:
      - name: 관계형 데이터베이스
        kind: database
        purpose: 하객, 접근 정보 해시, 잠금 상태 저장
      - name: 에셋 카탈로그(assets/asset-catalog.json)
        kind: other
        purpose: 고를 수 있는 아바타 부위와 색의 승인 목록
    entities:
      - name: Guest
        identifier: guestId
        attributes: [nickname, nicknameKey, avatar, createdAt]
      - name: GuestCredential
        identifier: credentialId
        attributes: [guestId, kind, secretHash, issuedAt, expiresAt, revokedAt]
      - name: RecoveryLockout
        identifier: lockKey
        attributes: [failedCount, lockedUntil]

  - name: GardenPresence
    summary: 실시간 접속. 정원 안의 아바타 위치와 접속 수를 맡는다
    behaviour: >
      정원 하나에 하객 50명까지 들어온다. 51번째는 거절하고 다시 시도할 시간을 알려 준다(FR4.3).
      같은 하객이 탭이나 기기 두 개로 들어오면 마지막 연결 하나만 정원에 보인다(FR4.6, A-03).
      움직임은 세계(36x18 타일) 안의 갈 수 있는 칸인지 확인하고 횟수를 제한한 뒤에만 다른 하객에게 보낸다(FR4.7).
      다른 하객의 움직임은 2초 안에 보이게 한다(FR4.2, A-01).
      연결이 끊긴 하객은 30초 안에 다른 하객 화면에서 사라진다(FR4.5, AC3.2.2).
      위치는 접속 중에만 주고받고 저장하지 않는다. 다시 들어오면 아치 앞에서 시작한다(Q7).
      관리자가 하객을 지우면 그 하객의 연결을 끊는다.
    responsibilities:
      - 접속 50명 제한과 대기 안내
      - 하객당 아바타 하나 유지
      - 움직임 검증, 횟수 제한, 다른 하객에게 전달
      - 끊긴 하객 정리
      - 지금 접속 수 알려 주기
    depends_on:
      - component: GuestIdentity
        interaction: 접속하는 하객을 확인하고 닉네임과 아바타를 받는다
        style: sync
    dependents:
      - component: DataRetention
        interaction: 지운 하객의 연결을 끊는다
      - component: GuestApp
        interaction: 정원에 접속해 내 움직임을 보내고 다른 하객 움직임을 받는다
      - component: AdminConsole
        interaction: 지금 접속 수를 본다
      - component: VenueScreen
        interaction: 정원의 하객 움직임과 접속 수를 보기만 한다
    external_dependencies:
      - name: 실시간 메시지 서비스
        kind: other
        purpose: 접속 상태와 움직임을 기기 사이에 전달
    entities:
      - name: PresenceSession
        identifier: sessionId
        attributes: [guestId, position, connectedAt, lastInputAt]
        references:
          - entity: Guest
            owned_by: GuestIdentity
            relationship: 접속 하나는 하객 한 명의 것이다. 저장하지 않는 접속 중 상태다

  - name: GardenRecords
    summary: 정원 기록. 꽃 자리, 꽃, 꽃에 붙는 메시지와 메시지 숨기기를 맡는다
    behaviour: >
      꽃 자리는 360개로 고정하고 매화 나무에서 바깥쪽 순서로 채운다(FR5.4, 화면 설계 Q5).
      하객 한 명은 꽃 한 송이만 심는다. 두 번째 심기는 서버가 거절한다(FR5.1).
      같은 자리에 동시에 심으면 먼저 저장된 하나만 성공하고 다른 쪽에는 충돌을 알린다(FR5.3).
      자리가 다 차면 더 받지 않는다(AC4.2.3).
      메시지는 선택이고 꽃 하나에 하나다(FR6.1). 길이는 화면 설계 Q2 결정에 따라 60자다. FR6.2는 아직 100자로 적혀 있어 맞춰야 한다.
      공백만 있는 메시지는 거절하고 1분에 5번을 넘는 쓰기는 막는다(AC4.3.5).
      메시지는 글자 그대로 저장하고 내보낸다. 화면에서 HTML로 해석하지 않는 것은 화면 컴포넌트 몫이다(FR6.4).
      하객은 자기 꽃의 메시지만 쓰고 고친다(FR6.5).
      관리자는 어떤 메시지든 숨기고 다시 보이게 한다(FR7.1, FR7.3).
      숨긴 메시지의 본문은 하객과 큰 화면 쪽으로 보내지 않는다(FR7.2, FR9.5).
      정원 모드가 Memory Garden이면 꽃 심기와 메시지 쓰기를 거절한다(FR10.2).
      하객 삭제 요청을 받으면 그 하객의 꽃과 메시지를 지워 자리를 비운다(FR11.3).
    responsibilities:
      - 꽃 자리 360개와 채우는 순서
      - 꽃 심기, 한 사람 한 송이, 자리 충돌 처리
      - 메시지 쓰기와 고치기, 길이와 횟수 제한
      - 메시지 숨기기와 다시 보이기
      - 하객용, 관리자용, 축하 액자용 읽기 제공(숨긴 메시지는 하객용과 액자용에서 뺀다)
      - 하객 한 명의 꽃과 메시지 지우기
    depends_on:
      - component: GuestIdentity
        interaction: 요청을 보낸 하객을 확인한다
        style: sync
      - component: GardenOperations
        interaction: 지금 정원 모드를 읽어 Memory Garden이면 쓰기를 거절한다
        style: sync
      - component: AdminAccess
        interaction: 숨기기와 다시 보이기 요청이 관리자 것인지 확인한다
        style: sync
    dependents:
      - component: DataRetention
        interaction: 하객 한 명 또는 전체의 꽃과 메시지를 지운다
      - component: GuestApp
        interaction: 꽃과 메시지를 읽고 꽃을 심고 메시지를 쓴다
      - component: AdminConsole
        interaction: 메시지 목록을 보고 숨기거나 다시 보이게 한다
      - component: VenueScreen
        interaction: 꽃과 숨기지 않은 메시지를 읽는다
    external_dependencies:
      - name: 관계형 데이터베이스
        kind: database
        purpose: 꽃 자리, 꽃, 메시지 저장과 자리 중복 막기
      - name: 실시간 메시지 서비스
        kind: other
        purpose: 새 꽃과 바뀐 메시지를 접속 중인 기기에 알림
    entities:
      - name: FlowerSpot
        identifier: spotId
        attributes: [tileX, tileY, fillOrder]
      - name: Flower
        identifier: flowerId
        attributes: [guestId, spotId, plantedAt]
        references:
          - entity: Guest
            owned_by: GuestIdentity
            relationship: 꽃 한 송이는 하객 한 명이 심었고 하객 한 명은 꽃을 한 송이까지 가진다
      - name: FlowerMessage
        identifier: messageId
        attributes: [flowerId, text, hidden, hiddenAt, hiddenBy, updatedAt]
        references:
          - entity: AdminAccount
            owned_by: AdminAccess
            relationship: 숨긴 메시지는 숨긴 관리자를 기록한다

  - name: PhotoSharing
    summary: 사진. 동의, 올리기, 줄여 저장, 승인과 거절, 승인된 사진 내보내기를 맡는다
    behaviour: >
      동의를 받기 전에는 올리기를 받지 않는다(FR8.1).
      한 장 10MB 이하, JPG·PNG·HEIC만 받고 이유를 알려 거절한다(FR8.2).
      1분에 5장을 넘는 올리기는 막는다(AC5.1.5).
      화면용 크기로 줄여 공개되지 않는 저장소에 둔다(FR8.3, Q1).
      같은 올리기를 다시 보내도 한 장만 남도록 올리기마다 고유 키를 받는다(FR8.7).
      승인 전 사진은 올린 하객 본인을 포함해 어떤 하객과 큰 화면에도 보내지 않는다(FR8.4, FR8.5, FR9.5).
      승인된 사진만 짧게 유효한 서명된 주소로 내보낸다(Q1).
      관리자가 승인, 거절, 승인 취소를 한다(FR8.4).
      정원 운영의 사진 받기 스위치가 꺼져 있거나 Memory Garden이면 올리기를 거절한다(FR8.6, FR10.2).
      하객 삭제 요청을 받으면 그 하객의 사진 기록과 저장소 파일을 모두 지운다(FR11.3).
    responsibilities:
      - 동의 확인, 형식과 크기 검사, 횟수 제한
      - 줄인 사진을 비공개 저장소에 저장
      - 같은 올리기 한 번만 저장
      - 승인, 거절, 승인 취소
      - 승인된 사진만 서명된 주소로 내보내기
      - 하객 한 명의 사진과 파일 지우기
    depends_on:
      - component: GuestIdentity
        interaction: 올리기를 보낸 하객을 확인한다
        style: sync
      - component: GardenOperations
        interaction: 사진 받기 스위치와 정원 모드를 읽는다
        style: sync
      - component: AdminAccess
        interaction: 승인과 거절 요청이 관리자 것인지 확인한다
        style: sync
    dependents:
      - component: DataRetention
        interaction: 하객 한 명 또는 전체의 사진을 지운다
      - component: GuestApp
        interaction: 사진을 올리고 승인된 사진 모음을 본다
      - component: AdminConsole
        interaction: 사진을 검토해 승인하거나 거절한다
      - component: VenueScreen
        interaction: 승인된 사진을 읽는다
    external_dependencies:
      - name: 관계형 데이터베이스
        kind: database
        purpose: 사진 상태와 검토 기록 저장
      - name: 비공개 파일 저장소
        kind: object-store
        purpose: 줄인 사진 파일 저장과 서명된 주소 발급
      - name: 이미지 처리
        kind: other
        purpose: HEIC 변환과 화면용 크기로 줄이기
    entities:
      - name: Photo
        identifier: photoId
        attributes: [guestId, status, consentedAt, uploadKey, storedObjectKey, uploadedAt, reviewedAt, reviewedBy]
        references:
          - entity: Guest
            owned_by: GuestIdentity
            relationship: 사진 한 장은 하객 한 명이 올렸다
          - entity: AdminAccount
            owned_by: AdminAccess
            relationship: 검토한 사진은 검토한 관리자를 기록한다

  - name: GardenOperations
    summary: 정원 운영. 정원 모드, 사진 받기 스위치, 예식 정보를 맡는다
    behaviour: >
      정원 모드는 평소, Festival, Memory Garden 세 가지다(FR9.1, FR10.1).
      평소와 Festival은 배포 없이 서로 바꾼다. Memory Garden으로는 Festival이 끝난 뒤에만 바꾸고 되돌리지 않는다(화면 설계 A6).
      Festival 시작과 끝은 바꾼 뒤 1분 동안 되돌릴 수 있다(화면 설계 A6).
      모드가 바뀌면 접속 중인 모든 기기에 알려 10초 안에 반영되게 한다(FR9.4, A-07).
      사진 받기 스위치를 켜고 끈다(FR8.6).
      모드와 스위치 변경은 관리자만 하고 누가 언제 바꿨는지 남긴다(FR11.2).
      예식 정보(날짜, 장소, 청첩장 주소, 보관 기한)는 설정값으로 고정하고 관리 화면에서 고치지 않는다(FR2.2).
      예식 정보는 정원 서버가 멈춰도 보이도록 하객 앱 페이지에 함께 실린다(FR1.4).
    responsibilities:
      - 정원 모드와 바꾸기 규칙, 되돌리기 시간
      - 모드 변경을 모든 기기에 알리기
      - 사진 받기 스위치
      - 예식 정보 설정값 제공
    depends_on:
      - component: AdminAccess
        interaction: 모드와 스위치 변경 요청이 관리자 것인지 확인한다
        style: sync
    dependents:
      - component: GardenRecords
        interaction: Memory Garden이면 쓰기를 거절하려고 모드를 읽는다
      - component: PhotoSharing
        interaction: 사진 받기 스위치와 모드를 읽는다
      - component: GuestApp
        interaction: 모드와 예식 정보를 읽고 모드 변경 알림을 받는다
      - component: AdminConsole
        interaction: 모드와 스위치를 바꾼다
      - component: VenueScreen
        interaction: 모드와 예식 정보를 읽고 모드 변경 알림을 받는다
    external_dependencies:
      - name: 관계형 데이터베이스
        kind: database
        purpose: 정원 설정 한 줄 저장
      - name: 실시간 메시지 서비스
        kind: other
        purpose: 모드 변경을 접속 중인 기기에 알림
    entities:
      - name: GardenSettings
        identifier: settingsId
        attributes: [mode, photoUploadsOpen, modeChangedAt, modeChangedBy, undoableUntil, festivalEndedAt]
        references:
          - entity: AdminAccount
            owned_by: AdminAccess
            relationship: 모드를 바꾼 관리자를 기록한다
      - name: WeddingInfo
        identifier: weddingInfoId
        attributes: [weddingDate, venueName, invitationUrl, retentionUntil, deletionContact]

  - name: AdminAccess
    summary: 관리자 인증. 신랑·신부 두 관리자 계정의 로그인과 관리자 확인을 맡는다
    behaviour: >
      관리자 계정은 두 개뿐이고 가입 화면은 없다(FR11.1).
      모든 관리 기능은 서버가 관리자 로그인을 확인한 뒤에만 실행한다. 하객 접근 정보나 로그인 없는 요청은 거절한다(FR11.2).
      예식장 큰 화면도 관리자 로그인 뒤에만 열린다(FR9.3, A-06).
      로그인 방식(아이디·비밀번호 등)은 기능 설계에서 정한다.
    responsibilities:
      - 관리자 로그인과 로그아웃
      - 다른 컴포넌트에 관리자 여부 확인해 주기
    depends_on: []
    dependents:
      - component: GardenOperations
        interaction: 모드와 스위치 변경 요청자 확인
      - component: GardenRecords
        interaction: 메시지 숨기기 요청자 확인
      - component: PhotoSharing
        interaction: 사진 검토 요청자 확인
      - component: DataRetention
        interaction: 하객 기록 삭제 요청자 확인
      - component: AdminConsole
        interaction: 관리 화면 로그인
      - component: VenueScreen
        interaction: 큰 화면 로그인
    external_dependencies:
      - name: 인증 서비스
        kind: third-party-api
        purpose: 관리자 계정 로그인과 세션 확인
    entities:
      - name: AdminAccount
        identifier: adminId
        attributes: [loginId, displayName]

  - name: DataRetention
    summary: 기록 보관·삭제. 요청 받은 하객 한 명 삭제와 보관 기한 뒤 전체 삭제를 맡는다
    behaviour: >
      관리자가 하객 한 명을 지우면 실시간 접속 끊기, 꽃과 메시지, 사진, 신원 순서로 각 주인 컴포넌트에 삭제를 요청한다(FR11.3, Q4).
      신원을 맨 마지막에 지워 그 닉네임이 다른 화면에서 모두 사라진 뒤에 다시 쓸 수 있게 한다(FR11.4).
      한 단계가 실패하면 어디까지 지웠는지 남기고 같은 요청을 다시 실행할 수 있다. 각 삭제는 여러 번 실행해도 결과가 같다.
      삭제 요청 받은 날과 지운 날을 남겨 7일 안에 처리했는지 확인할 수 있게 한다(NFR7, User Stories 리뷰 R-05).
      삭제 기록에는 닉네임이나 메시지 같은 개인 정보를 남기지 않는다.
      보관 기한(2028-02-27)이 지나면 모든 하객의 기록과 사진을 같은 순서로 지운다(FR10.3). 자동으로 할지 관리자가 실행할지는 인프라 설계에서 정한다.
    responsibilities:
      - 하객 한 명 삭제를 순서대로 진행하고 결과 남기기
      - 보관 기한 뒤 전체 삭제
      - 실패한 삭제 다시 실행
    depends_on:
      - component: AdminAccess
        interaction: 삭제 요청이 관리자 것인지 확인한다
        style: sync
      - component: GardenPresence
        interaction: 지운 하객의 연결을 끊는다
        style: sync
      - component: GardenRecords
        interaction: 그 하객의 꽃과 메시지를 지운다
        style: sync
      - component: PhotoSharing
        interaction: 그 하객의 사진과 파일을 지운다
        style: sync
      - component: GuestIdentity
        interaction: 그 하객의 신원과 접근 정보를 지운다
        style: sync
    dependents:
      - component: AdminConsole
        interaction: 하객 기록 지우기와 삭제 기록 보기
    external_dependencies:
      - name: 관계형 데이터베이스
        kind: database
        purpose: 삭제 기록 저장
    entities:
      - name: DeletionRecord
        identifier: deletionId
        attributes: [subjectGuestId, scope, requestedOn, startedAt, completedAt, stepsDone, performedBy]
        references:
          - entity: AdminAccount
            owned_by: AdminAccess
            relationship: 삭제를 실행한 관리자를 기록한다

  - name: GuestApp
    summary: 하객 앱. 아치 앞 입장, 정원 화면, 꽃·사진·예식 정보 시트, 연결 상태, Festival과 Memory Garden 화면을 맡는다
    behaviour: >
      화면 설계 G1~G14를 구현한다.
      게임 화면 밖에서 예식 정보와 청첩장 링크를 늘 보여 주고, 정원을 불러오지 못해도 보여 준다(FR1.4, FR2.1).
      서버가 보낸 메시지와 닉네임은 글자로만 그리고 HTML로 해석하지 않는다(FR6.4).
      공개 전인 기능과 승인되지 않은 에셋이 필요한 기능은 화면에 내보내지 않는다(FR13.2).
      화면 코드는 승인된 에셋만 가리킨다(FR13.1).
      Festival 축하 액자는 받은 목록을 한 바퀴마다 섞어 모두 한 번씩 보여 주고, 새로 들어온 것은 다음 바퀴에 섞는다(Q8).
      브라우저 접근 정보는 이 하객 앱만 보관한다. 서비스 권한 키 같은 서버 비밀값은 들고 있지 않는다(NFR3).
    responsibilities:
      - 아치 앞 입장과 아바타 꾸미기
      - 정원 그리기, 터치 이동, 다른 하객 보기
      - 꽃 심기, 꽃 카드, 사진, 내 정보 시트
      - 예식 정보와 청첩장 링크
      - 연결 상태 안내와 다시 연결
      - Festival 축하 액자와 Memory Garden 보기
    depends_on:
      - component: GuestIdentity
        interaction: 닉네임 등록, 다시 들어오기, 복구 코드
        style: sync
      - component: GardenPresence
        interaction: 정원 접속, 움직임 주고받기
        style: event
      - component: GardenRecords
        interaction: 꽃과 메시지 읽기와 쓰기, 새 꽃 알림 받기
        style: sync
      - component: PhotoSharing
        interaction: 사진 올리기와 승인된 사진 보기
        style: sync
      - component: GardenOperations
        interaction: 모드와 예식 정보 읽기, 모드 변경 알림 받기
        style: event
    dependents: []
    external_dependencies:
      - name: 에셋 카탈로그(assets/asset-catalog.json)
        kind: other
        purpose: 화면에 쓰는 승인된 그림
    entities: []

  - name: AdminConsole
    summary: 관리 화면. 메시지, 사진, 하객, 모드 네 탭을 맡는다
    behaviour: >
      화면 설계 A1~A6을 휴대폰 한 열을 먼저 맞춰 구현한다(화면 설계 Q7).
      관리자 로그인 없이는 아무것도 보이지 않는다(FR11.1).
      Festival 시작과 끝, Memory Garden 전환은 길게 누르기, 5초 취소, 되돌리기를 거친다(화면 설계 A6).
      하객 기록 지우기는 확인 창을 거치고 요청 받은 날을 함께 받는다(화면 설계 A5).
      큰 화면 열기 링크를 둔다.
    responsibilities:
      - 관리자 로그인 화면
      - 메시지 숨기기와 다시 보이기
      - 사진 검토와 사진 받기 스위치
      - 하객 찾기와 기록 지우기
      - 모드 바꾸기와 접속 수 보기
    depends_on:
      - component: AdminAccess
        interaction: 로그인
        style: sync
      - component: GuestIdentity
        interaction: 하객 목록 보기
        style: sync
      - component: GardenPresence
        interaction: 지금 접속 수 보기
        style: sync
      - component: GardenRecords
        interaction: 메시지 목록, 숨기기
        style: sync
      - component: PhotoSharing
        interaction: 사진 검토
        style: sync
      - component: GardenOperations
        interaction: 모드와 사진 받기 스위치 바꾸기
        style: sync
      - component: DataRetention
        interaction: 하객 기록 지우기
        style: sync
    dependents: []
    external_dependencies: []
    entities: []

  - name: VenueScreen
    summary: 예식장 큰 화면. Festival 동안 정원 전체와 판 네 개를 보여 준다
    behaviour: >
      화면 설계 V1을 구현한다. 관리자 로그인한 기기에서만 열린다(FR9.3, A-06).
      정원 전체를 고정 카메라로 보여 주고 날짜·장소, 축하 액자, 꽃·접속 수, 입장 QR 판을 띄운다(화면 설계 Q4).
      판 구성은 FR9.3의 "같은 내용"보다 넓다. 요구사항과 맞춰야 한다(Refined Mockups 리뷰 R-01).
      숨긴 메시지와 승인 전 사진은 받지 않는다(FR9.5).
      축하 액자 순서 규칙은 하객 앱과 같다(Q8).
      연결이 끊겨도 마지막 화면을 유지한다.
    responsibilities:
      - 정원 전체 보기
      - Festival 전, 중, 뒤 화면
      - 축하 액자와 판 네 개
    depends_on:
      - component: AdminAccess
        interaction: 큰 화면 로그인
        style: sync
      - component: GardenOperations
        interaction: 모드와 예식 정보 읽기, 모드 변경 알림 받기
        style: event
      - component: GardenRecords
        interaction: 꽃과 숨기지 않은 메시지 읽기
        style: sync
      - component: PhotoSharing
        interaction: 승인된 사진 읽기
        style: sync
      - component: GardenPresence
        interaction: 하객 움직임과 접속 수 보기
        style: event
    dependents: []
    external_dependencies:
      - name: 에셋 카탈로그(assets/asset-catalog.json)
        kind: other
        purpose: 화면에 쓰는 승인된 그림
    entities: []
```

## 컴포넌트 그림

```mermaid
graph LR
    GuestApp["GuestApp 하객 앱"] --> GuestIdentity["GuestIdentity 하객 신원"]
    GuestApp -->|접속·움직임| GardenPresence["GardenPresence 실시간 접속"]
    GuestApp --> GardenRecords["GardenRecords 정원 기록"]
    GuestApp --> PhotoSharing["PhotoSharing 사진"]
    GuestApp -->|모드·예식 정보| GardenOperations["GardenOperations 정원 운영"]
    AdminConsole["AdminConsole 관리 화면"] --> AdminAccess["AdminAccess 관리자 인증"]
    AdminConsole --> GuestIdentity
    AdminConsole --> GardenPresence
    AdminConsole --> GardenRecords
    AdminConsole --> PhotoSharing
    AdminConsole --> GardenOperations
    AdminConsole --> DataRetention["DataRetention 기록 보관·삭제"]
    VenueScreen["VenueScreen 큰 화면"] --> AdminAccess
    VenueScreen --> GardenOperations
    VenueScreen --> GardenRecords
    VenueScreen --> PhotoSharing
    VenueScreen --> GardenPresence
    GardenPresence -->|하객 확인| GuestIdentity
    GardenRecords -->|하객 확인| GuestIdentity
    GardenRecords -->|모드 읽기| GardenOperations
    GardenRecords -->|관리자 확인| AdminAccess
    PhotoSharing -->|하객 확인| GuestIdentity
    PhotoSharing -->|스위치·모드 읽기| GardenOperations
    PhotoSharing -->|관리자 확인| AdminAccess
    GardenOperations -->|관리자 확인| AdminAccess
    DataRetention -->|관리자 확인| AdminAccess
    DataRetention -->|1 연결 끊기| GardenPresence
    DataRetention -->|2 꽃·메시지 삭제| GardenRecords
    DataRetention -->|3 사진 삭제| PhotoSharing
    DataRetention -->|4 신원 삭제| GuestIdentity
```

<!-- Text fallback: 화면 쪽 컴포넌트 세 개(GuestApp, AdminConsole, VenueScreen)가 서버 쪽 컴포넌트를 부른다. GuestApp은 GuestIdentity, GardenPresence, GardenRecords, PhotoSharing, GardenOperations를 쓴다. AdminConsole은 서버 쪽 일곱 개를 모두 쓴다. VenueScreen은 AdminAccess, GardenOperations, GardenRecords, PhotoSharing, GardenPresence를 쓴다. 서버 쪽에서는 GardenPresence, GardenRecords, PhotoSharing이 GuestIdentity로 하객을 확인한다. GardenRecords와 PhotoSharing은 GardenOperations에서 모드(사진은 사진 받기 스위치도)를 읽는다. 관리 명령을 받는 GardenRecords, PhotoSharing, GardenOperations, DataRetention은 AdminAccess로 관리자를 확인한다. DataRetention은 연결 끊기, 꽃·메시지 삭제, 사진 삭제, 신원 삭제 순서로 네 컴포넌트를 부른다. GuestIdentity와 AdminAccess는 아무것도 부르지 않는다. 순환은 없다. -->

## 컴포넌트 요약

| Component | Purpose | Depends On | Dependents | Entities Owned |
|---|---|---|---|---|
| GuestIdentity | 하객 신원: 닉네임, 아바타, 다시 들어오기, 복구 코드 | 없음 | GardenPresence, GardenRecords, PhotoSharing, DataRetention, GuestApp, AdminConsole | Guest, GuestCredential, RecoveryLockout |
| GardenPresence | 실시간 접속: 위치, 50명 제한, 중복 접속 | GuestIdentity | DataRetention, GuestApp, AdminConsole, VenueScreen | PresenceSession(저장 안 함) |
| GardenRecords | 정원 기록: 꽃 자리, 꽃, 메시지, 숨기기 | GuestIdentity, GardenOperations, AdminAccess | DataRetention, GuestApp, AdminConsole, VenueScreen | FlowerSpot, Flower, FlowerMessage |
| PhotoSharing | 사진: 동의, 올리기, 검토, 내보내기 | GuestIdentity, GardenOperations, AdminAccess | DataRetention, GuestApp, AdminConsole, VenueScreen | Photo |
| GardenOperations | 정원 운영: 모드, 사진 받기 스위치, 예식 정보 | AdminAccess | GardenRecords, PhotoSharing, GuestApp, AdminConsole, VenueScreen | GardenSettings, WeddingInfo |
| AdminAccess | 관리자 인증 | 없음 | GardenOperations, GardenRecords, PhotoSharing, DataRetention, AdminConsole, VenueScreen | AdminAccount |
| DataRetention | 기록 보관·삭제 | AdminAccess, GardenPresence, GardenRecords, PhotoSharing, GuestIdentity | AdminConsole | DeletionRecord |
| GuestApp | 하객 앱 화면(G1~G14) | GuestIdentity, GardenPresence, GardenRecords, PhotoSharing, GardenOperations | 없음 | 없음 |
| AdminConsole | 관리 화면(A1~A6) | AdminAccess, GuestIdentity, GardenPresence, GardenRecords, PhotoSharing, GardenOperations, DataRetention | 없음 | 없음 |
| VenueScreen | 예식장 큰 화면(V1) | AdminAccess, GardenOperations, GardenRecords, PhotoSharing, GardenPresence | 없음 | 없음 |

## 데이터 주인

| Entity | Owning Component | Identifier | Attributes | References |
|---|---|---|---|---|
| Guest | GuestIdentity | guestId | nickname, nicknameKey, avatar, createdAt | 없음 |
| GuestCredential | GuestIdentity | credentialId | guestId, kind, secretHash, issuedAt, expiresAt, revokedAt | 없음(같은 컴포넌트의 Guest) |
| RecoveryLockout | GuestIdentity | lockKey | failedCount, lockedUntil | 없음 |
| PresenceSession | GardenPresence | sessionId | guestId, position, connectedAt, lastInputAt | Guest(GuestIdentity) |
| FlowerSpot | GardenRecords | spotId | tileX, tileY, fillOrder | 없음 |
| Flower | GardenRecords | flowerId | guestId, spotId, plantedAt | Guest(GuestIdentity) |
| FlowerMessage | GardenRecords | messageId | flowerId, text, hidden, hiddenAt, hiddenBy, updatedAt | AdminAccount(AdminAccess) |
| Photo | PhotoSharing | photoId | guestId, status, consentedAt, uploadKey, storedObjectKey, uploadedAt, reviewedAt, reviewedBy | Guest(GuestIdentity), AdminAccount(AdminAccess) |
| GardenSettings | GardenOperations | settingsId | mode, photoUploadsOpen, modeChangedAt, modeChangedBy, undoableUntil, festivalEndedAt | AdminAccount(AdminAccess) |
| WeddingInfo | GardenOperations | weddingInfoId | weddingDate, venueName, invitationUrl, retentionUntil, deletionContact | 없음 |
| AdminAccount | AdminAccess | adminId | loginId, displayName | 없음 |
| DeletionRecord | DataRetention | deletionId | subjectGuestId, scope, requestedOn, startedAt, completedAt, stepsDone, performedBy | AdminAccount(AdminAccess) |

- 모든 데이터는 주인이 하나다. 다른 컴포넌트의 데이터는 주인 컴포넌트를 거쳐서만 읽고 쓴다. 데이터베이스를 함께 쓰더라도 다른 컴포넌트의 표를 직접 읽거나 고치지 않는다.
- 정원 구분값(wedding_id)은 두지 않는다. v1은 정원 하나다(ADR-005, [Q6]).
- PresenceSession은 접속 중에만 있는 상태다. 위치는 저장하지 않는다(ADR-006, [Q7]).
- DeletionRecord의 subjectGuestId는 지운 뒤에는 아무 기록도 가리키지 않는 값으로 남는다. 닉네임 같은 개인 정보는 담지 않는다.

## 외부 도구

| Component | Dependency | Kind | Purpose |
|---|---|---|---|
| GuestIdentity | 관계형 데이터베이스 | database | 하객, 접근 정보 해시, 잠금 상태 |
| GuestIdentity | 에셋 카탈로그 | other | 아바타 승인 목록 |
| GardenPresence | 실시간 메시지 서비스 | other | 접속 상태와 움직임 전달 |
| GardenRecords | 관계형 데이터베이스 | database | 꽃 자리, 꽃, 메시지 |
| GardenRecords | 실시간 메시지 서비스 | other | 새 꽃과 바뀐 메시지 알림 |
| PhotoSharing | 관계형 데이터베이스 | database | 사진 상태와 검토 기록 |
| PhotoSharing | 비공개 파일 저장소 | object-store | 줄인 사진 파일, 서명된 주소 |
| PhotoSharing | 이미지 처리 | other | HEIC 변환, 크기 줄이기 |
| GardenOperations | 관계형 데이터베이스 | database | 정원 설정 |
| GardenOperations | 실시간 메시지 서비스 | other | 모드 변경 알림 |
| AdminAccess | 인증 서비스 | third-party-api | 관리자 로그인과 세션 |
| DataRetention | 관계형 데이터베이스 | database | 삭제 기록 |
| GuestApp | 에셋 카탈로그 | other | 승인된 그림 |
| VenueScreen | 에셋 카탈로그 | other | 승인된 그림 |

어떤 제품(Supabase, Vercel 등)을 쓸지는 아직 후보다. NFR 설계와 인프라 설계에서 월 3만 원 상한(NFR4) 안에서 정한다.

## 나눈 이유

| Component | 따로 둔 이유 |
|---|---|
| GuestIdentity | 모든 하객 기능이 기대는 공유 접점("하객 정보")이다. 비밀값(접근 정보, 복구 코드)을 다루는 곳을 한 군데로 모아 보안 검토 범위를 좁힌다 |
| GardenPresence | 저장하지 않는 실시간 상태만 다룬다. 바뀌는 속도와 시험 방식(두 기기 실시간 테스트)이 다른 컴포넌트와 다르다 |
| GardenRecords | 꽃과 메시지는 함께 생기고 함께 지워진다(ADR-002). 꽃 자리 충돌 같은 동시성 규칙이 이 안에서 끝난다 |
| PhotoSharing | 파일 저장소, 동의, 검토라는 다른 생애를 가진다. R2에 따로 열린다 |
| GardenOperations | 결혼식 당일 관리자가 바꾸는 값이 한곳에 모인다(ADR-004). 다른 컴포넌트는 읽기만 한다 |
| AdminAccess | 관리자 확인 규칙이 한곳에 있어야 관리 기능 우회 시험(FR11.2)을 한 번에 할 수 있다 |
| DataRetention | 여러 주인에게 흩어진 하객 기록을 정해진 순서로 지우는 일만 한다(ADR-003). 각 주인은 자기 데이터만 지운다 |
| GuestApp | 하객이 보는 화면 전체. 데이터를 갖지 않고 서버 쪽 컴포넌트를 부른다 |
| AdminConsole | 주소와 로그인, 배치(휴대폰 한 열)가 하객 앱과 다르다 |
| VenueScreen | 16:9 고정 화면, 관리자 로그인, 소리 없는 전시 화면이라 하객 앱이나 관리 화면과 쓰임이 다르다 |

### 버린 나누기 방식

[Q2]에서 두 사람은 하는 일 기준 10개(B)를 골랐다. 아래 대안은 버렸다(ADR-001).

- A. `docs/ARCHITECTURE.md`의 논리 구성 6개: 그림·실시간·저장처럼 기술 층으로 나뉘어 꽃 심기 하나가 세 컴포넌트에 걸친다. 두 사람이 Unit을 나눠 맡으면 같은 기능을 함께 고쳐야 한다.
- C. 크게 3개(하객, 관리, 실시간): 하객 쪽 하나가 너무 커서 동시에 나눠 만들기 어렵다.

## 공유 접점과의 관계

team-practices는 첫 조각에서 공유 접점 세 가지(하객 정보, 정원 상태, 실시간 메시지 모양)를 먼저 고정한다고 정했다. 이 카탈로그에서는 아래 표처럼 대응한다. 실제 모양(필드, 메시지 형식)은 Contract Design에서 정한다.

| 공유 접점 | 주인 컴포넌트 | 쓰는 컴포넌트 |
|---|---|---|
| 하객 정보(하객 ID, 닉네임, 아바타, 하객 확인) | GuestIdentity | GardenPresence, GardenRecords, PhotoSharing, DataRetention, GuestApp, AdminConsole |
| 정원 상태(모드, 사진 받기 스위치, 예식 정보) | GardenOperations | GardenRecords, PhotoSharing, GuestApp, AdminConsole, VenueScreen |
| 실시간 메시지 모양(접속, 움직임, 새 꽃, 모드 변경) | GardenPresence(접속·움직임), GardenRecords(새 꽃), GardenOperations(모드 변경) | GuestApp, VenueScreen, AdminConsole |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/domain-design-questions.md`: [Q1]~[Q8]
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR1~FR13, NFR1~NFR7, 가정 A-01~A-11
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: US1.1~US8.2와 수용 기준, 리뷰 R-02·R-04·R-05
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`: 화면 G1~G14, A1~A6, V1과 화면 설계 질문 Q2·Q4·Q5·Q7, 리뷰 R-01
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/practices-discovery/team-practices.md`: Unit당 담당자 한 명, 공유 접점, 데이터는 더하는 방향으로만 바꾼다
- `docs/ARCHITECTURE.md`, `docs/DATA_MODEL.md`, `assets/asset-catalog.json`

## Assumptions & Open Questions

- [assumption] 복구 코드 잠금은 화면 설계 G3의 5번, 10분을 제안값으로 쓴다. 요구사항(FR3.7)은 값을 설계로 미뤘다. 기능 설계에서 확정한다.
- [assumption] Festival 시작·끝의 1분 되돌리기와 Memory Garden 전환 조건(Festival이 끝난 뒤에만, 되돌리기 없음)은 화면 설계 A6을 따랐다. 스토리에는 없는 규칙이라 Refined Mockups 리뷰 R-01이 짚은 "스토리에 없는 동작"에 들어간다.
- [assumption] 축하 액자 순서는 서버가 아니라 각 화면(GuestApp, VenueScreen)이 섞는다. 하객 휴대폰과 큰 화면의 순서는 서로 다를 수 있다(ADR-007).
- Unresolved: 메시지 길이. 화면 설계 Q2는 60자, 요구사항 FR6.2와 AC4.3.2·AC4.4.3은 100자다. 두 사람이 맞출 때까지 GardenRecords는 60자 기준으로 적었다.
- Unresolved: 보관 기한 뒤 전체 삭제를 자동으로 할지 관리자가 실행할지. 인프라 설계에서 정한다.
- Unresolved: 관리자 로그인 방식. 기능 설계에서 정한다.
- Unresolved: 실시간 메시지 서비스, 데이터베이스, 파일 저장소, 인증 서비스로 어떤 제품을 쓸지. NFR·인프라 설계에서 정한다.

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-10-008-88f0
metrics:
  char_in: 26610
  char_out: 26609
  change_rate: 0.2%
  self_check: 6/6
  grade: B
  intensity: 보수
categories:  # before → after (표·yaml·mermaid·Text fallback 주석 밖 산문만 대상)
  D-3 열거 도입 '다음과 같다/같이': 3 → 0
  C-11 연결어미 뒤 쉼표(-이고,): 2 → 0
  A-18 관형절 3중+ 중첩: 3 → 3 (yaml 블록 안이라 손대지 않음)
  A-7 have/make 직역: 1 → 1 (yaml/표 안이라 손대지 않음)
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅
  - S1 잔존 0건: ✅ (산문 구간 기준)
  - 인공 표현 추가 없음: ✅
highlights:
  - id: D-3
    before: "근거는 다음과 같다."
    after: "아래 문서를 근거로 삼았다."
  - id: D-3
    before: "버린 대안은 다음과 같다(ADR-001)."
    after: "아래 대안은 버렸다(ADR-001)."
  - id: D-3
    before: "이 카탈로그에서는 다음과 같이 대응한다."
    after: "이 카탈로그에서는 아래 표처럼 대응한다."
  - id: C-11
    before: "코드 덩어리이고, 데이터베이스·실시간 서비스·…"
    after: "코드 덩어리이고 데이터베이스·실시간 서비스·…"
  - id: C-11
    before: "아래 YAML이 원본이고, 그 아래 표와 그림은…"
    after: "아래 YAML이 원본이고 그 아래 표와 그림은…"
residual_findings: lexical_diversity S1 트리거(z=-6.08)는 반복되는 컴포넌트명·필드명·yaml 구조 때문이며 보호 구간이라 손대지 않음. yaml 블록 안의 연결어미 쉼표(예: "비교하고, 동시에", "보여 주고, 정원을")와 관형절 중첩도 지시에 따라 그대로 둠.
grade_reason: "B — 산문 구간 S1 0건, 자체검증 6항 통과. 원문 산문이 이미 평이해 변경률 0.2%로 A 등급 하한(10%)에 못 미침. 보수 강도와 보호 구간 지시에 따른 결과."
-->
