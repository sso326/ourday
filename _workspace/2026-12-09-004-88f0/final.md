# OUR DAY v1: 범위 정의

## 한 줄 요약

v1은 청첩장 속 정원 링크에서 시작해 결혼식 뒤 Memory Garden까지 이어지는 하객 여정을 네 번에 나눠 연다. 1월 초 청첩장 발송 때(첫 공개)는 "링크로 들어와 서로 움직이는 모습을 보는 정원"이 반드시 열려 있어야 한다. 꽃 심기와 메시지는 같은 때를 목표로 하되 늦으면 가장 먼저 1월 안으로 미룬다. [Q1]

이 범위는 `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/intent-statement.md`(의도 정리), `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/feasibility-assessment.md`(실현 가능성 평가), `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/constraint-register.md`(제약 목록)와 이 단계의 답변(`scope-definition-questions.md`)을 바탕으로 한다. 이 단계의 답변은 신랑(진용)이 추천안으로 정해 달라고 맡겨서 그대로 정했다.

## 공개 순서

| 공개 | 언제 | 하객이 할 수 있는 것 | Source |
|---|---|---|---|
| R1 첫 공개 | 2027년 1월 초(1~10일), 청첩장 발송 때 | 링크로 정원 입장, 예식 정보 보기, 닉네임·아바타 고르기, 여러 하객과 함께 움직이기, 꽃 심기·메시지 남기기(늦으면 R2로) | [Q1] constraint-register C-01 C-10 |
| R2 결혼식 전 추가 | 발송 뒤 1월 안 (미션은 2월 초까지) | 사진 올리기(신랑·신부 확인 뒤 공개), 미룬 꽃 심기·메시지, 시간이 남으면 미션·배지와 하트·반짝임 효과 | [Q4] [Q6] [Q7] constraint-register C-11 C-51 |
| R3 결혼식 당일 | 2월 중순까지 완성해 미리 시험, 2027-02-27 당일 사용 | 관리자가 시작하는 OUR DAY Festival | [Q6] [memory:M1] |
| R4 결혼식 뒤 | 2027-02-27 이후 | Memory Garden: 정원 마지막 모습 다시 보기, 시간이 남으면 하객 개인 추억 카드 | [Q5] [memory:M3] |

## 범위 안 (In Scope)

MoSCoW 기준: Must(없으면 해당 공개가 실패), Should(중요하지만 늦으면 다음 공개로 미룸), Could(시간이 남으면), Won't(v1에서 하지 않음).

| ID | 기능 | 공개 | 우선순위 | 설명 | Source |
|---|---|---|---|---|---|
| S-01 | 정원 입장 | R1 | Must | 청첩장 서비스의 정원 링크를 누르면 회원가입·앱 설치 없이 정원 입구에 도착한다 | intent-statement 성공 기준, constraint-register C-20 C-21 |
| S-02 | 예식 정보와 청첩장 돌아가기 | R1 | Must | 예식 날짜·장소와 청첩장으로 돌아가는 링크를 게임 화면 밖에서도 볼 수 있다. 예식 정보는 첫 공개 때 설정값으로 고정한다 | constraint-register C-22, [Q3] |
| S-03 | 닉네임·아바타 고르기 | R1 | Must | 하객이 닉네임과 아바타를 골라 참여하고, 다시 들어와도 같은 하객으로 이어진다 | `docs/PRD.md` 5절, `docs/GAME_DESIGN.md` |
| S-04 | 함께 움직이기 | R1 | Must | 여러 하객이 같은 정원에 있으면서 서로 움직이는 모습을 본다. 휴대폰 화면에서 조작할 수 있다 | intent-statement 성공 기준, constraint-register C-23 |
| S-05 | 꽃 심기와 정원 성장 | R1 목표 | Should | 정해진 자리에 꽃을 심으면 저장되고 모두에게 같게 보인다. 늦으면 가장 먼저 R2로 미룬다 | [Q1] constraint-register C-10 |
| S-06 | 메시지 | R1 목표 | Should | 짧은 글자 수 제한이 있는 메시지가 바로 보인다. 늦으면 S-05와 함께 R2로 미룬다 | [Q1] [Q2] |
| S-07 | 메시지 숨기기 | S-06과 함께 | Must (S-06을 열 때) | 신랑·신부가 부적절한 메시지를 언제든 숨길 수 있다. 첫 공개의 유일한 관리 화면이다 | [Q2] [Q3] |
| S-08 | 사진 올리기 | R2 | Should | 사진은 비공개로 저장하고 하객에게 동의 문구를 보여 주며 신랑·신부가 확인한 뒤에만 정원에 보인다. 사진 승인 화면도 이때 만든다 | [Q3] [Q6] constraint-register C-51 |
| S-09 | 미션·배지 | R2 | Could | 시간이 남으면 결혼식 전에 연다. 시간이 없으면 v1에서 뺀다 | [Q4] `docs/PRD.md` 5절 |
| S-10 | 하트·반짝임 효과 | R2 | Could | 첫 공개에서 빼고 발송 뒤에 추가한다 | [Q7] |
| S-11 | OUR DAY Festival | R3 | Must | 결혼식 당일 관리자가 시작하는 특별 모드. 관리자가 끄거나 다시 켤 수 있다. 2월 중순까지 완성해 두 사람이 미리 시험한다 | [memory:M1] [Q6] [Q9] |
| S-12 | Memory Garden 정원 보존 | R4 | Should | 결혼식 뒤 정원 마지막 모습을 보존해 하객이 다시 볼 수 있다 | [Q5] [memory:M3] |
| S-13 | 하객 개인 추억 카드 | R4 | Could | 시간이 남으면 만든다 | [Q5] |
| S-14 | 당일 최소 대비 | R3 | Must | 정원이 안 열려도 청첩장 서비스에서 예식 정보를 볼 수 있음을 확인한다. Festival 끄기·다시 켜기는 S-11에 포함한다 | [Q9] [memory:M4] |

## 범위 밖 (Out of Scope)

| 항목 | 이유 | Source |
|---|---|---|
| 실시간 채팅 | 프로젝트에서 이미 제외하기로 정했다 | [memory:M2] constraint-register C-12 |
| 운영 모니터링·알람, 장애 대응 런북, 성능·부하 검증, 운영 피드백 최적화 | 요청에서 범위 밖으로 두었다. 결혼식 당일 대비는 S-14의 최소 범위만 둔다 | [desc] [Q9] constraint-register C-13 |
| 별도 비기능 요구사항 | 요청에서 두지 않기로 했다 | [desc] |
| 상용 SaaS 운영(결제, 멀티테넌시) | v1은 한 번의 결혼식을 위한 것이다 | constraint-register C-14 |
| 복잡한 게임 경제·인벤토리·성장 시스템 | PRD의 비목표다 | `docs/PRD.md` 6절 |
| 네이티브 앱 | 서비스 형태는 Web이다 | constraint-register C-14 C-40 |
| 청첩장 자체(디자인, 발송, 참석 회신) | 별도 청첩장 서비스가 맡는다 | constraint-register C-21 |
| 첫 공개 때 예식 정보 편집 화면 | 첫 공개 때는 설정값으로 고정한다 | [Q3] |
| 카탈로그에 승인되지 않은 에셋 사용 | 임시 그림도 쓸 수 없다. 해당 기능은 에셋 승인 뒤에 화면에 나온다 | [memory:M5] constraint-register C-30 |

## 최소 기능 범위 (MVP)

첫 공개의 최소 범위는 S-01~S-04다. 이 네 가지가 성공 기준 두 가지("링크로 큰 어려움 없이 입장", "두 명 이상이 서로의 움직임을 본다")를 그대로 채운다. 꽃 심기(S-05)와 메시지(S-06, S-07)는 첫 공개 목표지만 최소 범위는 아니다. [Q1] (intent-statement 성공 기준)

## 일정과 범위 맞추기

- 발송 전 쓸 수 있는 시간은 대략 70~160시간으로 추정했다(실현 가능성 평가, Inferred). Must 항목(S-01~S-04)이 이 시간의 60% 안에 들어가는지는 다음 계획 단계에서 Unit 크기를 잡을 때 다시 확인한다. (Inferred)
- 일정이 밀리면 이 순서로 줄인다. ① 하트·반짝임 효과와 미션은 이미 첫 공개에서 빠져 있다 → ② 꽃 심기·메시지를 1월 안으로 미룬다 → ③ 그래도 어려우면 청첩장 발송을 1월 중순~말로 늦춘다. ③은 두 사람이 다시 정한다. [Q1] (feasibility-assessment "첫 공개 범위가 늦어질 때")
- 마감이 있는 기능: 첫 공개(1월 초), 사진(1월 안), Festival(2월 중순까지 완성·시험), 결혼식(2027-02-27). [Q6] constraint-register C-01 C-02

## 만드는 순서 원칙

- 위험 먼저 만든다. 첫 조각은 "링크로 들어와 두 사람이 서로 움직이는 모습을 보는" 가장 얇은 흐름이며 실제 휴대폰과 메신저 앱 안 브라우저에서 확인한다. [Q8] (RAID R-05)
- 첫 조각과 계약 설계에서 공유 접점(하객 정보, 정원 상태, 실시간으로 주고받는 내용의 모양 등)을 먼저 고정한다. 나머지는 각자 자기 폴더에서 동시에 만든다. [desc] constraint-register C-06
- 에셋은 개발과 나란히 만든다. 하객 아바타와 UI 아이콘(UI-001)이 가장 먼저고 그다음 꽃(INT-001)과 말풍선(INT-002)이다. AI가 만든 에셋도 두 사람이 검수·승인해야 쓸 수 있다. constraint-register C-30 C-33

## 하객 여정 (Value Stream)

```mermaid
flowchart LR
    A["청첩장 받음 (별도 서비스)"] --> B["정원 링크 누름"]
    B --> C["정원 입구: 예식 정보 보기"]
    C --> D["닉네임·아바타 고르기"]
    D --> E["함께 움직이기"]
    E --> F["꽃 심기·메시지 남기기"]
    F --> G["사진 올리기 (R2)"]
    G --> H["결혼식 당일 Festival (R3)"]
    H --> I["Memory Garden 다시 보기 (R4)"]
```

<!-- Text fallback: 하객은 별도 서비스의 청첩장을 받고 정원 링크를 누른다. 정원 입구에서 예식 정보를 보고 닉네임과 아바타를 고른 뒤 다른 하객과 함께 움직인다. 꽃을 심고 메시지를 남기며, R2에서 사진을 올린다. R3에서 결혼식 당일 Festival에 참여하고, R4에서 Memory Garden을 다시 본다. -->

| 여정 단계 | 하객이 얻는 것 | 공개 | 필요한 에셋 (MISSING_ASSETS) |
|---|---|---|---|
| 정원 입장·예식 정보 | 결혼식 전 함께할 곳이 생긴다 | R1 | 정원 에셋은 승인됨(GAR-001~007), UI-001 없음 |
| 닉네임·아바타, 함께 움직이기 | 다른 하객과 같은 공간에 있는 느낌 | R1 | 하객 아바타(Batch 02) 없음 |
| 꽃 심기·메시지 | 정원에 자기 흔적을 남긴다 | R1 목표 | INT-001, INT-002 없음 |
| 사진·미션·효과 | 더 풍성하게 참여한다 | R2 | FES 사진 액자, INT-003, INT-004, UI-002 없음 |
| Festival | 결혼식 당일 함께 축하한다 | R3 | FES-001~003 없음 |
| Memory Garden | 결혼식 뒤에도 추억을 다시 본다 | R4 | 아직 정해진 에셋 없음 |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/intent-statement.md`: 문제, 사용자, 성공 기준, 청첩장 발송 시기
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/feasibility-assessment.md`: 일정 추정, 늦어질 때의 대안 순서, MISSING_ASSETS
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/constraint-register.md`: C-01~C-53
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/raid-log.md`: R-05, R-06, R-07
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/scope-definition/scope-definition-questions.md`: [Q1]~[Q9] (추천안으로 정함)
- [desc] 작업 요청 원문
- [memory:M1]~[memory:M5] `aidlc/spaces/default/memory/project.md`
- `docs/PRD.md`, `docs/GAME_DESIGN.md`, `docs/DEVELOPMENT_ROADMAP.md`, `assets/asset-catalog.json`

## Assumptions & Open Questions

- [assumption] Must 항목(S-01~S-04)을 발송 전 시간의 60% 안에 만들 수 있다고 본다. 다음 계획 단계에서 Unit 크기를 잡을 때 확인한다.
- [assumption] 메시지를 바로 보이게 하고 나중에 숨기는 방식(Q2)이 결혼식 하객 규모에서 감당할 만하다고 본다. 메시지 글자 수 제한 값은 요구사항 단계에서 정한다.
- [assumption] 첫 공개 때 예식 정보를 설정값으로 고정해도 바뀔 일이 거의 없다고 본다. 바뀌면 다시 배포해서 고친다.
- Unresolved: 예상 하객 수와 최대 동시 접속 수 (요구사항 단계).
- Unresolved: 정원이 메신저 앱 안의 브라우저에서 잘 동작하는지 (첫 조각에서 확인).
- Unresolved: 청첩장 서비스의 버튼 문구와 공유 미리보기를 바꿀 수 있는지.
- Unresolved: 국내 개인정보 관련 법이 요구하는 고지·동의 수준 (요구사항 단계).
- Unresolved: Memory Garden을 얼마나 오래 열어 두고 언제 지울지 (요구사항 단계, `docs/PRD.md` 10절).

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-09-004-88f0
metrics:
  char_in: 7060
  char_out: 7066
  change_rate: ~1.5% (자가 추정, 확정은 verify_gates.py)
  self_check: 6/6
  grade: B
categories:  # before → after (본문 기준)
  C-11 연결어미 뒤 쉼표: 4 → 0 (Text fallback HTML 주석 안의 2건은 구조 보존 지시에 따라 미수정)
  A-18 좌향 관형 나열 (공유 접점 문장): 1 → 0
  반복 어구 '추천안으로 ... 추천안으로': 1 → 0
  어휘 점검 '여정' ×3: 유지 (하객 여정 = 고객 여정류 CX 용어, '둘 때' 해당)
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅
  - S1 잔존 0건: ✅
  - 인공 표현 추가 없음: ✅
highlights:
  - id: C-11
    before: "\"…보는 정원\"이 반드시 열려 있어야 하고, 꽃 심기와 메시지는 같은 때를 목표로 하되…"
    after: "\"…보는 정원\"이 반드시 열려 있어야 한다. 꽃 심기와 메시지는 같은 때를 목표로 하되…"
  - id: C-11/A-18
    before: "하객 정보, 정원 상태, 실시간으로 주고받는 내용의 모양 같은 공유 접점을 먼저 고정하고, 나머지는…"
    after: "공유 접점(하객 정보, 정원 상태, 실시간으로 주고받는 내용의 모양 등)을 먼저 고정한다. 나머지는…"
  - id: 반복
    before: "추천안으로 정해 달라고 맡겨 추천안으로 정했다."
    after: "추천안으로 정해 달라고 맡겨서 그대로 정했다."
  - id: C-11
    before: "가장 얇은 흐름이며, 실제 휴대폰과…"
    after: "가장 얇은 흐름이며 실제 휴대폰과…"
  - id: C-11
    before: "UI 아이콘(UI-001)이 가장 먼저고, 그다음 꽃(INT-001)과…"
    after: "UI 아이콘(UI-001)이 가장 먼저고 그다음 꽃(INT-001)과…"
residual_findings:
  - "lexical_diversity z=-3.57 (지표상 S1 트리거): ID·기능명·출처 태그 반복 때문이며 모두 보존 대상 앵커라 손대지 않음"
  - "C-11 2건: Text fallback HTML 주석 안 ('남기며,' '참여하고,') — 오케스트레이터 지시로 주석 원형 보존"
grade_reason: "B — S1 잔존 0, 자체검증 6항 통과. 원문이 이미 깔끔해 보수 강도로 최소 손질만 했고, 변경률이 A 구간(10~25%)에 못 미쳐 B. 리포트 평서체 '-다' 그대로."
-->
