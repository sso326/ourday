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

- 2026-12-16T01:49:54Z (Interpretation) 승인된 계획에는 사람이 멈춰 줘야 하는 곳이 세 군데 있다. Step 5(계약·U1 PR 병합 대기), Step 9(FES-002 화풍 고르기), Step 10(에셋 승인 대기)이다. 그래서 첫 빌드는 Step 1~5(contract/u6-festival)와 Step 6~9(assets/batch-04)까지만 돌린다. U6 본 작업(Step 12~)은 계약 PR이 병합된 뒤 시작한다.

- 2026-12-16 (Deviation) Step 7 다시 생성 검사 판정을 git status에서 `git diff --quiet assets/` 내용 비교로 바꿨다. core.autocrlf=true 때문에 LF로 쓴 JSON이 바뀜으로 보였을 뿐 내용은 같았다(두 사람 결정 c1e66823). 계획과 테스트 안내를 고쳤다.
- 2026-12-16 (Interpretation) FES 화풍은 선화 매화 가지로 정했다(d4fa2a57). 신랑에는 흰 넥타이와 부토니에르를 함께 그린다(82538556, garden-avatar.md와 맞춤). Step 10에 부토니에르 작업을 더했다. Batch 04 검수본은 assets/batch-04의 5187a6a이고, 두 사람 검수를 기다린다.
- 2026-12-16 (Open question) U5 rules.md 288초 줄은 이 checkout이 U6 범위라 쓰지 못했다. main checkout에서 넣어야 한다. batch-04 README는 PR 전에 humanize-korean으로 윤문해야 한다.
- 2026-12-16 (Interpretation) 두 사람이 Batch 04를 모두 승인했다(175062eb). 신랑은 바가지머리로 정했다. 길 위 꽃잎 진하기와 액자 A 가지는 그대로 두고 나중에 다시 보기로 했다. 카탈로그에는 GAR-009, GAR-010, CHR-008, CHR-009, FES-001~003을 approved로 올렸다(assets/batch-04 b0aae0f). 그림 자리표는 Step 19에서 채운다.
- 2026-12-16 (Interpretation) U5 rules.md 470번째 줄 끝에 288초 문장을 사람이 main 작업 폴더에서 덧붙였다(1dbdbc1e). 이 작업 폴더는 다른 Unit 파일을 고칠 수 없어 사람이 세 번에 걸쳐 고쳤다. 다음에는 고칠 줄을 고친 뒤 모습 그대로 한 줄로 드린다. 이 변경은 아직 커밋되지 않았다(main 작업 폴더에서 커밋할 몫).
- 2026-12-17 (Interpretation) 4부를 끝냈다. 후속 계약 PR #24가 병합된 뒤 u6/festival에 일반 merge(b6c0ef7)하고 길 위 꽃잎과 큰 화면 꽃 층을 이었다(398729c). 3부 코드가 매화 칸을 (18,9)로 잘못 적고 있었다. 공유 지도 plumTrunk (17,9)를 쓰도록 바로잡았고, 신부는 (16,10), 신랑은 (18,10)에 선다. code-summary, source-manifest, traceability를 쓴 뒤 검토 1회를 요청했다. 손 점검 항목(AC6.3.1, AC6.4.x, BR6.x)은 점검표를 대상으로 OK 처리했고, BR2.4는 U7 몫이라 N/A로 두었다.
