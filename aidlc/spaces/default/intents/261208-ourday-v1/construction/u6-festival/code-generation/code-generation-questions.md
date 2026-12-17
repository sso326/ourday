# Code Generation Plan Approval

AI-DLC writes this file when it asks you to approve the plan. To answer here
instead of in chat, write your answer after `[Answer]:` and tell me in chat when you are done.

## Plan Approval

Approve the code plan for u6-festival?

- Builds: Festival 켜고 끄기와 모드 탭(US6.1, US7.1), 하객 Festival 화면(US6.2), 예식장 큰 화면(US6.3), 결혼식 전 시험 점검표(US6.4), Batch 04 에셋 생성과 검수 페이지. 그 앞에 다른 한 사람의 확인을 받는 계약·U1 PR을 둔다
- Touches: 계약·U1 PR은 `shared/contracts/guest-app-slots.ts`, `shared/contracts/garden-realtime.ts`(설명), `units/u1-first-slice/client/garden/`, `units/u1-first-slice/server/presence/`. 에셋 PR은 `scripts/...
- Tests: 약 195개. 계약·U1 PR에 약 20개(overlay 값, 큰 그림 그리기, 큰 화면 방식, 경로별 역할), U6에 약 175개(계약·수용 기준 테스트를 구현 전에 먼저, 층마다 단위 테스트, 실시간 테스트, 접근 권한 테스트, 화면 테스트, 번들·에셋 검사). 에셋 PR은 승인된 CHR 파일이 그대로인지 git으로 확인한다

Full plan: aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/code-generation/code-generation-plan.md
Test instructions: aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/code-generation/unit-test-instructions.md

[Approval Fingerprint]: sha256:v3:7d9057d7d607b9bf3782a526b8ff0072b512cbc05e8b1dee04d2d80af79ebc2c
[Planned Source]: 6685f42a6d5ddaa1e7b75a603e22410b82d58d224088434eba80f686624df369

- A. Approve Plan
- B. Request Changes
- C. I'll edit the files

[Answer]: A. Approve Plan
