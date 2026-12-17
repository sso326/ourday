<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->

- 2026-12-15T11:42:06Z (Deviation) 두 사람이 Batch 04 에셋 제작(매화 3단계, 꽃잎, 신랑·신부, FES-001~003)을 U6 코드 생성에 넣기로 했다. 기능 설계 functional-spec.md "Batch 04 에셋"과 rules.md BR2.5에 되돌려 적었다(project.md Corrections). [Q4] C(미리보기는 그림 없이 동작, 운영은 FES 승인 뒤 시작)는 그대로 둔다. 에셋 생성은 인프라 변경이 없다.

- 2026-12-15T11:56:20Z (Interpretation) 인프라 설계 Q1은 B(FLY_APP_NAME)로 정했다. 없으면 NODE_ENV로 development를 가리고, 모르면 production이다. 기능 설계 BR5.2·entities.md·functional-spec.md에 되돌려 적었다.
- 2026-12-15T11:56:20Z (Tradeoff) 검토 READY, Major 2건과 Minor 6건을 모두 반영했다. Major 1은 그림 역할 자리표로 풀었다. U6 코드는 에셋 ID를 직접 쓰지 않고, 승인 PR(2b)이 자리표를 채우므로 승인된 ID만 통과시키는 검사와 부딪히지 않는다. Major 2는 공통 파일이 섞인 Unit land와 계약 PR을 'PR을 쓰지 않은 다른 한 사람'의 확인 뒤로 바꿨다. Minor는 재시도 1초 x 3번과 환경별 동작, 이미지 실행 시 production 판단, 운영 켜기 시험을 2026-12-31 이전으로 제한, U6 병합 되돌리기와 당일 시작 막힘 대처, 기록을 보는 때, Tigris 읽기 실측을 반영했다.
