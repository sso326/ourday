# OUR DAY v1: 작업 후보 목록 (Intent Backlog)

이 목록은 `aidlc/spaces/default/intents/261208-ourday-v1/ideation/scope-definition/scope-document.md`(범위 정의)의 기능을 나중에 Unit으로 나눌 후보 묶음으로 정리한 것이다. 근거는 `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/intent-statement.md`(의도 정리), `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/feasibility-assessment.md`(실현 가능성 평가), `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/constraint-register.md`(제약 목록)와 이 단계의 답변이다.

최종 Unit 구분과 크기는 Inception의 Unit 나누기·계획 단계에서 정한다. 여기 묶음은 검토용 제안(Proposed)이다.

## 우선순위 정하는 법

- 1차 기준은 MoSCoW다(범위 정의 문서와 같음).
- 같은 공개 안의 순서는 WSJF(늦어질 때 손해 ÷ 작업 크기)를 1~5 상대 점수로 매겨 정했다. 늦어질 때 손해 = 하객 가치 + 시간 압박 + 위험 줄이기. 점수는 모두 추정(Inferred)이며 작업 크기는 계획 단계에서 다시 잡는다.

## 후보 목록

| ID | 묶음 | 담는 기능 | 공개 | MoSCoW | 하객 가치 | 시간 압박 | 위험 줄이기 | 크기 | WSJF | Source |
|---|---|---|---|---|---|---|---|---|---|---|
| IB-00 | 첫 조각 | 링크로 들어와 두 사람이 서로 움직이는 모습을 보는 가장 얇은 흐름 + 공유 접점(하객 정보, 정원 상태, 실시간으로 주고받는 내용의 모양) 고정 | R1 | Must | 5 | 5 | 5 | 3 | 5.0 | [Q8] scope-document S-01 S-03 S-04 |
| IB-01 | 정원 입구 | 정원 입장, 예식 날짜·장소, 청첩장 돌아가기 링크(게임 화면 밖), 예식 정보 설정값 | R1 | Must | 4 | 5 | 2 | 1 | 11.0 | scope-document S-01 S-02 |
| IB-02 | 하객 참여 | 닉네임·아바타 고르기, 다시 들어와도 같은 하객으로 이어지기 | R1 | Must | 4 | 5 | 3 | 2 | 6.0 | scope-document S-03 |
| IB-03 | 함께 움직이기 | 여러 하객의 움직임 표시, 휴대폰 조작, 연결이 끊겼다 다시 붙을 때 | R1 | Must | 5 | 5 | 4 | 3 | 4.7 | scope-document S-04 |
| IB-04 | 꽃 심기 | 정해진 자리에 꽃 심기, 저장, 모두에게 같게 보이기, 정원 성장 | R1 목표 | Should | 4 | 3 | 2 | 2 | 4.5 | [Q1] scope-document S-05 |
| IB-05 | 메시지 | 짧은 메시지 남기기·보기, 신랑·신부의 메시지 숨기기 | R1 목표 | Should (숨기기는 메시지와 함께 Must) | 4 | 3 | 3 | 2 | 5.0 | [Q1] [Q2] [Q3] scope-document S-06 S-07 |
| IB-06 | 사진 | 비공개 저장, 동의 문구, 신랑·신부 확인 뒤 공개, 사진 승인 화면 | R2 | Should | 4 | 3 | 3 | 3 | 3.3 | [Q3] [Q6] scope-document S-08 |
| IB-07 | 미션·배지와 효과 | 가벼운 미션·배지, 하트·반짝임 효과 | R2 | Could | 2 | 1 | 1 | 2 | 2.0 | [Q4] [Q7] scope-document S-09 S-10 |
| IB-08 | OUR DAY Festival | 관리자가 시작하는 결혼식 당일 모드, 끄기·다시 켜기, 정원이 안 열릴 때 청첩장 서비스로 예식 정보 확인 | R3 | Must | 5 | 4 | 4 | 3 | 4.3 | [memory:M1] [Q6] [Q9] scope-document S-11 S-14 |
| IB-09 | Memory Garden | 결혼식 뒤 정원 마지막 모습 보존·다시 보기, 시간이 남으면 하객 개인 추억 카드 | R4 | Should (추억 카드는 Could) | 4 | 1 | 1 | 2 | 3.0 | [Q5] scope-document S-12 S-13 |

> WSJF는 같은 공개 안에서만 비교한다. 공개 순서(R1 → R2 → R3 → R4)는 마감이 정한다. IB-01은 작고 꼭 필요해서 점수가 높다. IB-00은 점수가 IB-01보다 낮지만 나머지 묶음이 모두 기대는 공유 접점을 고정하므로 가장 먼저 만든다. [Q8]

## 만드는 순서와 동시 작업

```mermaid
flowchart TD
    IB00["IB-00 첫 조각 + 공유 접점"] --> IB01["IB-01 정원 입구"]
    IB00 --> IB02["IB-02 하객 참여"]
    IB00 --> IB03["IB-03 함께 움직이기"]
    IB02 --> IB04["IB-04 꽃 심기"]
    IB02 --> IB05["IB-05 메시지"]
    IB02 --> IB06["IB-06 사진"]
    IB04 --> IB07["IB-07 미션·배지와 효과"]
    IB03 --> IB08["IB-08 Festival"]
    IB04 --> IB09["IB-09 Memory Garden"]
    IB05 --> IB09
```

<!-- Text fallback: IB-00 첫 조각이 가장 먼저다. IB-01 정원 입구, IB-02 하객 참여, IB-03 함께 움직이기는 IB-00 뒤에 동시에 만든다. IB-04 꽃 심기, IB-05 메시지, IB-06 사진은 IB-02 뒤에 만든다. IB-07 미션·배지와 효과는 IB-04 뒤에, IB-08 Festival은 IB-03 뒤에, IB-09 Memory Garden은 IB-04와 IB-05 뒤에 만든다. -->

| 순서 | 동시에 만드는 것 | 끝낼 때 | 메모 |
|---|---|---|---|
| 1 | IB-00 | 개발 첫 주 | 실제 휴대폰과 메신저 앱 안 브라우저에서 두 사람이 서로 움직이는 모습을 확인한다 (RAID R-05) |
| 2 | IB-01, IB-02, IB-03 | 1월 초 발송 전 | 각자 자기 폴더에서 만든다 (constraint-register C-06) |
| 3 | IB-04, IB-05 | 1월 초 발송 전 목표, 늦으면 1월 안 | 일정이 밀리면 가장 먼저 미룬다 [Q1] |
| 4 | IB-06, IB-07 | 사진은 1월 안, 미션·효과는 시간이 남으면 | [Q4] [Q6] [Q7] |
| 5 | IB-08 | 2월 중순까지 완성·시험 | [Q6] |
| 6 | IB-09 | 결혼식 뒤 | [Q5] |

## 에셋 트랙 (MISSING_ASSETS)

에셋은 코드 묶음이 아니지만 화면에 기능을 보이려면 먼저 승인되어야 한다. AI가 만들고 두 사람이 검수·승인한다. 카탈로그에 승인된 에셋은 현재 정원 에셋 7종(GAR-001~007)뿐이다. constraint-register C-30 C-32 C-33

| 순서 | 에셋 | 기다리는 묶음 | 필요한 때 |
|---|---|---|---|
| 1 | 하객 아바타 (Batch 02), UI-001 기본 UI 아이콘 | IB-00, IB-02, IB-03 | 개발 첫 주 |
| 2 | INT-001 꽃 아이템, INT-002 말풍선 | IB-04, IB-05 | 1월 초 발송 전 |
| 3 | FES 사진 액자, UI-002 빈 화면 그림 | IB-06 | 1월 안 |
| 4 | INT-003 하트·반짝임 효과, INT-004 배지 | IB-07 | 시간이 남으면 |
| 5 | FES-001~003 Festival 배경 | IB-08 | 2월 초 |

## 이후 단계에 넘기는 것

- Unit 나누기: 위 묶음을 출발점으로 쓰되, 각 Unit이 자기 폴더에서 독립적으로 만들어지도록 경계를 다시 본다. [desc]
- 계약 설계: IB-00에서 고정할 공유 접점의 목록을 정식 계약으로 만든다. [desc]
- 요구사항: 하객 수·동시 접속 수, 메시지 글자 수 제한, Memory Garden 보존 기간을 정한다. (scope-document "Assumptions & Open Questions")

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/scope-definition/scope-document.md`: S-01~S-14, 공개 순서
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/scope-definition/scope-definition-questions.md`: [Q1]~[Q9] (추천안으로 정함)
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/intent-statement.md`: 성공 기준
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/feasibility-assessment.md`: 일정 추정, MISSING_ASSETS
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/constraint-register.md`: C-06, C-30, C-32, C-33
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/raid-log.md`: R-05
- [desc] 작업 요청 원문 (병렬 개발 방식)
- [memory:M1] `aidlc/spaces/default/memory/project.md` (Festival은 관리자가 시작)
- `assets/asset-catalog.json`

## Assumptions & Open Questions

- [assumption] WSJF 점수와 작업 크기는 모두 추정이다. 계획 단계에서 실제 크기를 잡으면 같은 공개 안의 순서가 바뀔 수 있다.
- [assumption] IB-00 첫 조각을 개발 첫 주 안에 끝낼 수 있다고 본다. 그러려면 하객 아바타와 UI-001이 같은 주에 승인되어야 한다(RAID R-02).
- Unresolved: 묶음 경계가 그대로 Unit이 될지는 Unit 나누기 단계에서 정한다.

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-09-005-88f0
metrics:
  char_in: 5346
  char_out: 5338
  change_rate: 0.4%
  self_check: 6/6
  grade: B
categories:  # before → after
  A-19 이중 조사 '~에서의': 1 → 0
  D-8 분열문 '~것은 ~때문이다': 1 → 0
  C-11 연결어미 뒤 쉼표: 0 → 0
  A-18 3중 관형절: 1 → 1 (보존 — 표 셀·원문 의미 구조, 보수 강도)
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅
  - S1 잔존 0건: ✅
  - 인공 표현 추가 없음: ✅
highlights:
  - id: A-19
    before: "같은 공개 안에서의 순서는 WSJF(늦어질 때 손해 ÷ 작업 크기)를"
    after: "같은 공개 안의 순서는 WSJF(늦어질 때 손해 ÷ 작업 크기)를"
  - id: D-8
    before: "IB-01의 점수가 높은 것은 작고 꼭 필요하기 때문이다."
    after: "IB-01은 작고 꼭 필요해서 점수가 높다."
residual_findings: lexical_diversity 낮음(z=-4.02)은 목록 문서 특성상 '묶음·공개·하객' 등 내용 앵커 반복에서 온다. 앵커 보존 원칙에 따라 유지. A-18 관형절 1건("나머지 묶음이 모두 기대는 공유 접점")은 의미 손실 우려로 보수 강도에서 유지.
grade_reason: "B — S1 0건, 자체검증 6항 통과. 원문 AI 티가 적어 변경률 0.4%로 A 기준(10~25%) 하한 미달. 평서체 '-다' register·마크다운 구조·ID·태그 그대로."
-->
