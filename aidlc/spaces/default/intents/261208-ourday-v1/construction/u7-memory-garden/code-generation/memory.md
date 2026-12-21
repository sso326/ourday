<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-17T08:10:00Z — R-02(지우기 상태 읽기)를 C7 필드 추가로 풀었다; U3 관리 API를 Unit 사이 HTTP로 부르지 않으려고
- 2026-12-17T08:10:00Z — 확인 창 수는 C1 listGuests, C8 countFlowers, C9 countPhotosByGuest 합으로 센다; 새 계약 없이 되는 길
- 2026-12-17T08:35:12Z — 정원 전체를 보는 동안 focusTile은 카메라를 옮기지 않는다; 전체 보기를 켠 채 "내 꽃 보기"를 눌러도 정원 전체가 그대로 보이게 하려고(계획에 없던 세부)
- 2026-12-17T08:35:12Z — memory 사진 시트에 "확인을 기다리는 사진 n장"은 남기고 제목도 "사진" 그대로 둔다; 계획은 올리기 부분과 닫힘 안내만 빼라고 한다

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-17T08:10:00Z — C4에 labelWhen을 더한다(기능 설계 변경 표에 없던 것); U5 버튼이 모드를 알 길이 없어서
- 2026-12-17T08:10:00Z — 단계별 로그 retention.delete_all.step 대신 U3 deletion.step_done을 쓴다; C7이 단계 진행을 U7에 알려 주지 않는다
- 2026-12-17T08:35:12Z — labelWhen 테스트를 units/u1-first-slice/tests/client/c4-label-when.test.tsx에 뒀다(계획은 tests/contracts/); vitest 설정이 .tsx와 jsdom 테스트를 tests/client에서만 돌린다
- 2026-12-17T08:35:12Z — 하객 카메라 규칙을 엔진 없는 GuestCamera 클래스(view-variant.ts)로 뺐다; Phaser 없이 테스트하려고
- 2026-12-17T08:35:12Z — 제목 없는 시트의 제목도 버튼과 같은 순서(바꾼 이름, labelWhen, label)로 고른다; 누른 버튼과 시트 제목이 어긋나지 않게 하려고
- 2026-12-17T08:35:12Z — U5·U3 README를 계획 목록 밖에서 고쳤다; U5의 "Memory Garden에서는 버튼이 숨는다"가 틀린 말이 됐고 U3에는 상태 읽기 설명이 없었다

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-17T08:10:00Z — 휴대폰 전체 보기는 1보다 작은 배율이라 픽셀 그림이 흐려진다; 정원 전체를 한 화면에 보이는 쪽을 골랐다

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-17T08:10:00Z — 카탈로그 usage memory와 MEM 승인은 두 사람 몫; 이번 작업 안에 승인이 안 나면 만개 매화·길 꽃잎도 빠진다
- 2026-12-17T08:35:12Z — 전체 보기 버튼의 id와 순서가 문서끼리 다르다(frontend-components.md는 memory-whole·10, 계획 Step 15는 whole-view·30); Part 3 전에 하나로 정해야 한다
- 2026-12-17T08:35:12Z — garden-scene.ts의 Phaser 카메라 연결은 자동 테스트도 브라우저 확인도 없다; 전체 보기를 켜는 화면이 Part 3에 생기므로 그때 실기기로 봐야 한다
- 2026-12-17T09:55:00Z — MEM-001이 양 끝 장식에서 화면 폭 전체 띠(글 한 줄일 때 65px)로 바뀌어 승인됐다; rules.md BR3.2와 frontend-components.md의 "띠 양옆" 문구를 Step 19에서 맞춘다
- 2026-12-17T09:55:00Z — 전체 보기 중 focusTile은 배율 2로 그 칸에 가고 다음 걸음에 전체 보기로 돌아온다(두 사람 결정); 계약 브랜치 contract/u7-flower-focus가 main에 들어간 뒤 Part 3를 시작한다
