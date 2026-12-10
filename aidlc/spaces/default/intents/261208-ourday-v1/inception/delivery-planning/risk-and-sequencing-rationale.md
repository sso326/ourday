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
