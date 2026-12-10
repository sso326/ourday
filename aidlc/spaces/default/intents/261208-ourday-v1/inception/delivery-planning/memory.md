<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-10T06:10:00Z — Q6 A("빠듯하면 U4를 R2로")는 조건부로 읽었다. U4는 R1 목표로 두고 2026-12-24에 U1·U3·U2가 끝나지 않았으면 R2로 넘긴다(Proposed 판단일)
- 2026-12-10T06:20:00Z — "그냥 결정 다하고 코드화로 가자"는 Units Generation으로 돌아가지 말고 남은 결정은 추천안으로 정해 다음 단계로 가자는 뜻으로 읽었다. 설계 단계(Functional Design, 인프라 설계)를 건너뛰라는 뜻으로는 읽지 않았다. 단계 이름을 말하지 않았기 때문이다
- 2026-12-10T06:20:00Z — 검증 명령은 아직 정하지 않았다. 저장소에 실행할 검사(package.json 등)가 없는 새 프로젝트라서, 첫 Unit 확인 때 묻는다

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-10T06:20:00Z — F1 답 B(R1 범위만 이 작업으로)를 C(R1 손 배포)로 바꿔 적었다. B는 Units Generation 재실행이 필요한데 두 사람이 돌아가지 않기로 했다
- 2026-12-10T06:20:00Z — 팀 규칙의 "첫 조각을 먼저 함께 만들고 승인한 뒤 Unit을 나눈다"와 달리 단계별·동시 진행(Q4 B)이라 U1 코드는 7개 Unit의 설계가 끝난 뒤에 나온다. 첫 조각 점검표 승인은 코드 생성 첫 묶음(U1) 뒤에 한다

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-10T06:20:00Z — 단계별·동시 진행은 Unit 동시 작업이라는 팀 규칙과 맞지만 R1 코드가 늦게 나온다. R1은 손 배포로 일정 위험을 줄이고, 자동 배포 절차는 Operation 단계에서 만든다

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-10T06:20:00Z — 아바타 그림(CHR-001~005)이 `assets/asset-catalog.json`에 아직 없다(등록 7개 모두 GAR). U1 코드 생성 전에 승인돼야 한다
- 2026-12-10T06:20:00Z — R1 손 배포에 쓸 호스팅과 도메인은 인프라 설계에서 정한다. 12-31 전에 정해져야 한다
