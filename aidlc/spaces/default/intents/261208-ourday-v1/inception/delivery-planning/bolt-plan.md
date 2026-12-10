# OUR DAY v1 Bolt 계획

Unit 7개를 어떤 차례로 만들지 적는다. 만드는 차례는 Bolt 단위로 센다. Bolt는 일의 한 조각을 설계부터 코드와 테스트까지 한 번에 만들어, 돌아가는 결과로 끝내는 작업 묶음이다. 이 계획에서는 Unit 하나가 Bolt 하나다([Q3]).

근거: `aidlc/spaces/default/intents/261208-ourday-v1/inception/delivery-planning/delivery-planning-questions.md` [Q1]~[Q8], [F1], `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-dependency.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-story-map.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`, `aidlc/spaces/default/memory/team.md`.

## 정한 방식

- 첫 조각(U1)을 먼저 만들고 그 뒤로는 공개 마감이 가까운 순서로 간다([Q2] A). R1 Must(U3, U2) → R1 목표(U4) → R2(U5) → R3(U6) → R4(U7).
- Unit 하나에 Bolt 하나다([Q3] A).
- 구현 단계는 단계별로 간다. Functional Design을 7개 Unit 모두에 대해 끝낸 뒤 인프라 설계, 그다음 코드 생성으로 넘어간다. 코드 생성에서는 서로 기대지 않는 Unit을 따로 복사한 작업 공간에서 동시에 만든다([Q4] B). 작업 설정은 `Construction Iteration: stage-major`, `Construction Execution: swarm`이다.
- R1 마감이 빠듯하면 U4를 R2로 미룬다([Q6] A). 판단일은 2026-12-24다(Proposed).
- R1은 U1·U3·U2 코드가 끝나면 두 사람이 손으로 배포한다. 그때 아직 공개하지 않을 기능은 에셋 승인, 사진 받기 스위치, 모드로 잠근다([F1]).

## 실제로 만드는 순서

코드를 만드는 실제 순서는 이 문서가 아니라 `unit-of-work-dependency.md`의 의존 관계가 정한다. 동시에 만들 수 있는 Unit끼리 묶음이 된다.

| 묶음 | Unit | 동시에 만드는 이유 |
|---|---|---|
| 1 | U1 | 모든 Unit이 기댄다 |
| 2 | U3 | U2·U4·U5·U6·U7이 기댄다 |
| 3 | U2, U4, U5 | 셋 다 U1·U3에만 기댄다 |
| 4 | U6, U7 | 둘 다 U4·U5에 기대고 서로는 기대지 않는다 |

아래 Bolt 번호는 이 묶음 안에서 두 사람이 먼저 검수할 차례다. 묶음 3에서는 R1에 필요한 U2를 먼저 검수하고 U4, U5 순서로 본다.

```mermaid
flowchart LR
  B1["B1 U1 첫 조각"] --> B2["B2 U3 관리자 기본"]
  B2 --> B3["B3 U2 하객 입장 완성"]
  B2 --> B4["B4 U4 꽃·메시지"]
  B2 --> B5["B5 U5 사진"]
  B4 --> B6["B6 U6 Festival"]
  B5 --> B6
  B4 --> B7["B7 U7 Memory Garden"]
  B5 --> B7
```

글로 쓰면: B1 → B2 → (B3, B4, B5 동시) → (B6, B7 동시). B6과 B7은 B4와 B5를 모두 기다린다.

## 일정 (Proposed)

| 기간 | 할 일 | 공개 |
|---|---|---|
| 2026-12-10 ~ 12-16 | 7개 Unit Functional Design, 인프라 설계(호스팅·실시간 서비스·저장소·도메인 결정) | |
| 2026-12-17 ~ 12-20 | 묶음 1 코드: B1 U1. 실기기 점검표 통과와 두 사람 승인 | |
| 2026-12-21 ~ 12-23 | 묶음 2 코드: B2 U3 | |
| 2026-12-24 | U4 판단일. U1·U3가 끝나지 않았으면 U4는 R2로 넘긴다 | |
| 2026-12-24 ~ 12-30 | 묶음 3 코드: B3 U2 먼저, B4 U4, B5 U5 | |
| 2026-12-31 | R1 손 배포. 운영 배포 뒤 휴대폰 점검 | R1 |
| 2027-01-01 ~ 01-10 | 배포 멈춤(청첩장 발송). 꼭 필요한 수정만 | |
| 2027-01 | 묶음 4 코드: B6 U6, B7 U7. 테스트, CI 파이프라인. R2(사진) 열기 | R2 |
| 2027-02-15 | Festival 완성과 결혼식 전 시험(FR9.6) | R3 준비 |
| 2027-02-20 ~ 02-27 | 배포 멈춤(결혼식 주간). Festival 끄기·켜기만 | R3 2027-02-27 |
| 결혼식 뒤 | Memory Garden 모드로 바꾸기 | R4 |

## Bolt 목록

### B1 U1 u1-first-slice 첫 조각

- **담는 Unit**: U1
- **첫 조각 표시**: 예. 처음부터 끝까지 이어지는 가장 얇은 조각이다. 청첩장 서비스의 정원 링크 → 아치 앞에서 닉네임·아바타 정하기 → 정원 입장 → 다른 하객이 움직이는 모습 보기. AI-DLC의 공식 첫 조각 확인 절차는 켜지 않았다(작업 설정 classic의 `skeleton: off`). 팀 규칙대로 실기기 점검표와 두 사람 승인으로 확인한다.
- **증명하는 것**: 공유 계약(C1 하객 정보, C2 정원 상태, C3 실시간 메시지, C4 하객 앱 화면 자리, C7 하객 삭제 단계, E1 정원 링크)이 실제 코드로 맞물리는지, 실시간 서비스가 2초 안에 움직임을 전하는지
- **완료 기준**
  - US1.1, US2.1, US2.2, US2.3, US3.1, US3.2, US3.5의 Given/When/Then 수용 기준이 모두 통과한다
  - U1이 주인인 계약의 계약 테스트가 구현 전에 쓰여 있고 통과한다
  - 닉네임 검증·중복 판단 단위 테스트, 두 클라이언트 실시간 테스트, 접근 권한 테스트가 통과한다
  - 화면에 쓰인 에셋이 모두 카탈로그에 `status: approved`로 있다
  - 배포된 미리보기 주소를 iPhone(Safari, 카카오톡)과 Android(Chrome, 카카오톡)로 열어 두 기기가 서로 움직이는 모습을 본다. 두 사람이 승인한다
- **끝나면 알게 되는 것**: 고른 실시간 서비스로 한 기기의 움직임이 다른 기기에 2초 안에 보이는가(FR4.2). 1초 10번 움직임으로 계산한 요금이 월 3만 원 안인가(NFR4)
- **보여 줄 것**: 휴대폰 두 대로 같은 정원에 들어가 한쪽을 움직이면 다른 쪽에 보인다
- **선행 조건**: 아바타 그림(CHR-001~005) 승인, 호스팅·실시간 서비스 결정(`external-dependency-map.md`)

### B2 U3 u3-admin-core 관리자 기본

- **담는 Unit**: U3
- **첫 조각 표시**: 아니오
- **증명하는 것**: 관리자 확인(C6), 관리 화면 탭 자리(C5), 정원 운영 설정 바꾸기(C2), 하객 한 명 삭제 순서(C7)
- **완료 기준**
  - US8.1, US8.2(U3 몫), US6.1·US7.1의 서버 규칙(U3 몫)의 수용 기준이 통과한다
  - 관리자가 아닌 사람이 관리 화면과 관리 호출에 닿지 못하는 접근 권한 테스트가 통과한다
  - 하객 한 명 삭제가 U1 단계만 있을 때도 끝까지 돈다
- **끝나면 알게 되는 것**: 등록 방식(탭 자리, 삭제 단계, 하객별 기록 수)으로 U3이 U4·U5 코드를 부르지 않고도 돌아가는가
- **보여 줄 것**: 관리자 로그인 → 하객 목록 → 하객 한 명 삭제 → 그 하객이 정원에서 사라진다

### B3 U2 u2-guest-entry 하객 입장 완성

- **담는 Unit**: U2
- **첫 조각 표시**: 아니오
- **증명하는 것**: 실제 하객이 쓰는 입장의 나머지(재입장, 복구 코드, 예식 정보, 끊김과 가득 참)
- **완료 기준**
  - US1.2, US1.3, US1.4, US2.4, US2.5, US2.6, US3.3, US3.4의 수용 기준이 통과한다
  - 연결 끊김·다시 연결, 정원 가득 참(50명), 복구 코드 잠금의 실패 상황 테스트가 통과한다
  - 개인정보 안내에 삭제 요청 연락 창구가 적혀 있다(두 사람이 R1 전에 정한다)
- **끝나면 알게 되는 것**: 카카오톡 앱 안 브라우저에서 들어온 하객이 Safari로 옮겨도 복구 코드로 같은 하객이 되는가
- **보여 줄 것**: 카카오톡에서 받은 복구 코드를 Safari에 넣어 같은 닉네임·아바타로 들어간다

### B4 U4 u4-flowers-messages 꽃·메시지

- **담는 Unit**: U4
- **첫 조각 표시**: 아니오
- **증명하는 것**: 하객 기록 쓰기와 숨기기, 숨긴 메시지 본문이 밖으로 나가지 않는 규칙(C3, C8)
- **완료 기준**
  - US4.1~US4.5의 수용 기준이 통과한다
  - 숨긴 메시지 본문이 하객·큰 화면 어느 쪽에도 가지 않는 접근 권한 테스트가 통과한다
  - 꽃 그림(INT-001)이 승인되기 전에는 꽃 심기 버튼이 화면에 나오지 않는다
- **끝나면 알게 되는 것**: 여러 하객이 같은 자리에 동시에 심을 때 한 명만 성공하는가
- **보여 줄 것**: 꽃을 심고 메시지를 붙이면 다른 기기에 새 꽃이 나타난다. 관리자가 숨기면 글이 사라진다
- **R1 여부**: R1 목표. 2026-12-24에 U1·U3가 끝나지 않았으면 R2로 넘긴다. 넘기면 R1 배포 때 꽃 버튼을 잠근다

### B5 U5 u5-photos 사진

- **담는 Unit**: U5
- **첫 조각 표시**: 아니오
- **증명하는 것**: 승인 전 사진이 어디에도 나가지 않는 규칙과 짧게 유효한 서명 주소(C9)
- **완료 기준**
  - US5.1~US5.3의 수용 기준이 통과한다
  - 업로드 실패, 너무 큰 파일, 형식 오류 테스트가 통과한다
  - 승인 전 사진을 하객과 큰 화면이 볼 수 없다는 접근 권한 테스트가 통과한다
- **끝나면 알게 되는 것**: 고른 파일 저장소와 이미지 줄이기 도구가 월 3만 원 안에 드는가
- **보여 줄 것**: 하객이 사진을 올리고 관리자가 승인하면 사진 모음에 보인다
- **R1 여부**: R2. R1 배포 때는 사진 받기 스위치를 꺼 둔다

### B6 U6 u6-festival Festival

- **담는 Unit**: U6
- **첫 조각 표시**: 아니오
- **증명하는 것**: 모드 전환이 이미 들어온 하객 화면에 10초 안에 닿는지, 큰 화면이 관리자 기기에서만 열리는지
- **완료 기준**
  - US6.1(U6 몫), US6.2, US6.3, US6.4, US7.1(U6 몫)의 수용 기준이 통과한다
  - 결혼식 전 시험 점검표(FR9.6)를 2027-02-15 전에 한 번 돌린다
  - Festival 그림(FES-001~003)이 승인되기 전에는 해당 화면이 나오지 않는다
- **끝나면 알게 되는 것**: 화면이 켜진 채로 모드 변경 메시지 하나를 놓쳤을 때 전환이 얼마나 늦는가([Q6] A의 한계, contract-summary Open questions)
- **보여 줄 것**: 관리자가 모드 탭에서 길게 눌러 Festival로 바꾸면 하객 휴대폰과 큰 화면이 함께 바뀐다

### B7 U7 u7-memory-garden Memory Garden

- **담는 Unit**: U7
- **첫 조각 표시**: 아니오
- **증명하는 것**: 쓰기 없는 보기 전용 화면과 보관 기한 뒤 전체 삭제
- **완료 기준**
  - US7.1(U7 몫), US7.2, US7.3의 수용 기준이 통과한다
  - 모든 하객 삭제가 U1·U4·U5의 "모두 지우기" 단계를 정해진 순서로 부른다
- **끝나면 알게 되는 것**: 하객 전체 삭제가 중간에 멈췄다 다시 돌아도 같은 결과가 나오는가
- **보여 줄 것**: Memory Garden으로 바꾸면 정원의 마지막 모습이 보이고 쓰기 버튼이 없다

## 구현 단계 설정

| 항목 | 값 | 출처 |
|---|---|---|
| Construction Checkpoints | enabled | 작업 기본값 |
| Construction Iteration | stage-major | [Q4] B |
| Construction Execution | swarm | [Q4] B |
| 검증 명령 | 아직 정하지 않음. 저장소에 실행할 검사가 없다. 첫 Unit 확인 때 정한다 | |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/delivery-planning/delivery-planning-questions.md`: [Q1]~[Q8], [F1]
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-dependency.md`, `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-story-map.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: Unit에 담긴 컴포넌트(GuestIdentity, GardenPresence, GardenOperations, GardenRecords, PhotoSharing, DataRetention, AdminAccess, GuestApp, AdminConsole, VenueScreen)
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C1~C10, E1, Open questions
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: 공개 일정, FR4.2, FR9.4, FR9.6, NFR4
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/user-stories/stories.md`: 스토리 지도
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`: MISSING_ASSETS
- `aidlc/spaces/default/memory/team.md`: Way of Working, Walking Skeleton, Testing Posture, Deployment

## Assumptions & Open Questions

- [assumption] 일정 표의 날짜는 주 10~20시간, AI가 만들고 두 사람이 검수한다는 전제로 잡은 제안이다. 막히는 곳은 사람의 검수 시간이라고 보았다.
- [assumption] 코드를 동시에 만들어도 두 사람의 검수는 Bolt 번호 순서로 한다.
- Unresolved: 검증 명령. 기술 스택이 정해지고 첫 검사가 생기면 첫 Unit 확인 때 정한다.
- Unresolved: 첫 조각 범위를 두고 `aidlc/spaces/default/memory/team.md` Walking Skeleton 문구와 Units Generation [Q2] 답이 다르다. 두 사람이 팀 문서를 맞춘다.
