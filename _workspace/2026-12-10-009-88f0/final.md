# OUR DAY v1 작업 묶음(Unit)

Domain Design의 컴포넌트 10개를 Unit 7개로 묶었다. Unit 하나는 담당자 한 명이 자기 폴더에서 서버 쪽 코드, 하객 화면, 관리 화면 탭, 테스트를 함께 만드는 단위다. Unit끼리는 다른 Unit 폴더의 코드를 직접 가져다 쓰지 않고 U1이 고정하는 공유 접점을 거친다.

어떤 Unit을 먼저 만들지는 여기서 정하지 않는다. 의존 관계는 `unit-of-work-dependency.md`에 있고 순서는 Delivery Planning에서 정한다.

근거로 삼은 문서는 아래에 있다.

- 컴포넌트와 데이터 주인: `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/decisions.md`(ADR-001~ADR-008)
- 요구사항과 스토리: `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`
- 화면: `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`(G1~G14, A1·A2·A4·A5·A6, V1), `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/interaction-spec.md`
- 이번 단계 답: `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/units-generation-questions.md` [Q1]~[Q6]

## 정한 방식

- 첫 조각 하나와 기능 묶음 여섯 개로 나눈다([Q3]).
- 기능 Unit은 자기 하객 화면과 관리 화면 탭도 만든다. U1이 하객 앱 뼈대에 행동 모음 버튼 자리와 시트 자리를 열어 두고 U3이 관리 화면 틀에 탭 자리를 열어 둔다. 기능 Unit은 그 자리에 자기 화면을 끼운다([Q4], [Q5]).
- 배포는 웹 앱 하나로 한다. Unit은 같은 저장소 안의 폴더이고 `main`에 병합될 때 함께 배포된다([Q6]).
- 첫 조각에는 닉네임 정하기와 아바타 고르기가 들어간다([Q2]). `aidlc/spaces/default/memory/team.md`의 Walking Skeleton 문구("닉네임·아바타 고르기 ... 첫 조각에 넣지 않고")와 다르다. 두 사람이 팀 문서를 맞춰야 한다.
- 모든 Unit의 종류는 `service`다. 각 Unit이 서버 쪽 규칙(검증, 권한, 저장)을 갖고 같은 웹 앱 안에서 실행되기 때문이다.

## Unit 목록

| Unit ID | Directory | 이름 | 종류 | 배포 | 크기 | 담는 컴포넌트 |
|---|---|---|---|---|---|---|
| U1 | u1-first-slice | 첫 조각 | service | 웹 앱 하나에 포함 | L | GuestIdentity(등록·닉네임·아바타·브라우저 접근 정보 발급), GardenPresence, GuestApp 뼈대, 공유 접점 |
| U2 | u2-guest-entry | 하객 입장 완성 | service | 웹 앱 하나에 포함 | M | GuestIdentity(재입장·복구 코드·잠금), GuestApp(입장 보조 화면) |
| U3 | u3-admin-core | 관리자 기본 | service | 웹 앱 하나에 포함 | M | AdminAccess, GardenOperations, DataRetention(하객 한 명 삭제), AdminConsole 틀과 하객 탭 |
| U4 | u4-flowers-messages | 꽃·메시지 | service | 웹 앱 하나에 포함 | M | GardenRecords, GuestApp(꽃 화면), AdminConsole(메시지 탭) |
| U5 | u5-photos | 사진 | service | 웹 앱 하나에 포함 | M | PhotoSharing, GuestApp(사진 화면), AdminConsole(사진 탭) |
| U6 | u6-festival | Festival | service | 웹 앱 하나에 포함 | L | GuestApp(Festival 화면), AdminConsole(모드 탭), VenueScreen |
| U7 | u7-memory-garden | Memory Garden | service | 웹 앱 하나에 포함 | S | GuestApp(Memory Garden 화면), DataRetention(보관 기한 뒤 전체 삭제) |

GuestIdentity, GuestApp, AdminConsole, DataRetention은 여러 Unit에 걸친다. 데이터 주인은 바뀌지 않는다. GuestIdentity의 데이터(Guest, GuestCredential, RecoveryLockout)는 U1이 만들고 U2는 같은 데이터에 재입장과 복구 코드 동작을 더한다. 화면 컴포넌트(GuestApp, AdminConsole)는 데이터를 갖지 않으므로 화면 조각을 각 Unit이 나눠 만든다.

## U1 u1-first-slice 첫 조각

처음부터 끝까지 이어지는 가장 얇은 조각이고 두 사람이 함께 만든다. 청첩장 서비스의 정원 링크로 들어와 아치 앞에서 닉네임을 정하고 아바타를 고른 뒤 정원에 들어가 다른 하객이 움직이는 모습을 본다.

**만드는 것**

- 화면: G1 아치 앞 입장(처음). ArchEntryScene, EntrySheet, AvatarCustomizeSheet
- 화면: G4 정원 안. GardenViewport와 터치 이동, 다른 하객 아바타와 닉네임 표시, StatusChip의 연결됨 상태
- 하객 앱 뼈대: 화면 틀, ActionDock의 버튼 자리와 시트 자리(기능 Unit이 끼운다), 상단 버튼 자리(U2가 끼운다)
- 서버: 하객 등록. 닉네임 검증(2~8자, 앞뒤 공백 제거, 화면 글자 기준), 중복 판단(NFC, 대소문자 무시), 동시 등록 시 하나만 성공, 제안 이름(FR3.1~FR3.3)
- 서버: 승인된 아바타 구성만 받기(FR3.4)
- 서버: 브라우저 접근 정보 발급과 확인. 해시만 저장한다(ADR-008)
- 서버: 실시간 접속. 움직임 검증(세계 36x18 안의 갈 수 있는 칸), 횟수 제한, 2초 안에 다른 하객에게 전달, 하객당 아바타 하나(FR4.1, FR4.2, FR4.6, FR4.7)
- 공유 접점 고정: 하객 정보(하객 ID, 닉네임, 아바타, 하객 확인), 정원 상태의 모양(모드, 사진 받기 스위치, 예식 정보), 실시간 메시지 모양(접속, 움직임, 새 꽃, 모드 변경), 하객 앱 화면 자리, 하객 삭제 단계 접점
- 하객 삭제 단계 접점의 U1 쪽 구현: 그 하객의 신원·접근 정보 지우기, 그 하객의 연결 끊기

**맡지 않는 것**: 같은 브라우저 재입장과 복구 코드(U2), 예식 정보 시트(U2), 정원 가득 참과 다시 연결(U2), 관리자 기능(U3).

**구현 메모**

- 하객 아바타 그림(CHR-001~005)이 `assets/asset-catalog.json`에 `status: approved`로 올라가야 G1의 프리셋과 꾸미기를 보일 수 있다. 임시 그림은 쓰지 않는다(FR13.1). 첫 조각의 선행 조건이다.
- 정원 상태의 모양은 U1에서 고정하지만 값을 바꾸는 코드는 U3에 있다. U1은 평소 모드 하나만 읽는다.
- 첫 조각은 실기기 점검표(iPhone Safari·카카오톡, Android Chrome·카카오톡)로 확인한다(team-practices).
- 개발 서버는 `127.0.0.1`에만 바인드한다(NFR6).

## U2 u2-guest-entry 하객 입장 완성

R1 첫 공개에 필요한 나머지 하객 입장 동작이다.

**만드는 것**

- 화면: G2 아치 앞 입장(다시 옴), G3 코드로 이어 하기, G14 내 정보(복구 코드 다시 보기)
- 화면: G5 예식 정보 시트. InvitationButton, WeddingInfoSheet(게임 화면 밖에서 늘 열림, FR2.1)
- 화면: G1 EntrySheet 안의 개인정보 안내(저장하는 것, 보관 기간, 삭제 요청 방법, FR1.3)
- 화면: G6 연결 끊김, G7 정원이 가득 참, G8 정원을 불러오지 못함. StatusChip의 끊김·다시 연결 중 상태
- 서버: 같은 브라우저 재입장(FR3.5), 복구 코드 발급과 확인(FR3.6), 복구 코드 잠금(FR3.7, 제안값 5번·10분)
- 서버: 접속 50명 제한과 대기 안내(FR4.3), 끊긴 하객 30초 안에 정리(FR4.5), 다시 연결(FR4.4)

**구현 메모**

- 예식 정보는 U3의 정원 운영 설정(WeddingInfo)을 읽는다. 정원 서버가 멈춰도 보이도록 하객 앱 페이지에 함께 싣는다(FR1.4).
- 삭제 요청 연락 창구 문구는 아직 Unresolved다(requirements.md).

## U3 u3-admin-core 관리자 기본

관리자 두 명의 로그인, 정원 운영 설정, 하객 한 명 삭제다. 다른 관리 기능 Unit이 기대는 관리자 확인과 관리 화면 틀을 만든다.

**만드는 것**

- 화면: A1 관리자 로그인
- 화면: 관리 화면 틀(A2의 관리 홈과 탭 자리). 메시지·사진·모드 탭은 U4·U5·U6이 끼운다
- 화면: A5 하객 기록. AdminListRow, DeleteGuestDialog(요청 받은 날 입력)
- 서버: 관리자 로그인과 관리자 확인(FR11.1, FR11.2). 가입 화면 없음
- 서버: 정원 운영 설정. 모드 값(평소, Festival, Memory Garden)과 바꾸기 규칙, 되돌리기 시한, 모드 변경 알림, 사진 받기 스위치 값, 예식 정보 설정값(FR2.2, FR8.6, FR9.1, FR9.4, FR10.1)
- 서버: 하객 한 명 삭제. 각 Unit이 하객 삭제 단계 접점에 등록한 단계를 정해진 순서로 실행하고 DeletionRecord에 요청 받은 날·지운 날·진행 단계를 남긴다(FR11.3, FR11.4, NFR7, ADR-003)

**구현 메모**

- 모드를 바꾸는 화면(A6)은 U6이 만든다. U3은 모드를 바꾸는 서버 동작과 그 규칙을 갖는다.
- 하객 삭제는 U4·U5의 코드를 직접 부르지 않는다. U4·U5가 U1의 하객 삭제 단계 접점을 구현해 등록한다. U4·U5가 아직 없을 때는 U1의 단계(신원, 연결)만 실행된다.
- Domain Design 리뷰 R-01(삭제 중 접근 정보가 살아 있는 틈)과 R-02(하객 목록과 신원 삭제의 관리자 확인)는 두 사람이 위험으로 받아들였다. 이 Unit의 Functional Design에서 접근 정보를 먼저 취소할지, 하객 목록 조회를 관리자 확인 뒤에 둘지 정한다.

## U4 u4-flowers-messages 꽃·메시지

R1 목표(Should)인 꽃 심기와 메시지, 관리자 메시지 숨기기다.

**만드는 것**

- 화면: G9 꽃 심기. PlantFlowerSheet, ActionDock의 꽃 버튼
- 화면: G10 꽃 카드. FlowerCard(메시지는 글자로만 보인다, FR6.4)
- 화면: A2 메시지 탭(숨기기, 다시 보이기)
- 서버: 꽃 자리 360개와 채우는 순서, 한 사람 한 송이, 자리 충돌 처리, 자리가 다 찼을 때 거절(FR5.1~FR5.4)
- 서버: 메시지 쓰기와 고치기, 길이와 횟수 제한, 자기 메시지만(FR6.1~FR6.5)
- 서버: 메시지 숨기기와 다시 보이기, 숨긴 메시지 본문을 하객·액자 쪽으로 보내지 않기(FR7.1~FR7.3)
- 서버: Memory Garden 모드에서 쓰기 거절(FR10.2)
- 하객 삭제 단계 접점 구현: 그 하객의 꽃과 메시지 지우기

**구현 메모**

- 메시지 길이는 화면 설계의 60자와 요구사항 FR6.2의 100자가 다르다. Domain Design 리뷰 R-03이 지적했고 아직 두 사람이 정하지 않았다. 이 Unit의 Functional Design 전에 정해야 한다.
- 꽃 그림과 매화 나무 그림은 MISSING_ASSETS다(mockups.md). 승인 전에는 꽃 심기를 화면에 내보내지 않는다(FR13.2).

## U5 u5-photos 사진

R2의 사진 올리기와 관리자 검토다.

**만드는 것**

- 화면: G11 사진. PhotoSheet(동의, 올리기, 승인된 사진 모음, 받지 않음 안내)
- 화면: A4 사진 검토(승인, 거절, 승인 취소)와 사진 받기 스위치
- 서버: 동의 확인, 형식(JPG·PNG·HEIC)과 크기(10MB) 검사, 1분 5장 제한, 화면용 크기로 줄여 비공개 저장소에 저장, 같은 올리기 한 번만 저장(FR8.1~FR8.3, FR8.7)
- 서버: 승인 전 사진을 어떤 하객과 큰 화면에도 보내지 않기, 승인된 사진만 짧게 유효한 서명된 주소로 내보내기(FR8.4, FR8.5)
- 서버: 사진 받기 스위치가 꺼져 있거나 Memory Garden이면 올리기 거절(FR8.6, FR10.2)
- 하객 삭제 단계 접점 구현: 그 하객의 사진 기록과 저장소 파일 지우기

**구현 메모**

- 사진 받기 스위치의 값은 U3이 갖는다. U5는 그 값을 바꾸는 화면과 읽는 규칙을 만든다.
- 비공개 파일 저장소와 이미지 처리 도구는 NFR·인프라 설계에서 고른다.

## U6 u6-festival Festival

R3의 결혼식 당일 Festival이다.

**만드는 것**

- 화면: G12 Festival(하객). CelebrationFrame, 환영 화면, 축하 액자(한 바퀴마다 섞어 모두 한 번씩, ADR-007)
- 화면: A6 모드 탭. HoldToConfirmButton(길게 누르기), 5초 취소, 1분 되돌리기, Memory Garden 전환 버튼
- 화면: V1 예식장 큰 화면. VenuePanel(날짜·장소, 축하 액자, 꽃·접속 수, 입장 QR), 관리자 로그인한 기기에서만 열림(FR9.3)
- 동작: 모드가 바뀌면 이미 정원에 있는 하객 화면이 10초 안에 바뀐다(FR9.4)
- 동작: 숨긴 메시지와 승인 전 사진이 Festival에 나오지 않는다(FR9.5)
- 결혼식 전 시험(FR9.6, FR12.1, US6.4)에 쓸 점검표

**구현 메모**

- 축하 액자는 U4의 숨기지 않은 메시지 목록과 U5의 승인된 사진 목록을 읽는다.
- 큰 화면의 판 구성은 FR9.3의 "같은 내용"보다 넓다(Refined Mockups 리뷰 R-01, Domain Design 리뷰 R-03). 이 Unit의 Functional Design 전에 정해야 한다.
- Festival 그림(FES-001~003)은 MISSING_ASSETS다. 승인 전에는 해당 화면을 내보내지 않는다(FR13.2).

## U7 u7-memory-garden Memory Garden

R4의 결혼식 뒤 다시 보기와 보관 기한 뒤 삭제다.

**만드는 것**

- 화면: G13 Memory Garden. 정원 마지막 모습(꽃, 숨기지 않은 메시지, 승인된 사진) 보기 전용, 쓰기 버튼 없음
- 동작: 모드가 Memory Garden으로 바뀌면 하객 화면이 바뀐다(FR10.1)
- 서버: 보관 기한(2028-02-27) 뒤 모든 하객 기록과 사진 지우기. U3의 하객 삭제 순서를 하객 전체에 적용한다(FR10.3)

**구현 메모**

- Memory Garden으로 바꾸는 버튼은 U6의 모드 탭에 있다. U7은 하객 쪽 화면과 전체 삭제를 만든다.
- 전체 삭제를 자동으로 할지 관리자가 실행할지는 인프라 설계에서 정한다(Unresolved).
- 각 Unit의 하객 삭제 단계가 "모두 지우기"도 지원해야 한다(Domain Design 리뷰 R-04).

## 모든 Unit에 걸리는 규칙

- 화면과 코드에는 `assets/asset-catalog.json`에 `status: approved`로 있는 에셋만 쓴다. PR마다 자동 검사로 확인한다(FR13.1, team-practices Code Style). 이 검사는 CI 파이프라인 단계에서 만든다.
- 비밀값은 호스팅 플랫폼 환경 변수에만 둔다. 서비스 권한 키 같은 서버 비밀값은 브라우저로 가는 코드에 넣지 않는다(NFR3).
- 화면 문구는 한국어만 쓴다(NFR5).
- 자동 테스트 네 가지(공유 접점, 도메인 로직, 두 클라이언트 실시간, 접근 권한)는 해당 Unit이 자기 몫을 쓴다(team-practices Testing Posture).

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/units-generation-questions.md`: [Q1]~[Q6]
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/decisions.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR1~FR13, NFR1~NFR7
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: US1.1~US8.2, 스토리 지도
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/interaction-spec.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/practices-discovery/team-practices.md`, `aidlc/spaces/default/memory/team.md`

## Assumptions & Open Questions

- [assumption] Unit 크기(S/M/L)는 화면 수와 서버 규칙 수로 가늠한 상대값이다. 시간 추정은 Delivery Planning에서 한다.
- [assumption] 하객 삭제 단계 접점을 U1이 고정하면 U3은 U4·U5 없이도 만들고 시험할 수 있다고 보았다. 접점의 모양은 Contract Design에서 정한다.
- Unresolved: 첫 조각 범위를 두고 `aidlc/spaces/default/memory/team.md` Walking Skeleton 문구와 [Q2] 답이 다르다. 두 사람이 팀 문서를 맞춘다.
- Unresolved: 메시지 길이(60자와 100자), 큰 화면 판 구성. U4·U6의 Functional Design 전에 정한다.
- Unresolved: 호스팅 제품, 실시간 서비스, 저장소. NFR·인프라 설계에서 정한다.

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-10-009-88f0
metrics:
  char_in: 9648
  char_out: 9658
  change_rate: 0.5%
  self_check: 6/6
  grade: B
categories:  # before → after
  C-11 연결어미 뒤 쉼표: 2 → 0
  D-3 열거 도입 '아래와 같다': 1 → 0
  A-18 관형구 좌향 중첩: 1 → 0
  어휘 점검 '짚다': 1 → 0
  어휘 점검 '틈'(단발): 1 → 1 (둘 때 — 단발 사용)
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅
  - S1 잔존 0건: ✅
  - 인공 표현 추가 없음: ✅
highlights:
  - id: A-18
    before: "두 사람이 함께 만드는 가장 얇은 처음부터 끝까지의 조각이다."
    after: "처음부터 끝까지 이어지는 가장 얇은 조각이고 두 사람이 함께 만든다."
  - id: D-3
    before: "근거는 아래와 같다."
    after: "근거로 삼은 문서는 아래에 있다."
  - id: C-11
    before: "의존 관계는 `unit-of-work-dependency.md`에 있고, 순서는 Delivery Planning에서 정한다."
    after: "의존 관계는 `unit-of-work-dependency.md`에 있고 순서는 Delivery Planning에서 정한다."
  - id: 어휘 점검(짚다)
    before: "Domain Design 리뷰 R-03이 짚었고 아직 두 사람이 정하지 않았다."
    after: "Domain Design 리뷰 R-03이 지적했고 아직 두 사람이 정하지 않았다."
residual_findings: (없음) — lexical_diversity 낮음은 Unit·하객·화면 같은 고정 용어 반복 때문이며 앵커라 손대지 않음
grade_reason: "B — S1 0건, 자체검증 6항 통과. 원문이 이미 깨끗해 보수 강도로 변경률 0.5%에 그쳐 A 기준(10~25%) 밖. 표·헤딩·ID·경로·태그 원형 보존."
-->
