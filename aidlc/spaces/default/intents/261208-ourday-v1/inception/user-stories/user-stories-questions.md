# User Stories 계획과 질문

## 계획

- **근거**: `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`의 FR1~FR13, NFR1~NFR7과 `aidlc/spaces/default/intents/261208-ourday-v1/inception/practices-discovery/team-practices.md`.
- **형식**: "As a [페르소나], I want [목표], so that [이득]"을 한국어로 쓴다. 스토리 ID는 `US{묶음}.{순번}`, 수용 기준 ID는 `AC{묶음}.{순번}.{번호}`이고 수용 기준은 Given/When/Then으로 쓴다. 스토리마다 INVEST(독립적, 협상 가능, 가치, 추정 가능, 작음, 테스트 가능)를 확인한다.
- **우선순위**: 요구사항의 Must/Should/Could를 따른다. 공개 시점(R1~R4)도 함께 적는다. MVP 경계는 Delivery Planning에서 확정한다.
- **리뷰 지적 처리**: Requirements Analysis에서 위험으로 받아들인 R-01~R-08을 스토리 수용 기준에서 어떻게 다룰지 Q3에서 정한다.

질문마다 답할 역할을 붙였고, 각 질문의 A가 추천안입니다.

## Q1. [기획] 스토리를 어떤 단위로 묶을까요?

A. 하객 여정 단계별로 묶는다: 입장·예식 정보 / 신원(닉네임·아바타·복구 코드) / 함께 움직이기 / 꽃·메시지 / 사진 / Festival / Memory Garden / 관리자. Unit 나누기와도 잘 맞는다
B. 공개 시점(R1~R4)별로 묶는다
C. 사람별로 묶는다: 하객 스토리 / 관리자 스토리
X. Other (please specify)

[Answer]: A

## Q2. [기획·디자인] 페르소나는 몇 명으로 잡을까요?

A. 3명: 게임에 익숙하지 않은 어른 하객, 휴대폰과 게임에 익숙한 친구 하객, 신랑·신부(관리자)
B. 2명: 하객, 신랑·신부(관리자)
C. 4명: A에 예식 당일 큰 화면을 보는 하객(현장)을 더한다
X. Other (please specify)

[Answer]: A

## Q3. [기획·개발] 위험으로 받아들인 리뷰 지적(R-01~R-08)은 스토리에서 어떻게 다룰까요?

복구 코드 길이, 잠금 횟수, 자리가 다 찼을 때, 51번째 접속자 등은 요구사항에서 숫자가 비어 있습니다.

A. 스토리 수용 기준에 제안값을 넣고 Proposed로 표시한다(예: 복구 코드 영문·숫자 8자, 5번 틀리면 10분 잠금, 꽃 자리 360개, 51번째 하객은 "지금은 정원이 가득 찼어요" 안내 뒤 잠시 뒤 다시 시도). 두 사람이 게이트에서 고칠 수 있다
B. 수용 기준에는 넣지 않고 설계 단계의 미결 항목으로 넘긴다
C. 지금 하나씩 질문으로 정한다
X. Other (please specify)

[Answer]: A

## Q4. [기획] 스토리 크기는?

A. 스토리 하나가 1~3일 작업이 되게 나누고 수용 기준은 3~6개로 둔다
B. 기능 하나에 스토리 하나로 크게 둔다
X. Other (please specify)

[Answer]: A

## Q5. [기획·QA] 미뤄 둔 Could 항목(미션·배지, 하트·반짝임 효과, 추억 카드)은?

A. 지금은 스토리를 만들지 않고 목록에만 둔다. 내용이 정해지면 그때 스토리를 더한다
B. 제목만 있는 Could 스토리로 자리를 잡아 둔다
X. Other (please specify)

[Answer]: A

## Q6. [디자인·QA] 접근성은 어느 수준으로 할까요?

`docs/USER_STORIES.md`가 접근성 수용 기준을 Inception에서 정하라고 했고, `docs/GAME_DESIGN.md`는 움직임 줄이기(reduced-motion)를 열린 질문으로 남겼습니다.

A. 기본만 지킨다: 글자를 200%로 키워도 예식 정보와 버튼이 깨지지 않는다, 상태를 색으로만 알리지 않는다, 기기의 "동작 줄이기" 설정을 켜면 반짝임·전환 효과를 줄인다
B. WCAG 2.1 AA 전체를 맞춘다
C. 따로 기준을 두지 않는다
X. Other (please specify)

[Answer]: A

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/requirements.md`: FR1~FR13, NFR1~NFR7, 가정 A-01~A-11, 미뤄 둔 항목
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/requirements-analysis/reviews/review-01.md`: R-01~R-08 (승인 때 위험으로 받아들임)
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/practices-discovery/team-practices.md`: 수용 기준을 구현 전에 쓰는 방식, Unit 나누기
- `docs/USER_STORIES.md`, `docs/GAME_DESIGN.md`, `docs/SCREEN_FLOW.md`, `PRODUCT.md`

## Assumptions & Open Questions

None.
