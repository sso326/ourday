<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-11T06:17:38Z — 사람에게 묻지 않고 진행했다; U3은 U1이 두 사람 승인으로 정한 Fly·Neon·도메인을 그대로 쓰고, 남은 선택(관리 경로, 로그인 방식)은 기능 설계 Q1·Q3에서 이미 정해졌다.
- 2026-12-11T06:17:38Z — NFR Design 문서가 없는 것은 classic 범위에 그 단계가 없어서다; 기능 설계 규칙과 NFR1~NFR7에서 바로 가져왔다.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-11T06:17:38Z — U1 인프라 설계는 U3이 관리자 인증 비밀값을 더한다고 적었지만 더하지 않았다; 세션 비밀값은 난수이고 해시만 저장해 서명 키가 필요 없다.
- 2026-12-11T08:36:00Z — U3 게이트의 수정 요청에 따른 기능 설계 변경을 반영했다: monitoring-design에 `admin.login_busy`와 `deletion.completed`의 stepsSkipped 확인을 더했다. 새 비밀값·서비스·비용은 없다.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-11T06:17:38Z — 기능 설계 리뷰의 운영 위험(60일 고정 세션, 아이디별 잠금, 삭제 단계 누락)은 규칙을 바꾸지 않고 운영 점검(결혼식 주간 재로그인, 잠금 풀기 명령, 시작 기록의 단계 목록)으로 받았다; 규칙 변경은 Unit 승인 때 두 사람이 정한다.
- 2026-12-11T06:17:38Z — 관리 화면을 하객 번들과 분리했다; 하객 휴대폰이 관리 코드를 내려받지 않게 하는 대신 빌드 진입점이 하나 늘어난다.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-11T06:17:38Z — 잠금 풀기는 기능 설계 BR1.7 계정 명령에 새 동작을 더하는 것이라 Unit 승인 때 확인이 필요하다.
- 2026-12-11T06:17:38Z — fly ssh console로 이미지 안 명령을 돌릴 수 있는지 코드 생성 전에 Fly 문서로 확인한다.
