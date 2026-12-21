<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-17T07:42:10Z — NFR 설계 문서가 없어 요구사항 NFR1~NFR7과 기능 설계를 근거로 삼았다; classic 작업은 NFR 설계를 만들지 않는다
- 2026-12-17T07:42:10Z — 기한 뒤 거르기에서 /assets/*를 뺐다; 기능 설계 검토 R-01(관리 탭 번들과 작별 그림이 같은 경로)

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-17T07:42:10Z — 기능 설계는 모두 지우기를 요청 한 번으로 그렸지만 Q2 A로 서버 안 작업과 202·상태 읽기로 바꿨다; 기능 설계 문서는 코드 생성 전에 맞춰 적어야 한다(project.md Corrections)

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-17T07:42:10Z — Memory Garden 뒤 운영을 auto_stop으로(Q1 B); 첫 방문자가 몇 초 기다리는 대신 약 12개월 머신 값을 줄인다
- 2026-12-17T07:42:10Z — 지우는 중 머신이 멈출 틈은 탭의 3초 상태 읽기로 줄이고, 멈추면 이어 하기로 받는다

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-17T07:42:10Z — Neon 복원 이력 기간과 Tigris 버전 보관 여부는 대시보드에서 확인 필요
- 2026-12-17T07:42:10Z — U3 지우기 상태 읽기 접점(R-02)은 코드 생성 계획에서 정함
