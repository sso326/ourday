<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-11T06:27:28Z — C5 탭 목록은 화면 조각이라 관리 화면 번들 안에서 등록하기로 했다; 기능 설계 표의 "관리 홈 요약 … 탭 목록"은 서버가 아니라 화면이 가진다.
- 2026-12-11T06:27:28Z — U3 코드는 U1 코드를 가져다 쓰지 않도록 Queryable·Clock 모양을 U3 안에 따로 두고, 둘을 잇는 일은 apps/web 조립 코드만 하기로 했다.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-11T06:27:28Z — C3 보내기 함수는 주인이 U1이라 U1 폴더 두 파일(presence-hub.ts, u1-server-module.ts)을 고치는 단계를 계획에 넣었다; 기능 설계가 정한 공유 계약 변경이고 신부 확인이 필요하다.
- 2026-12-11T06:27:28Z — CI 작업 흐름 파일이 저장소에 아직 없어 U3은 CI 파일을 만들지 않고 검사 명령만 남긴다.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-11T06:27:28Z — 비밀번호 해시는 새 패키지 대신 Node 내장 scrypt를 골랐다; 의존성이 늘지 않는 대신 비용 값은 운영 머신(512MB)에 맞춰 직접 정한다.
- 2026-12-11T06:27:28Z — U3 테스트가 U1+U3 조립을 apps/web/server/compose.ts로 그대로 써서 운영 조립과 같은 길을 시험한다; 대신 main.ts를 조립 함수로 옮기는 공유 파일 변경이 생긴다.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-11T06:27:28Z — 이 작업 폴더에서 U1 폴더 파일 쓰기가 허용되는지 모른다; 막히면 그 자리에서 멈추고 묻는다.
- 2026-12-11T06:27:28Z — 기능 설계 문서 두 개(functional-spec.md, frontend-components.md) 끝에 윤문 요약 주석이 남아 있다; Unit 승인 때 지울지 함께 본다.
