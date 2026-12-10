# OUR DAY v1: 제약 목록

이 목록은 `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/intent-statement.md`(의도 정리)와 이 단계의 답변(`feasibility-questions.md`)에서 확인한 제약을 모은 것이다. 이후 단계는 이 제약을 벗어나는 결정을 하기 전에 두 사람의 승인을 받는다.

구분: Source-derived(자료에서 확인), Inferred(자료를 바탕으로 추론), Proposed(검토용 제안), Unresolved(아직 정하지 않음).

## 일정·조직 제약

| ID | 제약 | 구분 | Source |
|---|---|---|---|
| C-01 | 청첩장 발송 2027년 1월 초(1~10일)에 첫 공개 범위가 열려 있어야 한다 | Source-derived | [Q1] intent-statement |
| C-02 | 결혼식은 2027-02-27이다 | Source-derived | [memory:M1] |
| C-03 | 개발은 두 사람이 한다. 평소 합쳐 주 10~20시간, 연말연시에는 주 20시간 이상 | Source-derived | [memory:M2] [Q6] [Q10] |
| C-04 | 주요 제품·기술 결정은 신부(Product Owner)와 진용(Technical Lead)이 함께 승인한다 | Source-derived | `aidlc/spaces/default/memory/project.md` |
| C-05 | 진행 공유는 단계별 승인 때만 한다 | Source-derived | intent-statement |
| C-06 | Unit은 서로 의존이 적게(각자 자기 폴더) 나누고 공유 파일과 접점은 첫 조각과 계약 설계에서 먼저 고정한 뒤 나머지를 동시에 만든다 | Source-derived | [desc] |
| C-07 | 모든 질문에는 답할 사람의 역할(기획·디자인·개발·QA)을 표시한다 | Source-derived | [desc] |

## 범위 제약

| ID | 제약 | 구분 | Source |
|---|---|---|---|
| C-10 | 첫 공개 범위: 링크로 정원 입장, 여러 하객의 실시간 움직임, 꽃 심기, 메시지 | Source-derived (최종 범위는 범위 정의 단계에서 확정) | [Q2] |
| C-11 | 사진, 미션·배지, Festival, Memory Garden은 청첩장 발송 뒤에 추가한다 | Source-derived | [Q2] |
| C-12 | 실시간 채팅은 v1에서 제외한다 | Source-derived | `aidlc/spaces/default/memory/project.md` |
| C-13 | 운영 모니터링·알람, 장애 대응 런북, 성능·부하 검증, 운영 피드백 최적화는 범위 밖이다. 별도 비기능 요구사항은 없다 | Source-derived | [desc] |
| C-14 | 상용 SaaS 운영(결제, 멀티테넌시), 복잡한 게임 경제, 네이티브 앱은 v1 범위가 아니다 | Source-derived | `docs/PRD.md` 6절 |
| C-15 | 상세 기획은 `docs/PRD.md`를 따른다. 별도 기획 PDF나 PRD v1.1 전문은 없다 | Source-derived | [desc] `aidlc/spaces/default/memory/project.md` |

## 사용자·접속 제약

| ID | 제약 | 구분 | Source |
|---|---|---|---|
| C-20 | 하객은 회원가입이나 앱 설치 없이 들어온다 | Source-derived | intent-statement |
| C-21 | 정원의 입구는 별도 청첩장 서비스 안의 정원 링크다. 서비스는 정했고 외부 링크 버튼을 넣을 수 있다 | Source-derived | [Q9] `docs/DECISIONS.md` D-014 |
| C-22 | 예식 날짜·장소와 청첩장으로 돌아가는 링크는 게임 화면 밖에서도 볼 수 있어야 한다 | Source-derived | `docs/PRD.md` 5절 |
| C-23 | 모바일 브라우저가 기본 사용 환경이다 | Source-derived | `aidlc/spaces/default/memory/project.md` |
| C-24 | 메신저 앱 안의 브라우저에서도 동작해야 할 가능성이 크다 | Inferred | 청첩장이 메신저로 공유된다는 추론 |

## 에셋 제약

| ID | 제약 | 구분 | Source |
|---|---|---|---|
| C-30 | `assets/asset-catalog.json`에 `status: approved`로 등록된 에셋만 코드와 화면에 쓴다. 임시 그림도 예외가 아니다 | Source-derived | [desc] [memory:M3] |
| C-31 | 카탈로그에 없는 에셋은 MISSING_ASSETS로 보고한다 | Source-derived | [desc] |
| C-32 | 현재 승인된 에셋은 정원 에셋 7종(GAR-001~007)뿐이다 | Source-derived | `assets/asset-catalog.json` |
| C-33 | 부족한 에셋은 AI가 만들고 두 사람이 검수·승인한다. AI가 만든 에셋도 자동 승인되지 않는다 | Source-derived | [Q5] `aidlc/spaces/default/memory/project.md` |

## 기술·운영 제약

| ID | 제약 | 구분 | Source |
|---|---|---|---|
| C-40 | 서비스 형태는 Web이다 | Source-derived | `docs/DECISIONS.md` D-011 |
| C-41 | 기술 스택 후보(Next.js, TypeScript, Tailwind CSS, Phaser, Supabase, Vercel, AWS)는 확정 전이다 | Source-derived | [memory:M5] |
| C-42 | 쓸 수 있는 계정: 개인 AWS, Vercel, Supabase | Source-derived | [Q8] |
| C-43 | 운영 비용은 월 3만 원 이하 | Source-derived | [Q4] |
| C-44 | 개발·실행 서버는 `127.0.0.1`에만 바인드한다 | Source-derived | `aidlc/spaces/default/memory/project.md` |
| C-45 | 저장소는 공개 저장소다. 비밀 키와 설정값을 저장소에 두지 않는다 | Source-derived (공개 여부), Inferred (비밀 관리) | `docs/DECISIONS.md` D-012 |
| C-46 | TypeScript를 우선 검토하고 포맷터와 린터를 쓴다 | Source-derived | `aidlc/spaces/default/memory/project.md` |

## 개인정보·규제 제약

| ID | 제약 | 구분 | Source |
|---|---|---|---|
| C-50 | 하객의 닉네임, 메시지, 사진은 신뢰할 수 없는 입력으로 다루고 기본적으로 보호한다 | Source-derived | [memory:M4] `docs/ARCHITECTURE.md` |
| C-51 | 사진은 비공개로 저장하고 하객에게 동의 문구를 보여 주며 신랑·신부가 확인한 뒤에만 정원에 보인다 | Source-derived | [Q3] |
| C-52 | 결제·의료 등 특수 규제 데이터는 다루지 않는다 | Inferred | `docs/PRD.md`에 해당 기능 없음 |
| C-53 | 국내 개인정보 관련 법의 고지·동의 요구 수준 | Unresolved | [assumption] |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/intent-capture/intent-statement.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/feasibility-questions.md`: [Q1]~[Q10]
- [desc] 작업 요청 원문
- [memory:M1]~[memory:M5] 및 `aidlc/spaces/default/memory/project.md`
- `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `assets/asset-catalog.json`

## Assumptions & Open Questions

- [assumption] C-24: 정원이 메신저 앱 안의 브라우저에서 열린다는 것은 추론이다. 설계 단계 초기에 실제 기기로 확인한다.
- [assumption] C-53: 국내 개인정보 관련 법의 고지·동의 수준은 요구사항 단계에서 확인한다.

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-08-002-c04d
metrics:
  char_in: 4355
  char_out: 4353
  change_rate: 0.1%
  self_check: 6/6
  grade: B
categories:  # before → after
  C-11 연결어미 뒤 쉼표: 4 → 2  (C-51 3항 나열 쉼표는 나열 구분 기능이라 보존)
  A·D·G·H·I·J 계열: 0 → 0  (탐지 없음)
  lexical_diversity S1 트리거: 표의 반복 라벨(Source-derived·파일 경로·ID) 때문 — 보존 필수 항목이라 처방 대상 아님
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅
  - S1 잔존 0건: ✅
  - 인공 표현 추가 없음: ✅
highlights:
  - id: C-11
    before: "Unit은 서로 의존이 적게(각자 자기 폴더) 나누고, 공유 파일과 접점은 첫 조각과 계약 설계에서 먼저 고정한 뒤"
    after: "Unit은 서로 의존이 적게(각자 자기 폴더) 나누고 공유 파일과 접점은 첫 조각과 계약 설계에서 먼저 고정한 뒤"
  - id: C-11
    before: "TypeScript를 우선 검토하고, 포맷터와 린터를 쓴다"
    after: "TypeScript를 우선 검토하고 포맷터와 린터를 쓴다"
residual_findings: 없음 (C-51 "저장하고, … 보여 주며," 쉼표 2개는 3항 나열 구분으로 보고 보수 강도에 따라 유지)
grade_reason: "B — S1 0건, 자체검증 6항 통과. 원문이 이미 간결한 평어 리포트라 변경률 0.1%로 A 등급 구간(10~25%)에 못 미침. 보수 강도에서 추가 손질 근거 없음."
-->
