<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

- 2026-12-10T05:00:00Z — Unit 안쪽 브라우저-서버 주소는 Unit 사이 경계가 아니라고 보고 계약에서 뺐다([Q3]). 외부 경계는 정원 링크 하나(E1)로 보았다
- 2026-12-10T05:00:00Z — 픽셀 좌표의 단위를 세계 art px(1152x576, 타일 32px)로 해석했다. 서버는 floor(px/32)로 칸을 확인한다

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-10T05:00:00Z — 리뷰어가 의존을 16개로 셌지만 yaml에서 다시 세면 15개다. 질문 파일과 계약 요약 모두 15개로 적었다
- 2026-12-10T05:00:00Z — C10(접속 현황)은 연결 지점 표에 따로 없었다. U6→U1 의존(큰 화면의 접속 수)을 받기 위해 새 계약으로 뽑았다

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-10T05:00:00Z — Q5에서 B(픽셀 좌표, 내용 전체)를 골라 화면 부드러움을 얻는 대신 전송량과 숨긴 메시지 누출 위험이 커졌다. F1(숨긴 본문은 싣지 않음)과 F2(움직일 때만, 횟수는 설정값)로 막았다
- 2026-12-10T05:00:00Z — Q6 A(주기적 확인 없음)를 골라 서버 요청을 줄였지만 화면이 켜진 채 알림을 놓치면 Festival 전환이 늦을 수 있다. 결혼식 전 시험에서 확인한다
- 2026-12-10T05:00:00Z — Q8 A로 삭제 순서를 계약에 넣어 Domain Design 리뷰 R-01·R-04를 닫았다. U3 Functional Design에서 미룰 결정이 하나 줄었다

- 2026-12-10T05:20:00Z — 승인 뒤 두 사람이 다시 열어 리뷰 R-01·R-02를 고치기로 했다. 큰 화면 관리자 확인은 U1이 U3을 부르면 순환이 생기므로 U6이 확인 함수를 등록하는 방식으로 했다. 하객별 기록 수도 U4·U5가 C5에 등록하는 방식으로 해서 U3→U4·U5 의존을 만들지 않았다
- 2026-12-10T05:20:00Z — R-03~R-06은 두 사람이 고르지 않아 그대로 두었다

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-10T05:00:00Z — 실시간 서비스 비용 계산(1초 10번 기준)은 NFR·인프라 설계에서 한다. 상한을 넘으면 maxMovesPerSecond를 낮춘다
- 2026-12-10T05:00:00Z — 메시지 길이 60자/100자, 서명된 주소 유효 시간, 전체 삭제 실행 주체, 도메인이 아직 정해지지 않았다
