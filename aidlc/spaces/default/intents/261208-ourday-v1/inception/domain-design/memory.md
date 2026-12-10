<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

- 2026-12-10T02:52:34Z — 데이터베이스, 실시간 서비스, 파일 저장소, 인증 서비스는 컴포넌트가 아니라 외부 도구로 보았다. 그래서 GardenPresence는 데이터를 저장하지 않는 컴포넌트가 됐다
- 2026-12-10T02:52:34Z — 메시지 길이는 요구사항의 100자가 아니라 화면 설계 Q2의 60자로 적었다. 두 사람이 고른 마지막 결정이라서다

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-10T02:52:34Z — `docs/DATA_MODEL.md`의 wedding_id 원칙을 v1에서는 따르지 않는다([Q6], ADR-005). 문서 원문은 고치지 않았다
- 2026-12-10T02:52:34Z — `docs/DATA_MODEL.md`의 테이블 17개 중 미션·배지·추억 카드·이벤트 로그는 Could 범위라 엔티티로 넣지 않았다

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-10T02:52:34Z — 컴포넌트 10개로 공유 접점이 늘었지만 기능 하나가 한 컴포넌트 안에서 끝나는 쪽을 골랐다. 두 사람이 Unit을 나눠 동시에 만들기 위해서다
- 2026-12-10T02:52:34Z — 삭제를 DataRetention이 차례로 부르게 해 서버 쪽 네 컴포넌트에 의존이 생겼지만, 실패한 단계를 알아채고 7일 처리를 확인하는 쪽을 골랐다

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-10T02:52:34Z — FR6.2·AC4.3.2·AC4.4.3의 100자를 60자로 맞출지 두 사람의 결정이 남아 있다
- 2026-12-10T02:52:34Z — 10개 컴포넌트를 몇 개의 배포 단위와 Unit으로 묶을지는 Units Generation에서 정한다
