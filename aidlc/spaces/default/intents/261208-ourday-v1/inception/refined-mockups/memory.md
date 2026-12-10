<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-10T02:07:33Z — classic 작업이라 러프 목업이 없어 이 단계가 첫 화면 설계다. 사용자 지시(Impeccable 결과로 최종 화면 확정)에 따라 `.impeccable/surfaces/*.md`와 크리틱을 바탕으로 삼고, 승인된 garden-avatar.md는 그대로 따랐다
- 2026-12-10T02:07:33Z — Impeccable·DESIGN.md와 승인된 요구사항·스토리가 부딪히는 곳은 Q2~Q10 답을 따랐다(메시지 60자, 360자리, 끊긴 동안 심기 막음, 대체 페이지 없음, Festival 만개만, 큰 화면 판 4개)
- 2026-12-10T02:07:33Z — User Stories 리뷰의 R-02(저장 공간이 지워진 하객), R-04(30초 경계), R-05(삭제 요청 날짜 기록 위치)를 화면 G2, G4, A5에서 처리했다

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-10T02:07:33Z — 승인된 requirements.md FR6.2와 stories.md AC4.3.2·AC4.4.3은 아직 100자로 적혀 있다. Q2 결정(60자)과 다르지만 이 단계에서 고치지 않고 게이트에서 두 사람에게 맞출지 묻는다. DESIGN.md·garden-entry.md의 이름 1~10자, 29×16·226자리도 마찬가지다
- 2026-12-10T02:07:33Z — HTML 시안의 비활성 버튼은 디자인 검사에서 대비 부족으로 잡혔다. WCAG 1.4.3이 비활성 컨트롤을 예외로 두고, 꺼진 이유를 글자로 따로 보이므로 그대로 두었다

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-10T02:07:33Z — 세계를 36×18로 넓혀 꽃 자리 360개를 넣었다(Q5). 대신 1920×1080 큰 화면에서는 정원 전체가 1배로만 들어가 꽃과 아바타가 작다(크리틱 F12)
- 2026-12-10T02:07:33Z — 승인된 사진은 정원 안 물체가 아니라 HUD "사진" 모음에서 보이게 했다. 새 에셋 없이 R2를 낼 수 있는 대신 정원 안에서 사진을 마주치는 재미는 줄었다

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-10T02:07:33Z — 예식장 화면 해상도를 확인해야 한다. 1080p면 정원이 1배라 결혼식 전 시험에서 읽히는지 본다
- 2026-12-10T02:07:33Z — 두 사람의 매화 나무(평소·만개), 길 위 꽃잎, 신랑·신부 아바타는 에셋 가이드에 ID가 없다. 새 ID를 만들지 정해야 한다
