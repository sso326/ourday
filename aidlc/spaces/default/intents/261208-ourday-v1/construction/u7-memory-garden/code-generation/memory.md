<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-17T08:10:00Z — R-02(지우기 상태 읽기)를 C7 필드 추가로 풀었다; U3 관리 API를 Unit 사이 HTTP로 부르지 않으려고
- 2026-12-17T08:10:00Z — 확인 창 수는 C1 listGuests, C8 countFlowers, C9 countPhotosByGuest 합으로 센다; 새 계약 없이 되는 길
- 2026-12-17T08:35:12Z — 정원 전체를 보는 동안 focusTile은 카메라를 옮기지 않는다; 전체 보기를 켠 채 "내 꽃 보기"를 눌러도 정원 전체가 그대로 보이게 하려고(계획에 없던 세부)
- 2026-12-17T08:35:12Z — memory 사진 시트에 "확인을 기다리는 사진 n장"은 남기고 제목도 "사진" 그대로 둔다; 계획은 올리기 부분과 닫힘 안내만 빼라고 한다
- 2026-12-22T06:00:00Z — usage memory가 있는 그림이 카탈로그에 하나도 없어 MEMORY_ART 자리를 모두 비웠다; 화면 테스트는 tests/client/art-slots.ts의 PLANNED_MEMORY_ART로 그림 경로까지 확인한다
- 2026-12-22T06:00:00Z — "사진 저장소가 꺼지면 done과 경고"를 U5가 조립되지 않아 사진 단계가 등록되지 않은 경우로 읽었다(stepsSkipped photos.photos); U5는 있고 저장소만 없으면 사진 단계가 실패해 failed다. 둘 다 테스트했다
- 2026-12-22T06:00:00Z — 기한 지남 표시는 그림 없이 "!" 글자 배지와 문구로 했다; 승인된 경고 그림이 없다
- 2026-12-22T06:00:00Z — 테스트 서버도 main.ts처럼 U6(festival)까지 조립한다; 실제 조립 순서에서 U7 거르기가 맨 앞에 서는지 보려고

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-17T08:10:00Z — C4에 labelWhen을 더한다(기능 설계 변경 표에 없던 것); U5 버튼이 모드를 알 길이 없어서
- 2026-12-17T08:10:00Z — 단계별 로그 retention.delete_all.step 대신 U3 deletion.step_done을 쓴다; C7이 단계 진행을 U7에 알려 주지 않는다
- 2026-12-17T08:35:12Z — labelWhen 테스트를 units/u1-first-slice/tests/client/c4-label-when.test.tsx에 뒀다(계획은 tests/contracts/); vitest 설정이 .tsx와 jsdom 테스트를 tests/client에서만 돌린다
- 2026-12-17T08:35:12Z — 하객 카메라 규칙을 엔진 없는 GuestCamera 클래스(view-variant.ts)로 뺐다; Phaser 없이 테스트하려고
- 2026-12-17T08:35:12Z — 제목 없는 시트의 제목도 버튼과 같은 순서(바꾼 이름, labelWhen, label)로 고른다; 누른 버튼과 시트 제목이 어긋나지 않게 하려고
- 2026-12-17T08:35:12Z — U5·U3 README를 계획 목록 밖에서 고쳤다; U5의 "Memory Garden에서는 버튼이 숨는다"가 틀린 말이 됐고 U3에는 상태 읽기 설명이 없었다
- 2026-12-22T06:00:00Z — 모두 지우기가 이미 끝난 뒤의 POST는 단계를 다시 돌리지 않는다(retention.delete_all.already_done); 첫 실행이 끝난 뒤 늦게 온 두 번째 POST가 단계를 또 돌리던 것을 테스트가 잡았다
- 2026-12-22T06:00:00Z — 로그 이벤트 retention.delete_all.already_done, retention.counts_unavailable을 더했고 작별 화면 요청도 retention.ended_request로 남긴다; 계획 목록에 없던 것
- 2026-12-22T06:00:00Z — units/u3-admin-core/tests/build/admin-bundle.test.ts 허용 목록에 U7 관리 탭 파일을 더했다(계획 목록 밖, U6 때와 같은 방식); 관리 화면에 기록 보관 탭을 넣자 U3 번들 검사가 실패했다
- 2026-12-22T06:00:00Z — frontend-components.md의 띠 양옆 장식과 memory-whole·10 문구를 고쳤다(Step 19 목록은 rules·entities·functional-spec); 지난 열린 질문 두 개를 닫으려고

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-17T08:10:00Z — 휴대폰 전체 보기는 1보다 작은 배율이라 픽셀 그림이 흐려진다; 정원 전체를 한 화면에 보이는 쪽을 골랐다
- 2026-12-22T06:00:00Z — running 표시는 서버 메모리에만 둔다(새 열 없음); 서버가 도중에 내려가면 탭은 "지우다가 멈췄어요"를 보이고 다시 누르면 같은 기록으로 이어 간다
- 2026-12-22T06:00:00Z — 기한 시각을 못 읽으면 거르기는 요청을 통과시키고 30초에 한 번까지 다시 읽는다; 서버를 띄우는 쪽(project.md Mandated)을 골랐고 그 동안 기한 뒤 하객 요청이 열려 있을 수 있다

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-17T08:10:00Z — 카탈로그 usage memory와 MEM 승인은 두 사람 몫; 이번 작업 안에 승인이 안 나면 만개 매화·길 꽃잎도 빠진다
- 2026-12-17T08:35:12Z — 전체 보기 버튼의 id와 순서가 문서끼리 다르다(frontend-components.md는 memory-whole·10, 계획 Step 15는 whole-view·30); Part 3 전에 하나로 정해야 한다
- 2026-12-17T08:35:12Z — garden-scene.ts의 Phaser 카메라 연결은 자동 테스트도 브라우저 확인도 없다; 전체 보기를 켜는 화면이 Part 3에 생기므로 그때 실기기로 봐야 한다
- 2026-12-17T09:55:00Z — MEM-001이 양 끝 장식에서 화면 폭 전체 띠(글 한 줄일 때 65px)로 바뀌어 승인됐다; rules.md BR3.2와 frontend-components.md의 "띠 양옆" 문구를 Step 19에서 맞춘다
- 2026-12-17T09:55:00Z — 전체 보기 중 focusTile은 배율 2로 그 칸에 가고 다음 걸음에 전체 보기로 돌아온다(두 사람 결정); 계약 브랜치 contract/u7-flower-focus가 main에 들어간 뒤 Part 3를 시작한다
- 2026-12-22T06:00:00Z — 위 기록은 MEM-001이 승인됐다고 하지만 이 저장소의 카탈로그에는 MEM-001·002 항목도 usage memory도 없다; 승인 결과가 다른 PC에만 있는지 두 사람이 확인해야 한다
- 2026-12-22T06:00:00Z — U4 messages-tab 되돌리기 안내 5초 테스트가 main에서도 단독 실행에서도 늘 실패한다(진짜 실패, U7과 무관); U4 담당자가 고쳐야 한다
- 2026-12-22T06:00:00Z — 루트 onRequest 거르기가 테스트 서버에서 먼저 등록한 /healthz·/assets 경로에도 걸리는지 확인하지 않았다; 두 경로는 어차피 pass라 결과는 같다
- 2026-12-22T06:00:00Z — Phaser 카메라 전체 보기와 작별 화면은 실기기로 본 적이 없다; R4 공개 전 점검표 6절(M1~M7)로 확인해야 한다
