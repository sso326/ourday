<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-09T04:48:05Z — 그린필드 초안이다. org.md 다섯 절은 제안 기본값으로만 쓰고, project.md에 이미 적힌 이 프로젝트의 선호(PO/TL 공동 승인, 127.0.0.1, 모바일 우선, TypeScript 우선 검토)를 우선했다. 기술 스택은 후보로만 다루고 도구 이름은 "스택 확정 후"로 미뤘다.
- 2026-12-09T04:48:05Z — 저장소 증거: 브랜치는 main 하나, 커밋 21개 모두 main 직접, CI·package.json·린터 설정 없음, 커밋 메시지는 `docs:`/`chore:` 접두어(Conventional Commits 형태). 이 관찰을 Way of Working·Code Style 제안의 출발점으로 삼았다.
- 2026-12-09T04:48:05Z — team-practices.md는 다섯 실천 절 뒤에 `## Sources`와 `## Assumptions & Open Questions`를 덧붙였다. 브리프의 "정확히 다섯 H2"는 승격 대상 절을 뜻한다고 해석했다(승격 도구는 다섯 절만 바꾼다).
- 2026-12-09T05:38:42Z — 두 사람이 Q1~Q4를 고른 뒤 "이번 단계도 제안한 걸로 모두 반영해 달라"고 했다. 이미 고른 Q1~Q4(Q3=C 포함)는 그대로 두고, 남은 Q5~Q19만 제안안 A로 정했다.
- 2026-12-09T05:47:18Z — 최종 정리: 네 산출물에서 `[선택 필요 Qn]` 표시를 모두 지우고 "결정 Qn"으로 바꿨다. 정한 방식(Q1~Q4·Q20 직접, Q5~Q19 맡김)은 team-practices.md 머리말과 evidence.md 4절 표에 남겼다.
- 2026-12-09T05:47:18Z — Q20은 "검사 실패 PR은 병합하지 않는다"를 GitHub 설정이 아닌 두 사람의 약속으로 읽었다. Way of Working, Testing Posture, Code Style 세 곳에 같은 뜻으로 적고, GitHub이 막는다는 문장과 비밀값 검사·푸시 차단이 켜져 있다는 문장은 모두 지웠다.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-09T04:48:05Z — 이 작업의 범위 설정(classic)은 "첫 조각 확인 절차"를 끈 상태(skeleton: off)인데, 두 사람은 Ideation에서 첫 조각을 먼저 함께 만들기로 정했다(DL-26, DL-33). 팀 실천은 "첫 조각을 먼저 만든다"로 적고, AI-DLC의 공식 확인 멈춤까지 켤지는 인터뷰 질문으로 남겼다.
- 2026-12-09T05:09:06Z — 사용자 전역 지침(한국어 산출물은 humanize-korean 스킬로 윤문)을 따르려 했지만, 이 스킬의 윤문·진단 단계는 별도 에이전트 호출을 쓰는데 이 리드 실행에는 에이전트 호출 도구가 없다. 셸로 파일을 쓰지 말라는 브리프 규칙과도 맞지 않는다. 그래서 스킬 원칙(내용 불변, 보존 토큰 유지, 새 상투구 넣지 않기)에 따라 직접 문장을 다듬는 데 그쳤다. 오케스트레이터가 최종 정리 때 스킬을 돌릴 수 있다.
- 2026-12-09T04:48:05Z — 127.0.0.1·승인 에셋 규칙은 project.md에 이미 같은 뜻으로 있어 discovered-rules.md에 다시 쓰지 않았다(승격 도구가 project.md에 덧붙이므로 중복이 생긴다). 근거는 evidence.md에 적었다.
- 2026-12-09T05:38:42Z — Q3에서 두 사람은 제안(보호 설정 켬)과 달리 GitHub 보호 설정을 모두 끄기로 했다(C). 그러자 Q16 제안(검사 실패 시 병합 차단)과 맞지 않게 되어 후속 질문 Q20을 따로 물었다. 답은 A: 보호 설정은 끄고, 검사 실패 PR을 병합하지 않는 것은 두 사람의 약속으로 지킨다.
- 2026-12-09T05:47:18Z — discovered-rules.md의 비용 규칙 아래 가정 하나("월 3만 원은 반복 요금만")를 쓰다가 지웠다. 기록에 없는 해석이라 project.md Corrections("미결정 사항은 임의로 채우지 않는다")에 따라 Unresolved로 바꿨다.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-09T04:48:05Z — 테스트 방식은 `custom`을 제안했다. 공유 접점(계약) 테스트와 수용 기준은 구현 전에, Unit 안쪽 단위 테스트는 구현 뒤에 쓴다. 병렬 개발 요청(계약 먼저 고정)과 project.md "구현 전 수용 기준"을 함께 살리려는 선택이다. 대안 test-after(org 기본값)는 더 가볍지만 계약이 흔들릴 때 늦게 발견된다.
- 2026-12-09T04:48:05Z — 커버리지 숫자 하한은 제안하지 않았다. classic 범위는 새 테스트 하한을 두지 않고, 주 10~20시간·2인 일정에서 80% 하한은 비용이 크다. 대신 계약·도메인 로직은 반드시 테스트를 두는 쪽을 제안하고 인터뷰에 맡겼다.
- 2026-12-09T04:48:05Z — 환경은 미리보기(스테이징)와 운영 두 개를 제안했다. 월 3만 원 상한 안에서 환경을 늘리기 어렵고, 실제 휴대폰 확인은 127.0.0.1 규칙 때문에 배포된 미리보기 주소로 해야 한다.
- 2026-12-09T05:47:18Z — Q14의 127.0.0.1 적용 범위는 team-practices.md Deployment에 "각자 컴퓨터의 서버에 적용, 운영 외부 수신은 인프라 설계에서 두 사람이 따로 승인"으로 적었다. project.md 규칙을 넓히는 문장이 아니라 범위를 밝히는 문장으로 써서, 더 좁은 project.md 규칙과 부딪히지 않게 했다. project.md 문구 자체는 승격 도구가 바꾸지 않는다.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-09T04:48:05Z — 127.0.0.1 바인드 규칙이 운영 호스팅(컨테이너 등 플랫폼이 외부 인터페이스 수신을 요구하는 경우)까지 덮는지 불분명하다. 휴대폰 실기기 확인도 로컬 서버로는 불가능하다. 두 사람 확인 필요(evidence.md Q14).
- 2026-12-09T04:48:05Z — `tests/README.md`와 `docs/DEVELOPMENT_ROADMAP.md` M3는 부하·재연결 테스트를 계획하지만 작업 요청은 성능·부하 검증을 범위 밖으로 뺐다. 재연결은 기능 실패 사례로 남기고 부하 테스트는 빼는 쪽을 제안했다. 두 사람 확인 필요(evidence.md Q9).
- 2026-12-09T04:48:05Z — `docs/ARCHITECTURE.md`의 "서비스 권한 키를 브라우저 코드에 노출하지 않는다"는 승인 전 문서라 하드 규칙에서 뺐다. 규칙으로 올릴지 묻는다(evidence.md Q19).
- 2026-12-09T05:47:18Z — 남은 일: `tests/README.md`·`docs/DEVELOPMENT_ROADMAP.md` M3의 부하 테스트 문구를 Q9에 맞추기, project.md `## Walking Skeleton`·`## Deployment` 문구를 Q5·Q14에 맞출지 두 사람이 정하기, GitHub 보호 설정이 꺼져 있어 비밀값 커밋을 도구가 잡지 못한다는 점(두 사람이 고른 결정이라 기록만 함).
