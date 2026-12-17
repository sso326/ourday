# U5 사진 업무 규칙

U5가 지키는 규칙이다. 아래 YAML이 원본이고 맨 아래 표는 YAML을 옮긴 것이다. 시각은 모두 UTC로 저장한다. 모든 서버 동작은 계약의 공통 결과 모양 `Result`로 답하고 예외를 던지지 않는다(contract-summary.md 공통 모양). 화면 문구는 한국어만 쓴다(NFR5).

근거 문서: `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`(G11, A4), `functional-design-questions.md` [Q1]~[Q5].

```yaml
rules:
  # ── BR1 올리기를 받을 수 있는 때 ──
  - id: BR1.1
    statement: 사진 올리기와 하객 쪽 사진 읽기는 하객 확인을 맨 먼저 통과해야 한다
    category: authorization
    applies_to: 하객 쪽 U5 서버 동작 전부(올리기, 승인된 사진 모음, 내 대기 수)
    trigger: 하객 요청이 들어온다
    logic: >
      C1 getGuestFromRequest로 하객을 확인한다. 실패하면 다른 검사를 하지 않고 그 오류(NO_CREDENTIAL, CREDENTIAL_REVOKED, CREDENTIAL_EXPIRED)를 돌려준다.
      Photo.guestId에는 확인이 준 guestId만 넣는다. 요청 본문에 든 하객 ID는 읽지 않는다
    violation: 401 성격의 오류로 거절하고 아무것도 저장하지 않는다
    source: [NFR2, FR8.4]

  - id: BR1.2
    statement: Memory Garden 모드에서는 사진을 받지 않는다
    category: policy
    applies_to: 사진 올리기
    trigger: 하객 확인과 같은 올리기 확인(BR2.4)을 지나 새로 저장할 올리기
    logic: >
      C2 getGardenState()를 읽어 mode가 memory이면 MODE_CLOSED로 거절한다(retryable false).
      Festival 모드(festival)와 평소(normal)에는 받는다. 정원 상태를 읽지 못하면 INTERNAL(retryable true)로 거절한다(받는 쪽으로 추측하지 않는다)
    violation: MODE_CLOSED, 아무것도 저장하지 않는다
    source: [FR10.2]

  - id: BR1.3
    statement: 사진 받기 스위치가 꺼져 있으면 사진을 받지 않는다
    category: policy
    applies_to: 사진 올리기
    trigger: BR1.2를 통과한 올리기
    logic: >
      같은 GardenState의 photoUploadsOpen이 거짓이면 UPLOADS_CLOSED로 거절한다(retryable false).
      스위치는 올리기를 받는 그 순간의 값으로 판단한다. 이미 저장이 끝난 사진은 스위치를 꺼도 그대로 남는다.
      다시 켜면 다음 올리기부터 받는다
    violation: UPLOADS_CLOSED, 아무것도 저장하지 않는다
    source: [FR8.6, AC5.3.2, AC5.3.3]

  - id: BR1.4
    statement: 올리기 검사는 정해진 순서로 하고, 앞 검사에서 거절되면 뒤 검사를 하지 않는다
    category: policy
    applies_to: 사진 올리기
    trigger: 올리기 요청
    logic: >
      하객 확인(BR1.1) → 같은 올리기인지(BR2.4) → 모드(BR1.2) → 사진 받기 스위치(BR1.3) → 동의(BR2.1) → 1분 5장(BR2.3) → 서버 전체 자리(BR2.7) → 파일 받기와 형식·크기(BR2.2) → 줄이기·정리(BR3) → 저장(BR2.5).
      동의까지와 1분 5장은 파일보다 앞에 오는 uploadKey·consent만으로 판단하고, 파일은 자리를 얻은 뒤에만 읽는다(BR2.7).
      같은 올리기 확인을 하객 확인 바로 뒤에 둔다. 이미 저장된 사진을 다시 시도하면, 그사이 스위치가 꺼졌거나 1분 5장이 찼어도 처음 결과를 그대로 돌려받는다.
      파일 내용을 읽는 검사(형식, 크기)는 파일을 다 받은 뒤에 하지만, 요청 크기가 10MB를 넘는 것이 보이면 다 받기 전에 끊는다
    violation: 해당 없음(순서 규칙)
    source: [FR8.2, FR8.6, FR8.7, FR10.2]

  # ── BR2 올리기 검사와 저장 ──
  - id: BR2.1
    statement: 동의를 받지 않은 올리기는 받지 않는다
    category: validation
    applies_to: 사진 올리기, 사진 시트의 "사진 고르기" 버튼
    trigger: 올리기 요청, 동의 체크 상태가 바뀜
    logic: >
      화면: 동의 체크 전에는 "사진 고르기"를 누를 수 없고 "동의해 주시면 올릴 수 있어요"를 보인다.
      서버: 요청에 동의 표시(consent: true)가 없으면 CONSENT_REQUIRED로 거절한다(화면 우회 대비).
      받은 시각을 Photo.consentedAt에 남긴다. 동의는 사진 한 장마다 받는다. 올리기에 성공하거나 시트를 닫으면 동의 체크를 비운다.
      실패한 사진을 다시 시도하는 동안에는 그 사진의 동의가 유지된다
    violation: CONSENT_REQUIRED(retryable false)
    source: [FR8.1, AC5.1.1]

  - id: BR2.2
    statement: 하객은 한 장 10MB 이하의 JPG·PNG·HEIC를 고를 수 있고, 서버는 JPEG·PNG만 받는다
    category: validation
    applies_to: 사진 올리기(화면과 서버 둘 다)
    trigger: 사진을 고름(화면), 올리기 요청(서버)
    logic: >
      화면: 고른 원본 파일을 줄이기 전에 먼저 본다. 10MB를 넘으면 "10MB가 넘는 사진이에요. 다른 사진을 골라 주세요",
      JPG·PNG·HEIC가 아니면 "JPG, PNG, HEIC 사진만 올릴 수 있어요"를 보이고 보내지 않는다.
      HEIC는 브라우저가 읽어 JPEG로 바꿀 수 있을 때만 보낸다. 브라우저가 HEIC를 읽지 못하면 "이 브라우저에서는 이 사진을 올릴 수 없어요. 다른 사진을 골라 주세요"를 보이고 보내지 않는다(인프라 설계 [Q2] B, 문구는 Proposed).
      서버: 받은 파일이 10MB를 넘으면 TOO_LARGE, 파일 앞부분의 형식 표시가 JPEG·PNG가 아니면(HEIC 포함) INVALID_FORMAT으로 거절한다. 서버는 HEIC를 바꾸지 않는다.
      파일 이름 확장자나 브라우저가 붙인 형식 값은 믿지 않고 파일 내용으로 판단한다. 장수 제한은 없다(1분 5장만 BR2.3)
    violation: TOO_LARGE 또는 INVALID_FORMAT(둘 다 retryable false)
    source: [FR8.2, AC5.1.2]

  - id: BR2.3
    statement: 한 하객이 1분 안에 저장한 사진이 5장이면 6번째는 받지 않는다
    category: constraint
    applies_to: 사진 올리기, PhotoUploadCount
    trigger: 동의 검사(BR2.1)를 통과한 올리기. 파일을 읽기 전이다(BR2.7)
    logic: >
      그 하객의 PhotoUploadCount에서 지금부터 60초 안의 저장 성공 시각을 센다. 5개면 RATE_LIMITED로 거절한다(retryable true).
      저장에 성공한 사진만 센다. 실패하거나 거절된 올리기, 같은 uploadKey의 재시도는 세지 않는다.
      한 하객의 올리기는 차례로 처리해 동시에 온 올리기가 함께 5장을 넘지 못하게 한다.
      서버 메모리에만 두므로 서버 한 대 안에서만 지켜지고, 서버를 다시 띄우면 0부터 센다
    violation: RATE_LIMITED, 화면은 "잠시 뒤 다시 올려 주세요"
    source: [AC5.1.5]

  - id: BR2.4
    statement: 같은 올리기를 다시 보내도 사진은 한 장만 남는다
    category: constraint
    applies_to: Photo.uploadKey
    trigger: 올리기 요청
    logic: >
      화면은 사진 한 장을 고를 때 uploadKey(16~64자, 추측하기 어려운 값)를 만들고, 그 사진을 다시 시도할 때 같은 키를 보낸다.
      서버는 (하객, uploadKey)로 이미 저장된 Photo를 찾는다. 있으면 아무것도 새로 만들지 않고 성공으로 답한다(새로 세지도 않는다).
      응답은 처음 올리기 성공과 같은 모양({ alreadyUploaded: true, myPendingCount })이다. 그사이 사진이 승인·거절됐어도 photoId와 상태는 담지 않는다(BR5.1, BR5.4).
      저장소도 (guestId, uploadKey)가 하나뿐이도록 막아, 같은 키의 요청 두 개가 동시에 와도 하나만 남는다. 늦은 쪽도 같은 성공 응답을 받는다.
      다른 하객의 같은 키는 서로 상관없다
    violation: 오류가 아니라 처음 결과를 돌려준다
    source: [FR8.7, AC5.1.4]

  - id: BR2.5
    statement: 파일을 먼저 저장하고, 파일 저장이 끝난 뒤에 사진 기록을 남긴다
    category: policy
    applies_to: 사진 저장
    trigger: 모든 검사와 줄이기를 통과한 올리기
    logic: >
      1) photoId를 만들고 화면용 파일과 축소판을 비공개 저장소에 쓴다. 하나라도 실패하면 이미 쓴 것을 지우고 STORAGE_UNAVAILABLE(retryable true)로 답하고 기록을 남기지 않는다.
      2) 파일 저장이 끝나면 C1 getGuest로 그 하객이 아직 있는지 다시 확인한다. 그사이 하객이 지워졌으면 파일을 지우고 CREDENTIAL_REVOKED로 답한다(하객 삭제 단계 BR6.1이 이미 지나간 뒤 사진이 남지 않게).
         있으면 Photo 기록(status pending)을 데이터베이스에 쓴다. 이 확인과 쓰기는 U5 삭제 단계와 같은 하객별 차례(BR2.3의 하객별 처리 순서)를 지나므로, 같은 하객의 삭제 단계와 겹치지 않는다.
      3) 기록 쓰기가 실패하면 방금 쓴 두 파일을 지우고 INTERNAL(retryable true)로 답한다.
      4) 기록이 써지면 PhotoUploadCount에 저장 시각을 더하고 성공을 돌려준다.
      이 순서라 대기 목록에 있는 사진은 언제나 파일이 있다. 파일만 남는 경우는 BR2.6이 다룬다
    violation: 실패 단계에 맞는 오류를 돌려주고 반쯤 저장된 상태를 남기지 않는다
    source: [FR8.3, FR8.7]

  - id: BR2.6
    statement: 기록 없이 남은 사진 파일은 지우되, 못 지우면 로그로 알린다
    category: policy
    applies_to: PhotoFile
    trigger: BR2.5의 3)에서 파일 지우기가 실패함
    logic: >
      지우기가 실패하면 그 objectKey를 로그(photos.orphan_file, 하객 닉네임·파일 내용 없이)에 남긴다.
      남은 파일은 어떤 Photo도 가리키지 않으므로 어느 화면에도 나오지 않는다. 전체 삭제(BR6.2)가 사진 저장소의 모든 파일을 지울 때 함께 지워진다
    violation: 해당 없음(정리 규칙)
    source: [FR8.7, NFR4]

  - id: BR2.7
    statement: 서버 전체에서 파일을 받고 처리하는 사진 수에 상한을 두고, 자리를 얻은 뒤에만 파일을 읽는다
    category: constraint
    applies_to: 사진 올리기(파일 받기, 형식 확인, 변환, 줄이기, 사진 정보 삭제)
    trigger: 1분 5장 검사(BR2.3)를 지난 올리기
    logic: >
      서버 한 대가 실시간 정원도 함께 맡으므로, 사진이 메모리를 다 써서 정원까지 멈추는 일을 막는다.
      화면은 요청 본문에 uploadKey와 consent를 파일보다 앞에 싣는다. 서버는 이 두 값만 먼저 읽고 BR1.4의 앞 검사(하객 확인부터 1분 5장까지)를 한다. 파일은 아직 읽지 않는다.
      그다음 서버 전체 자리(2장)를 얻어야 파일을 읽기 시작한다. 자리를 얻은 요청만 파일을 메모리에 받고 처리하며, 저장이 끝나거나 실패하면 자리를 돌려준다.
      자리가 없으면 파일을 읽지 않은 채 10초까지 기다린다. 기다리는 요청도 서버 전체 2개까지다. 기다리는 자리마저 차 있거나 10초가 지나면 UPLOAD_BUSY(retryable true)로 바로 거절한다.
      자리를 얻은 뒤 파일을 다 받는 데는 60초까지만 기다린다. 60초 안에 파일이 다 오지 않으면 더 받지 않고, 아무것도 저장하지 않은 채 자리를 돌려주고 UPLOAD_BUSY(retryable true)로 답한다. 느리거나 멈춘 올리기 두 개가 자리를 계속 붙잡아 다른 하객이 올리지 못하는 일을 막는다(2026-12-15 U5 Unit 끝 검토에서 두 사람 결정).
      그래서 메모리에 올라오는 파일은 언제나 2장 이하다. 수치는 인프라 설계 infrastructure-specification.md "사진 처리의 메모리"에 있다
    violation: UPLOAD_BUSY, 화면은 "올리지 못했어요"와 "다시 시도"(BR7.3)
    source: [FR8.7, NFR4]

  # ── BR3 화면용 사진 만들기 ──
  - id: BR3.1
    statement: 저장하는 사진은 언제나 JPEG다
    category: calculation
    applies_to: PhotoFile.format
    trigger: 사진 저장 전
    logic: >
      브라우저가 고른 사진을 JPEG로 바꿔 보낸다([Q5] B). PNG의 투명한 부분은 흰 바탕으로 채운다. HEIC도 브라우저가 바꾼다(BR2.2).
      서버는 받은 파일이 PNG면 JPEG로 바꾼 뒤 저장한다. HEIC는 받지 않으므로 바꾸지 않는다(인프라 설계 [Q2] B)
    violation: 바꾸지 못하면 INVALID_FORMAT(retryable false)으로 거절한다(깨진 파일 등)
    source: [AC5.1.3, FR8.3]

  - id: BR3.2
    statement: 저장하는 사진의 긴 변은 1600px 이하이고, 작은 사진을 늘리지는 않는다
    category: calculation
    applies_to: PhotoFile, Photo.width, Photo.height
    trigger: 사진 저장 전
    logic: >
      브라우저가 긴 변을 1600px 이하로 줄여 보낸다. 가로세로 비율은 그대로다. 사진 정보의 회전 표시를 먼저 적용해 바로 선 모습으로 줄인다.
      서버는 받은 사진의 긴 변이 1600px을 넘으면 다시 줄인다(브라우저를 믿지 않는다). 1600px 이하면 크기를 바꾸지 않는다.
      서버는 같은 사진에서 긴 변 400px 이하의 축소판 JPEG도 만들어 함께 저장한다(인프라 설계 [Q4] A). 축소판도 늘리지 않고, 사진 정보를 지운다(BR3.3).
      사진 모음 격자는 축소판을, 크게 보기와 큰 화면(C9)은 화면용 사진을 쓴다
    violation: 해당 없음(계산 규칙)
    source: [AC5.1.3, FR8.3]

  - id: BR3.3
    statement: 저장하는 사진에는 위치 정보를 포함한 사진 정보가 남지 않는다
    category: policy
    applies_to: PhotoFile.metadata
    trigger: 사진 저장 전
    logic: >
      서버가 저장 직전에 사진 정보(EXIF 전부, 위치 정보 포함)를 지운다. 브라우저가 이미 지웠더라도 서버가 다시 지운다.
      회전 표시는 BR3.2에서 이미 그림에 적용했으므로 지워도 사진 방향이 바뀌지 않는다
    violation: 지우지 못하면 저장하지 않고 INTERNAL(retryable true)로 답한다
    source: [AC5.1.3, NFR2]

  - id: BR3.4
    statement: 원본 사진은 남기지 않는다
    category: policy
    applies_to: 사진 저장 전체
    trigger: 사진 저장
    logic: >
      저장소에는 화면용 JPEG와 그 축소판만 쓴다. 받은 파일(PNG 등)은 변환한 뒤 어디에도 쓰지 않고 메모리에서 버린다([Q1] A)
    violation: 해당 없음
    source: [FR8.3, NFR4]

  # ── BR4 관리자 검토 ──
  - id: BR4.1
    statement: 사진 검토와 사진 받기 스위치는 관리자 확인을 통과해야 한다
    category: authorization
    applies_to: 관리 쪽 U5 서버 동작 전부(사진 목록, 승인, 거절, 승인 취소, 스위치, 기록 수)
    trigger: 관리 요청
    logic: >
      C6 requireAdmin을 맨 먼저 부른다. 실패하면 NOT_ADMIN 또는 SESSION_EXPIRED를 그대로 돌려주고 다른 일을 하지 않는다.
      하객 접근 정보로는 절대 통과하지 않는다
    violation: NOT_ADMIN 또는 SESSION_EXPIRED
    source: [FR8.4, FR8.6, NFR2]

  - id: BR4.2
    statement: 사진 상태는 정해진 길로만 바뀐다
    category: constraint
    applies_to: Photo.status
    trigger: 관리자가 승인, 거절, 승인 취소(내리기), 다시 승인을 누른다
    logic: >
      대기 → 승인(승인), 대기 → 거절(거절), 승인 → 거절(내리기), 거절 → 승인(다시 승인)만 있다([Q2] A).
      승인이 되면 approvedAt을 그 시각으로, 거절이 되면 approvedAt을 비운다. reviewedAt과 reviewedBy는 바뀔 때마다 고친다.
      이미 그 상태인 사진에 같은 동작을 다시 하면 아무것도 바꾸지 않고 지금 상태를 성공으로 돌려준다(두 번 누름, 재시도).
      거절·승인 상태에서 대기로 돌아가는 길은 없다. 없는 photoId면 NOT_FOUND다.
      요청의 to가 approved나 rejected가 아니거나 photoId 모양이 틀리면 INVALID_INPUT이다. 승인 동작에 대한 승인처럼 이미 그 상태인 경우는 INVALID_INPUT이 아니라 성공이다.
      같은 사진에 두 관리자가 동시에 다른 동작을 하면 나중에 저장된 쪽이 남는다(관리자는 두 사람뿐)
    violation: NOT_FOUND, 또는 입력이 틀리면 INVALID_INPUT(retryable false)
    source: [FR8.4, AC5.2.2]

  - id: BR4.3
    statement: 승인한 사진은 다음 읽기부터 하객과 큰 화면에 보인다
    category: policy
    applies_to: 승인된 사진 모음(하객 시트, C9)
    trigger: 승인 또는 다시 승인
    logic: >
      승인은 저장되는 즉시 승인된 사진 모음의 다음 읽기에 들어간다. 따로 만들어 두는 목록이나 캐시는 없다.
      하객 화면은 사진 시트를 열 때와 열어 둔 동안 30초마다 새로 읽는다(BR5.5). 실시간 알림은 보내지 않는다(C3, [Q3] B).
      그래서 AC5.2.2와 FR8.4의 "바로 보인다"는 이미 열린 시트에서 최대 30초 늦을 수 있다. 새로 여는 시트에는 바로 보인다. 두 사람이 [Q3]에서 고른 편차다
      내리기(승인 → 거절)도 같은 방식으로 다음 읽기부터 빠진다. 이미 받은 서명된 주소는 유효 시간이 끝날 때까지 열릴 수 있다
    violation: 해당 없음
    source: [FR8.4, AC5.2.2]

  - id: BR4.4
    statement: 거절하거나 내린 사진도 기록과 파일을 남긴다
    category: policy
    applies_to: Photo, PhotoFile
    trigger: 거절, 내리기
    logic: >
      거절은 상태만 바꾸고 파일을 지우지 않는다. 관리 화면 거절 묶음에서 다시 볼 수 있고 다시 승인할 수 있다([Q2] A).
      기록과 파일은 그 하객을 지울 때(BR6.1)나 보관 기한 뒤 전체 삭제(BR6.2) 때 지운다
    violation: 해당 없음
    source: [FR8.4, FR11.3]

  - id: BR4.5
    statement: 관리 화면의 사진 받기 스위치는 U3의 값을 바꾸고 읽는다
    category: policy
    applies_to: 사진 받기 스위치(A4)
    trigger: 관리자가 멈추기 또는 다시 받기를 누른다
    logic: >
      C2 setPhotoUploadsOpen(adminId, open)을 부른다. 값의 주인은 U3이고 U5는 따로 저장하지 않는다.
      바뀐 값은 U3이 C3 garden.state.changed로 하객 화면에 알린다. 하객 사진 시트는 이 알림이나 다음 정원 상태 읽기로 올리기 부분을 감추거나 다시 보인다(BR7.2).
      이미 그 값이면 그대로 성공이다
    violation: U3이 돌려준 오류를 그대로 돌려준다
    source: [FR8.6, AC5.3.1, AC5.3.3]

  # ── BR5 사진 내보내기 ──
  - id: BR5.1
    statement: 승인 전과 거절된 사진은 어떤 하객과 큰 화면에도 보내지 않는다. 올린 하객 본인도 마찬가지다
    category: authorization
    applies_to: 하객 쪽 응답 전부, C9 listApprovedPhotos
    trigger: 하객 요청, U6·U7의 C9 읽기
    logic: >
      하객 쪽과 C9로 나가는 사진 정보는 status가 approved인 Photo만 담는다. 대기·거절 사진의 photoId, 주소, 크기, 올린 시각은 어느 응답에도 넣지 않는다.
      올리기 성공 응답에도 photoId, 상태, 서명된 주소를 넣지 않는다(alreadyUploaded와 내 대기 수만).
      Festival(U6)과 Memory Garden(U7)은 C9만 읽으므로 같은 규칙을 따른다
    violation: 해당 없음(응답을 만드는 규칙)
    source: [FR8.4, FR8.5, FR9.5, NFR2, AC5.2.1, AC5.2.3]

  - id: BR5.2
    statement: 관리자에게는 모든 상태의 사진을 보인다
    category: authorization
    applies_to: 관리 화면 사진 목록(A4)
    trigger: BR4.1을 통과한 관리 요청
    logic: >
      대기·승인·거절 묶음별로 목록과 개수를 준다. 각 사진에 서명된 주소, 올린 하객 닉네임(C1 getGuest), 올린 시각을 담는다.
      대기 묶음은 오래된 것부터, 승인·거절 묶음은 최근 검토한 것부터 보인다
    violation: 해당 없음
    source: [FR8.4, AC5.2.2]

  - id: BR5.3
    statement: 사진 파일은 짧게 유효한 서명된 주소로만 읽을 수 있다
    category: authorization
    applies_to: PhotoFile, SignedPhotoUrl
    trigger: 사진 주소를 응답에 담을 때
    logic: >
      저장소는 공개 읽기를 막는다. 응답에는 서명된 주소와 만료 시각만 담는다.
      유효 시간은 짧게 둔다. 다만 하객 시트의 30초 새로 읽기와 U6 큰 화면 액자 한 바퀴보다 길어야 한다(contract-summary.md C9 열린 항목).
      같은 사진을 새로 읽을 때마다 주소가 바뀌면 브라우저가 사진을 매번 다시 받으므로, 주소는 정해진 시간 구간마다 한 번만 바뀐다.
      주소는 지금이 속한 10분 구간의 시작 시각으로 서명하고 유효 시간을 15분으로 준다(인프라 설계 [Q3] A). 그러면 같은 구간 안에서는 주소가 같고, 받은 주소는 언제나 5분 넘게 남는다. 미래 시각으로는 서명하지 않는다. 화면용 사진과 축소판에 같은 규칙을 쓴다.
      화면도 같은 photoId의 주소가 아직 만료 전이면 그림을 다시 불러오지 않는다(BR5.5).
      주소에는 하객 닉네임이나 원래 파일 이름이 들어가지 않는다(objectKey는 photoId로 만든다)
    violation: 서명 없이 열면 저장소가 거절한다. 주소를 만들지 못하면 STORAGE_UNAVAILABLE(retryable true)
    source: [FR8.3, AC5.2.4]

  - id: BR5.4
    statement: 하객은 자기 대기 사진의 개수만 볼 수 있다
    category: authorization
    applies_to: 사진 시트의 "확인을 기다리는 사진 n장"
    trigger: 사진 시트 열기, 새로 읽기, 올리기 성공
    logic: >
      서버는 요청한 하객 자신의 status pending 사진 수만 돌려준다. 사진 자체나 다른 하객의 수는 주지 않는다.
      거절된 사진은 이 수에서 빠질 뿐 거절 사실을 따로 알리지 않는다
    violation: 해당 없음
    source: [FR8.4, NFR2, AC5.2.1]

  - id: BR5.5
    statement: 사진 시트는 열 때와 열어 둔 동안 30초마다 승인된 사진 모음을 새로 읽는다
    category: policy
    applies_to: PhotoSheet
    trigger: 시트 열기, 30초 타이머, 시트가 다시 화면에 보임
    logic: >
      시트를 열면 승인된 사진 모음과 내 대기 수를 읽는다. 열어 둔 동안 30초마다 다시 읽는다([Q3] B).
      하객에게 주는 모음은 최근에 승인한 사진 200장까지다. 그보다 오래된 승인 사진은 하객 시트에서만 빠지고, 관리 화면(BR5.2)과 C9(BR8.1)은 그대로 모두 준다. 한 번 읽을 때 서명하는 주소 수를 묶어 두려는 것이다(2026-12-15 U5 Unit 끝 검토에서 두 사람 결정).
      시트를 닫거나 앱이 가려지면 타이머를 멈추고, 다시 보이면 바로 한 번 읽고 타이머를 다시 시작한다.
      새로 읽기가 실패하면 지금 모음을 그대로 두고 다음 30초에 다시 시도한다. 받은 서명된 주소가 만료되기 전에 다음 읽기가 새 주소를 준다.
      새로 읽은 목록에서 이미 보이는 사진은 주소가 같으면 그림을 다시 불러오지 않는다(BR5.3). 격자 칸은 화면에 들어올 때 그림을 불러온다.
      격자 칸은 축소판을 쓰므로 시트 한 번에 받는 양이 작다(BR3.2). 월 전송량과 비용은 인프라 설계 infrastructure-specification.md에 있다
    violation: 해당 없음
    source: [AC5.2.2, FR8.4]

  # ── BR6 하객 삭제 ──
  - id: BR6.1
    statement: 하객 한 명을 지우면 그 하객의 사진 기록과 파일을 모두 지운다
    category: policy
    applies_to: C7 photos.photos 단계(order 50) deleteOne
    trigger: U3이 하객 삭제를 실행한다
    logic: >
      올리기와 같은 하객별 처리 순서에 들어가서, 그 하객의 올리기가 처리 중이면 끝난 뒤에 지운다(BR2.5 2).
      그 하객의 Photo를 모두 찾아 파일(화면용과 축소판)을 먼저 지우고 기록을 지운다. 상태(대기·승인·거절)와 상관없이 모두다.
      파일 하나를 지우지 못하면 그 자리에서 멈추고 STEP 실패로 답한다(STORAGE_UNAVAILABLE, retryable true). 이미 지운 파일·기록은 그대로 둔다.
      같은 하객으로 다시 실행하면 남은 것부터 지운다. 지울 것이 없으면 removed 0으로 성공한다(멱등).
      지운 사진은 다음 읽기부터 승인된 사진 모음과 관리 목록에서 빠진다. 지운 하객의 쓰기 횟수(PhotoUploadCount)도 지운다
    violation: STEP 실패를 돌려주고 U3이 C7 규칙대로 같은 deletionId로 이어 간다
    source: [FR11.3, AC8.2.1]

  - id: BR6.2
    statement: 전체 삭제는 모든 하객의 사진 기록과 사진 저장소의 모든 파일을 지운다
    category: policy
    applies_to: C7 photos.photos 단계 deleteAll
    trigger: U7이 보관 기한 뒤 scope all로 삭제를 요청한다
    logic: >
      BR6.1을 모든 Photo에 적용하고, 마지막으로 사진 저장소에 남은 파일(BR2.6의 기록 없는 파일 포함)을 모두 지운다.
      멱등이다. 다시 실행해도 남은 것만 지운다
    violation: BR6.1과 같다
    source: [FR11.3]

  # ── BR7 하객 화면 ──
  - id: BR7.1
    statement: 행동 모음의 "사진" 버튼은 Memory Garden이 아닐 때 보이고, 사진 아이콘이 승인되기 전에는 글자만 보인다
    category: policy
    applies_to: C4 actionDockButton "사진"
    trigger: 정원 상태가 바뀜, 앱 빌드
    logic: >
      visibleWhen은 mode가 memory가 아닐 때 참이다. 사진 받기 스위치가 꺼져도 버튼은 보인다(승인된 사진 모음은 계속 볼 수 있다).
      아이콘은 승인된 에셋만 쓴다(FR13.1). 사진 아이콘을 새로 만들어 두 사람이 승인하기 전에는 아이콘 없이 "사진" 글자만 보인다([Q4] C).
      그러려면 C4 계약의 아이콘을 선택 항목으로 바꿔야 한다(공유 계약 변경, 진용 확인)
    violation: 해당 없음
    source: [FR13.1, FR13.2, FR10.2]

  - id: BR7.2
    statement: 사진을 받지 않는 동안 사진 시트는 올리기 부분 대신 안내만 보인다
    category: policy
    applies_to: PhotoSheet 올리기 부분
    trigger: photoUploadsOpen이 거짓
    logic: >
      올리기 부분(동의, 사진 고르기) 대신 "지금은 사진을 받지 않습니다"를 보인다. 승인된 사진 모음과 내 대기 수는 그대로 보인다.
      스위치가 다시 켜지면(C3 garden.state.changed 또는 다음 상태 읽기) 올리기 부분이 다시 나온다.
      올리는 중에 스위치가 꺼져 서버가 UPLOADS_CLOSED로 답하면 같은 안내를 보인다
    violation: 해당 없음
    source: [FR8.6, AC5.3.1, AC5.3.3]

  - id: BR7.3
    statement: 올리기가 실패하면 이유를 알리고 같은 사진을 다시 시도할 수 있게 한다
    category: policy
    applies_to: PhotoSheet 상태 부분
    trigger: 올리기 요청이 실패하거나 응답이 오지 않음
    logic: >
      네트워크가 끊기거나 retryable true 오류면 "올리지 못했어요"와 "다시 시도"를 보인다. 다시 시도는 같은 사진, 같은 uploadKey로 보낸다(BR2.4).
      RATE_LIMITED면 "잠시 뒤 다시 올려 주세요", UPLOADS_CLOSED면 BR7.2, MODE_CLOSED면 시트를 닫는다(Memory Garden 화면으로 바뀐다).
      TOO_LARGE·INVALID_FORMAT·CONSENT_REQUIRED처럼 retryable false면 다시 시도를 보이지 않고 이유만 보인다.
      올리는 동안 진행 막대와 퍼센트를 보이고, 성공하면 "올렸어요. 두 사람이 확인한 뒤 정원에 보여요"와 늘어난 대기 수를 보인다
    violation: 해당 없음
    source: [FR8.7, AC5.1.4, AC5.1.5]

  # ── BR8 다른 Unit에 주는 읽기 (C9, C5) ──
  - id: BR8.1
    statement: 승인된 사진 목록(C9 listApprovedPhotos)은 승인된 사진만, 승인한 순서대로 준다
    category: policy
    applies_to: C9 listApprovedPhotos, 하객 사진 시트의 모음
    trigger: U6·U7의 읽기, 하객 시트 읽기
    logic: >
      status approved인 Photo를 approvedAt이 이른 순서로 준다(축하 액자의 섞기는 U6이 한다). 하객 시트는 같은 목록을 최근 승인 순으로 뒤집어 보인다.
      각 항목은 C9 ApprovedPhoto 모양(photoId, nickname, approvedAt, url, urlExpiresAt)이다. 닉네임을 찾지 못한 사진(삭제 진행 중)은 뺀다.
      서명된 주소를 하나라도 만들지 못하면 STORAGE_UNAVAILABLE(retryable true)로 답한다. U6은 사진 없이 메시지 액자만 돌린다
    violation: STORAGE_UNAVAILABLE
    source: [FR8.5, FR9.5]

  - id: BR8.2
    statement: 하객별 사진 수(C9 countPhotosByGuest)는 상태와 상관없이 센다
    category: calculation
    applies_to: C9 countPhotosByGuest, C5 guestRecordCount "사진"
    trigger: 관리 화면 하객 기록(A5)
    logic: >
      받은 하객 ID마다 그 하객의 Photo 수(대기·승인·거절 모두)를 준다. 사진이 없는 하객은 0이다.
      서버 시작 때 C5 guestRecordCount에 label "사진"으로 등록한다. 관리자 확인을 통과한 요청 안에서만 불린다(C5 rules)
    violation: 데이터베이스를 읽지 못하면 INTERNAL(retryable true)
    source: [FR11.3]

  # ── BR9 기록 ──
  - id: BR9.1
    statement: 서버 로그에는 닉네임, 원래 파일 이름, 사진 주소, 사진 내용을 남기지 않는다
    category: policy
    applies_to: U5 서버 로그 전부
    trigger: 로그를 남김
    logic: >
      로그에는 사건 이름(예 photos.upload_rejected, photos.store_failed, photos.orphan_file), photoId, guestId, 오류 코드, 크기 숫자만 남긴다.
      서명된 주소는 그 자체가 열쇠라 로그에 남기지 않는다
    violation: 해당 없음
    source: [NFR2]
```

## 규칙 요약

| ID | 규칙 | 종류 | 근거 |
|---|---|---|---|
| BR1.1 | 하객 쪽 동작은 하객 확인부터 | 권한 | NFR2, FR8.4 |
| BR1.2 | Memory Garden이면 MODE_CLOSED | 정책 | FR10.2 |
| BR1.3 | 사진 받기 스위치가 꺼져 있으면 UPLOADS_CLOSED | 정책 | FR8.6, AC5.3.2, AC5.3.3 |
| BR1.4 | 올리기 검사 순서 | 정책 | FR8.2, FR8.6, FR8.7, FR10.2 |
| BR2.1 | 동의 없으면 CONSENT_REQUIRED | 검증 | FR8.1, AC5.1.1 |
| BR2.2 | 10MB 이하 JPG·PNG·HEIC를 고름, HEIC는 브라우저가 바꿀 때만, 서버는 JPEG·PNG만 받음 | 검증 | FR8.2, AC5.1.2 |
| BR2.3 | 1분 5장, 저장 성공만 셈, 메모리 보관 | 제약 | AC5.1.5 |
| BR2.4 | 같은 uploadKey면 한 장만, 재시도 응답에 photoId·상태 없음 | 제약 | FR8.7, AC5.1.4 |
| BR2.5 | 파일 먼저, 하객이 아직 있는지 확인, 기록 나중, 기록 실패면 파일 지움 | 정책 | FR8.3, FR8.7 |
| BR2.6 | 기록 없는 파일은 지우고, 못 지우면 로그 | 정책 | FR8.7, NFR4 |
| BR2.7 | 서버 전체 자리(2장)를 얻은 뒤에만 파일을 읽음, 기다림도 2개까지, 넘으면 UPLOAD_BUSY | 제약 | FR8.7, NFR4 |
| BR3.1 | 저장은 언제나 JPEG | 계산 | AC5.1.3, FR8.3 |
| BR3.2 | 긴 변 1600px 이하, 늘리지 않음, 서버가 다시 확인, 400px 축소판도 저장 | 계산 | AC5.1.3, FR8.3 |
| BR3.3 | 위치 정보 포함 사진 정보를 서버가 지움 | 정책 | AC5.1.3, NFR2 |
| BR3.4 | 원본 남기지 않음, 화면용과 축소판만 | 정책 | FR8.3, NFR4 |
| BR4.1 | 관리 동작은 관리자 확인부터 | 권한 | FR8.4, FR8.6, NFR2 |
| BR4.2 | 상태는 대기→승인·거절, 승인↔거절만 | 제약 | FR8.4, AC5.2.2 |
| BR4.3 | 승인은 다음 읽기부터 보임(열린 시트는 최대 30초), 실시간 알림 없음 | 정책 | FR8.4, AC5.2.2 |
| BR4.4 | 거절해도 기록·파일 남김 | 정책 | FR8.4, FR11.3 |
| BR4.5 | 스위치는 U3 값을 바꾸고 읽음 | 정책 | FR8.6, AC5.3.1, AC5.3.3 |
| BR5.1 | 승인 전·거절 사진은 하객·큰 화면에 안 보냄 | 권한 | FR8.4, FR8.5, FR9.5, NFR2, AC5.2.1, AC5.2.3 |
| BR5.2 | 관리자에게는 모든 상태 | 권한 | FR8.4, AC5.2.2 |
| BR5.3 | 파일은 짧게 유효한 서명된 주소로만, 주소는 시간 구간마다 한 번 바뀜 | 권한 | FR8.3, AC5.2.4 |
| BR5.4 | 하객은 자기 대기 수만 | 권한 | FR8.4, NFR2, AC5.2.1 |
| BR5.5 | 시트는 열 때와 30초마다 새로 읽기 | 정책 | AC5.2.2, FR8.4 |
| BR6.1 | 하객 한 명 삭제: 파일 먼저, 기록 나중, 멱등 | 정책 | FR11.3, AC8.2.1 |
| BR6.2 | 전체 삭제: 모든 기록과 저장소 파일 | 정책 | FR11.3 |
| BR7.1 | 사진 버튼: Memory Garden 아닐 때, 아이콘 승인 전엔 글자만 | 정책 | FR13.1, FR13.2, FR10.2 |
| BR7.2 | 받기 멈춤이면 올리기 대신 안내 | 정책 | FR8.6, AC5.3.1, AC5.3.3 |
| BR7.3 | 실패 안내와 같은 키로 다시 시도 | 정책 | FR8.7, AC5.1.4, AC5.1.5 |
| BR8.1 | C9 목록: 승인 사진만, 승인 순 | 정책 | FR8.5, FR9.5 |
| BR8.2 | C9 하객별 수: 모든 상태 | 계산 | FR11.3 |
| BR9.1 | 로그에 닉네임·파일 이름·주소·내용 없음 | 정책 | NFR2 |

## Assumptions & Open Questions

- [assumption] 1분 5장은 저장 성공만 센다(Inferred, U4 BR3.3 선례). 서버 한 대 안에서만 지켜진다.
- [assumption] 같은 사진에 두 관리자가 동시에 다른 동작을 하면 나중 저장이 남는다(Inferred, 관리자 두 사람).
- 서명된 주소는 10분 구간 시작 시각으로 서명하고 15분 유효하게 준다. 그래서 같은 구간에는 같은 주소이고 받은 주소는 5분 넘게 남는다. 인프라 설계 [Q3]  A로 확정했다(2026-12-15). U6 액자 한 바퀴는 5분보다 짧아야 한다. U6 BR1.3에서 최대 36개 x 8초 = 288초로 지킨다.
- [assumption] 서버 전체 동시 사진 처리는 2장, 자리 기다림은 10초 이하(Proposed). 수치는 인프라 설계 infrastructure-specification.md를 따른다.
- 인프라 설계에서 정한 것(2026-12-15): 사진 파일은 Tigris에 둔다([Q1] A). 서버는 HEIC를 바꾸지 않고 브라우저 변환에만 맡긴다([Q2] B, BR2.2·BR3.1). 400px 축소판을 함께 저장한다([Q4] A, BR3.2).
- [assumption] 대기 묶음은 오래된 것부터, 승인·거절 묶음은 최근 검토한 것부터 보인다(Proposed, 화면 설계에 순서가 없다).
- U5는 서버 시작 때 데이터를 메모리에 올리지 않는다. 그래서 project.md의 "시작 때 못 읽으면 다시 시도하고 그 기능만 끈다" 규칙이 걸리는 시작 읽기가 없다. 요청마다 읽기가 실패하면 그 요청만 오류로 답한다.
