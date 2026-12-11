<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-10T09:01:17Z — 첫 조각 범위는 승인된 unit-of-work.md(닉네임·아바타 포함)를 따랐다. team.md Walking Skeleton 문구와 다르며 두 사람이 팀 문서를 맞춰야 한다
- 2026-12-10T09:01:17Z — U2가 오기 전 같은 브라우저 재방문은 다시 옴 화면 없이 바로 정원에 들어가게 했다. 같은 하객이 두 번 등록되지 않게 하려는 것이다
- 2026-12-10T09:01:17Z — AC3.2.2(30초 안에 사라짐)는 스토리 지도상 U1 몫이라 살아 있음 신호 10초·무신호 25초로 U1에 넣었다. unit-of-work는 FR4.5를 U2에 적었으므로 U2는 다시 연결 유예만 더한다

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-10T09:01:17Z — Unit 종류가 service라 frontend-components.md를 따로 쓰지 않고 화면 흐름과 상태를 functional-spec.md에 넣었다
- 2026-12-10T09:01:17Z — 계약 C3 sessionClosed 이유에 OPENED_ELSEWHERE를 더하기로 했다([Q2] A). 공유 계약 변경이라 다른 한 사람의 확인이 필요하다
- 2026-12-10T09:09:06Z — 설계 리뷰 1회차의 큰 지적 2건을 사람 요청으로 반영했다. 접근 정보는 HttpOnly 쿠키로만 주고받고 출처를 확인한다(BR4.8). Guest에 accessBlockedAt을 더해 삭제 중 새 접근 정보 발급을 막는다(BR4.7). 작은 지적 8건은 Unit 끝 승인 때 본다
- 2026-12-11T03:06:00Z — Unit 끝 승인에서 변경 요청을 받았다(.gitignore build/ 문제, C3 계약 문서 맞추기). contract-summary.md C3 sessionClosed에 OPENED_ELSEWHERE와 구독 규칙 한 줄을 더했고, functional-spec.md와 rules.md의 미결 문구를 "반영함, PR 확인 필요"로 고쳤다. 설계 내용은 바꾸지 않았다

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-10T09:01:17Z — 순간 이동은 걸음 속도 기반 거리 검사만 두고 벽 가로지르기 검사는 두지 않았다([Q4] A). 칸 검사와 합쳐 충분하고 서버 계산이 가볍다
- 2026-12-10T09:01:17Z — 등록 제한을 인터넷 주소당 1분 30명으로 두었다([Q5] A). 예식장 와이파이처럼 주소를 나눠 쓰는 경우를 막지 않으려고 넉넉하게 잡았다

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-10T09:01:17Z — 하객 아바타 에셋 CHR-001~005가 카탈로그에 없다. 승인 전에는 입장 화면이 잠겨 첫 조각 손 점검을 할 수 없다
- 2026-12-10T09:01:17Z — 정원 지도의 지나갈 수 있는 칸과 입장 위치, 걸음 속도 실제 값을 Code Generation 전에 정해야 한다
