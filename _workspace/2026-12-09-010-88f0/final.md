# OUR DAY 반드시 지킬 규칙

> 상태: 인터뷰 Q19에서 두 사람이 셋 다 올리기로 정했다(제안안 A, 두 사람이 제안안으로 정해 달라고 맡김). 승인 게이트에서 승인되면 `aidlc/spaces/default/memory/project.md`의 `## Mandated`와 `## Forbidden` 아래에 날짜와 함께 덧붙는다.
> 127.0.0.1 바인드, 승인 에셋만 사용, 승인 안 된 요구사항·기술을 확정으로 취급하지 않기 같은 규칙은 project.md에 이미 있어서 여기 다시 쓰지 않았다. 목록은 `evidence.md`의 "이미 project.md에 있는 규칙"에 있다.

## Mandated

- ALWAYS v1 운영에 드는 서비스 요금(호스팅, 데이터베이스, 파일 저장소, 실시간 연결 등)의 합계를 월 3만 원 이하로 유지한다.

## Forbidden

- NEVER 비밀값(API 키, 접속 토큰, 비밀번호, 서비스 권한 키, 실제 값이 든 `.env` 파일)을 공개 저장소에 커밋하지 않는다.
- NEVER 서비스 권한 키(service-role key)와 서버 비밀값을 브라우저에서 실행되는 코드나 브라우저로 내려가는 번들에 넣지 않는다.

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/practices-discovery/practices-discovery-questions.md`: Q19 (답 A, 세 규칙 모두 올림), Q3 (GitHub 비밀값 검사를 켜지 않음)
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/approval-handoff/decision-log.md`: DL-12(운영 비용 상한 월 3만 원), DL-30(두 사람이 비용 상한을 약속)
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/constraint-register.md`: C-43(비용), C-45(공개 저장소, 비밀 키를 저장소에 두지 않음)
- `docs/DECISIONS.md`: D-012 저장소 공개(Decided)
- `docs/ARCHITECTURE.md`: Security principles(서비스 권한 키와 서버 비밀값을 브라우저 코드에 노출하지 않음). 문서 자체는 승인 전이지만 이 원칙은 Q19에서 규칙으로 올렸다
- `.gitignore`: `.env`, `.env.*` 제외, `.env.example`만 허용
- `aidlc/spaces/default/memory/project.md`: 이미 있는 Mandated·Forbidden (중복 확인용)

## Assumptions & Open Questions

- [assumption] Q3에서 GitHub 비밀값 검사와 푸시 차단을 켜지 않기로 했으므로, 비밀값 커밋 금지 규칙은 도구가 아니라 `.gitignore`와 두 사람의 확인으로 지킨다. 저장소에 이미 올라간 비밀값을 찾아 주는 장치는 없다.
- Unresolved: 도메인처럼 한 번 내는 비용이나 개발용 개인 도구 비용이 "월 3만 원"에 들어가는지는 기록에 없다. 요구사항 단계에서 비용 항목을 나눌 때 두 사람이 정한다.

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-09-010-88f0
metrics:
  char_in: 1631
  char_out: 1631
  change_rate: 0.0%
  self_check: 6/6
  grade: B
categories:  # before → after
  A-18 관형절 좌향 수식: 0 → 0 (정량 카운트 2는 '브라우저에서 실행되는 코드', '이미 올라간 비밀값을 찾아 주는 장치' 같은 짧은 수식이라 처방 대상 아님. 규칙 줄은 한 항목 유지 조건 때문에 분리 불가)
  C-2 연속 불릿: 0 → 0 (규칙 목록 문서라 나열이 의미를 가짐)
  C-8 'A가 아니라 B' 대구: 1 → 1 (1회 고립 사용, 보존)
  C-11 연결어미 뒤 쉼표: 0 → 0 ('-으므로,'는 대상 어미 아님)
  B-1 괄호 영어 병기 반복: 0 → 0 (service-role key 병기 1회뿐)
  J-2 따옴표 강조: 0 → 0 (2회, 기준 5회 미만)
  D·H·I·G 카테고리: 0 → 0
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅
  - S1 잔존 0건: ✅
  - 인공 표현 추가 없음: ✅
highlights:
  - (없음 — 룰북에 매핑되는 AI 티 구간이 없어 원문을 그대로 두었다)
residual_findings: (없음)
grade_reason: "B — S1 0건, S2 0건, 자체검증 6항 통과. 원문에 처방 대상 패턴이 없어 변경률 0%이고, 등급표의 A 조건 '변경률 10~25%'만 충족하지 못했다. 평서체 '-다'와 규칙 줄 형식 그대로."
-->
