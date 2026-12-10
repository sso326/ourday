# 작업 방식 찾기: 근거와 인터뷰 결정

> 상태: 인터뷰 반영 완료. 이번 단계는 보조 검토 없이 리드 혼자 초안을 썼고 두 사람(신부, 진용)이 Q1~Q20에 답했다. 그 답이 `team-practices.md`와 `discovered-rules.md`의 최종 내용이다.
> 이 프로젝트는 그린필드다. 애플리케이션 코드, CI, `package.json`, 린터 설정이 아직 없다. 그래서 저장소에서 관찰한 사실은 적고 대부분은 인터뷰에서 정했다.

## 1. 살펴본 것

| 대상 | 본 내용 | 구분 |
|---|---|---|
| git 기록 (`git log`, `git branch -a`) | 브랜치는 `main` 하나(원격 `origin/main`). 커밋 21개 모두 `main`에 바로 올렸다. 커밋 메시지는 `docs:`, `chore:` 접두어를 쓴다. 기준 커밋은 `f21ded0` | Source-derived |
| 저장소 파일 목록 (`git ls-files`) | 문서(`docs/*.md`, `PRODUCT.md`, `DESIGN.md`), 에셋 스크립트(`scripts/assets/*.mjs`, Node ESM), 자리표시 README(`apps/web`, `packages/game`, `tests`), `assets/asset-catalog.json`과 정원 에셋 PNG 7개. `.github/workflows`, `package.json`, 린터·포맷터 설정은 없다 | Source-derived |
| `.gitignore` | `.env`, `.env.*`는 제외하고 `.env.example`만 허용한다. `coverage/`, `playwright-report/`, `test-results/`, `.supabase/`, `.next/`도 미리 제외돼 있다 | Source-derived |
| `tests/README.md` | 계획: 단위·통합·실시간 다중 클라이언트·E2E·모바일 기기 테스트, 결혼식 전 부하·재연결 테스트 | Source-derived |
| `docs/DEVELOPMENT_ROADMAP.md` | "얇은 세로 조각부터", "늘 동작하는 배포 유지", "실제 휴대폰으로 일찍 시험". M3에 부하·재연결·기기 테스트가 있다 | Source-derived |
| `docs/ARCHITECTURE.md` | 승인 전 후보 구조. 보안 원칙에 서비스 권한 키 비노출, 입력 불신, 서버 측 검증, 비공개 미디어가 있다 | Source-derived (문서 자체는 미승인) |
| `docs/DECISIONS.md` | D-012 저장소 공개(Decided), D-003 "1인 개발" 표기(2인 개발로 고치기로 함, DL-31), D-007~009 기술 후보(Open) | Source-derived |
| `aidlc/spaces/default/memory/org.md` | 프레임워크 기본값. trunk 기반·squash, 통합 브랜치 `main`, test-after, 병합 시 스테이징 배포와 운영 수동 승인, 린터 설정에 맡기기 | 기본값 |
| `aidlc/spaces/default/memory/project.md` | 이 프로젝트의 기존 선호와 규칙. 아래 3절 참고 | Source-derived |
| `aidlc/spaces/default/memory/team.md` | 다섯 절 모두 비어 있다. 이번이 첫 실행이다 | Source-derived |
| `aidlc/spaces/default/intents/261208-ourday-v1/aidlc-state.md`, `.claude/scopes/aidlc-classic.md` | 범위 classic, 테스트 전략 Standard, 첫 조각 공식 확인 절차 꺼짐(`skeleton: off`), 구현 단계는 Unit 단위 순차 실행으로 잡혀 있음 | Source-derived |
| Ideation 산출물 (`decision-log.md`, `initiative-brief.md`, `constraint-register.md`, `intent-backlog.md`) | 첫 조각 먼저(DL-26), 함께 만든 뒤 나눠 동시 작업(DL-33), 비용 월 3만 원(DL-12, DL-30), 공개 일정(DL-09, DL-24), 당일 최소 대비(DL-27), 개발 시간 주 10~20시간(DL-14) | Source-derived |
| `practices-discovery-questions.md` | Q1~Q20 답과 "답변 방식" 절 | 인터뷰 기록 |

## 2. 초안 단계에서 추론한 것

- 두 사람이 각자 폴더에서 동시에 만들면 `main`에 바로 커밋하는 방식으로는 작업이 섞이고 공유 접점이 몰래 바뀔 위험이 있다. 그래서 짧은 브랜치와 PR을 제안했고 Q1에서 채택됐다. (Inferred)
- 개발 서버를 `127.0.0.1`에만 바인드하면 같은 와이파이의 휴대폰에서도 개발 서버에 붙을 수 없다. 실기기 확인은 배포된 미리보기 주소로 해야 한다. Q14에서 이 방식으로 정했다. (Inferred)
- 월 3만 원 상한과 2인 규모에서는 환경을 미리보기와 운영 두 개 넘게 두기 어렵다. Q11에서 두 개로 정했다. (Inferred)
- 일정이 빠듯하고(주 10~20시간) classic 범위는 새 테스트 하한을 두지 않는다. 그래서 숫자 커버리지 하한 대신 "꼭 테스트할 부분"을 정하자고 제안했고 Q8에서 채택됐다. (Inferred)
- 병렬 개발은 공유 접점이 흔들리지 않아야 성공한다. 그래서 접점 테스트를 구현보다 먼저 두는 `custom` 방식을 제안했고 Q7에서 채택됐다. (Inferred)

## 3. 이미 project.md에 있는 규칙 (discovered-rules.md에 다시 쓰지 않음)

| 규칙 | project.md 위치 |
|---|---|
| 개발·실행 서버는 `127.0.0.1`에 바인드, `0.0.0.0`·외부 인터페이스 금지 | `## Mandated` 첫 줄, `## Deployment` |
| `assets/asset-catalog.json`에 없는 에셋을 코드·화면에 쓰지 않음 | `## Forbidden` 첫 줄, `## Asset Management Rules` |
| 승인 안 된 요구사항·기술 결정을 확정으로 취급하지 않음 | `## Forbidden` |
| 제품 자료의 요구사항을 근거 없이 지우거나 바꾸지 않음 | `## Forbidden` |
| 구현 전 요구사항과 승인 상태 확인 | `## Mandated` |
| 개인정보·사진의 접근 제어와 보호 방안 고려 | `## Mandated` |
| 모바일 환경을 핵심 사용 환경으로 고려 | `## Mandated` |
| 에셋 사용 전 카탈로그 등록 확인, AI 생성 에셋 자동 승인 금지 | `## Mandated`, `## Asset Management Rules` |

discovered-rules.md에는 project.md에 없는 세 가지만 새로 올렸다(Q19). 운영 비용 월 3만 원 상한(DL-12, DL-30), 공개 저장소에 비밀값 커밋 금지(D-012, C-45), 서비스 권한 키와 서버 비밀값을 브라우저 코드에 노출 금지(`docs/ARCHITECTURE.md` 보안 원칙)다.

## 4. 인터뷰 결정

정한 방식: "직접"은 두 사람이 선택지를 직접 고른 것이다. "맡김"은 두 사람이 "이번 단계도 제안한 걸로 모두 반영해 줘"라고 해서 제안안(A)으로 정한 것이다. 질문 원문은 `practices-discovery-questions.md`에 있다.

| 질문 | 답 | 정한 방식 | 반영한 곳 |
|---|---|---|---|
| Q1 브랜치 | A. `main` 하나 + 짧은 브랜치 + PR squash 병합 | 직접 | Way of Working, `Integration branch: main` |
| Q2 PR 확인·병합 | A. 공유 폴더·공유 접점·공통 설정 PR은 다른 사람이 확인, 자기 Unit 폴더 PR은 검사 통과 후 스스로 병합 | 직접 | Way of Working |
| Q3 GitHub 보호 설정 | C. 켜지 않음. `main` 보호, 비밀값 검사, 푸시 차단 모두 끔 | 직접 | Way of Working, Deployment(비밀값은 각자 확인) |
| Q4 폴더·공유 접점 | A. Unit마다 폴더와 담당자 한 명, 접점을 거쳐서만 사용, 접점 변경은 두 사람 합의 | 직접 | Way of Working, Walking Skeleton, Code Style |
| Q5 첫 조각 | A. 링크 → 정원 입장 → 두 사람이 서로 움직이는 모습까지 함께 만듦. 실기기 점검표 통과 후 두 사람이 승인. AI-DLC 공식 확인 멈춤은 켜지 않음 | 맡김 | Walking Skeleton |
| Q6 실기기 확인 | A. 미리보기 주소를 iPhone(Safari, 카카오톡)과 Android(Chrome, 카카오톡)로 열어 서로 움직임이 보이면 통과 | 맡김 | Walking Skeleton, Testing Posture |
| Q7 테스트 시점 | A. 섞어 씀(`custom`): 수용 기준·공유 접점 테스트는 구현 전, Unit 안쪽은 층마다 구현 후 | 맡김 | Testing Posture (Methodology, Ordering) |
| Q8 커버리지 하한 | A. 숫자 하한 없음. 공유 접점과 도메인 로직은 반드시 테스트, 기존 테스트는 늘 통과 | 맡김 | Testing Posture |
| Q9 부하 테스트 | A. v1에서 뺌. 재연결은 기능 실패 상황으로 테스트. `tests/README.md`는 나중에 맞춤 | 맡김 | Testing Posture |
| Q10 자동·수동 구분 | A. 자동: 공유 접점, 도메인 로직 단위, 실시간 두 클라이언트, 접근 권한. 수동: 공개 전 Q6 기기 점검 | 맡김 | Testing Posture |
| Q11 배포 환경 | A. 미리보기(스테이징)와 운영 두 개. `main` 병합 시 미리보기 자동 배포 | 맡김 | Deployment |
| Q12 운영 배포 승인 | A. 정기 공개(R1~R4)는 두 사람이 함께, 급한 수정은 한 사람이 배포 후 바로 알림 | 맡김 | Deployment |
| Q13 배포 멈춤 기간 | A. 2027-01-01~01-10, 2027-02-20~02-27에는 꼭 필요한 수정과 Festival 끄기·켜기만 | 맡김 | Deployment |
| Q14 `127.0.0.1` 범위 | A. 각자 컴퓨터의 개발·실행 서버에 적용. 휴대폰은 미리보기 주소로 확인. 운영 호스팅이 외부 수신을 요구하면 인프라 설계에서 두 사람이 따로 승인 | 맡김 | Deployment |
| Q15 되돌리기·배포 후 확인 | A. 직전 운영 버전 재배포 가능, 데이터 구조는 더하는 방향으로만, Festival은 설정으로 끄고 켬, 배포 뒤 휴대폰 두 대로 확인 | 맡김 | Deployment |
| Q16 코드 검사 | A. 포맷터·린터·타입 검사·테스트를 PR마다 돌리고 실패하면 병합하지 않음. TypeScript면 엄격 모드, `any`는 이유 주석과 함께만 | 맡김 | Code Style, Testing Posture |
| Q17 커밋 메시지 | A. `feat:`/`fix:`/`docs:`/`chore:` 접두어, 내용은 영어. 코드 이름은 영어, 문서는 한국어 가능 | 맡김 | Code Style |
| Q18 에셋 자동 검사 | A. 코드가 가리키는 에셋이 카탈로그에 `status: approved`로 있는지 PR마다 검사. CI 파이프라인 단계에서 만듦 | 맡김 | Code Style |
| Q19 반드시 지킬 규칙 | A. 세 규칙 모두 올림(비밀값 커밋 금지, 월 3만 원 이하, 서비스 권한 키 브라우저 노출 금지) | 맡김 | discovered-rules.md |
| Q20 Q3과 Q16 맞추기 | A. 보호 설정은 끄고 검사는 PR마다 돌림. 검사 실패 PR을 병합하지 않는 것은 두 사람의 약속으로 지킴 | 직접 | Way of Working, Testing Posture, Code Style |

## 5. Q3과 Q16이 부딪힌 곳과 해결

- **무엇이 부딪혔나**: Q3에서 두 사람은 초안 제안(보호 설정 켬)과 달리 GitHub 보호 설정을 모두 끄기로 했다. 그런데 Q16 제안은 "검사가 실패하면 병합을 막는다"였고 Q2의 "자동 검사를 통과하면 스스로 병합"도 검사 통과를 병합 조건으로 삼는다. GitHub이 병합을 실제로 막으려면 `main` 보호 규칙이 켜져 있어야 하므로, 이대로는 두 답이 함께 성립하지 않았다.
- **어떻게 풀었나**: 후속 질문 Q20을 따로 물었고 두 사람이 직접 A를 골랐다. 보호 설정은 끈 채로 두고 검사는 PR마다 돌린다. 검사가 실패한 PR을 병합하지 않는 것은 GitHub 설정이 아니라 두 사람의 약속으로 지킨다.
- **산출물에 반영한 방식**: `team-practices.md`의 Way of Working, Testing Posture, Code Style에 "검사 실패 PR은 병합하지 않는다, 두 사람의 약속"으로 적었다. GitHub이 병합을 막는다거나 비밀값 검사·푸시 차단이 켜져 있다는 문장은 모두 지웠다.
- **남는 위험**: GitHub이 막지 않으므로 실수로 검사 실패 PR이 병합되거나 비밀값이 커밋돼도 도구가 잡지 못한다. 비밀값은 `.gitignore`와 커밋 전 각자 확인에 기댄다. 두 사람이 고른 결정이므로 여기서 다시 바꾸지 않고 기록만 남긴다.

## 6. 자료끼리 부딪힌 곳과 결과

- **부하 테스트**: `tests/README.md`와 `docs/DEVELOPMENT_ROADMAP.md` M3는 결혼식 전 부하 테스트를 계획했고 이번 작업 요청은 성능·부하 검증을 범위 밖으로 뺐다(constraint-register C-13). Q9에서 작업 요청대로 v1에서 부하 테스트를 빼고 재연결만 기능 테스트로 남겼다. 두 문서의 문구는 아직 바뀌지 않았다.
- **127.0.0.1 규칙의 범위**: project.md는 "개발 및 실행 서버"라고만 썼다. Q14에서 각자 컴퓨터의 서버에 적용하고 운영 호스팅의 외부 수신은 인프라 설계에서 두 사람이 따로 승인하기로 정했다. 이 범위 설명은 `team-practices.md` Deployment에 들어가고 project.md의 문구 자체는 이번 승격으로 바뀌지 않는다.
- **첫 조각의 폭**: project.md의 초기 검토 흐름(아바타·닉네임, 저장, Festival 연결까지)보다 Ideation의 첫 조각(IB-00)이 좁았다. Q5에서 좁은 폭(링크 → 입장 → 서로 움직임 보기)으로 정했다.
- **첫 조각 확인 절차**: 작업 설정 classic은 AI-DLC의 첫 조각 공식 확인 멈춤을 꺼 두었다(`skeleton: off`). Q5에서 이를 켜지 않고 실기기 점검표 통과 뒤 두 사람이 승인하는 방식으로 정했다.

## 7. 남은 것

- 테스트·린트·포맷·배포 도구 이름은 기술 스택과 호스팅을 정한 뒤 고른다. (Unresolved)
- 호스팅 플랫폼(Vercel, AWS, Supabase 후보)은 설계 단계에서 정한다. 운영 호스팅이 외부 수신을 요구하면 그때 두 사람이 따로 승인한다(Q14). (Unresolved)
- `tests/README.md`와 `docs/DEVELOPMENT_ROADMAP.md` M3의 부하 테스트 문구를 Q9 결정에 맞춰 고치는 일이 남았다. 이 단계에서는 문서를 고치지 않았다. (후속 작업)
- project.md `## Walking Skeleton`은 아직 "Proposed" 상태의 넓은 흐름을 적고 있고 `## Deployment`의 127.0.0.1 문구도 그대로다. 승격 도구는 team.md의 다섯 절만 바꾸고 project.md에는 규칙만 덧붙이므로, project.md 문구를 Q5·Q14 결정에 맞출지는 두 사람이 따로 정한다. (Unresolved)
- 두 사람이 동시에 만드는 Unit을 AI-DLC 구현 단계에서 어떻게 돌릴지(지금 설정은 Unit 단위 순차 실행)는 계획 단계(delivery-planning)에서 정한다. (Unresolved)
- "월 3만 원"에 도메인 같은 일회성 비용이 들어가는지는 요구사항 단계에서 정한다. (Unresolved)
- 청첩장을 어떤 메신저로 보낼지는 기록에 없다. Q6 기기 목록은 카카오톡 앱 안 브라우저를 기준으로 정했다. (Unresolved)

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/inception/practices-discovery/practices-discovery-questions.md`
- `aidlc/spaces/default/memory/org.md`
- `aidlc/spaces/default/memory/project.md`
- `aidlc/spaces/default/memory/team.md`
- `aidlc/spaces/default/memory/phases/inception.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/aidlc-state.md`
- `.claude/scopes/aidlc-classic.md`
- `.claude/aidlc-common/stages/inception/practices-discovery.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/approval-handoff/decision-log.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/approval-handoff/initiative-brief.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/feasibility/constraint-register.md`
- `aidlc/spaces/default/intents/261208-ourday-v1/ideation/scope-definition/intent-backlog.md`
- `docs/DECISIONS.md`, `docs/ARCHITECTURE.md`, `docs/DEVELOPMENT_ROADMAP.md`
- `tests/README.md`, `apps/web/README.md`, `packages/game/README.md`, `README.md`
- `.gitignore`
- git 기록: `git log`, `git branch -a`, `git ls-files` (기준 커밋 `f21ded0`)

## Assumptions & Open Questions

- [assumption] 이번 단계는 보조 검토 없이 리드 혼자 썼다. 품질·개발·보안 관점의 독립 검토가 없었으므로, 테스트(Q7~Q10), 코드 검사(Q16), 보안(Q3, Q19) 결정은 승인 게이트에서 두 사람이 한 번 더 본다.
- 남은 미결 사항은 7절에 모았다.

<!-- HUMANIZE-SUMMARY
run_id: 2026-12-09-009-88f0
metrics:
  char_in: 9434
  char_out: 9421
  change_rate: 0.1%
  self_check: 6/6
  grade: B
categories:  # before → after
  C-11 연결어미 뒤 쉼표: 13 → 0
  J-2 따옴표 강조: 0 → 0 (따옴표는 모두 문서 문구·라벨 인용이라 유지)
  J-1 볼드: 0 → 0 (5·6절 불릿 머리 라벨은 구조 요소라 유지)
  A·D·G·H·I 계열: 0 → 0
self_check:
  - 고유명사·수치·인용·내용 앵커 100% 보존: ✅
  - 변경률 30% 이하: ✅
  - 장르 이탈 없음: ✅
  - register 보존: ✅
  - S1 잔존 0건: ✅
  - 인공 표현 추가 없음: ✅
highlights:
  - id: C-11
    before: "이번 단계는 보조 검토 없이 리드 혼자 초안을 썼고, 두 사람(신부, 진용)이 Q1~Q20에 답했다."
    after: "이번 단계는 보조 검토 없이 리드 혼자 초안을 썼고 두 사람(신부, 진용)이 Q1~Q20에 답했다."
  - id: C-11
    before: "그래서 짧은 브랜치와 PR을 제안했고, Q1에서 채택됐다."
    after: "그래서 짧은 브랜치와 PR을 제안했고 Q1에서 채택됐다."
  - id: C-11
    before: "후속 질문 Q20을 따로 물었고, 두 사람이 직접 A를 골랐다. 보호 설정은 끈 채로 두고, 검사는 PR마다 돌린다."
    after: "후속 질문 Q20을 따로 물었고 두 사람이 직접 A를 골랐다. 보호 설정은 끈 채로 두고 검사는 PR마다 돌린다."
  - id: C-11
    before: "이 범위 설명은 `team-practices.md` Deployment에 들어가고, project.md의 문구 자체는"
    after: "이 범위 설명은 `team-practices.md` Deployment에 들어가고 project.md의 문구 자체는"
residual_findings:
  - lexical_diversity z=-2.65(S1 트리거): 표 위주 근거 기록이라 Q·DL ID, 파일 경로, 섹션명(Way of Working 등) 반복이 원인. quick-rules 매핑 패턴이 없고 보존 지시 대상이라 손대지 않음.
  - '-므로,' 뒤 쉼표 3건(5절·7절·Assumptions)은 C-11 연결어미 목록 밖이라 유지.
grade_reason: "B — S1 0건, 자체검증 6항 통과. 원문이 이미 담백한 평서체라 보수 강도에서 C-11 쉼표 13건만 걷어 변경률 0.1%로 A 구간(10~25%) 아래. '-다' register·표·ID·경로 그대로."
-->
