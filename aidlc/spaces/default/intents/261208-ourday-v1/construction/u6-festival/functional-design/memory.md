<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->

## Interpretations

- 2026-12-15T11:29:24Z [Q4] C를 FR13.2를 운영 하객 화면에 적용하는 뜻으로 읽었다. 미리보기는 두 사람이 시험하는 곳이라 그림 없이 Festival을 켤 수 있게 했다(BR5.1, BR5.2).
- 2026-12-15T11:29:24Z 하객 Festival 화면은 C4 모드 화면 자리 대신 정원 그림 층 overlay에 얹었다. 모드 화면 자리는 정원을 통째로 바꾸므로 G12(정원과 행동 모음이 그대로 보임)와 맞지 않는다.

## Deviations

- 2026-12-15T11:29:24Z 목업 V1의 판 네 개(날짜·장소, 액자, 꽃·접속 수, QR)를 [Q1] B로 정원과 축하 액자 하나로 좁혔다. 요구사항 FR9.3은 그대로다. 목업 문서를 고칠지는 두 사람에게 남겼다.
- 2026-12-15T11:29:24Z 숨김 알림은 AC6.3.3("다음 차례부터")보다 엄격하게 받자마자 액자에서 뺀다(BR1.6).

## Tradeoffs

- 2026-12-15T11:29:24Z 시작 준비 확인을 U3 모드 API가 아니라 U6 시작 API에 두었다. U3 폴더를 건드리지 않는 대신 U3 API를 직접 부르면 확인을 건너뛸 수 있다. 관리자가 둘뿐이라 받아들였다.
- 2026-12-15T11:29:24Z 큰 화면 연결 상태는 큰 화면이 30초마다 보내는 HTTP 알림으로 안다. U1 접속 현황(C10)을 고치지 않아도 되지만 서버가 다시 켜지면 30초 동안 "안 열림"으로 보일 수 있다.
- 2026-12-15T11:29:24Z [Q2] C(사진 반복)와 [Q3] B(36개 바퀴)를 함께 쓰려고, 모든 것을 한 번씩 보이는 단위를 바퀴가 아닌 순환(FrameCycle)으로 옮겼다.

## Open questions

- 2026-12-15T11:29:24Z 매화 만개 그림(3x3 타일)이 승인되면 C4 그림 층이 32px 칸 하나씩만 그리는 문제를 어떻게 풀지 정해야 한다.
- 2026-12-15T11:29:24Z C4 overlay에 gardenState를 넘기는 변경은 질문하지 않고 정했다(Inferred). 다른 한 사람의 계약 PR 검토에서 확인한다.
- 2026-12-15T11:38:52Z (검토 반영) 사진 주소 만료는 바퀴 길이 계산만으로 보장되지 않는다는 검토 R-01을 받아, 사진 차례마다 urlExpiresAt을 보고 8초보다 짧게 남으면 건너뛰게 했다(BR1.4). 30초 하한은 기다림이 아니라 지난 목록 재사용으로 맞췄다.
- 2026-12-15T11:38:52Z (검토 반영) gardenStateChanged에 festivalEndedAt이 없어서, 큰 화면은 mode가 normal이 되면 액자 읽기를 한 번 해 "곧 핍니다"와 "고맙습니다"를 고른다(BR3.4). 큰 화면의 실시간 구독은 U1 큰 화면 방식이 내주는 구독 자리로 받는다(변경 1).
