# OUR DAY v1: 한 장 요약 (Initiative Brief)

## 결론: Go

두 사람(신부, 진용)이 의도와 범위에 함께 동의했고 큰 위험과 대응, 비용·시간 전제를 받아들였다. 그래서 v1을 Inception(요구사항·사용자 스토리·설계)으로 넘긴다. [Q1] [Q2] [Q3] [Q7]

이 요약은 `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/intent-statement.md`(의도 정리), `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/stakeholder-map.md`(이해관계자 지도), `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/feasibility-assessment.md`(실현 가능성 평가), `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/constraint-register.md`(제약 목록), `aidlc/spaces/default/intents/261208-ourday-v1/ideation/scope-definition/scope-document.md`(범위 정의), `aidlc/spaces/default/intents/261208-ourday-v1/ideation/scope-definition/intent-backlog.md`(작업 후보 목록)와 이 단계의 답변(`approval-handoff-questions.md`)을 묶은 것이다.

## 문제와 의도

- 청첩장을 받은 하객이 결혼식 전까지 함께 참여할 거리가 없다. v1은 청첩장 속 정원 링크로 들어와 다른 하객과 함께 머무는 정원을 연다. (intent-statement)
- 목표는 상용 SaaS가 아니라 실제 결혼식(2027-02-27)에서 안정적으로 쓸 수 있는 MVP다. (intent-statement)
- 성공 기준은 두 가지다. ① 하객이 모바일 브라우저에서 정원 링크를 눌러 큰 어려움 없이 정원에 들어온다. ② 두 명 이상이 같은 정원에서 서로의 움직임을 본다. (intent-statement)

## 사람

| 누구 | 역할 | Source |
|---|---|---|
| 신부 | Product Owner, 개발 참여 | stakeholder-map |
| 신랑 진용 | Technical Lead, 개발 참여 | stakeholder-map |
| 하객 | 주 사용자. 가입·앱 설치 없이 링크로 들어온다 | stakeholder-map, constraint-register C-20 |
| 별도 청첩장 서비스 | 정원의 유일한 입구 | stakeholder-map, constraint-register C-21 |

## 시장 검증

이번 작업 계획에는 시장 조사 단계가 없다. 한 번의 결혼식을 위한 개인 프로젝트이고 상용 서비스가 아니어서 시장 검증은 하지 않았다. (Inferred: intent-statement "상용 SaaS가 아닌 MVP")

## 실현 가능성과 큰 위험

조건부로 가능하다. 연말연시 개발 시간을 늘리고 빠진 에셋을 개발과 함께 만들어 승인하는 것이 조건이다. (feasibility-assessment)

| 위험 | 대응 (두 사람이 받아들임) | Source |
|---|---|---|
| 1월 초까지 첫 공개를 끝내지 못함 (R-01) | 늦으면 꽃 심기·메시지를 먼저 1월 안으로 미룬다. 그래도 어려우면 발송을 늦춘다 | [Q2] scope-document |
| 아바타 에셋 승인 지연 (R-02) | 아바타와 UI-001을 에셋 첫 순서로 두고 개발 첫 주에 승인한다 | [Q2] intent-backlog |
| 메신저 앱 안 브라우저에서 실시간 움직임 문제 (R-05) | 첫 조각(IB-00)에서 실제 휴대폰과 메신저로 확인한다 | [Q2] intent-backlog |
| 결혼식 당일 장애 대비 부족 (R-07) | 청첩장 서비스로 예식 정보 확인, Festival 끄기·다시 켜기 | [Q2] scope-document S-14 |

## 범위

| 공개 | 언제 | 무엇 | Source |
|---|---|---|---|
| R1 첫 공개 | 2027년 1월 초 | Must: 정원 입장, 예식 정보, 닉네임·아바타, 함께 움직이기 / Should: 꽃 심기, 메시지(+숨기기) | scope-document |
| R2 | 1월 안 | Should: 사진(확인 뒤 공개) / Could: 미션·배지, 하트·반짝임 효과 | scope-document |
| R3 | 2월 중순 완성, 2027-02-27 사용 | Must: OUR DAY Festival, 당일 최소 대비 | scope-document |
| R4 | 결혼식 뒤 | Should: Memory Garden 정원 보존 / Could: 하객 개인 추억 카드 | scope-document |

범위 밖: 실시간 채팅, 운영 모니터링·알람, 장애 대응 런북, 성능·부하 검증, 운영 피드백 최적화, 결제·멀티테넌시, 게임 경제, 네이티브 앱, 청첩장 자체. (scope-document)

## 화면과 에셋

- 화면 시안 없이 Inception을 시작한다. 화면은 이후 설계 단계에서 저장소의 `DESIGN.md` 기준으로 만든다. [Q5]
- 승인된 에셋은 정원 7종(GAR-001~007)뿐이다. MISSING_ASSETS: 하객 아바타(Batch 02), UI-001, INT-001, INT-002(첫 공개), INT-003, INT-004, UI-002, FES-001~003(나중). AI가 만들고 두 사람이 검수·승인한다. (feasibility-assessment, constraint-register C-30 C-33)

## 팀과 자원

- 두 사람이 개발한다. 첫 조각(IB-00)은 함께 만들고 그 뒤 묶음을 나눠 각자 자기 폴더에서 동시에 만든다. 에셋 검수·승인은 함께 한다. [Q6]
- 운영 비용 월 3만 원 이하, 연말연시 두 사람 합쳐 주 20시간 이상 개발을 약속했다. [Q3]
- 쓸 수 있는 계정: 개인 AWS, Vercel, Supabase. 어느 것을 쓸지는 설계 단계에서 정한다. (constraint-register C-42)

## Inception에 넘기는 것

- 첫 할 일: `docs/PRD.md`와 `docs/DECISIONS.md` D-003의 "1인 개발" 표기를 2인 개발로 고친다. 두 사람이 이번 단계에서 고치기로 정했다. [Q4]
- 요구사항 단계에서 정할 것: 예상 하객 수와 최대 동시 접속 수, 메시지 글자 수 제한, Memory Garden 보존 기간, 국내 개인정보 관련 법의 고지·동의 수준.
- 설계 단계 초기에 확인할 것: 메신저 앱 안 브라우저 동작, 후보 서비스 요금제 한도, 청첩장 서비스의 버튼 문구·공유 미리보기 변경 가능 여부.
- 계약 설계에서 고정할 것: IB-00의 공유 접점(하객 정보, 정원 상태, 실시간으로 주고받는 내용의 모양).

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/intent-statement.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/stakeholder-map.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/feasibility-assessment.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/constraint-register.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/raid-log.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/scope-definition/scope-document.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/scope-definition/intent-backlog.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/approval-handoff/approval-handoff-questions.md`: [Q1]~[Q7]
- `DESIGN.md`, `docs/PRD.md`, `docs/DECISIONS.md`

## Assumptions & Open Questions

- [assumption] 연말연시에 두 사람이 합쳐 주 20~35시간을 개발에 쓸 수 있다고 보고 일정을 잡았다. 두 사람은 주 20시간 이상을 약속했다(Q3).
- [assumption] AI로 만든 아바타·아이템 에셋이 짧은 기간에 검수·승인될 수 있다고 본다(RAID A-05).
- Unresolved: 예상 하객 수와 최대 동시 접속 수 (요구사항 단계).
- Unresolved: 메신저 앱 안 브라우저 동작 (첫 조각에서 확인).
- Unresolved: 국내 개인정보 관련 법의 고지·동의 수준 (요구사항 단계).

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-09-006-88f0
mode: light / 강도 보수
metrics:
  char_in: 4698
  char_out: 4693
  change_rate: 0.2%
  self_check: 6/6
  grade: B
categories:  # before → after
  C-11 연결어미 뒤 쉼표: 2 → 0
  A-19 이중 조사 '~에서의': 1 → 0
  C-10 콜론 부제 헤딩: 2 → 2 (문서 제목·실제 절 제목, 호출자 지시로 헤딩 보존)
  C-8 'A가 아니라 B' 대구: 1 → 1 (고립 사용, 보존)
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅
  - S1 잔존 0건: ✅
  - 인공 표현 추가 없음: ✅
highlights:
  - id: C-11
    before: "두 사람(신부, 진용)이 의도와 범위에 함께 동의했고, 큰 위험과 대응, 비용·시간 전제를 받아들였다."
    after: "두 사람(신부, 진용)이 의도와 범위에 함께 동의했고 큰 위험과 대응, 비용·시간 전제를 받아들였다."
  - id: C-11
    before: "첫 조각(IB-00)은 함께 만들고, 그 뒤 묶음을 나눠 각자 자기 폴더에서 동시에 만든다."
    after: "첫 조각(IB-00)은 함께 만들고 그 뒤 묶음을 나눠 각자 자기 폴더에서 동시에 만든다."
  - id: A-19
    before: "Unresolved: 메신저 앱 안 브라우저에서의 동작 (첫 조각에서 확인)."
    after: "Unresolved: 메신저 앱 안 브라우저 동작 (첫 조각에서 확인)."
residual_findings: 없음 (C-10 헤딩 2건은 리포트의 실제 제목·절 제목이라 보존 예외)
grade_reason: "B — S1 0건, 자체검증 6항 통과. 원문이 이미 담백한 평서체라 변경률 0.2%로 A 기준 하한(10%)에 못 미친다. 보수 강도에 맞춰 최소 수정만 했다."
-->
