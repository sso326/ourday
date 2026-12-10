<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-09T07:40:31Z — Q17 답 'A+C'를 닉네임 중복 불가 유지 + 숫자 붙인 이름 제안 + 복구 코드 추가로 읽었다. 그래서 Q3은 사실상 B(같은 브라우저 자동 + 복구 코드)로 넓어졌고 FR3.5·FR3.6에 반영했다
- 2026-12-09T07:40:31Z — '별도 비기능 요구사항은 없다'를 새 목표치를 만들지 말라는 뜻으로 읽었다. NFR1~NFR7은 이미 정해진 규칙(지원 브라우저, 접근 제어, 비밀값, 비용, 언어, 127.0.0.1)을 확인 가능한 형태로 옮긴 것이고 성능·가용성 목표치는 두지 않았다

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-09T07:40:31Z — 미션·배지, 하트·반짝임, 추억 카드(Could)는 FR ID를 주지 않고 '미뤄 둔 항목'에 두었다. 내용이 정해지지 않아 통과 기준을 쓸 수 없기 때문이다

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-09T07:40:31Z — 손 점검 판정용 숫자(움직임 2초, Festival 전환 10초, 삭제 7일)를 가정 A-01·A-07·A-11로 넣었다. 부하 검증은 범위 밖이라 실기기 점검에서만 쓰고 두 사람이 고칠 수 있게 했다
- 2026-12-09T07:40:31Z — Q7 C(사진 장수 제한 없음)와 비용 상한이 부딪혀 후속 질문 Q16을 했고, 줄여 저장 + 관리자 업로드 일시 중지(FR8.3, FR8.6)로 정했다

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-09T07:40:31Z — 2028-02-27 이후 삭제를 자동으로 할지 관리자가 할지, 복구 코드 형식과 잠금 횟수, 삭제 요청 연락 창구는 설계 단계로 넘겼다
