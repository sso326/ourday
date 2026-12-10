<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-10T01:20:50Z — 협업 에이전트가 꺼져 있어(collaborators off) 리드가 혼자 썼다. 디자인·개발·QA 관점은 수용 기준에 손 점검, 자동 테스트, 접근성 표시로 직접 넣었다
- 2026-12-10T01:20:50Z — 움직임 검증(FR4.7)처럼 기술 쪽 요구사항은 "이상한 움직임을 보지 않는다"는 하객 가치로 바꿔 스토리로 만들었다

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-10T01:20:50Z — 복구 코드(US2.5, US2.6)를 요구사항의 R1 Must에서 R1 목표 Should로 내려 Proposed로 표시했다. R-03 지적과 Q3 A(제안값 채우기)에 따른 것이고 게이트에서 두 사람이 확인해야 한다

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-10T01:20:50Z — R-01~R-08의 빈 값을 수용 기준에 제안값으로 채웠다(복구 코드 8자, 5회 10분 잠금, 꽃 자리 360개, 51번째 안내 등). 설계로 미루면 수용 기준을 구현 전에 쓰는 팀 방식과 맞지 않기 때문이다
- 2026-12-10T01:20:50Z — FR13.1, NFR3, NFR6은 사용자 행동이 아니라서 N/A로 두고 CI 검사·코드 검토로 확인하게 했다

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-10T01:20:50Z — 삭제 요청 연락 창구(AC1.2.2)는 R1 공개 전에 두 사람이 정해야 한다. 움직임 전송 제한 값과 기한 뒤 삭제 방식은 설계로 넘겼다
