# U3 관리자 기본 기능 명세

관리자 로그인, 관리 화면 틀, 모드와 사진 받기 스위치의 서버 규칙, 하객 한 명 지우기를 만든다. 흐름과 상태 전환은 이 문서가 원본이다. 데이터 모양은 `entities.md`, 규칙은 `rules.md`가 원본이고 이 문서의 관계도와 규칙 요약은 거기서 옮겼다.

## 이 Unit이 만드는 스토리

스토리 원문과 수용 기준은 `inception/user-stories/stories.md`에 있다. U3 안의 차례는 US8.1 → 관리 화면 틀 → 정원 설정(US6.1·US7.1의 서버 규칙) → US8.2다(`unit-of-work-story-map.md`).

| 스토리 | U3 몫 | 다른 Unit 몫 |
|---|---|---|
| US8.1 관리자 로그인과 관리 기능 보호 | 전부. A1, 관리자 확인(C6), 관리 API 보호 | U4·U5는 자기 관리 API에서 C6을 부른다 |
| US6.1 Festival 켜고 끄기 | 모드 값, 바꾸기 규칙, 되돌리기, 알림(C2·C3) | U6이 A6 모드 화면과 Festival 화면을 만든다 |
| US7.1 Memory Garden으로 바꾸기 | 바꾸기 조건과 되돌릴 수 없음, 알림 | U6이 A6 버튼을, U7이 Memory Garden 화면을 만든다 |
| US8.2 하객 한 명 기록 지우기 | A5, 지우기 실행(C7), 지운 기록 | U1·U4·U5가 자기 데이터를 지우는 단계를 등록한다 |

## 흐름

### W1 관리자 로그인 (A1)

1. 관리자가 `/admin`을 연다. 세션이 있으면 W3 관리 홈으로 간다(BR5.2).
2. 없으면 A1 로그인 화면을 보인다. 가입과 비밀번호 찾기 링크는 없다(BR1.8).
3. 아이디와 비밀번호를 넣고 "로그인"을 누른다. 누르는 동안 버튼을 막아 두 번 보내지 않는다.
4. 서버는 출처를 확인하고(BR1.5) 잠금을 본 뒤(BR1.2) 비밀번호를 비교한다(BR1.1).
5. 맞으면 60일 세션 쿠키를 받고(BR1.3) 관리 홈으로 간다.
6. 틀리면 "아이디나 비밀번호가 맞지 않아요"를 보이고 아이디 칸은 그대로 둔다. 비밀번호 칸만 비운다.
7. 잠겼으면 "로그인을 잠시 막았어요. 15분 뒤에 다시 해 주세요"를 보인다. 서버가 비밀번호 비교를 이미 두 개 돌리고 있으면 "로그인 요청이 많아요. 잠시 뒤에 다시 해 주세요"를 보이고 입력은 그대로 둔다(BR1.1).
8. 서버에 닿지 못하면 "연결이 원활하지 않아요. 잠시 뒤 다시 해 주세요"를 보이고 입력은 그대로 둔다.

### W2 관리자 계정 만들기와 비밀번호 바꾸기 (서버 명령)

1. 첫 배포 뒤 운영자(진용)가 서버에서 계정 만들기 명령을 돌린다. 아이디와 표시 이름은 인자로, 비밀번호는 보이지 않는 입력으로 받는다(BR1.7).
2. 두 계정(신부, 진용)을 만든다. 세 번째는 만들지 않는다.
3. 비밀번호를 잊거나 휴대폰을 잃어버리면 같은 명령의 비밀번호 바꾸기를 돌린다. 그 계정의 세션이 모두 끊긴다.

### W3 관리 홈과 탭 (A2 틀)

1. 관리 홈 위쪽에 현재 모드 칩(평소 정원 / Festival 진행 중 / Memory Garden)과 지금 정원에 있는 하객 수(C10 접속 현황)를 보인다.
2. 아래에 탭을 놓는다(BR5.1). R1에서는 U3의 "하객" 탭만 있다. U4 "메시지", U5 "사진", U6 "모드" 탭은 그 Unit이 등록하면 생긴다. 휴대폰에서는 아래 탭, 노트북에서는 왼쪽 세로 메뉴다.
3. 모드 칩과 접속 수는 홈을 열 때와 탭을 바꿀 때 다시 읽는다. 실시간으로 받지는 않는다.
4. 관리 API가 NOT_ADMIN이나 SESSION_EXPIRED를 돌려주면 W1로 간다(BR5.2).
5. 위쪽 오른쪽에 "로그아웃"을 둔다(BR1.6).

### W4 모드 바꾸기 (A6 화면이 부르는 서버 동작)

A6 화면은 U6이 만든다. U3은 아래 세 가지 관리 API와 그 규칙을 만든다.

1. **모드 바꾸기**: A6이 바꿀 모드를 보낸다. 서버는 BR1.9를 통과한 뒤 GardenSettings를 잠그고(BR2.6) BR2.1·BR2.2로 판단한다.
2. 바뀌면 modeChangedAt, modeChangedBy를 남기고 Festival 시작·끝이면 1분 되돌리기를 연다(BR2.3). 저장이 끝나면 gardenStateChanged를 보낸다(BR2.5). 응답은 바뀐 GardenState다.
3. **되돌리기**: A6의 "되돌리기"가 부른다. 1분이 지났으면 UNDO_WINDOW_CLOSED이고 화면은 "되돌릴 수 있는 시간이 지났어요"를 보인다. Festival을 시작하고 1분 안에 "끝내기"를 눌러도 되돌리기와 같은 시작 취소가 되고 festivalEndedAt은 생기지 않는다(BR2.3).
4. **사진 받기 스위치**: A4 화면(U5)이 켜고 끈다(BR3.1). 바뀌면 같은 알림을 보낸다.
5. 하객 화면은 gardenStateChanged를 받아 10초 안에 바뀐다. 하객 화면을 바꾸는 일은 U1(평소)·U6(Festival)·U7(Memory Garden) 몫이다.

### W5 하객 기록 보기 (A5)

1. 관리자가 "하객" 탭을 연다. 서버는 BR1.9를 통과한 뒤 C1 listGuests와 등록된 기록 수 함수를 부른다(BR5.3).
2. 한 줄에 닉네임과 등록된 기록 수 칸(예: 꽃 1 · 메시지 1 · 사진 2)을 보인다. R1에는 U4·U5가 없어 닉네임만 보인다.
3. "이름으로 찾기"는 받은 목록 안에서 거른다.
4. 빈 목록: "아직 정원에 들어온 하객이 없어요". 불러오기 실패: "하객 목록을 불러오지 못했어요 [다시 불러오기]". 기록 수 일부 실패는 BR5.4.
5. 아래에 "지운 기록"을 두고 요청 받은 날, 지운 날, 7일 넘김 여부, 건너뛴 단계 여부, 끝나지 않은 기록의 "다시 시도"를 보인다. 닉네임은 보이지 않는다(BR4.6).

### W6 하객 한 명 지우기 (A5 → C7)

1. 관리자가 하객 한 줄을 누르면 그 하객의 기록 카드가 열린다. "삭제 요청 받은 날"(비울 수 있음)과 "이 하객 기록 지우기" 버튼이 있다.
2. 버튼을 누르면 확인 창(DeleteGuestDialog)을 띄운다. 지워지는 것(이름, 모습, 꽃, 메시지, 사진)을 다시 적고 7일이 지났으면 그것도 적는다(BR4.5). "지우기"와 "취소"가 있다.
3. "지우기"를 누르면 서버는 출처와 관리자를 확인하고(BR1.9) 입력을 확인한 뒤(BR4.1, BR4.5) DeletionRecord를 만들거나 이어 간다(BR4.3).
4. 등록된 단계를 차례로 돌린다(BR4.2). 먼저 접근 막기(U1)가 그 하객의 연결을 끊고 다른 하객 화면에서 그 하객의 아바타와 닉네임이 사라진다(AC8.2.3, U1 접근 막기 규칙).
5. 꽃·메시지(U4), 사진(U5) 단계가 등록돼 있으면 돌린다. 등록되지 않았으면 돌리지 않고 stepsSkipped에 남긴다(BR4.2). 마지막으로 신원 지우기(U1)가 닉네임을 다시 쓸 수 있게 한다(AC8.2.2).
6. 모두 끝나면 completedAt을 넣고 "지웠어요"를 보인 뒤 목록을 새로 읽는다. 건너뛴 단계가 있으면 "지웠어요. 꽃·메시지, 사진은 아직 저장하는 곳이 없어 건너뛰었어요"처럼 건너뛴 종류를 함께 보인다.
7. 단계 하나가 실패하면 멈추고(BR4.4) "일부만 지웠어요. 다시 시도해 주세요 [다시 시도]"를 보인다. 다시 시도는 같은 기록을 이어 간다.
8. 이미 지워진 하객이면 "이미 지운 하객이에요"를 보이고 목록을 새로 읽는다(BR4.7).

### W7 서버 시작과 조립

1. 서버가 시작할 때 예식 정보 환경 변수를 확인하고(BR3.3) GardenSettings를 읽거나 만든다(BR2.7).
2. U1의 삭제 단계 두 개와 다른 Unit의 단계, 탭, 기록 수 함수를 등록한다. 등록이 거절되면 서버를 띄우지 않는다(BR4.2, BR5.1).
3. 지금 `apps/web/server/main.ts`가 쓰는 고정된 평소 모드 정원 상태는 U3의 getGardenState로 바꾼다.
4. 하루에 한 번 끝난 세션과 잠금 기록을 지운다(BR1.6).

## 상태 전환

### 정원 모드(GardenSettings.mode)

```mermaid
stateDiagram-v2
  [*] --> normal: 처음 만들 때
  normal --> festival: Festival 시작 (1분 되돌리기)
  festival --> normal: Festival 끝내기 (1분 되돌리기, festivalEndedAt)
  normal --> memory: Memory Garden으로 (Festival 끝난 뒤나 2027-02-28부터)
  memory --> [*]
```

위 그림을 글로 옮겼다.

| 지금 | 요청 | 결과 | 규칙 |
|---|---|---|---|
| normal | festival | festival, 1분 되돌리기 | BR2.1, BR2.3 |
| normal | memory | festivalEndedAt이 있거나 2027-02-27T15:00:00Z 이후면 memory, 아니면 MODE_TRANSITION_NOT_ALLOWED | BR2.2 |
| festival(시작 1분 밖) | normal | normal, festivalEndedAt = 지금, 1분 되돌리기 | BR2.1, BR2.3 |
| festival(시작 1분 안) | normal | 시작 취소: 시작 전 mode와 festivalEndedAt으로, 되돌리기 닫힘 | BR2.3 |
| festival | memory | MODE_TRANSITION_NOT_ALLOWED | BR2.1 |
| memory | 어디든 | MODE_TRANSITION_NOT_ALLOWED | BR2.2 |
| 아무 모드 | 같은 모드 | 바꾸지 않고 성공, 알림 없음 | BR2.1 |
| 되돌리기 1분 안 | 되돌리기 | 바꾸기 전 mode와 festivalEndedAt으로 | BR2.3 |
| 되돌리기 1분 밖 | 되돌리기 | UNDO_WINDOW_CLOSED | BR2.3 |

### 관리자 세션(AdminSession)

```mermaid
stateDiagram-v2
  [*] --> active: 로그인 성공
  active --> expired: 60일 지남
  active --> revoked: 로그아웃 / 비밀번호 바꾸기
  expired --> [*]: 하루 한 번 정리
  revoked --> [*]: 하루 한 번 정리
```

- active: requireAdmin 통과. expired: SESSION_EXPIRED. revoked와 없음: NOT_ADMIN.

### 지운 기록(DeletionRecord)

```mermaid
stateDiagram-v2
  [*] --> running: 지우기 시작
  running --> completed: 등록된 단계 모두 끝남
  running --> stopped: 단계 하나 실패
  stopped --> running: 다시 시도 (같은 deletionId)
  completed --> [*]
```

- running과 stopped는 "끝나지 않은 기록"이다. 대상마다 하나뿐이다.
- stopped의 failedStep은 다시 시도가 성공하면 비운다.

## 데이터 관계 (entities.md에서 옮김)

```mermaid
erDiagram
  AdminAccount ||--o{ AdminSession : "로그인"
  AdminAccount ||--o{ DeletionRecord : "지우기 실행"
  AdminAccount |o--|| GardenSettings : "마지막으로 바꿈"
  GardenSettings ||--|| WeddingInfo : "getGardenState로 함께 나감"
  AdminLoginThrottle }o..o| AdminAccount : "loginIdKey로만 이어짐"
```

- DeletionRecord.subjectGuestId는 U1의 Guest를 가리키지만 하객을 지운 뒤에도 남는 값이라 관계선으로 잇지 않았다.
- WeddingInfo는 저장소가 아니라 설정이다.

## 규칙 요약 (rules.md에서 옮김)

- 로그인과 확인: BR1.1~BR1.10. 관리자 쿠키만 보고, 관리 API는 모두 /admin/api 아래에서 관리자 확인부터 한다.
- 모드: BR2.1~BR2.8. 정해진 길로만, Memory는 Festival 끝난 뒤나 결혼식 다음 날부터, Festival 시작·끝은 1분 되돌리기, 바뀌면 10초 안에 알림.
- 사진 받기 스위치와 예식 정보: BR3.1~BR3.4. 예식 정보는 R1에서 환경 변수로만.
- 지우기: BR4.1~BR4.9. 접근 막기 먼저, 실패하면 멈추고 같은 기록으로 이어 감, 요청 받은 날은 비울 수 있고 미래 날짜는 안 받음.
- 관리 화면: BR5.1~BR5.5.

## U3 관리 API (브라우저-서버)

모두 `/admin/api` 아래다(BR1.9). 쓰기는 출처를 확인한다(BR1.5). 모든 응답은 `Result` 모양을 따른다.

| 동작 | 종류 | 관리자 확인 | 하는 일 | 오류 |
|---|---|---|---|---|
| 로그인 | 쓰기 | 아니오 | BR1.1~BR1.3 | INVALID_LOGIN, LOCKED, LOGIN_BUSY |
| 로그아웃 | 쓰기 | 아니오(세션이 있으면 취소) | BR1.6 | 없음 |
| 나 | 읽기 | 예 | { adminId, displayName } | NOT_ADMIN, SESSION_EXPIRED |
| 관리 홈 요약 | 읽기 | 예 | 모드, 사진 받기, 접속 수, 탭 목록 | NOT_ADMIN, SESSION_EXPIRED |
| 모드 바꾸기 | 쓰기 | 예 | C2 changeMode | MODE_TRANSITION_NOT_ALLOWED |
| 되돌리기 | 쓰기 | 예 | BR2.3 | UNDO_WINDOW_CLOSED |
| 사진 받기 스위치 | 쓰기 | 예 | C2 setPhotoUploadsOpen | 없음 |
| 하객 목록 | 읽기 | 예 | C1 listGuests + 기록 수 | 없음(기록 수 실패는 BR5.4) |
| 하객 기록 지우기 | 쓰기 | 예 | C7 runGuestDeletion(scope one). 응답에 건너뛴 단계(stepsSkipped)를 더한다 | INVALID_INPUT, NOT_FOUND, STEP_FAILED |
| 지운 기록 목록 | 읽기 | 예 | DeletionRecord 최근 것부터, 건너뛴 단계 포함 | 없음 |

## 자동 테스트로 확인할 것

team.md Testing Posture의 네 가지 가운데 U3 몫이다. 공유 접점 테스트는 구현 전에 쓴다.

- 공유 접점: C6 requireAdmin의 세 결과(통과, NOT_ADMIN, SESSION_EXPIRED)와 하객 쿠키 거절, C2 세 함수의 결과와 오류, C5 등록(중복 거절, 순서), C7 실행(차례, 접근 막기 먼저, 실패하면 멈춤, 같은 기록으로 이어 감, 없는 단계는 건너뛰고 stepsSkipped에 남김, 두 번 지우기)
- 도메인 로직: BR1.1·BR1.2 경계(4번째, 5번째 실패, 15분 정각, 성공 뒤 초기화, 없는 아이디, 64자·65자 아이디, 동시 비교 세 번째 요청의 LOGIN_BUSY, 잠금 기록 1,000줄 넘김), BR2.1~BR2.3 표의 모든 줄(59초·60초·61초 되돌리기, 시작 59초·61초 뒤 끝내기, 2027-02-27T14:59:59Z·15:00:00Z Memory, 시작 취소 뒤 Memory 거절), BR4.5(빈 값, 오늘, 내일, 7일째, 8일째)
- 두 클라이언트 실시간: 모드를 바꾸면 두 하객 연결이 10초 안에 gardenStateChanged를 받음, 같은 모드 요청은 보내지 않음
- 접근 권한: 로그인 없이·하객 쿠키로·끝난 세션으로·다른 출처에서 모드 바꾸기, 되돌리기, 사진 받기 스위치, 하객 목록, 하객 지우기를 모두 거절(AC6.1.4, AC7.1.2, AC8.1.3). 가입·비밀번호 찾기 주소는 404(AC8.1.2)

## 공유 계약에 필요한 변경

U3 코드를 만들기 전에 공유 폴더에 써야 한다. 공유 접점을 바꾸는 PR이라 다른 한 사람이 확인한 뒤 병합한다(team.md Way of Working).

- C5 `admin-console-slots`와 C6 `admin-access`의 모양을 `shared/contracts/`에 새로 둔다. contract-summary.md에 정한 그대로다.
- C3 `GardenChannelApi`에 서버가 메시지를 보내는 함수가 없다. U3이 gardenStateChanged를, U4가 flowerPlanted를 보내려면 서버 메시지 보내기 함수를 더해야 한다(더하기만 하는 변경).
- C7 `requestedOn`을 `string | null`로 넓힌다([Q6] A).
- C6에 "관리 API와 관리자 확인이 필요한 연결은 /admin 아래에 둔다"를 적는다(BR1.9, [Q3] A).

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: US6.1, US7.1, US8.1, US8.2와 수용 기준
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`, `unit-of-work-story-map.md`: U3 범위와 Unit 안 차례
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C1, C2, C3, C5, C6, C7, C10
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: AdminAccess, GardenOperations, DataRetention, AdminConsole
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`: A1, A2, A5, A6
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/functional-design/rules.md`, `infrastructure-design/infrastructure-specification.md`
- `shared/contracts/*.ts`, `apps/web/server/main.ts`, `units/u1-first-slice/server/identity/deletion-steps.ts`
- `aidlc/spaces/default/memory/team.md`: Testing Posture, Way of Working
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/functional-design/functional-design-questions.md`: [Q1]~[Q6]

## Assumptions & Open Questions

- [assumption] 모드 바꾸기, 되돌리기, 사진 받기 스위치의 관리 API는 규칙을 가진 U3이 만들고 U5·U6 화면이 부른다고 보았다. contract-summary는 "U6의 A6이 부른다", "U5의 A4 화면이 부른다"고만 적었다.
- [assumption] 관리 홈 위쪽 요약은 모드와 접속 수만 보인다. 목업 A2의 "꽃 148송이 · 사진 대기 3장"은 C5에 그 수를 받을 자리가 없어 U4·U5가 요약 자리를 제안할 때 더한다.
- [assumption] A5에서 하객을 눌러 그 하객의 꽃·메시지·사진 내용을 보는 일(목업 A5)도 C5에 자리가 없다. R1에는 기록 수와 지우기만 보이고 내용 보기는 U4·U5 기능 설계에서 자리를 정한다.
- Unresolved: 위 "공유 계약에 필요한 변경" 네 가지.
- Unresolved: 큰 화면(V1) 연결을 관리자 확인으로 열 방법은 U6이 정한다(rules.md Assumptions).
- Unresolved: 전체 지우기를 자동으로 할지 관리자가 할지는 U7이 정한다(contract-summary C7 열린 질문).
- Unresolved: deletionContact 문구.

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-11-001-u3fd
metrics:
  char_in: 9659
  char_out: 9654
  change_rate: 0.3%
  self_check: 6/6
  grade: B
categories:  # before → after
  C-11 연결어미 뒤 쉼표: 4 → 0
  D-3 열거 도입 '다음과 같다': 1 → 0
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅
  - S1 잔존 0건: ✅
  - 인공 표현 추가 없음: ✅
highlights:
  - id: C-11
    before: "바뀌면 modeChangedAt, modeChangedBy를 남기고, Festival 시작·끝이면 1분 되돌리기를 연다(BR2.3)."
    after: "바뀌면 modeChangedAt, modeChangedBy를 남기고 Festival 시작·끝이면 1분 되돌리기를 연다(BR2.3)."
  - id: C-11
    before: "먼저 접근 막기(U1)가 그 하객의 연결을 끊고, 다른 하객 화면에서 그 하객의 아바타와 닉네임이 사라진다"
    after: "먼저 접근 막기(U1)가 그 하객의 연결을 끊고 다른 하객 화면에서 그 하객의 아바타와 닉네임이 사라진다"
  - id: C-11
    before: "지워지는 것(이름, 모습, 꽃, 메시지, 사진)을 다시 적고, 7일이 지났으면 그것도 적는다(BR4.5)."
    after: "지워지는 것(이름, 모습, 꽃, 메시지, 사진)을 다시 적고 7일이 지났으면 그것도 적는다(BR4.5)."
  - id: D-3
    before: "글로 옮기면 다음과 같다."
    after: "위 그림을 글로 옮겼다."
residual_findings:
  - lexical_diversity 낮음(z=-2.95): 명세 문서라 ID·식별자·용어 반복이 의미이므로 보존. 윤문 대상 아님.
  - J-2 따옴표 다수: 모두 화면 문구·계약 문구 인용이라 보존(지시에 따른 보존 대상).
  - C-2 연속 불릿: 설계 명세의 목록 구조라 보존(지시에 따른 보존 대상).
grade_reason: "B — S1 0건, 자체검증 6항 통과. 변경률 0.3%로 A 기준(10~25%)에 못 미치지만 원문이 이미 평이한 명세체라 보수 강도에서 고칠 곳이 적었다. 평서 -다체 그대로."
-->
