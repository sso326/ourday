<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-11T05:58:06Z — [Q2] 답 "60일, 5번틀리면 잠금"의 잠금 시간은 질문 A의 15분으로 읽었다; 사람이 잠금 길이를 따로 말하지 않았다. 세션은 로그인 시각부터 60일 고정이고 쓸 때마다 늘리지 않는다.
- 2026-12-11T05:58:06Z — 되돌리기를 changeMode와 다른 U3 내부 동작으로 두었다; 1분 안의 Festival 끝내기와 시작 되돌리기를 구분해야 festivalEndedAt(Memory 전환 조건)이 맞게 남는다. C2 changeMode는 UNDO_WINDOW_CLOSED를 실제로 돌려주지 않는다.
- 2026-12-11T05:58:06Z — 모드·사진 스위치 관리 API는 규칙 주인인 U3이 만들고 U5·U6 화면이 부른다고 읽었다; contract-summary는 화면이 부른다고만 적었다.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-11T05:58:06Z — 목업 A2 요약의 꽃 수·사진 대기 수와 A5의 하객별 내용 보기는 C5에 자리가 없어 R1에서 빼고 Open question으로 남겼다.
- 2026-12-11T05:58:06Z — rules.md 분류 값을 stage 정의의 다섯 가지(validation/authorization/constraint/calculation/policy)에 맞췄다; 처음 쓴 state-transition·data-integrity를 policy·constraint로 바꿨다.
- 2026-12-11T08:31:11Z — U3 게이트에서 고쳐 달라는 요청을 받아 세 곳을 바꿨다: BR1.1·BR1.2(아이디 64자, 동시 비교 2개와 LOGIN_BUSY, 잠금 기록 1,000줄), BR2.1~BR2.3(시작 1분 안 끝내기는 시작 취소, Memory 때 undoSnapshot도 비움), BR4.2와 DeletionRecord.stepsSkipped(건너뛴 단계 기록·표시). 세 방식 모두 사람이 고른 권장안이다.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-11T05:58:06Z — 관리자 쿠키 SameSite는 Strict 대신 Lax; 카카오톡에서 관리 주소를 열 때 로그인 유지가 더 중요하고 쓰기 요청은 Origin 확인으로 막는다.
- 2026-12-11T05:58:06Z — 같은 하객 동시 지우기는 대상별 끝나지 않은 기록 하나로 직렬화; 뒤 요청은 NOT_FOUND를 받아 화면이 "이미 지운 하객"을 보인다. 계약 오류 코드를 늘리지 않으려는 선택.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-11T05:58:06Z — 공유 계약 변경 네 가지가 코드 생성 전에 필요하다: C5·C6 모양 파일 추가, C3 서버 메시지 보내기 함수 추가, C7 requestedOn을 string|null로, 관리 API 경로 /admin/api 규약. 모두 다른 한 사람의 PR 확인 대상.
- 2026-12-11T05:58:06Z — 큰 화면(V1) 연결이 /admin 밖이면 관리자 쿠키(Path /admin)가 가지 않는다; U6 기능 설계에서 연결 경로를 정해야 한다.
- 2026-12-11T05:58:06Z — updateWeddingInfo의 NOT_SUPPORTED, 지우기 입력의 INVALID_INPUT은 계약에 없는 오류 코드다.
