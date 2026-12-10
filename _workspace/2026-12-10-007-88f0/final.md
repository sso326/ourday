# OUR DAY v1 도메인 설계 결정

`components.md`의 컴포넌트 나누기와 데이터 주인을 정한 결정이다. 결정마다 맥락, 결정, 결과, 버린 대안, 보안·개인정보 영향을 적는다. 기술 제품 선택은 여기서 하지 않는다.

## ADR-001 컴포넌트를 하는 일 기준으로 10개로 나눈다

- **Status**: Accepted (2026-12-10, [Q2])

### Context

두 사람이 첫 조각을 함께 만든 뒤 Unit을 나눠 각자 자기 폴더에서 동시에 만들기로 했다. Unit마다 담당자는 한 명이고 Unit끼리는 공유 접점으로만 이어진다(`aidlc/spaces/default/intents/261208-ourday-v1/inception/practices-discovery/team-practices.md`). 개발 시간은 주 10~20시간이다. 요구사항은 FR1~FR13에 걸치고 공개 순서가 R1~R4로 나뉜다(`aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`).

### Decision

서버 쪽 7개(GuestIdentity, GardenPresence, GardenRecords, PhotoSharing, GardenOperations, AdminAccess, DataRetention)와 화면 쪽 3개(GuestApp, AdminConsole, VenueScreen)로 나눈다. 기능 하나가 대체로 한 서버 쪽 컴포넌트 안에서 끝나게 한다.

### Consequences

- 꽃 심기, 사진, 실시간 접속처럼 공개 시점이 다른 기능이 서로 다른 컴포넌트에 있어 R1~R4 순서대로 붙이기 쉽다.
- 서버 쪽 컴포넌트가 7개라 공유 접점이 늘어난다. 하객 확인(GuestIdentity)과 관리자 확인(AdminAccess)이 거의 모든 컴포넌트에 걸린다.
- 배포 단위 수는 따로 정한다. 10개를 한 앱에 폴더로 나눠 담을 수도 있다.
- 보안: 비밀값(하객 접근 정보, 복구 코드)을 다루는 곳이 GuestIdentity 하나, 관리자 확인이 AdminAccess 하나로 모여 접근 권한 테스트(FR11.2, NFR2) 범위가 분명해진다.

### Alternatives Rejected

- `docs/ARCHITECTURE.md`의 논리 구성 6개: 그림·실시간·저장처럼 기술 층으로 나뉘어 꽃 심기 하나가 세 컴포넌트에 걸친다. 담당자가 다른 두 Unit을 같은 기능 때문에 함께 고쳐야 한다.
- 크게 3개(하객, 관리, 실시간): 공유 접점은 가장 적지만 하객 쪽 하나가 FR1~FR10 대부분을 맡아 두 사람이 나눠 만들 수 없다.

## ADR-002 꽃에 붙는 메시지는 GardenRecords가 꽃과 함께 갖는다

- **Status**: Accepted (2026-12-10, [Q3])

### Context

메시지는 꽃 하나에 하나만 붙고 선택이다(FR6.1). 관리자가 숨기고 되돌린다(FR7). Festival 축하 액자에도 나온다(FR9.2). 하객을 지우면 꽃과 메시지가 함께 사라진다(FR11.3).

### Decision

FlowerMessage를 GardenRecords가 Flower와 함께 갖는다. 숨기기와 다시 보이기는 GardenRecords가 받는 관리 명령이다. 숨긴 메시지 본문은 하객용·액자용 읽기에서 뺀다.

### Consequences

- 꽃 심기와 메시지 쓰기가 한 컴포넌트 안에서 끝나 동시성 규칙(자리 충돌, 한 사람 한 송이)을 한곳에서 시험한다.
- 액자를 그리는 GuestApp과 VenueScreen이 GardenRecords와 PhotoSharing 두 곳에서 읽어 합친다.
- 보안: 숨긴 메시지를 내보내지 않는 규칙(FR7.2, FR9.5)을 지키는 곳이 GardenRecords 하나다. 메시지는 글자 그대로 저장하고 화면에서 HTML로 해석하지 않는다(FR6.4).

### Alternatives Rejected

- 메시지 컴포넌트를 따로 둔다: 숨기기와 액자 읽기가 한곳에 모이지만 꽃과 메시지를 함께 심는 흐름과 함께 지우는 흐름이 두 컴포넌트에 걸친다.

## ADR-003 하객 기록 삭제는 DataRetention이 주인 컴포넌트를 차례로 불러 진행한다

- **Status**: Accepted (2026-12-10, [Q4])

### Context

관리자는 요청 받은 하객의 기록을 7일 안에 지운다(FR11.3, NFR7). 2028-02-27 뒤에는 모든 하객 기록과 사진을 지운다(FR10.3). 그 하객의 데이터는 GuestIdentity, GardenRecords, PhotoSharing, GardenPresence에 흩어져 있고 사진 파일은 데이터베이스 밖 파일 저장소에 있다. User Stories 리뷰(R-05)는 요청 받은 날과 지운 날을 남기라고 했다.

### Decision

DataRetention이 접속 끊기 → 꽃·메시지 → 사진 → 신원 순서로 각 주인 컴포넌트에 삭제를 요청한다. 각 삭제는 여러 번 실행해도 결과가 같다. 진행 단계, 요청 받은 날, 지운 날을 DeletionRecord에 남긴다. 신원을 맨 마지막에 지워 닉네임이 모든 화면에서 사라진 뒤에 다시 쓸 수 있게 한다.

### Consequences

- 각 컴포넌트는 "이 하객 것 지우기"와 "모두 지우기" 두 가지만 내놓으면 된다.
- 중간에 실패해도 어디까지 지웠는지 보이고 같은 요청을 다시 실행할 수 있다.
- DataRetention이 서버 쪽 네 컴포넌트를 알아야 한다.
- 개인정보: DeletionRecord에는 닉네임·메시지를 담지 않는다. 지운 하객 ID만 남아 아무 기록도 가리키지 않는다.

### Alternatives Rejected

- 데이터베이스 연쇄 삭제: 코드는 짧지만 사진 파일처럼 데이터베이스 밖에 있는 것은 따로 챙겨야 하고 컴포넌트끼리 데이터베이스 관계로 묶여 데이터 주인 규칙이 깨진다.
- 알림을 보내 각자 지우기: 서로 몰라도 되지만 하나가 실패했을 때 알아채기 어렵고 7일 처리 확인이 어렵다.

## ADR-004 정원 모드와 사진 받기 스위치는 GardenOperations 한 곳에 둔다

- **Status**: Accepted (2026-12-10, [Q5])

### Context

정원 모드(평소, Festival, Memory Garden)는 꽃 심기, 사진 올리기, 하객 화면을 모두 바꾼다(FR9, FR10.2). 사진 받기 멈춤(FR8.6)도 관리자가 바꾸는 운영 스위치다. 결혼식 당일에는 Festival 끄기·켜기만 하는 배포 동결 기간이다(team-practices Deployment).

### Decision

GardenOperations가 GardenSettings(모드, 사진 받기 스위치, 바꾼 사람과 때, 되돌리기 시한)와 WeddingInfo(예식 정보 설정값)를 갖는다. 다른 컴포넌트는 읽기만 한다. 모드가 바뀌면 접속 중인 모든 기기에 알린다.

### Consequences

- 당일 관리자가 바꾸는 값이 한곳에 있어 관리 화면 모드 탭이 한 컴포넌트만 부른다.
- GardenRecords와 PhotoSharing이 쓰기를 받을 때마다 GardenOperations를 읽는다. 자주 읽는 값이라 기능 설계에서 읽는 방식(매번, 알림으로 받아 두기)을 정한다.
- 보안: 모드 변경은 관리자 확인 뒤에만 하고 누가 언제 바꿨는지 남긴다(FR11.2).

### Alternatives Rejected

- 사진 받기 스위치를 PhotoSharing에 둔다: 사진 기능은 혼자 완결되지만 관리 화면이 운영 스위치를 두 곳에서 읽고 바꿔야 한다.

## ADR-005 v1 기록에는 정원 구분값을 두지 않는다

- **Status**: Accepted (2026-12-10, [Q6])

### Context

`docs/DATA_MODEL.md`는 "Use wedding_id as the scope boundary for wedding-owned records."라고 한다. `aidlc/spaces/default/memory/project.md`는 멀티테넌시를 초기 MVP 범위에서 뺀다. v1에는 정원이 하나뿐이다. team-practices는 데이터 구조를 더하는 방향으로만 바꾸라고 한다.

### Decision

v1의 어떤 데이터에도 정원 구분값(wedding_id)을 두지 않는다. 정원은 하나로 본다.

### Consequences

- 모든 조회와 권한 규칙이 단순해진다.
- 나중에 다른 커플로 넓히려면 구분값을 더하는 변경이 필요하다. 더하는 방향의 변경이라 팀 규칙 안에서 할 수 있다.
- `docs/DATA_MODEL.md`의 원칙과 다르다. 이 결정은 v1에만 적용하고 문서 원문은 고치지 않는다.
- 보안: 정원끼리 데이터가 섞일 위험은 정원이 하나라 생기지 않는다. 하객끼리의 권한(자기 기록만 고치기)은 하객 ID로 지킨다(NFR2).

### Alternatives Rejected

- 모든 기록에 구분값을 붙인다: 넓힐 길이 열리지만 v1에서 쓰지 않는 값이 모든 조회와 권한 규칙에 들어가 실수할 곳이 늘어난다.

## ADR-006 아바타 위치는 저장하지 않는다

- **Status**: Accepted (2026-12-10, [Q7])

### Context

같은 브라우저로 다시 들어오면 같은 하객으로 이어진다(FR3.5). 화면 설계 G2는 아치를 지나면 카메라가 내 꽃으로 간다고 그렸다. 움직임은 2초 안에 다른 하객에게 보여야 한다(FR4.2).

### Decision

위치는 GardenPresence의 접속 중 상태(PresenceSession)로만 두고 저장하지 않는다. 다시 들어오면 늘 아치 앞에서 시작하고 꽃이 있으면 카메라가 내 꽃으로 간다.

### Consequences

- 움직임마다 데이터베이스에 쓰지 않아 쓰기 비용이 들지 않는다(NFR4).
- GardenPresence는 데이터베이스 없이 실시간 메시지 서비스만 쓴다.
- 개인정보: 하객이 어디에 서 있었는지는 남지 않는다.

### Alternatives Rejected

- 마지막 자리에서 다시 시작한다: 위치를 주기적으로 저장해야 해 쓰기가 늘고 삭제 대상도 늘어난다.

## ADR-007 축하 액자 순서는 화면이 한 바퀴마다 섞는다

- **Status**: Accepted (2026-12-10, [Q8])

### Context

Festival 축하 액자에는 숨기지 않은 메시지와 승인된 사진이 8초마다 번갈아 나온다(FR9.2, 화면 설계 G12·V1). 하객 50명이 남기면 한 바퀴에 몇 분이 걸린다.

### Decision

GuestApp과 VenueScreen이 받은 목록을 한 바퀴마다 섞어 모두 한 번씩 보여 준다. 새로 들어온 것은 다음 바퀴에 섞는다. 서버는 순서를 정하지 않는다.

### Consequences

- 서버 쪽에 액자 전용 상태가 없다. GardenRecords와 PhotoSharing은 목록만 내준다.
- 하객 휴대폰과 큰 화면의 순서가 서로 다를 수 있다.
- 보안: 목록에는 숨긴 메시지와 승인 전 사진이 처음부터 없다(FR9.5).

### Alternatives Rejected

- 남긴 순서대로: 늦게 온 하객은 Festival 중에 한 번도 안 나올 수 있다.
- 최신 것부터: 먼저 남긴 하객의 메시지가 뒤로 밀린다.

## ADR-008 팀 문서의 보안 원칙을 컴포넌트 책임으로 옮긴다

- **Status**: Accepted (2026-12-10, [Q1])

### Context

`docs/ARCHITECTURE.md`와 `docs/DATA_MODEL.md`는 믿을 수 없는 입력, 서버 검증과 횟수 제한, 행 단위 권한, 비공개 사진 저장소와 서명된 주소, 하객 접근 정보의 만료·취소, 관리자 계정을 정해 두었다. 두 사람은 [Q1]에서 다섯 가지 모두 맞다고 했다.

### Decision

- 입력 검증과 횟수 제한은 데이터 주인 컴포넌트가 한다: 닉네임은 GuestIdentity, 메시지는 GardenRecords, 사진은 PhotoSharing, 움직임은 GardenPresence.
- 모든 데이터는 주인 컴포넌트를 거쳐서만 읽고 쓴다. 데이터베이스의 행 단위 권한은 이 규칙을 데이터베이스에서도 한 번 더 막는다.
- 사진은 PhotoSharing이 비공개 저장소에 두고 승인된 것만 짧게 유효한 서명된 주소로 내보낸다.
- 하객 접근 정보와 복구 코드는 GuestIdentity가 해시만 저장하고 만료·취소 규칙을 둔다.
- 관리 기능은 모두 AdminAccess 확인 뒤에만 실행한다.

### Consequences

- 접근 권한 테스트 네 종류(다른 하객 기록 고치기, 숨긴 메시지 받기, 승인 전 사진 받기, 관리 기능 직접 호출)를 각 주인 컴포넌트 단위로 쓸 수 있다.
- 서비스 권한 키 같은 서버 비밀값은 서버 쪽 컴포넌트만 쓴다. GuestApp, AdminConsole, VenueScreen에는 들어가지 않는다(NFR3, `aidlc/spaces/default/memory/project.md` Forbidden).

### Alternatives Rejected

- 데이터베이스 행 단위 권한만 믿고 화면이 데이터베이스를 직접 부른다: 코드는 줄지만 횟수 제한, 닉네임 정규화, 모드 확인 같은 규칙을 데이터베이스 권한만으로 표현하기 어렵다.
- 서버 검증만 하고 행 단위 권한은 두지 않는다: 서버 코드에 실수가 하나 있으면 막을 곳이 없다.

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/domain-design-questions.md`: [Q1]~[Q8]
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR1~FR13, NFR1~NFR7
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: US1.1~US8.2, 리뷰 R-05
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/practices-discovery/team-practices.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`: G2, G12, V1, A6
- `docs/ARCHITECTURE.md`, `docs/DATA_MODEL.md`, `aidlc/spaces/default/memory/project.md`

## Assumptions & Open Questions

- [assumption] GardenRecords와 PhotoSharing이 모드를 읽는 방식(매번 읽기, 알림으로 받아 두기)은 기능 설계에서 정한다고 보았다.
- Unresolved: 실시간 메시지 서비스와 데이터베이스 제품, 그리고 10개 컴포넌트를 몇 개의 배포 단위로 묶을지. NFR·인프라 설계와 Units Generation에서 정한다.

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-10-007-88f0
metrics:
  char_in: 7592
  char_out: 7589
  change_rate: 0.1%
  self_check: 6/6
  grade: B
categories:  # before → after
  C-11 연결어미 뒤 쉼표: 3 → 0
  A-18 관형절 중첩: 2 → 2 (보수 강도, ADR 서술 정확도 우선으로 유지)
  C-2 연속 불릿: ADR 서식(Consequences·Alternatives Rejected) 구조상 의미 있는 나열이라 유지
  D·H·I 관용구·접속사·형식명사: 0 → 0
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅
  - S1 잔존 0건: ✅
  - 인공 표현 추가 없음: ✅
highlights:
  - id: C-11
    before: "GardenPresence에 흩어져 있고, 사진 파일은 데이터베이스 밖 파일 저장소에 있다."
    after: "GardenPresence에 흩어져 있고 사진 파일은 데이터베이스 밖 파일 저장소에 있다."
  - id: C-11
    before: "따로 챙겨야 하고, 컴포넌트끼리 데이터베이스 관계로 묶여 데이터 주인 규칙이 깨진다."
    after: "따로 챙겨야 하고 컴포넌트끼리 데이터베이스 관계로 묶여 데이터 주인 규칙이 깨진다."
  - id: C-11
    before: "숨기기와 액자 읽기가 한곳에 모이지만, 꽃과 메시지를 함께 심는 흐름과"
    after: "숨기기와 액자 읽기가 한곳에 모이지만 꽃과 메시지를 함께 심는 흐름과"
residual_findings: A-18(S2) 2건 — 보수 강도에서 문장 분리 시 결정 근거 서술이 흐려질 수 있어 유지
grade_reason: "B — S1 0건, S2 잔존 1종(2건), 자체검증 6항 통과. 원문이 이미 짧은 평서문 위주라 변경률 0.1%로 A 등급 구간(10~25%) 밖. 보존 목록 전부 원형 유지."
-->
