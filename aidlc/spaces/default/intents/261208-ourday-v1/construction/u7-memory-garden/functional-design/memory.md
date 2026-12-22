<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-17T06:25:57Z — '2028-02-27까지 보관'을 한국 시간 그날 끝(2028-02-27T15:00:00Z)으로 읽었다; U1 접근 정보 만료와 맞춘다
- 2026-12-17T06:25:57Z — 작별 화면과 하객 요청 막기는 지우기 완료가 아니라 날짜로 정했다; Q4 B로 관리자가 늦게 눌러도 AC7.3.1이 지켜진다

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-17T06:25:57Z — C4 모드 화면 자리를 쓰지 않았다(Q1 A); 그 자리는 정원·꽃 층·실시간 연결을 모두 내린다

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-17T06:25:57Z — 자동 지우기 대신 관리자 실행(Q4 B)을 택해 C7·U3을 안 고친다; 대신 7일 기한 표시와 점검표 일정으로 잊을 위험을 줄인다
- 2026-12-17T06:25:57Z — 사진은 C9가 아니라 U5 하객 모음(200장 상한)을 쓴다(Q3 A); C9를 넓히지 않고 목록 상한 규칙을 지킨다

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-17T06:25:57Z — 운영 서버를 2028-03-06까지 유지하는 방법과 비용은 인프라 설계에서 확인
- 2026-12-17T06:25:57Z — 전체 보기를 위해 GardenLayerHost에 showWholeGarden을 더하는 U1·공유 계약 변경은 다른 한 사람 확인 필요
