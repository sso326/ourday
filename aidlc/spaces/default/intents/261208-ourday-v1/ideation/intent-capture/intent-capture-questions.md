# Intent Capture 질문

## Sources

- [desc] Initial description: "our-day v1을 만들자.\n상세 기획은 등재한 PRD.md 를 따른다.\n에셋은 asset-catalog.json에 있는 것만 쓰고,\n없으면 MISSING_ASSETS로 보고한다.\n범위 밖: 운영 모니터링·알람, 장애 대응 런북, 성능·부하 검증, 운영 피드백 최적화. 별도 비기능 요구사항은 없다.\n모든 질문에는 답할 사람의 역할(기획 · 디자인 · 개발 · QA)을 표시해 달라.\n시간을 아끼려고 병렬로 개발한다. Unit은 서로 의존이 적게(각자 자기 폴더) 나누고, 공유 파일과 접점은 첫 조각과 계약 설계에서 먼저 고정해\n나머지 Unit은 동시에 만든다."
- [scope] Workflow-selected scope: `classic`.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Way of Working`: "Product Owner: 신부"
- [memory:M2] `aidlc/spaces/default/memory/project.md#Way of Working`: "Technical Lead: 신랑 진용"
- [memory:M3] `aidlc/spaces/default/memory/project.md#Way of Working`: "주요 제품·기술 결정은 두 사람이 함께 검토하고 승인한다."
- [memory:M4] `aidlc/spaces/default/memory/project.md#Way of Working`: "1차 목표는 상용 SaaS가 아닌 실제 결혼식에서 안정적으로 사용할 수 있는 MVP다."
- [memory:M5] `aidlc/spaces/default/memory/project.md#Decided`: "결혼식 날짜: 2027-02-27"
- [memory:M6] `aidlc/spaces/default/memory/project.md#Decided`: "게스트는 별도 회원가입이나 앱 설치 없이 접속하는 방향"
- [memory:M7] `aidlc/spaces/default/memory/project.md#Decided`: "결혼식 당일 Festival은 관리자가 시작하는 방향"
- [memory:M8] `aidlc/spaces/default/memory/project.md#Scope Overrides`: "실시간 채팅은 초기 MVP에서 제외한다."
- [memory:M9] `aidlc/spaces/default/memory/project.md#Scope Overrides`: "모바일 청첩장부터 결혼식 당일, 결혼식 이후 Memory Garden까지 전체 여정을 고려한다. 단, 청첩장은 별도 서비스가 맡고 OUR DAY는 그 안의 정원 링크에서 시작한다. (D-014, 2026-12-08 두 사람 결정)"
- [memory:M10] `aidlc/spaces/default/memory/project.md#Decided`: "개발팀: 2인"

> 질문 제목의 `[기획]`·`[디자인]`·`[개발]`·`[QA]`는 답할 사람의 역할입니다. 누구든 답해도 됩니다.
> 선택지는 `docs/PRD.md`의 내용을 바탕으로 만들었습니다. PRD에 없는 것은 `Not yet defined`나 `X. Other`로 답해 주세요.

## Q1. [기획] OUR DAY v1이 해결하려는 문제

PRD 2절(비전)은 "하객이 초대장을 확인하는 데서 끝나지 않고 함께 정원을 가꾸며 결혼식의 이야기를 만들어 가는 경험"을 말합니다. v1에서 가장 먼저 풀어야 할 문제는 무엇인가요?

A. 청첩장을 받은 하객이 결혼식 전까지 함께 참여할 거리가 없다 (결혼식 전 정원)
B. 결혼식 당일 하객이 함께 즐기고 참여할 순간이 없다 (당일 Festival)
C. 결혼식이 끝나면 하객과 함께 남긴 기록이 흩어진다 (결혼 후 Memory Garden)
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q2. [기획] 주 사용자와 그들이 겪는 불편

PRD 3절은 사용자를 신랑·신부(관리자)와 하객으로 나눕니다. v1의 주 사용자는 누구인가요?

A. 하객: 가입 없이 링크로 들어와 정원에 참여하는 사람
B. 신랑·신부: 정원·당일 모드·하객 기여물을 관리하는 사람
C. 둘 다: 하객이 주 사용자이고, 신랑·신부는 운영하는 사람
D. Not yet defined
X. Other (please specify)

[Answer]: C

## Q3. [기획] v1의 성공 기준 (select all that apply)

PRD 9절은 성공 기준을 "정의할 것"으로 남겨 두었고, 숫자 목표(하객 수, 동시 접속, 지원 브라우저 등)도 열려 있습니다. v1이 성공했다고 볼 기준을 골라 주세요. 숫자 목표는 이후 요구사항 단계에서 정합니다.

A. 하객이 모바일 브라우저에서 청첩장 속 정원 링크를 눌러 큰 어려움 없이 정원에 들어온다
B. 여러 하객이 동시에 정원에 있으면서 서로 움직이는 모습을 본다
C. 결혼식 당일 관리자가 Festival 모드를 문제없이 켠다
D. Not yet defined
X. Other (please specify)

[Answer]: A, B

## Q4. [기획] 왜 지금인가

이 일을 지금 시작하는 이유는 무엇인가요?

A. 결혼식 날짜(2027-02-27)가 정해져 있어 그 전에 하객이 써야 한다
B. 청첩장 발송 시점에 맞춰 정원이 열려 있어야 한다
C. A와 B 모두
D. Not yet defined
X. Other (please specify)

[Answer]: B

## Q5. [기획] v1에서 하지 않을 것 (select all that apply)

이번 작업 계획(`classic` 기반 맞춤 계획)은 이미 정해졌고, 운영 모니터링·장애 대응·성능 검증·운영 피드백은 요청에서 범위 밖으로 뺐습니다. 실시간 채팅은 프로젝트 규칙상 이미 제외입니다. 그 밖에 PRD 5절의 MVP 후보 중 v1 제품에서 빼는 것이 있나요? 최종 기능 범위는 이후 범위 정의 단계에서 확정합니다.

A. 결혼 후 Memory Garden과 하객 기억 카드 (PRD는 "당일 안정성 다음 순위"로 둠)
B. 미션과 배지 (PRD는 "일정에 따라"로 둠)
C. 사진 올리기
D. None: PRD 5절의 후보를 모두 v1 후보로 둔다
X. Other (please specify)

[Answer]: D

## Q6. [기획] 결정하는 사람과 개발 인원

프로젝트 규칙은 Product Owner를 신부, Technical Lead를 신랑 진용으로 두고 주요 결정은 두 사람이 함께 승인하며 개발팀은 2인이라고 적고 있습니다. 반면 `docs/PRD.md`와 결정 기록 D-003은 "1인 개발(AI 지원)"이라고 적고 있습니다. 어느 쪽이 맞나요?

A. 프로젝트 규칙대로: 결정은 신부·진용 두 사람이 함께, 개발도 두 사람이 한다
B. 결정은 두 사람이 함께, 개발은 진용 한 사람이 AI와 함께 한다
C. PRD대로: 결정과 개발 모두 한 사람이 한다
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q7. [기획] 그 밖의 이해관계자 (select all that apply)

신랑·신부와 하객 말고, v1에 영향을 주거나 받는 사람·조직이 있나요?

A. 예식장(마리아쥬스퀘어): 당일 Festival 상영이나 현장 네트워크와 관련
B. 별도 청첩장 서비스: 정원 링크가 들어가는 곳
C. 양가 부모님 등 가족: 하객 안내나 콘텐츠 검토에 관여
D. Not identified: 신랑·신부와 하객 외에는 없다
X. Other (please specify)

[Answer]: B

## Q8. [기획] 진행 공유 방식

두 사람 사이에 진행 상황을 어떻게 공유할까요?

A. 단계별 승인 때만 확인한다 (별도 보고 없음)
B. 정해진 주기(예: 주 1회)로 진행을 함께 본다
C. Not applicable
X. Other (please specify)

[Answer]: A

## Q9. [기획] 청첩장 발송 예정 시기

Q4에서 정원이 청첩장 발송 시점에 열려 있어야 한다고 답하셨습니다. 그 시점이 v1의 실제 마감일이 됩니다. 청첩장은 언제쯤 보낼 예정인가요?

A. 2026년 12월
B. 2027년 1월
C. 2027년 2월 초
D. Not yet defined
X. Other (please specify)

[Answer]: B

## Consolidated Summary Confirmation

- 문제(Q1): v1이 가장 먼저 풀 문제는 "청첩장을 받은 하객이 결혼식 전까지 함께 참여할 거리가 없다"이다.
- 사용자(Q2): 하객이 주 사용자이고, 신랑·신부는 운영하는 사람이다.
- 성공 기준(Q3): 하객이 모바일 브라우저에서 청첩장 속 정원 링크로 큰 어려움 없이 정원에 들어오고, 여러 하객이 동시에 서로 움직이는 모습을 본다. 숫자 목표는 이후 단계에서 정한다.
- 왜 지금(Q4·Q9): 청첩장을 보낼 때 정원이 열려 있어야 하며, 발송은 2027년 1월 예정이다.
- v1에서 빼는 것(Q5): PRD의 MVP 후보 중 따로 빼는 것은 없다. 최종 기능 범위는 범위 정의 단계에서 정한다.
- 결정과 개발(Q6): 결정은 신부·진용 두 사람이 함께 하고, 개발도 두 사람이 한다. PRD와 D-003의 "1인 개발" 표기는 이 답과 다르다.
- 그 밖의 이해관계자(Q7): 정원 링크가 들어가는 별도 청첩장 서비스.
- 진행 공유(Q8): 단계별 승인 때만 확인하고 별도 보고는 하지 않는다.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
