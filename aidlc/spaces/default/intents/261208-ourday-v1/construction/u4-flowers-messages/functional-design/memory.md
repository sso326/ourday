<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-15T02:34:21Z — 고친 뒤 다시 본 기능 설계: 꽃 단위 차례와 숨긴 뒤 본문 알림 없음, MessageWrite 메모리 보관을 BR3.3·BR3.6·BR4.2·BR4.3·BR6.1과 entities.md에 적었다. 인프라 설계와 코드가 이미 그렇게 한다
- 2026-12-14T06:22:46Z — 나무 그림이 덮는 풀밭 14칸(매화 8, GAR-004 나무 6)을 꽃 자리에서 뺐다. 검토가 지적한 매화 8칸 말고 같은 이유의 나무 6칸도 함께 뺐다
- 2026-12-14T06:15:55Z — 꽃은 걸음을 막지 않는다고 봤다. 풀밭 401칸(나무 그림이 덮는 칸을 빼면 380칸)에 자리 360개라 막으면 길 말고 다닐 곳이 없다
- 2026-12-14T06:15:55Z — 꽃 자리는 '.' 풀밭만, 매화 나무 밑동에서 곧은 거리 순, 같으면 y·x 순으로 360칸. 서버와 화면이 같은 공유 지도로 같은 계산을 한다

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-15T02:34:21Z — 시작 때 Neon에 닿지 못하면 서버를 멈추던 것을 몇 번 다시 읽고 꽃 기능만 끄는 것으로 바꿨다(BR1.6 새로 둠). 사람이 고치라고 고른 항목이다. 자리 맞춰 보기 실패(BR1.5)는 다시 해도 같으므로 그대로 시작 실패로 둔다
- 2026-12-14T06:22:46Z — 검토 뒤 사람이 고르자는 대로 AC8.2.1에 '이미 열린 화면은 다시 연결할 때 사라진다' 단서를 붙였다(Q2 B와 맞춤)
- 2026-12-14T06:15:55Z — 승인된 FR6.2와 AC4.3.2·AC4.4.3을 100자에서 60자로 고쳤다. 사람이 진용과 이미 합의했다고 답했다(Q6 A)

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-15T02:34:21Z — 꽃 기능이 꺼지면 저절로 다시 켜지지 않고 서버를 다시 시작해야 켜진다. 코드가 단순해지는 대신 사람이 다시 시작해야 한다. 꺼진 동안에도 삭제 단계는 저장소에서 바로 지워 하객 삭제가 멈추지 않게 했다
- 2026-12-14T06:22:46Z — 이미 심은 하객의 다시 심기를 오류가 아닌 성공(alreadyPlanted)으로 바꿨다. AppError에 꽃을 실으려면 공통 계약을 바꿔야 해서다
- 2026-12-14T06:15:55Z — 지운 하객의 꽃은 실시간 알림 없이 따라잡기 때 사라지게 했다(Q2 B). C3을 그대로 두는 대신 이미 열린 화면에는 잠시 남는다
- 2026-12-14T06:15:55Z — C4 확장과 지도 이동, GAR-008 정리를 계약 PR 하나로 묶었다. U1 폴더와 shared를 건드리므로 진용 확인이 필요하지만 U4 Unit 작업은 apps/web 몇 줄만 남는다

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-14T06:15:55Z — components.md와 contract-summary.md의 '메시지 길이 미정' 문구를 계약 PR에서 함께 고칠지 두 사람이 정한다
