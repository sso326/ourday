<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-10T03:53:05Z — 모든 Unit을 `service`로 보았다. 같은 웹 앱 안에서 실행되지만 각자 서버 규칙(검증, 권한, 저장)을 가져서 `ui`나 `library`로 보기 어렵다
- 2026-12-10T03:53:05Z — 하객 삭제를 U3이 U4·U5 코드를 부르지 않고 U1이 정하는 삭제 단계 접점으로 돌게 했다. 그래야 U3이 U4·U5보다 먼저 만들어질 수 있다

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-10T03:53:05Z — 첫 조각에 닉네임·아바타 고르기를 넣었다([Q2] A). `aidlc/spaces/default/memory/team.md` Walking Skeleton 문구와 다르다. 메모리 파일은 직접 고치지 않았다

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-10T03:53:05Z — GardenOperations를 U3에 두어 U2가 U3에 기대게 됐다. 예식 정보를 U1으로 옮기면 의존이 줄지만 Domain Design의 데이터 주인을 따랐다
- 2026-12-10T03:53:05Z — A6 모드 탭 전체를 U6에 두어 Memory Garden 전환 버튼도 U6이 만든다. U7이 U6에 기대는 대신 모드 탭이 한 Unit에 모인다

- 2026-12-10T04:10:00Z — 두 사람의 수정 요청(리뷰 R-01·R-02·R-03·R-05·R-06)으로 U6·U7에 U1 의존을 더하고 U7→U6 의존을 뺐다. 위의 "U7이 U6에 기대는 대신" 판단은 바뀌었다. 모드 탭은 여전히 U6에 모여 있다
- 2026-12-10T04:10:00Z — R-04(빠진 관리 조작 배정)는 두 사람이 고르지 않아 그대로 두었다

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-10T03:53:05Z — 메시지 길이(60자·100자)와 큰 화면 판 구성은 U4·U6 Functional Design 전에 두 사람이 정해야 한다
