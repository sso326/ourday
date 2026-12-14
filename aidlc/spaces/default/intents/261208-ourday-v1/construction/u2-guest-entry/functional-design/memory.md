<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-14T05:02:12Z — 같은 브라우저 재입장(FR3.5)과 끊긴 하객 정리(FR4.5)는 U1 코드에 이미 있다고 보았다; U2는 G2 화면과 연결 상태 화면만 더하고 U1의 25초 무응답 정리(U1 BR5.9)는 바꾸지 않는다.
- 2026-12-14T05:02:12Z — 화면 설계가 이미 정한 값(10초 다시 연결, 30초 뒤 G6, G7 30초 재시도, 코드 8자 표시)은 다시 묻지 않고 규칙으로 옮겼다; Construction 질문은 앞 단계가 남긴 빈칸만 물었다.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-14T05:02:12Z — 복구 코드 해시를 U1의 일반 SHA-256 대신 서버 키를 섞은 HMAC으로 정했다(BR3.2); 8자 코드는 40비트라 저장소가 새면 일반 해시로는 원문을 쉽게 되찾는다. 대신 환경 변수 비밀값이 하나 늘 수 있다.
- 2026-12-14T05:02:12Z — 잠금 기준을 잠금용 쿠키로만 정했다([Q2] A); 같은 와이파이 하객이 함께 막히는 일은 없지만 쿠키를 지우며 자동으로 시도하는 공격은 막지 못한다. 경우의 수가 약 1조라 받아들였다(BR5.6).

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-14T05:02:12Z — [Q4] A로 AC1.4.1 손 점검 문구를 바꾸는 일은 두 사람 확인이 필요하다; 다음 공개 전 점검표를 고칠 때 소정 님과 맞춘다.
- 2026-12-14T05:02:12Z — RecoveryLockout은 하객과 이어지지 않아 C7 scope one으로 지울 수 없다; U7 전체 삭제가 이 표를 지우는지 U7 기능 설계에서 확인한다.
