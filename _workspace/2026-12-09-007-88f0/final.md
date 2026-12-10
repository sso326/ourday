# OUR DAY v1: Ideation 결정 기록

Ideation에서 내린 결정을 단계 순서대로 모았다. 모든 결정은 두 사람(신부, 진용)의 답변이나 프로젝트 규칙에서 왔다. 근거 파일은 `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/intent-statement.md`, `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/stakeholder-map.md`, `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/feasibility-assessment.md`, `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/constraint-register.md`, `aidlc/spaces/default/intents/261208-ourday-v1/ideation/scope-definition/scope-document.md`, `aidlc/spaces/default/intents/261208-ourday-v1/ideation/scope-definition/intent-backlog.md`와 각 단계의 질문 파일이다.

ID는 이 기록 안에서만 쓰는 번호(DL-xx)다. 저장소 `docs/DECISIONS.md`의 D-0xx, RAID 로그의 의존 D-xx와는 다르다.

## 의도 정리 (Intent Capture)

| ID | 결정 | 근거 |
|---|---|---|
| DL-01 | v1이 먼저 푸는 문제: 청첩장을 받은 하객이 결혼식 전까지 함께 참여할 거리가 없다 | intent-capture-questions Q1 |
| DL-02 | 주 사용자는 하객, 운영은 신랑·신부 | intent-capture-questions Q2 |
| DL-03 | 성공 기준: 링크로 큰 어려움 없이 입장, 두 명 이상이 서로의 움직임을 본다. 숫자 목표는 요구사항 단계에서 정한다 | intent-capture-questions Q3 |
| DL-04 | 청첩장을 보낼 때 정원이 열려 있어야 한다. 발송은 2027년 1월 | intent-capture-questions Q4 Q9 |
| DL-05 | PRD의 MVP 후보 중 v1에서 따로 빼는 것은 없다 | intent-capture-questions Q5 |
| DL-06 | 결정은 신부와 진용이 함께, 개발도 두 사람이 한다 | intent-capture-questions Q6 |
| DL-07 | 그 밖의 이해관계자는 별도 청첩장 서비스 | intent-capture-questions Q7 |
| DL-08 | 진행 공유는 단계별 승인 때만 한다 | intent-capture-questions Q8 |

## 실현 가능성 (Feasibility)

| ID | 결정 | 근거 |
|---|---|---|
| DL-09 | 청첩장 발송은 1월 초(1~10일) | feasibility-questions Q1 |
| DL-10 | 첫 공개는 입장·실시간 움직임·꽃 심기·메시지, 사진·미션·Festival·Memory Garden은 나중 | feasibility-questions Q2 |
| DL-11 | 사진은 비공개 저장, 동의 문구, 신랑·신부 확인 뒤 공개 | feasibility-questions Q3 |
| DL-12 | 운영 비용 상한 월 3만 원 | feasibility-questions Q4 |
| DL-13 | 없는 에셋은 AI가 만들고 두 사람이 검수·승인한다 | feasibility-questions Q5 |
| DL-14 | 개발 시간은 평소 두 사람 합쳐 주 10~20시간 | feasibility-questions Q6 |
| DL-15 | 두 사람 모두 웹·실시간 경험이 있다 | feasibility-questions Q7 |
| DL-16 | 쓸 수 있는 계정: 개인 AWS, Vercel, Supabase | feasibility-questions Q8 |
| DL-17 | 청첩장 서비스는 정했고 외부 링크 버튼을 넣을 수 있다 | feasibility-questions Q9 |
| DL-18 | 일정과 첫 공개 범위가 부딪히면 연말연시 개발 시간을 늘린다 | feasibility-questions Q10 |

## 범위 정의 (Scope Definition)

이 단계의 답은 진용이 추천안으로 정해 달라고 맡겨 추천안으로 정했고 두 사람이 단계 승인으로 확인했다.

| ID | 결정 | 근거 |
|---|---|---|
| DL-19 | 첫 공개 Must는 입장·예식 정보·닉네임과 아바타·함께 움직이기, 꽃 심기·메시지는 Should(늦으면 먼저 미룸) | scope-definition-questions Q1 |
| DL-20 | 메시지는 글자 수 제한을 두고 바로 보이게 하며 신랑·신부가 숨길 수 있다 | scope-definition-questions Q2 |
| DL-21 | 첫 공개의 관리 기능은 메시지 숨기기뿐. 예식 정보는 설정값으로 고정 | scope-definition-questions Q3 |
| DL-22 | 미션·배지는 Could | scope-definition-questions Q4 |
| DL-23 | Memory Garden 정원 보존은 Should, 하객 개인 추억 카드는 Could | scope-definition-questions Q5 |
| DL-24 | 사진은 1월 안, Festival은 2월 중순까지 완성해 미리 시험 | scope-definition-questions Q6 |
| DL-25 | 하트·반짝임 효과(INT-003)는 첫 공개에서 빼고 나중에 추가 | scope-definition-questions Q7 |
| DL-26 | 위험 먼저: 첫 조각은 링크로 들어와 두 사람이 서로 움직이는 모습을 보는 흐름, 실제 휴대폰·메신저로 확인 | scope-definition-questions Q8 |
| DL-27 | 당일 대비는 청첩장 서비스로 예식 정보 확인, Festival 끄기·다시 켜기 두 가지만 범위에 넣는다 | scope-definition-questions Q9 |

## 승인과 넘김 (Approval & Handoff)

| ID | 결정 | 근거 |
|---|---|---|
| DL-28 | 두 사람 모두 의도와 범위에 동의했다 | approval-handoff-questions Q1 |
| DL-29 | 큰 위험(R-01, R-02, R-05, R-07)과 대응을 받아들인다 | approval-handoff-questions Q2 |
| DL-30 | 비용 월 3만 원 이하와 연말연시 주 20시간 이상 개발을 약속한다 | approval-handoff-questions Q3 |
| DL-31 | Inception 초반에 `docs/PRD.md`와 `docs/DECISIONS.md` D-003을 2인 개발로 고친다 | approval-handoff-questions Q4 |
| DL-32 | 화면 시안 없이 Inception을 시작하고 화면은 설계 단계에서 `DESIGN.md` 기준으로 만든다 | approval-handoff-questions Q5 |
| DL-33 | 첫 조각은 함께 만들고 그 뒤 묶음을 나눠 동시에 만든다. 에셋 검수는 함께 한다 | approval-handoff-questions Q6 |
| DL-34 | Go: Inception을 시작한다 | approval-handoff-questions Q7 |

## 이미 정해져 있던 프로젝트 규칙

이번 작업 전에 `aidlc/spaces/default/memory/project.md`에 정해져 있던 것으로, Ideation 결정의 전제가 되었다.

| ID | 규칙 | 근거 |
|---|---|---|
| DL-35 | 결혼식 2027-02-27, 서비스 형태 Web, 실시간 채팅 제외, Festival은 관리자가 시작 | `aidlc/spaces/default/memory/project.md` Decided |
| DL-36 | `assets/asset-catalog.json`에 승인된 에셋만 쓴다 | `aidlc/spaces/default/memory/project.md` Forbidden |
| DL-37 | 개발·실행 서버는 `127.0.0.1`에 바인드한다 | `aidlc/spaces/default/memory/project.md` Mandated |
| DL-38 | 청첩장은 별도 서비스가 맡고 OUR DAY는 그 안의 정원 링크에서 시작한다 | `docs/DECISIONS.md` D-014 |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/intent-capture-questions.md`: Q1~Q9
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/feasibility-questions.md`: Q1~Q10
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/scope-definition/scope-definition-questions.md`: Q1~Q9
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/approval-handoff/approval-handoff-questions.md`: Q1~Q7
- 위 본문 첫 문단의 단계 산출물, `aidlc/spaces/default/memory/project.md`, `docs/DECISIONS.md`

## Assumptions & Open Questions

None.

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-09-007-88f0
metrics:
  char_in: 4898
  char_out: 4896
  change_rate: 0.1%
  self_check: 6/6
  grade: B
categories:  # before → after
  C-11 연결어미 뒤 쉼표: 2 → 0
  A·D·G·H·I·J 계열 S1·S2: 0 → 0
  C-10 콜론 부제 헤딩: 1 → 1 (문서 제목 1회, 반복 아님 — 보존)
  B-1 괄호 영어 병기: 4 → 4 (헤딩별 1회 병기, 반복 아님 — 지시대로 보존)
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅
  - S1 잔존 0건: ✅
  - 인공 표현 추가 없음: ✅
highlights:
  - id: C-11
    before: "맡겨 추천안으로 정했고, 두 사람이 단계 승인으로 확인했다."
    after: "맡겨 추천안으로 정했고 두 사람이 단계 승인으로 확인했다."
  - id: C-11
    before: "화면 시안 없이 Inception을 시작하고, 화면은 설계 단계에서"
    after: "화면 시안 없이 Inception을 시작하고 화면은 설계 단계에서"
residual_findings: (없음) — lexical_diversity S1 트리거는 반복되는 파일 경로·질문 파일명·ID 열 때문이며 보존 대상이라 손대지 않음. '추천안으로' 반복은 룰북 매핑 밖이라 보수 강도에서 유지.
grade_reason: "B — S1 0건, 자체검증 6항 통과. 원문이 이미 간결한 결정 기록이라 변경률 0.1%로 A 기준(10~25%) 하한에 못 미침. 보수 강도에서 의도한 결과."
-->
