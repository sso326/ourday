<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-14T06:43:33Z — U4는 새 인프라 없이 U1 머신과 Neon을 쓴다. 남은 선택은 꽃 목록 위치 하나라 질문도 하나만 했다

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-15T02:40:01Z — 시작 때 Neon에 닿지 못하면 서버를 멈추던 결정을 뒤집었다. 2초씩 세 번(사이 1초·2초) 다시 읽고, 그래도 안 되면 꽃 기능만 끈다. 사람이 고치라고 고른 항목이다
- 2026-12-14T06:43:33Z — [Q1] A로 MessageWrite를 저장하지 않는 메모리 데이터로 바꿨다. 기능 설계 entities.md는 stored: true로 남아 있어 Unit 끝 승인 때 함께 본다

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-15T02:40:01Z — 다시 읽는 시간을 모두 9초 안으로 묶어 Fly 상태 확인 grace 10초에 걸리지 않게 했다. 대신 Neon이 아주 늦게 깨면 꽃 기능이 꺼진 채 뜰 수 있다
- 2026-12-14T06:43:33Z — 꽃마다 프로그램 안에서 차례로 처리해 2차 검토의 알림 순서 지적을 닫았다. 머신 한 대에 묶이는 대가가 있다
- 2026-12-14T06:43:33Z — 시작할 때 Neon에 닿지 못하면 빈 목록으로 뜨지 않고 실패로 둔다. 빈 정원을 보이는 것보다 Fly 재시작이 낫다고 보았다

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-15T02:40:01Z — U3도 시작 때 Neon을 읽어서 Neon이 완전히 멈추면 서버가 여전히 뜨지 않는다. U3 쪽을 어떻게 할지는 U3 담당과 두 사람이 정한다
- 2026-12-14T06:43:33Z — 저장소에 .github/workflows가 아직 없다. CI 단계표는 그 흐름이 만들어질 때 적용된다
