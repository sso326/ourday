# Approval & Handoff 질문

## Sources

- [desc] Initial description: "our-day v1을 만들자.\n상세 기획은 등재한 PRD.md 를 따른다.\n에셋은 asset-catalog.json에 있는 것만 쓰고,\n없으면 MISSING_ASSETS로 보고한다.\n범위 밖: 운영 모니터링·알람, 장애 대응 런북, 성능·부하 검증, 운영 피드백 최적화. 별도 비기능 요구사항은 없다.\n모든 질문에는 답할 사람의 역할(기획 · 디자인 · 개발 · QA)을 표시해 달라.\n시간을 아끼려고 병렬로 개발한다. Unit은 서로 의존이 적게(각자 자기 폴더) 나누고, 공유 파일과 접점은 첫 조각과 계약 설계에서 먼저 고정해\n나머지 Unit은 동시에 만든다."
- [scope] Workflow-selected scope: `classic`.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Way of Working`: "주요 제품·기술 결정은 두 사람이 함께 검토하고 승인한다."
- [memory:M2] `aidlc/spaces/default/memory/project.md#Corrections`: "제품 원본 자료와 충돌하는 내용이 발견되면 임의로 수정하지 않고 두 사람의 검토를 요청한다."
- 이전 단계 산출물: `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/intent-statement.md`, `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/stakeholder-map.md`, `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/feasibility-assessment.md`, `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/constraint-register.md`, `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/raid-log.md`, `aidlc/spaces/default/intents/261208-ourday-v1/ideation/scope-definition/scope-document.md`, `aidlc/spaces/default/intents/261208-ourday-v1/ideation/scope-definition/intent-backlog.md`
- 이번 작업 계획에서 시장 조사, 팀 구성, 화면 시안 단계는 진행하지 않았다.

> 질문 제목의 `[기획]`·`[디자인]`·`[개발]`은 답할 사람의 역할입니다. 누구든 답해도 됩니다.
> 이 단계는 Ideation 결과를 한 장으로 묶어 Inception(요구사항·설계)으로 넘길지 정합니다.

## Q1. [기획] 두 분 모두 의도와 범위에 동의했나요

프로젝트 규칙상 주요 제품 결정은 신부와 진용이 함께 승인합니다. 지금까지 정한 의도(결혼식 전 하객이 함께 참여할 정원)와 범위(공개 R1~R4, 기능 S-01~S-14)를 두 분이 모두 확인했는지 묻습니다.

A. 두 사람 모두 확인했고 동의한다
B. 진용만 확인했다. 신부의 확인은 Inception의 첫 단계(요구사항) 승인 전까지 받는다
C. 아직 동의하지 않았다. 바꿀 것이 있다
X. Other (please specify)

[Answer]: A

## Q2. [기획] 큰 위험과 대응을 받아들이나요

RAID 로그의 큰 위험은 ① 1월 초까지 첫 공개를 못 끝내는 것(R-01), ② 아바타 에셋 승인이 늦는 것(R-02), ③ 메신저 앱 안 브라우저에서 실시간 움직임이 안 되는 것(R-05), ④ 당일 장애 대비가 약한 것(R-07)입니다. 대응은 순서대로 꽃·메시지를 먼저 미루기, 아바타를 에셋 첫 순서로 두기, 첫 조각에서 실제 기기로 확인하기, 당일 최소 대비 두 가지입니다.

A. 이 대응으로 받아들이고 Inception에서 구체화한다
B. 일부 대응을 바꾸고 싶다
C. 위험이 너무 커서 범위나 일정을 다시 본다
X. Other (please specify)

[Answer]: A

## Q3. [기획] 비용과 시간 약속

v1은 운영 비용 월 3만 원 이하, 연말연시 두 사람 합쳐 주 20시간 이상 개발을 전제로 계획했습니다.

A. 두 가지 모두 약속한다
B. 비용은 괜찮지만 주 20시간은 장담하기 어렵다. 범위를 줄일 준비를 한다
C. 둘 다 다시 정해야 한다
X. Other (please specify)

[Answer]: A

## Q4. [기획] "1인 개발"로 적힌 문서를 어떻게 할까요

`docs/PRD.md`와 `docs/DECISIONS.md`의 D-003에는 아직 "1인 개발(AI 지원)"로 적혀 있지만 실제로는 두 사람이 개발합니다(RAID I-01). 프로젝트 규칙상 원본 자료와 다른 내용은 임의로 고치지 않고 두 분의 검토를 받습니다.

A. 두 사람이 확인했으니 Inception 초반에 PRD와 D-003을 2인 개발로 고친다
B. 문서는 그대로 두고 이번 작업 기록에서만 2인 개발을 따른다
C. 신부와 상의한 뒤 정한다
X. Other (please specify)

[Answer]: A

## Q5. [디자인] 화면 시안 없이 Inception으로 가도 될까요

이번 작업 계획에서 화면 시안 단계는 진행하지 않았습니다. 저장소에는 디자인 기준 문서(`DESIGN.md`)와 Impeccable 디자인 기준이 이미 있습니다.

A. 시안 없이 요구사항부터 시작하고, 화면은 이후 설계 단계에서 `DESIGN.md` 기준으로 만든다
B. Inception 전에 정원 입구와 정원 화면의 간단한 스케치를 먼저 본다
C. 화면 시안 단계를 작업 계획에 추가한다
X. Other (please specify)

[Answer]: A

## Q6. [개발] 두 사람이 일을 어떻게 나눌까요

요청은 Unit을 각자 자기 폴더로 나눠 동시에 만들라고 합니다. 첫 조각(IB-00)은 나머지가 모두 기대는 공유 접점을 고정합니다.

A. 첫 조각은 함께 만들고, 그 뒤 묶음을 나눠 각자 동시에 만든다. 에셋 검수·승인은 함께 한다
B. 역할을 고정한다: 진용은 개발, 신부는 에셋·기획·검수를 맡는다
C. 처음부터 묶음을 나눠 각자 만든다
X. Other (please specify)

[Answer]: A

## Q7. [기획] Inception으로 넘어갈까요 (Go/No-go)

위 답을 바탕으로 v1을 Inception(요구사항·사용자 스토리·설계)으로 넘길지 정합니다.

A. Go: 이대로 Inception을 시작한다
B. 조건부 Go: 조건을 정해 두고 시작한다 (예: 아바타 첫 시안을 먼저 확인)
C. 보류: 위에서 바꿀 것을 먼저 정리한다
X. Other (please specify)

[Answer]: A
