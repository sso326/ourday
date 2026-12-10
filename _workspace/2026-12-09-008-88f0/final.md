# OUR DAY 팀 작업 방식

> 상태: 인터뷰 반영 완료. 두 사람(신부, 진용)이 Q1~Q20에 답한 내용을 팀의 말로 정리했다. 승인 게이트에서 두 사람이 승인하면 아래 다섯 절이 `aidlc/spaces/default/memory/team.md`로 올라간다.
> 출처 표기: "결정 Qn"은 인터뷰에서 정한 항목이다. Q1~Q4, Q20은 두 사람이 직접 골랐고, Q5~Q19는 두 사람이 제안안으로 정해 달라고 맡겨 제안안(A)으로 정했다. 자료에서 확인한 것은 Source-derived, 아직 정하지 않은 것은 Unresolved로 적는다.

## Way of Working

- 신부가 Product Owner, 진용이 Technical Lead다. 주요 제품·기술 결정은 두 사람이 함께 검토하고 승인한다. (Source-derived: project.md)
- 통합 브랜치는 `main` 하나만 둔다. 오래 사는 `develop`이나 `release` 브랜치는 만들지 않는다. (결정 Q1)
- 작업은 하루이틀 안에 끝나는 짧은 브랜치에서 한다. PR을 열어 `main`에 squash 병합하므로 작업 하나가 `main`의 커밋 하나로 남는다. 지금까지처럼 `main`에 바로 커밋하지 않는다. (결정 Q1)
- 구현 단계에서 AI-DLC가 만드는 작업 브랜치도 같은 규칙을 따른다. `main`에서 갈라져 `main`으로 squash 병합한다. (결정 Q1, org.md 기본값과 같음)
- 공유 폴더, 공유 접점(Unit끼리 주고받는 약속, 곧 계약), 공통 설정을 건드리는 PR은 다른 한 사람이 확인한 뒤 병합한다. 자기 Unit 폴더 안에서만 바뀐 PR은 자동 검사를 통과하면 스스로 병합한다. (결정 Q2)
- GitHub 저장소 보호 설정은 켜지 않는다. `main` 보호 규칙도, 비밀값 검사와 푸시 차단도 쓰지 않는다. (결정 Q3)
- 그래서 "검사가 실패한 PR은 병합하지 않는다"는 GitHub이 막아 주는 것이 아니라 두 사람의 약속이다. 검사는 PR마다 돌리고, 검사가 실패한 PR은 누구도 병합하지 않는다. 자기 Unit 폴더 PR을 스스로 병합할 때도 검사 통과를 직접 확인한 뒤 병합한다. (결정 Q20)
- 첫 조각은 두 사람이 함께 만든다. 그 뒤로는 Unit을 나눠 각자 자기 폴더에서 동시에 만든다. Unit마다 담당자는 한 명이다. (함께·동시 진행은 Source-derived: DL-33. Unit당 담당자 한 명은 결정 Q4)
- Unit은 다른 Unit 폴더의 코드를 직접 가져다 쓰지 않고 공유 접점을 거친다. 공유 접점(하객 정보, 정원 상태, 실시간으로 주고받는 내용의 모양)은 첫 조각과 계약 설계에서 고정하고 그 뒤에 바꿀 때는 두 사람이 합의한다. (결정 Q4)
- 에셋 검수와 승인은 두 사람이 함께 한다. AI가 만든 에셋도 자동 승인되지 않는다. (Source-derived: DL-13, DL-33, project.md)
- 요구사항과 결정에는 출처(Source-derived / Inferred / Proposed / Unresolved)를 붙이고 미결정 사항은 임의로 채우지 않는다. (Source-derived: project.md)
- 승인된 Inception 산출물 없이 애플리케이션 구현을 시작하지 않는다. (Source-derived: project.md)
- **Integration branch**: main

## Walking Skeleton

- 처음부터 끝까지 이어지는 가장 얇은 조각을 먼저 두 사람이 함께 만든다. 범위는 "청첩장 서비스 안의 정원 링크 → 정원 입장 → 두 사람이 서로 움직이는 모습 보기"까지다. (결정 Q5, Source-derived: DL-26, DL-33, intent-backlog IB-00)
- 닉네임·아바타 고르기, 참여 기록 저장, Festival 연결은 첫 조각에 넣지 않고 뒤의 묶음(IB-02, IB-04~05, IB-08)에서 붙인다. 이 결정에 따라 첫 조각은 project.md의 초기 검토 흐름보다 좁다. (결정 Q5)
- 첫 조각을 만들면서 공유 접점(하객 정보, 정원 상태, 실시간 메시지 모양)도 함께 고정한다. 나머지 Unit은 이 접점에 기대어 동시에 만든다. (결정 Q4, Source-derived: intent-backlog IB-00)
- 첫 조각은 실기기 점검표로 확인한다. 배포된 미리보기 주소를 iPhone(Safari, 카카오톡 앱 안 브라우저)과 Android(Chrome, 카카오톡 앱 안 브라우저)로 열어, 두 기기가 같은 정원에서 서로 움직이는 모습이 보이면 통과다. (결정 Q6)
- 점검표를 통과하면 두 사람이 승인하고 그때부터 Unit을 나눠 작업한다. AI-DLC가 정해진 검증 명령으로 멈춰 확인받는 공식 절차는 켜지 않는다(작업 설정 classic의 `skeleton: off` 유지). (결정 Q5)
- 하객에게 회원가입이나 앱 설치를 요구하지 않는 방향을 첫 조각부터 지킨다. (Source-derived: project.md, constraint-register C-20)

## Testing Posture

- **Methodology**: custom
- **Methodology evidence**: 두 사람은 테스트 시점을 섞어 쓰기로 했다(결정 Q7). 스토리 수용 기준과 Unit 사이 공유 접점은 Unit을 동시에 만들기 전에 고정돼야 하므로 구현 전에 테스트를 쓴다. project.md의 "구현 전 사용자 스토리별 수용 기준 정의"와 Inception 규칙의 Given/When/Then 형식도 같은 방향이다. Unit 안쪽 코드는 주 10~20시간 일정(DL-14)에 맞춰 구현 뒤에 테스트를 쓴다. 두 흐름이 섞이므로 `custom`이다.
- **Ordering**: 스토리의 Given/When/Then 수용 기준과 Unit 사이 공유 접점(계약)의 테스트는 해당 Unit 구현 전에 먼저 쓰고 각 Unit 안쪽 코드는 한 층을 구현한 뒤 그 층의 단위 테스트를 써서 돌린다.
- 전체 커버리지에 숫자 하한은 두지 않는다. 대신 공유 접점과 도메인 로직(입력 검증, 권한, 정원 상태 계산)은 반드시 테스트를 둔다. 이미 있는 테스트는 늘 통과 상태로 둔다. (결정 Q8)
- 자동 테스트는 네 가지다. 공유 접점 테스트, 도메인 로직 단위 테스트, 두 클라이언트가 서로의 움직임을 받는 실시간 테스트, 접근 권한 테스트. (결정 Q10)
- 공개 전마다 Q6 기기 목록(iPhone Safari·카카오톡, Android Chrome·카카오톡)으로 손으로 점검한다. 모바일 브라우저를 먼저 검증한다. (결정 Q6, Q10, Source-derived: project.md)
- 하객 접근 권한과 데이터 접근 제어를 테스트한다. 다른 하객의 기록을 고치거나, 숨겨진 메시지나 승인 전 사진을 보는 일이 없어야 한다. (Source-derived: project.md, DL-11, DL-20)
- 실시간 움직임과 사진 업로드는 실패 상황까지 테스트한다. 연결이 끊겼다 다시 붙는 경우, 업로드 실패, 너무 큰 파일 같은 경우다. (Source-derived: project.md. 재연결은 결정 Q9)
- v1에서는 부하 테스트를 하지 않는다. 재연결은 부하 테스트가 아니라 기능 실패 상황으로 확인한다. `tests/README.md`와 `docs/DEVELOPMENT_ROADMAP.md` M3의 부하 테스트 문구는 나중에 이 결정에 맞춘다. (결정 Q9)
- 테스트는 PR마다 자동으로 돌린다. 테스트가 실패한 PR은 병합하지 않는다. GitHub이 막지 않으므로 두 사람의 약속으로 지킨다. (결정 Q16, Q20)
- 이 작업의 테스트 전략은 Standard다. 위 항목은 그 위에 더할 뿐 줄이지 않는다. (Source-derived: aidlc-state.md)
- 테스트 도구는 기술 스택을 정한 뒤 고른다. (Unresolved)

## Deployment

- `127.0.0.1` 바인드 규칙은 각자 컴퓨터에서 띄우는 개발·실행 서버에 적용한다. `0.0.0.0`이나 외부 인터페이스에는 바인드하지 않는다. (결정 Q14, Source-derived: project.md)
- 휴대폰 확인은 각자 컴퓨터의 개발 서버가 아니라 배포된 미리보기 주소로 한다. (결정 Q14)
- 운영 호스팅이 외부 수신을 요구하면, 인프라 설계 단계에서 두 사람이 따로 승인한다. 그 승인 없이 외부 수신 서버를 두지 않는다. (결정 Q14)
- 환경은 미리보기(스테이징)와 운영 두 개다. `main`에 병합되면 미리보기에 자동 배포한다. (결정 Q11)
- 운영 배포는 사람이 직접 올린다. 정기 공개(R1~R4)는 두 사람이 함께 확인하고 배포한다. 급한 수정은 한 사람이 배포하고 바로 다른 사람에게 알린다. (결정 Q12)
- 공개 일정: R1 첫 공개는 청첩장을 보내는 2027년 1월 초(1~10일)에 열려 있어야 한다. Festival(R3)은 2월 중순까지 완성해 미리 시험한다. 결혼식은 2027-02-27이다. (Source-derived: DL-09, DL-24)
- 배포를 멈추는 기간을 둔다. 청첩장 발송 기간(2027-01-01~01-10)과 결혼식 주간(2027-02-20~02-27)에는 꼭 필요한 수정과 Festival 끄기·켜기만 한다. (결정 Q13)
- 되돌리기: 직전 운영 버전을 언제든 다시 배포할 수 있게 둔다. 데이터 구조는 더하는 방향으로만 바꿔서 앱을 되돌려도 데이터가 깨지지 않게 한다. Festival 끄기·켜기는 배포 없이 설정으로 바꾼다. (결정 Q15, Festival 끄기·켜기는 Source-derived: DL-27)
- 운영 배포 뒤에는 휴대폰으로 정원 링크를 열어 입장하고, 두 기기가 서로 보이는지 손으로 확인한다. 이 확인이 끝나야 배포가 끝난 것이다. (결정 Q15)
- 비밀값은 호스팅 플랫폼의 환경 변수 설정에만 둔다. 저장소에는 값이 빠진 `.env.example`만 둔다. GitHub 비밀값 검사를 켜지 않았으므로(Q3) 커밋 전에 각자 확인한다. (공개 저장소는 Source-derived: D-012. `.env` 제외는 Source-derived: `.gitignore`. 규칙은 결정 Q19)
- 운영 비용은 월 3만 원 이하로 유지한다. (Source-derived: DL-12, DL-30. 규칙은 결정 Q19)
- 호스팅 플랫폼은 설계 단계에서 정한다. 후보는 Vercel, AWS, Supabase다. (Unresolved: project.md Tech Stack, constraint-register C-42)
- 운영 모니터링·알람과 장애 대응 런북은 v1 범위 밖이다. 결혼식 당일 대비는 두 가지만 한다. 청첩장 서비스로 예식 정보를 확인하게 하고, Festival을 끄고 다시 켤 수 있게 한다. (Source-derived: 작업 요청, DL-27)

## Code Style

- 언어는 TypeScript를 먼저 검토한다. 아직 후보이며 확정이 아니다. TypeScript로 정해지면 엄격 모드를 켜고 `any`는 이유를 주석으로 남길 때만 쓴다. (TypeScript 우선 검토와 `any` 지양은 Source-derived: project.md. 엄격 모드와 이유 주석은 결정 Q16)
- 포맷터, 린터, 타입 검사, 테스트를 PR마다 자동으로 돌린다. 검사가 실패한 PR은 병합하지 않는다. GitHub 보호 설정이 꺼져 있으므로 두 사람의 약속으로 지킨다. 도구와 설정 파일은 기술 스택을 정한 뒤 저장소 루트에 둔다. (결정 Q16, Q20)
- 이름은 언어 관례를 따른다. 예를 들어 JS/TS는 camelCase를 쓴다. 프로젝트 전체에 따로 정하는 이름 규칙은 두지 않는다. (Source-derived: org.md)
- 관심사와 책임을 나눈다. Unit은 다른 Unit 폴더의 코드를 직접 가져다 쓰지 않고 공유 접점(계약)을 거친다. (관심사 분리는 Source-derived: project.md. Unit 간 규칙은 결정 Q4)
- 커밋 메시지는 `feat:`, `fix:`, `docs:`, `chore:` 같은 접두어로 시작하고 내용은 영어로 쓴다. 코드 이름은 영어로 쓰고 문서는 한국어로 써도 된다. (결정 Q17, 접두어 사용은 Source-derived: git 기록)
- 화면과 코드에서는 `assets/asset-catalog.json`에 `status: approved`로 올라간 에셋만 쓴다. 코드가 가리키는 에셋이 카탈로그에 승인 상태로 있는지 PR마다 자동으로 검사한다. 이 검사는 CI 파이프라인 단계에서 만든다. (승인 에셋만 사용은 Source-derived: project.md. 자동 검사는 결정 Q18)
- 그 밖의 코드 규칙은 기술 스택을 정한 뒤 린터 설정으로 정한다. 린터가 이미 잡는 것은 따로 규칙으로 쓰지 않는다. (Source-derived: project.md, org.md)

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/practices-discovery/practices-discovery-questions.md`: Q1~Q20 답과 "답변 방식"
- `aidlc/spaces/default/memory/org.md`: Way of Working, Walking Skeleton, Testing Posture, Deployment, Code Style (기본값)
- `aidlc/spaces/default/memory/project.md`: Way of Working, Walking Skeleton, Testing Posture, Deployment, Code Style, Tech Stack, Decided, Forbidden, Mandated, Asset Management Rules
- `aidlc/spaces/default/memory/team.md`: 비어 있음 (이전 확정 내용 없음)
- `aidlc/spaces/default/memory/phases/inception.md`: User Stories (Given/When/Then)
- `aidlc/spaces/default/intents/261208-ourday-v1/aidlc-state.md`: 범위 classic, Test Strategy Standard
- `.claude/scopes/aidlc-classic.md`: `skeleton: off`
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/approval-handoff/decision-log.md`: DL-09, DL-11~14, DL-20, DL-24, DL-26, DL-27, DL-30, DL-33
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/approval-handoff/initiative-brief.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/constraint-register.md`: C-06, C-13, C-20, C-42, C-45
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/scope-definition/intent-backlog.md`: IB-00~IB-09
- `docs/DECISIONS.md`: D-012, D-014
- `docs/DEVELOPMENT_ROADMAP.md`, `tests/README.md`, `docs/ARCHITECTURE.md`
- `.gitignore`
- git 기록: `git log`, `git branch -a` (기준 커밋 `f21ded0`)

## Assumptions & Open Questions

- [assumption] 두 사람은 GitHub PR 기반 작업에 익숙하다(DL-15 웹·실시간 경험에서 추론).
- [assumption] 호스팅 후보 가운데 어느 것을 골라도 미리보기 환경과 운영 환경을 월 3만 원 안에서 쓸 수 있다. 설계 단계에서 요금제 한도를 확인한다.
- Unresolved: 테스트·린트·포맷·배포 도구 이름은 기술 스택과 호스팅을 정한 뒤 고른다.
- Unresolved: 두 사람이 동시에 만드는 Unit을 AI-DLC 구현 단계에서 어떻게 돌릴지(지금 설정은 Unit 단위 순차 실행)는 계획 단계(delivery-planning)에서 정한다.

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-09-008-88f0
metrics:
  char_in: 8164
  char_out: 8139  # 자가 추정치
  change_rate: ~1% (자가 추정, 확정은 verify_gates.py)
  self_check: 6/6
  grade: B
  intensity: 보수
categories:  # before → after
  C-11 연결어미 뒤 쉼표: 6 → 1 (1건은 '열어 두'로 오독될 수 있어 의도적으로 유지)
  C-8 '~것이 아니라/~것이 아니다' 대구: 4 → 3 (Q20 약속 대구 등 의미 있는 대조는 보존)
  I-2/D-8 형식명사 결산 '~것은 ~에 따른 것이다': 1 → 0
  지시어 군더더기 '이것은': 1 → 0
  어휘 점검 '~에 기대어': 1 → 1 (단발·일반 글 → 둘 때)
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅ (헤딩·ID·출처 괄호·백틱·라벨 줄·날짜·숫자 원형 그대로, 불릿 수 동일)
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅ (평서체 '-다' 유지)
  - S1 잔존 0건: ✅
  - 인공 표현 추가 없음: ✅
highlights:
  - id: I-2/D-8
    before: "project.md의 초기 검토 흐름보다 첫 조각이 좁은 것은 이 결정에 따른 것이다."
    after: "이 결정에 따라 첫 조각은 project.md의 초기 검토 흐름보다 좁다."
  - id: C-8
    before: "위 항목은 그 위에 더하는 것이고 줄이는 것이 아니다."
    after: "위 항목은 그 위에 더할 뿐 줄이지 않는다."
  - id: C-11
    before: "첫 조각과 계약 설계에서 고정하고, 그 뒤에 바꿀 때는 두 사람이 합의한다."
    after: "첫 조각과 계약 설계에서 고정하고 그 뒤에 바꿀 때는 두 사람이 합의한다."
  - id: C-11
    before: "엄격 모드를 켜고, `any`는 이유를 주석으로 남길 때만 쓴다."
    after: "엄격 모드를 켜고 `any`는 이유를 주석으로 남길 때만 쓴다."
  - id: 지시어 정리
    before: "GitHub 보호 설정이 꺼져 있으므로 이것은 두 사람의 약속으로 지킨다."
    after: "GitHub 보호 설정이 꺼져 있으므로 두 사람의 약속으로 지킨다."
residual_findings: |
  - C-8 (S2): '~가 아니라' 대조 3건 잔존(Way of Working Q20 약속, Testing Posture 재연결, Deployment 미리보기 주소). 서로 떨어져 있고 각 대조가 결정 내용 자체라 보존.
  - C-11 (S1 후보): Walking Skeleton "…로 열어, 두 기기가…" 쉼표 1건. 지우면 '열어 두다'로 읽힐 수 있어 유지.
  - A-18 (S2): 관형절 중첩 2문장(Ordering 라벨 줄 등)은 라벨 구조 보존 지시에 따라 유지.
grade_reason: "B — S1 실질 잔존 0, S2 잔존 3건(의도적 보존), 자체검증 6항 통과. 원문이 이미 깔끔하고 보수 강도라 변경률이 A 구간(10~25%)에 못 미친다. 평서체 report register 그대로."
-->
