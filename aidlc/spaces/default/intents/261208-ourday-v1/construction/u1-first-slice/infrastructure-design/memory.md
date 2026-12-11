<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-10T10:10:41Z — 기능 설계의 세 조건(서버가 움직임 검사, 쿠키와 출처 확인, 접속 상태는 메모리)을 인프라 선택의 기준으로 삼았다. 서버 하나 방식([Q1] A)이 셋을 모두 그대로 받는다

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-10T10:10:41Z — NFR Design 문서 6개가 없어 요구사항 NFR1~NFR7과 기능 설계 규칙에서 바로 설계했다. 서비스 문서 조회 도구가 접속 키 문제로 실패해 Fly·Neon 설정값과 요금은 코드 생성 전 확인 항목으로 남겼다
- 2026-12-11T03:09:30Z — Unit 끝 승인에서 받은 변경 요청(.gitignore build/ 예외, C3 OPENED_ELSEWHERE 계약 문서)을 다시 확인했다. 인프라 문서에는 바꿀 곳이 없어 그대로 두었다. .gitignore 수정은 Code Generation에서 한다

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-10T10:10:41Z — 머신 한 대를 고정해 배포 때 몇 초 끊기는 것을 받아들였다. 두 대로 겹쳐 띄우면 메모리의 접속 상태가 갈라진다. 미리보기 배포 토큰을 GitHub에 두는 것은 비밀값 규칙의 예외라 Proposed로 남겼다

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-10T10:10:41Z — 도메인 이름과 등록 업체, 백업 방법, 웹 프레임워크 확정은 두 사람이 정한다. 카카오톡 앱 안 브라우저가 WebSocket 요청에 Origin을 제대로 싣는지는 실기기 점검에서 본다
