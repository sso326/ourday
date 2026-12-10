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
