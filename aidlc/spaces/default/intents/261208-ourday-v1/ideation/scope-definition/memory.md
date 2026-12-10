<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-09T01:50:21Z — 이번 단계 질문 9개는 진용이 추천안으로 맡겨 모두 A(추천안)로 정했다; 이미 정한 첫 공개 범위(feasibility Q2)와 사진 방식(Q3)은 다시 묻지 않고, 그 안의 Must/Should 순서와 경계만 물었다.
- 2026-12-09T01:50:21Z — 공개를 R1(1월 초)·R2(1월 안)·R3(결혼식 당일)·R4(결혼식 뒤) 네 번으로 나눴다; 프로젝트 규칙이 Memory Garden까지 전체 여정을 고려하라고 하므로 R4를 범위 안에 둔다.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-09T01:50:21Z — 당일 대비는 요청의 범위 밖(모니터링·런북)을 지키면서 규칙의 "당일 대체 운영 검토"에 맞춰 최소 두 가지(청첩장 서비스로 예식 정보 확인, Festival 끄기·다시 켜기)만 넣었다; 점검 목록까지 넣는 안은 요청과 부딪혀 고르지 않았다.
- 2026-12-09T01:50:21Z — 같은 공개 안 순서는 WSJF로 매겼지만 IB-00 첫 조각은 점수와 상관없이 가장 먼저 둔다; 나머지 묶음이 모두 기대는 공유 접점을 고정하기 때문이다.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
