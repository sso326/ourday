<!-- FILE: bolt-plan.md -->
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

<!-- FILE: team-allocation.md -->
# OUR DAY v1 Bolt별 담당

Bolt마다 누가 만들고 누가 검수하는지 적는다. Bolt는 일의 한 조각을 설계부터 코드와 테스트까지 한 번에 만들어, 돌아가는 결과로 끝내는 작업 묶음이다. 이 계획에서는 Unit 하나가 Bolt 하나다.

팀을 따로 꾸리는 단계(Team Formation)는 이 작업 설정(classic)에서 건너뛰었다. 그래서 모든 Bolt의 코드는 AI 개발 에이전트(aidlc-developer-agent)가 만들고, 사람 두 명이 검수하고 병합한다.

## 사람

| 사람 | 역할 | 쓸 수 있는 시간 |
|---|---|---|
| 신부 | Product Owner. 제품 결정, 에셋 검수와 승인 | 두 사람 합쳐 주 10~20시간 |
| 진용 | Technical Lead. 기술 결정, 에셋 검수와 승인 | |

## Bolt별 담당

담당자는 그 Unit의 Bolt를 시작할 때 시간이 나는 사람이 맡는다([Q8] A). 담당자는 AI가 만든 코드를 먼저 검수하고 병합을 책임진다. Unit 하나에 담당자는 한 명이다(team.md Way of Working).

| Bolt | Unit | 만드는 쪽 | 담당자(검수·병합) | 다른 한 사람의 확인이 필요한 때 |
|---|---|---|---|---|
| B1 | U1 u1-first-slice | aidlc-developer-agent | 두 사람 함께 | 항상. 공유 계약 폴더를 처음 만든다 |
| B2 | U3 u3-admin-core | aidlc-developer-agent | 시작 때 정함 | C5·C6·C2 바꾸기를 공유 폴더에 쓸 때 |
| B3 | U2 u2-guest-entry | aidlc-developer-agent | 시작 때 정함 | 공유 폴더나 공통 설정을 건드릴 때 |
| B4 | U4 u4-flowers-messages | aidlc-developer-agent | 시작 때 정함 | C8 계약을 공유 폴더에 쓸 때 |
| B5 | U5 u5-photos | aidlc-developer-agent | 시작 때 정함 | C9 계약을 공유 폴더에 쓸 때 |
| B6 | U6 u6-festival | aidlc-developer-agent | 시작 때 정함 | 공유 폴더나 공통 설정을 건드릴 때 |
| B7 | U7 u7-memory-garden | aidlc-developer-agent | 시작 때 정함 | 공유 폴더나 공통 설정을 건드릴 때 |

## 함께 하는 일

- 에셋 검수와 승인은 두 사람이 함께 한다. AI가 만든 에셋도 자동 승인되지 않는다(team.md Way of Working).
- 첫 조각 실기기 점검표 승인, 정기 공개(R1~R4) 배포 확인은 두 사람이 함께 한다(team.md Deployment).
- 공유 계약에서 필드를 빼거나 뜻을 바꾸는 변경은 두 사람이 합의한다(contract-summary Contract ownership rules).

## 동시에 만드는 묶음과 검수 부담

코드는 묶음 단위로 동시에 만든다(묶음 3: U2·U4·U5, 묶음 4: U6·U7). 담당자를 나누면 두 사람이 각자 다른 Unit을 동시에 검수할 수 있다. 한 사람에게 같은 묶음의 Unit 두 개가 몰리면 Bolt 번호 순서로 검수한다(`bolt-plan.md`).

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/delivery-planning/delivery-planning-questions.md`: [Q1], [Q4], [Q8]
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`: U1~U7
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: Contracts 표의 Owner, Contract ownership rules
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/practices-discovery/team-practices.md`, `aidlc/spaces/default/memory/team.md`, `aidlc/spaces/default/memory/project.md`

## Assumptions & Open Questions

- [assumption] Team Formation을 건너뛴 작업 설정이라 만드는 쪽은 모두 aidlc-developer-agent로 적었다.

<!-- FILE: risk-and-sequencing-rationale.md -->
# OUR DAY v1 Bolt 순서를 정한 이유와 위험

Bolt 순서를 왜 이렇게 정했는지와 그 순서에 걸린 위험을 적는다. Bolt는 일의 한 조각을 설계부터 코드와 테스트까지 한 번에 만들어, 돌아가는 결과로 끝내는 작업 묶음이다. 이 계획에서는 Unit 하나가 Bolt 하나다.

## 고른 방식

**첫 조각 먼저, 그다음은 공개 마감 순서**다([Q2] A).

1. 첫 조각 먼저(Cockburn이 말한 walking skeleton, 곧 처음부터 끝까지 이어지는 가장 얇은 조각을 먼저 만드는 방식). U1이 공유 계약을 실제 코드로 처음 맞물리게 하고 실시간 서비스가 2초 안에 움직임을 전하는지 보여 준다. 다른 Unit은 모두 U1에 기대므로 의존 관계로 봐도 U1이 먼저다.
2. 그 뒤로는 공개 마감 순서(가치 순서). 결혼식은 2027-02-27로 정해져 있고 공개 날짜도 정해져 있다. 그래서 늦게 나와도 되는 기능보다 마감이 가까운 기능을 먼저 끝낸다. R1 Must(U3, U2) → R1 목표(U4) → R2(U5) → R3(U6) → R4(U7).

고르지 않은 방식은 이렇다.

- **위험한 것 먼저**([Q2] B): Festival(U6)을 일찍 당기면 결혼식 전 시험 시간이 늘어난다. 하지만 U6은 U3·U4·U5에 기대므로 셋도 함께 당겨지고 R1 Must(U2)가 밀린다. R1을 놓치면 청첩장에 정원 링크를 넣을 수 없어 고르지 않았다.
- **점수로 정하기(WSJF, 가치·급함·위험 줄이기를 점수로 매겨 크기로 나누는 방식)**([Q2] C): Unit이 7개뿐이고 공개 날짜가 순서를 거의 정해 주므로 점수를 매기는 수고에 비해 얻는 것이 적다.

## 의존 관계와 비교

의존 관계(`unit-of-work-dependency.md`)로만 정한 순서는 U1 → U3 → (U2, U4, U5) → (U6, U7)이다. 이 계획의 Bolt 순서도 같다. 의존 관계를 벗어난 곳은 없다. 같은 묶음 안의 순서(U2 → U4 → U5, U6 → U7)는 동시에 만들 때 두 사람이 먼저 검수할 차례일 뿐이다.

## 구현 단계를 도는 방식

단계별·동시 진행을 골랐다([Q4] B). Functional Design을 7개 Unit 모두에 대해 끝낸 뒤 인프라 설계, 그다음 코드 생성을 묶음별로 동시에 한다. 팀 규칙("첫 조각 뒤 Unit을 나눠 각자 동시에 만든다")과 맞는다.

그 대가로 U1 코드는 7개 Unit의 설계가 끝난 뒤에야 나온다. 팀 규칙의 "첫 조각을 먼저 만들고 승인한 뒤 나눈다"와 달리 첫 조각 점검표 승인이 코드 생성 첫 묶음 뒤로 밀린다. 그리고 배포 단계(Operation)는 7개 Unit 코드와 테스트가 끝난 뒤에 온다. 그래서 R1은 손으로 배포한다([F1]).

## 위험

| # | 위험 | 가능성 | 영향 | 대응 | 관련 Bolt |
|---|---|---|---|---|---|
| RK-01 | 에셋 승인이 늦다. 아바타 그림(CHR-001~005)이 카탈로그에 아직 없다(등록된 7개는 모두 정원 그림 GAR-001~007). 꽃(INT-001), 매화 나무, Festival 그림(FES-001~003)도 없다 | 높음 | 높음 | 아바타는 U1 코드 생성 전(2026-12-17)까지 두 사람이 승인한다. 승인 전 화면 요소는 내보내지 않는다(FR13.2). 매화 나무 평소 모습이 없으면 승인된 GAR-004로 대신한다(mockups.md). 꽃이 없으면 U4를 잠그고, Festival 그림이 없으면 2027-02-15 시험 전까지 승인한다 | B1, B4, B6 |
| RK-02 | R1 마감이 빠듯하다. 오늘(2026-12-10)부터 실제 마감(2026-12-31)까지 3주이고 단계별 진행이라 U1 코드가 늦게 나온다 | 높음 | 높음 | 2026-12-24에 U1·U3가 끝나지 않았으면 U4를 R2로 넘긴다([Q6] A). R1은 손으로 배포한다([F1]) | B1~B4 |
| RK-03 | 실시간 움직임이 2초 안에 닿지 않거나 50명 기준 요금이 월 3만 원을 넘는다 | 중간 | 높음 | 인프라 설계에서 1초 최대 10번으로 요금을 계산한다. 넘으면 설정값(`maxMovesPerSecond`)을 낮춘다(contract-summary [F2]). B1 점검표에서 2초를 손으로 확인한다 | B1 |
| RK-04 | 결혼식 당일 Festival 전환이 늦거나 큰 화면이 끊긴다 | 중간 | 높음 | 2027-02-15 전에 결혼식 전 시험(FR9.6)을 한다. 모드 변경 메시지를 놓친 경우는 화면 복귀·다시 연결 때 따라잡는다(contract-summary C3). 결혼식 주간에는 Festival 끄기·켜기만 배포한다 | B6 |
| RK-05 | 묶음 3에서 U2·U4·U5를 동시에 만들면 검수할 양이 한꺼번에 몰린다 | 중간 | 중간 | 담당자를 나누고 Bolt 번호 순서(U2 먼저)로 검수한다 | B3~B5 |
| RK-06 | R1 손 배포에서 실수가 난다. 자동 배포 절차가 아직 없다 | 중간 | 중간 | 배포 뒤 휴대폰으로 정원 링크를 열어 두 기기가 서로 보이는지 확인한다(team.md Deployment). 직전 버전을 다시 올릴 수 있게 둔다 | B1~B3 |
| RK-07 | 열린 결정이 늦어 Functional Design이 멈춘다. 메시지 길이(60자와 100자), 큰 화면 판 구성, 서명 주소 유효 시간, 삭제 요청 연락 창구 | 중간 | 중간 | 해당 Unit의 Functional Design에서 두 사람에게 묻는다(`external-dependency-map.md`) | B3, B4, B5, B6 |

두 사람은 [Q5]에서 에셋 승인(RK-01)을 가장 걱정했다. 그래서 RK-01을 맨 위에 두고 U1의 선행 조건으로 걸었다.

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/delivery-planning/delivery-planning-questions.md`: [Q2], [Q4], [Q5], [Q6], [F1]
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work-dependency.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C3, [F2], Open questions
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`: MISSING_ASSETS
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR4.2, FR9.6, FR13.2, NFR4
- `assets/asset-catalog.json`: 등록 에셋 GAR-001~007
- `aidlc/spaces/default/memory/team.md`: Walking Skeleton, Deployment

## Assumptions & Open Questions

- [assumption] 가능성과 영향은 현재 정보로 가늠한 값이다. 인프라 설계가 끝나면 RK-03을 다시 본다.
- Unresolved: R1 손 배포에 쓸 호스팅과 도메인. 인프라 설계에서 정하고 2026-12-31 전에 준비한다.

<!-- FILE: external-dependency-map.md -->
# OUR DAY v1 바깥 의존

AI가 혼자 끝낼 수 없어 사람의 승인, 결정, 바깥 서비스를 기다려야 하는 일을 적는다. 각 항목이 어느 Bolt를 막는지 함께 적는다. Bolt는 일의 한 조각을 설계부터 코드와 테스트까지 한 번에 만들어, 돌아가는 결과로 끝내는 작업 묶음이고 이 계획에서는 Unit 하나가 Bolt 하나다(B1=U1, B2=U3, B3=U2, B4=U4, B5=U5, B6=U6, B7=U7).

## 의존 목록

| # | 기다리는 것 | 주인 | 필요한 때 | 막는 Bolt | 늦어지면 |
|---|---|---|---|---|---|
| X-01 | 아바타 그림 CHR-001~005 승인(카탈로그에 아직 없음). 소품 CHR-006, 그림자 CHR-007은 신설 제안 | 두 사람 | 2026-12-17(U1 코드 생성 전) | B1 | 승인 전 아바타는 화면에 내보내지 않는다(FR13.2). 첫 조각을 내보낼 수 없으므로 R1 위험(RK-01) |
| X-02 | 호스팅, 실시간 서비스, 파일 저장소, 이미지 처리 도구 선택 | 진용, 두 사람 승인 | 2026-12-16(인프라 설계) | B1, B5 | 코드 생성을 시작할 수 없다. 후보는 Vercel, AWS, Supabase다(project.md Tech Stack) |
| X-03 | 도메인과 청첩장 서비스에 정원 링크 넣기(E1 `/garden`) | 두 사람 | 2026-12-31(R1 배포) | B1 | R1을 열 수 없다. 청첩장 발송(2027-01-01~01-10) 전에 넣어야 한다 |
| X-04 | 실기기 4종(iPhone Safari·카카오톡, Android Chrome·카카오톡) 손 점검 | 두 사람 | B1 승인 때, 공개 전마다 | B1, 모든 공개 | 점검을 통과하지 않으면 공개하지 않는다 |
| X-05 | 꽃 그림 INT-001, 꽃 카드 장식 INT-002, 매화 나무(새 ID) 승인 | 두 사람 | U4 공개 전 | B4 | 꽃 심기 버튼을 잠근다. 매화 나무 평소 모습은 GAR-004로 대신한다 |
| X-06 | Festival 그림 FES-001~003, 길 위 꽃잎(새 ID) 승인 | 두 사람 | 2027-02-15(결혼식 전 시험) | B6 | Festival 화면을 내보내지 않는다 |
| X-07 | 메시지 최대 길이(화면 60자, FR6.2 100자) | 두 사람 | U4 Functional Design | B4 | C3·C8의 `text` 길이를 정할 수 없다 |
| X-08 | 큰 화면 판 구성(FR9.3보다 넓음)과 접속 현황 표시 | 두 사람 | U6 Functional Design | B6 | C10과 V1 화면을 정할 수 없다 |
| X-09 | 사진 서명 주소 유효 시간(큰 화면 액자 한 바퀴보다 길게) | 진용 | U5 Functional Design | B5, B6 | C9를 정할 수 없다 |
| X-10 | 삭제 요청 연락 창구 문구(`deletionContact`) | 두 사람 | 2026-12-31(R1 공개 전) | B3 | 개인정보 안내를 마칠 수 없다(FR1.3) |
| X-11 | 보관 기한 뒤 전체 삭제를 자동으로 할지 관리자가 실행할지 | 두 사람 | 인프라 설계 | B7 | 관리자 실행이면 U7이 C6을 쓴다 |
| X-12 | 예식장 큰 화면 해상도 | 두 사람(예식장에 확인) | U6 Functional Design | B6 | 1920×1080이면 1배로만 들어가 작게 보인다(mockups.md) |

## Bolt별로 보기

| Bolt | 기다리는 것 |
|---|---|
| B1 U1 | X-01, X-02, X-03, X-04 |
| B2 U3 | 없음 |
| B3 U2 | X-10 |
| B4 U4 | X-05, X-07 |
| B5 U5 | X-02, X-09 |
| B6 U6 | X-06, X-08, X-09, X-12 |
| B7 U7 | X-11 |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/delivery-planning/delivery-planning-questions.md`: [Q7], [F1]
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/refined-mockups/mockups.md`: MISSING_ASSETS, Assumptions & Open Questions
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: Open questions
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/units-generation/unit-of-work.md`: 구현 메모
- `assets/asset-catalog.json`
- `aidlc/spaces/default/memory/project.md`: Tech Stack, `aidlc/spaces/default/memory/team.md`: Deployment

## Assumptions & Open Questions

- [assumption] "필요한 때"의 날짜는 `bolt-plan.md` 일정 제안에서 거꾸로 잡았다.
- Unresolved: X-02, X-03, X-07~X-12. 위 표의 "필요한 때"까지 정한다.

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-10-012-88f0
metrics:
  char_in: 16763
  char_out: 16759
  change_rate: 0.3%
  self_check: 6/6
  grade: B
categories:  # before → after
  C-11 연결어미 뒤 쉼표: 2 → 0 (정의문 '만들어,' 4건은 구문 경계 표시로 보존)
  D-12 문패 독립 문장 '대가도 있다': 1 → 0
  D-8 분열문 '가장 걱정한 것은 ~이다': 1 → 0
  지시어 군더더기 '이와 같다': 1 → 0
  어휘 점검 맞물리다: 2 → 2 (보존 — 계약과 코드가 서로 맞아야 하는 실제 상호작용)
  어휘 점검 문두 동시에: 1 → 1 (보존 — 단발, 시간상 동시)
  어휘 점검 ~에 기대다: 보존 (표와 같은 의존 관계 용어, '~에 기대어' 형태 없음)
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅
  - S1 잔존 0건: ✅
  - 인공 표현 추가 없음: ✅
highlights:
  - id: D-8
    before: "[Q5]에서 두 사람이 가장 걱정한 것은 에셋 승인(RK-01)이다."
    after: "두 사람은 [Q5]에서 에셋 승인(RK-01)을 가장 걱정했다."
  - id: D-12
    before: "대가도 있다. U1 코드는 7개 Unit의 설계가 끝난 뒤에야 나온다."
    after: "그 대가로 U1 코드는 7개 Unit의 설계가 끝난 뒤에야 나온다."
  - id: C-11
    before: "첫 조각(U1)을 먼저 만들고, 그 뒤로는 공개 마감이 가까운 순서로 간다"
    after: "첫 조각(U1)을 먼저 만들고 그 뒤로는 공개 마감이 가까운 순서로 간다"
  - id: C-11
    before: "작업 묶음이고, 이 계획에서는 Unit 하나가 Bolt 하나다"
    after: "작업 묶음이고 이 계획에서는 Unit 하나가 Bolt 하나다"
  - id: 지시어
    before: "이 계획의 Bolt 순서는 이와 같다."
    after: "이 계획의 Bolt 순서도 같다."
residual_findings: lexical_diversity z=-4.89는 Bolt·Unit·묶음·검수 같은 용어 반복에서 나온 값이고 이 용어들이 내용 앵커라 손대지 않았다. Bolt 정의문은 문서 네 개에 각각 한 번씩 반복되지만 파일별 독립 문서라서 보존했다. 헤딩·표·mermaid·굵은 라벨·ID·경로는 지시대로 원형을 유지했다.
grade_reason: "B — S1 0건, 자체검증 6항 통과. 원문이 이미 평이한 리포트체라 보수 강도로 5곳만 고쳐 변경률이 A 구간(10~25%)보다 낮다."
-->
