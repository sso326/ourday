# U2 하객 입장 완성 데이터 모양

U2가 쓰거나 더하는 데이터의 모양이다. 아래 YAML이 원본이고 그 아래 글은 YAML을 옮긴 요약이다.

U2는 새 데이터 주인이 아니다. 하객 신원 데이터(Guest, GuestCredential, RecoveryLockout)의 주인은 GuestIdentity이고 U1이 표를 만들었다(`aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`, `inception/contract-design/contract-summary.md` C1). U2는 같은 데이터에 재입장, 복구 코드, 잠금 동작을 더한다(`inception/units-generation/unit-of-work.md` U2). 정원 접속(PresenceSession)의 주인은 GardenPresence이고 U2는 인원 제한 규칙만 더한다. 예식 정보(WeddingInfo)는 U3 값을 읽기만 한다.

규칙 번호(BRx.y)는 같은 폴더의 `rules.md`에 있다.

```yaml
entities:
  - name: GuestCredential
    owner: GuestIdentity (U1이 표를 만들었다. U2는 kind recovery의 발급과 확인 규칙을 더한다)
    description: 하객 한 명의 비밀값 해시. 브라우저 접근 정보(browser)와 복구 코드(recovery) 두 종류다
    stored: true
    attributes:
      - { name: credentialId, type: identifier, required: true, unique: true, notes: 서버가 만든 불투명 ID. 복구 코드의 "코드 번호"로 하객 앱에 알려 준다(BR3.6) }
      - { name: guestId, type: reference, required: true, references: Guest.guestId }
      - { name: kind, type: enum, required: true, allowed: [browser, recovery] }
      - { name: secretHash, type: text, required: true, unique: true, notes: "browser는 U1 방식(SHA-256). recovery는 서버 비밀 키로 만든 HMAC-SHA256(BR3.2)" }
      - { name: issuedAt, type: timestamp, required: true }
      - { name: expiresAt, type: timestamp, required: false, notes: 보관 기한 끝(2028-02-27 24시 한국 시각). U1의 접근 정보 만료 규칙과 같다 }
      - { name: revokedAt, type: timestamp, required: false, notes: 새 복구 코드를 받으면 옛 코드에 적는다(BR3.3). 하객 삭제 때 U1이 적는다 }
    constraints:
      - 한 guestId에 kind recovery이고 revokedAt이 비어 있는 행은 0개 또는 1개다(BR3.3)
      - recovery 원문은 BR3.1 형식이다. 원문은 저장하지 않는다(BR3.2)
      - 표 구조는 더하는 방향으로만 바꾼다(team.md Deployment). U2는 이 표에 열을 더하지 않는다
    relationships:
      - { to: Guest, cardinality: "N:1", direction: GuestCredential -> Guest }

  - name: RecoveryLockout
    owner: GuestIdentity (U1이 모양만 만들었다. 규칙은 U2다)
    description: 한 기기의 복구 코드 연속 실패 기록과 잠금
    stored: true
    attributes:
      - { name: lockKey, type: text, required: true, unique: true, notes: 서버 비밀 키로 만든 HMAC-SHA256(잠금용 쿠키 값)(BR5.1) }
      - { name: failedCount, type: integer, required: true, default: 0, min: 0, max: 4, notes: 5가 되는 순간 잠그고 0으로 되돌린다(BR5.2) }
      - { name: lockedUntil, type: timestamp, required: false, notes: 비어 있거나 지났으면 잠기지 않은 것이다 }
    constraints:
      - 같은 lockKey의 실패 횟수는 원자적으로 올린다(BR5.2)
      - 맞는 코드가 들어오면 failedCount 0, lockedUntil 비움(BR5.3)
      - 하객과 이어지지 않는다. 하객 삭제(C7 identity.delete)는 이 표를 하객별로 지울 수 없다. 보관 기한 뒤 전체 삭제(scope all) 때 모두 지운다
    relationships: []

  - name: DeviceLockCookie
    owner: U2
    description: 기기를 가리는 잠금용 쿠키. 하객 신원과 상관없다
    stored: false (브라우저 쿠키. 서버는 lockKey 해시만 저장한다)
    attributes:
      - { name: value, type: text, required: true, notes: "서버가 만든 무작위 값 256비트. HttpOnly, Secure, SameSite=Lax, Path=/" }
      - { name: expires, type: timestamp, required: true, notes: 보관 기한 끝과 같다 }
    constraints:
      - 복구 코드 입력 요청에서만 읽고 만든다(BR5.1). 다른 요청은 이 쿠키를 보지 않는다
      - 형식이 맞지 않는 값은 없는 것으로 보고 새로 만든다
    relationships:
      - { to: RecoveryLockout, cardinality: "1:0..1", direction: DeviceLockCookie -> RecoveryLockout (lockKey로) }

  - name: StoredRecoveryCode
    owner: U2 (하객 앱)
    description: 복구 코드 원문을 받은 브라우저 저장 공간에 둔 값([Q1] A)
    stored: false (브라우저 저장 공간. 서버는 모른다)
    attributes:
      - { name: guestId, type: reference, required: true, references: Guest.guestId }
      - { name: credentialId, type: reference, required: true, references: GuestCredential.credentialId }
      - { name: code, type: text, required: true, notes: BR3.1 형식 8자 }
      - { name: savedAt, type: timestamp, required: true }
    constraints:
      - 지금 하객의 guestId와 같고 서버가 알려 준 지금 코드 번호와 credentialId가 같을 때만 보인다(BR3.6)
      - 한 브라우저에 하객별로 하나만 둔다. 같은 하객의 새 값이 오면 바꾼다
    relationships:
      - { to: GuestCredential, cardinality: "N:1", direction: StoredRecoveryCode -> GuestCredential }

  - name: GardenAdmission
    owner: GardenPresence (U1 코드 안에 U2가 규칙을 더한다, [Q5] A)
    description: 정원에 함께 있는 하객 수와 상한. 저장하지 않는 접속 중 상태다
    stored: false
    attributes:
      - { name: maxGuests, type: integer, required: true, default: 50, min: 1, notes: 설정값(BR6.4) }
      - { name: guestCount, type: integer, required: true, min: 0, notes: 지금 정원에 있는 서로 다른 하객 수. C10 PresenceSnapshot.count와 같다. venue 연결은 세지 않는다 }
    constraints:
      - guestCount는 maxGuests를 넘지 않는다(BR6.1)
      - 자리 확인과 차지는 한 번에 한다(BR6.1)
      - 끊긴 하객의 자리는 남겨 두지 않는다(BR6.2)
    relationships:
      - { to: PresenceSession, cardinality: "1:0..50", direction: GardenAdmission -> PresenceSession }

  - name: ConnectionStatus
    owner: U2 (하객 앱)
    description: 하객 앱이 보이는 실시간 연결 상태. C4 statusChip 상태와 같다
    stored: false
    attributes:
      - { name: state, type: enum, required: true, allowed: [connected, reconnecting, disconnected] }
      - { name: disconnectedSince, type: timestamp, required: false, notes: reconnecting이 된 시각. 30초가 지나면 disconnected(BR7.3) }
      - { name: nextAttemptAt, type: timestamp, required: false, notes: 다음 다시 연결 시각. 10초 간격(BR7.2) }
    constraints:
      - connected는 U1이, reconnecting과 disconnected는 U2가 보인다(C4)
      - 서버가 이유를 알리고 닫은 연결은 이 상태가 아니라 이유별 화면으로 간다(BR7.5)
    relationships: []

  - name: WeddingInfo
    owner: GardenOperations (U3). U2는 읽기만 한다
    description: 예식 날짜, 장소, 청첩장 주소, 보관 기한, 삭제 요청 연락 창구(C2)
    stored: true (U3)
    attributes:
      - { name: weddingDate, type: date, required: true }
      - { name: venueName, type: text, required: true }
      - { name: invitationUrl, type: url, required: true, notes: https만 연다(BR2.3) }
      - { name: retentionUntil, type: date, required: true, notes: 개인정보 안내에 보인다(BR1.3) }
      - { name: deletionContact, type: text, required: true, notes: 개인정보 안내에 보인다(BR1.3). 2026-12-11 문구 결정(X-10) }
    constraints:
      - U2는 바꾸지 않는다(BR2.5)
      - 하객 앱은 처음 받은 값을 기기에 저장해 끊긴 동안 쓴다(BR2.1)
    relationships: []
```

## 요약

- **GuestCredential**: U1이 만든 표다. U2는 복구 코드(kind recovery)를 8자 형식으로 만들고, 서버 비밀 키를 섞은 해시로 저장하고, 하객당 하나만 살아 있게 한다. 열은 더하지 않는다.
- **RecoveryLockout**: U1이 모양만 만든 표다. U2가 잠금용 쿠키의 해시를 열쇠로 연속 실패를 세고 10분 잠근다. 하객과 이어지지 않아 하객 한 명 삭제로는 지울 수 없고, 보관 기한 뒤 전체 삭제 때 지운다.
- **DeviceLockCookie**: 기기를 가리는 잠금용 쿠키다. 서버는 해시만 저장한다.
- **StoredRecoveryCode**: 복구 코드 원문을 받은 브라우저에만 저장한 값이다. 코드 번호(credentialId)로 지금도 쓰이는 코드인지 가린다.
- **GardenAdmission**: 정원 인원 상한(기본 50)과 지금 하객 수다. 저장하지 않는다.
- **ConnectionStatus**: 하객 앱의 연결 상태 칩이다. 다시 연결 중과 끊김을 U2가 보인다.
- **WeddingInfo**: U3의 예식 정보를 읽기만 한다.
