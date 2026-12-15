<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

- 2026-12-15T08:10:00Z — `RATE_LIMITED`는 다시 시도할 수 없는 거절로 보고 실패 상태 대신 동의 상태로 돌려 안내만 띄운다. 데이터베이스 실패도 `photos.store_failed`(`operation: 'record.*'`)로 남긴다.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

- 2026-12-15T06:25:38Z — 계약 PR 커밋을 U5 전용 작업 폴더에서 할 수 없어(Unit 범위 밖 쓰기 거절) 사람의 허락으로 범위 없는 복사본 `ourday-main`의 `contract/u5-photos-read`에 같은 변경을 옮겨 커밋했다(a475cd0, main 3a1627a 위). U5 작업 폴더에도 같은 브랜치와 스테이징된 변경이 남아 있다.
- 2026-12-15T06:25:38Z — U1 C4 테스트를 계획의 한 파일 대신 `tests/contracts/c4-icon-optional.test.ts`(node)와 `tests/client/c4-icon-optional.test.tsx`(jsdom) 두 파일로 나눴다. node 타입 검사에 DOM이 없어서다. unit-test-instructions.md의 C4 명령에 client 파일이 빠졌다(승인된 파일이라 사람이 요청할 때 고친다). STORAGE_UNAVAILABLE은 common.ts가 아니라 계약마다 오류 상수를 두는 관례대로 photos-read.ts에 두었다.
- 2026-12-15T08:10:00Z — Step 15의 `.env.example` 이름 추가는 자동 모드 읽기 금지 규칙(`.env.*`)에 막혀 하지 않았다. 다른 길로 돌아가지 않았고 계획 칸도 비워 두었다. 사람이 이름 여섯 개를 값 없이 더한다.
- 2026-12-15T08:10:00Z — U2·U3 테스트 세 파일(마이그레이션 목록, 관리 번들 허용 목록)을 U5에 맞춰 고쳤다. 계획 밖 수정이라 `b0c2233`으로 따로 커밋했고 진용 확인이 필요하다. Docker 확인 명령은 운영 이미지에 `units/`가 없어 표준 입력 방식으로 바꿨다.
- 2026-12-15T08:10:00Z — `composeServer`는 `photoStorage`가 `undefined`면 U5를 조립하지 않는다. U1~U4 테스트의 삭제 단계·기록 수 목록을 바꾸지 않으려는 것이다. 관리 목록 응답에 `uploadsOpen`(C2에서 읽음, 저장 안 함)을 더했다.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
