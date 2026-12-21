# U7 Memory Garden 배포 흐름

U7은 U1이 정한 배포 흐름(PR 검사 → `main` 병합 → 미리보기 자동 배포 → 운영 손 배포)을 그대로 쓴다. 이 문서는 U7이 더하는 것만 적는다. 병합 순서, Memory Garden 그림 승인, 검사와 테스트, Memory Garden 뒤 운영 설정 바꾸기, 모두 지우기 날의 절차, 되돌리기다. 도구는 U1과 같이 GitHub Actions와 Fly 명령줄 도구다.

- 기능 설계: `aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/functional-spec.md`("자동 테스트로 확인할 것", "그림", "공유 계약과 다른 폴더에 필요한 변경")
- 컴포넌트: `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`
- 계약: `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`(C4, C5, C7)
- 인프라: `infrastructure-specification.md`(이 Unit)

## 나눠 들어간다

| 차례 | 무엇 | 병합 방식 | 누가 확인 |
|---|---|---|---|
| 1. 계약·U1 PR | GardenLayerHost에 `showWholeGarden(on)` 선택 메서드 더하기, U1 하객 정원 화면 구현, contract-summary C4·C5 users와 C7 열린 질문 닫기 | Unit 작업이 아닌 작은 브랜치라 squash 병합 | PR을 쓰지 않은 다른 한 사람. 공유 폴더와 U1 폴더를 바꾼다 |
| 2. U4·U5 PR | U4 꽃 버튼 memory에서 "내 꽃 보기", 꽃 카드 고치기 숨김. U5 사진 버튼 memory에서 "사진 보기", 시트 올리기 부분 숨김. 두 Unit의 기존 테스트를 같은 PR에서 고친다 | squash 병합 | 다른 한 사람. 다른 Unit 폴더를 고친다 |
| 3. U3 상태 읽기 PR | U3이 DeletionRecord(scope all)의 상태(stepsDone, stepsSkipped, failedStep, completedAt)를 내주는 읽기를 공유 계약 C7에 더한다(필드 추가) | squash 병합 | 다른 한 사람. 기능 설계 검토 R-02를 닫는다. 방식은 코드 생성 계획에서 정한다 |
| 4. 카탈로그 usage PR | Memory Garden이 다시 쓰는 승인 그림(GAR-001~010, CHR-001~007, INT-001·002, UI-001)의 usage에 memory를 더한다 | squash 병합(카탈로그는 공통 설정) | 두 사람 모두. R4 공개 전에 끝낸다(기능 설계 검토 R-06) |
| 5. MEM 그림 PR | /impeccable로 MEM-001 안내 띠 장식, MEM-002 작별 그림 초안을 만들고 `assets/`와 검수 페이지에 둔다. 카탈로그에는 status draft로 올린다 | squash 병합 | 다른 한 사람 |
| 5a. MEM 그림 승인 | 두 사람이 검수 페이지로 보고 승인한 것만 approved로 바꾼다. 같은 PR에서 U7 그림 자리표에 ID를 채운다 | squash 병합 | 두 사람 모두. AI가 만든 그림도 자동 승인하지 않는다 |
| 6. U7 Unit 작업 | `units/u7-memory-garden/`, `apps/web` 조립(정원 층, 버튼, 관리 탭, 하객 경로 앞 거르기), `accessibility-checklist.md` Memory 항목 | `aidlc unit publish` → 리드가 `main` 작업 폴더에서 `aidlc unit pin` → `aidlc unit land`로 일반 병합 | `apps/web`과 점검표는 공통 파일이라 다른 한 사람이 확인한 뒤 land한다(team.md Way of Working) |
| 7. Memory 뒤 운영 설정 PR | `fly.toml`의 `auto_stop_machines = "stop"`, `min_machines_running = 0`. Memory Garden으로 바꾼 뒤, 결혼식 주간 배포 멈춤(2027-02-20~02-27)이 끝난 뒤 | squash 병합 후 운영 손 배포 | 다른 한 사람 |

- 1~3이 `main`에 들어간 뒤 U7 코드를 시작한다. 각 PR만 미리보기에 올라가도 평소 정원이 그대로여야 한다(새 메서드와 memory 분기는 memory가 아니면 쓰이지 않는다).
- U7 Unit 작업(6)은 MEM 그림 승인(5a)을 기다리지 않는다. 자리표가 비어 있으면 글자로만 그린다(기능 설계 BR3.2).

## 단계와 막는 조건

| 단계 | U1~U6에서 하던 일 | U7이 더하는 일 | 실패하면 |
|---|---|---|---|
| 1. 검사 | 포맷, 린트, 타입 검사 | U7 폴더와 바뀐 계약 파일도 같은 검사를 받는다 | 병합하지 않는다 |
| 2. 테스트 | 네 가지 자동 테스트 | U7 몫(아래 "테스트") | 병합하지 않는다 |
| 3. 지킴 검사 | 에셋, 비밀값 패턴, 브라우저 번들, 지우는 데이터 구조 변경 | U7 코드와 그림 자리표의 에셋 ID가 카탈로그에 approved로 있을 때만 통과한다(빈 자리는 통과). 관리 탭 코드가 하객 번들에 없는지 본다 | 병합하지 않는다 |
| 4. 이미지 만들기 | 커밋 해시로 이미지 | 바뀌지 않는다 | 미리보기에 올리지 않는다 |
| 5. 미리보기 배포 | 출시 전 명령 뒤 배포 | 데이터 구조 변경 없음 | 직전 미리보기가 그대로 돈다 |
| 6. 미리보기 확인 | `/healthz`, `/garden`, 실시간 연결, `/admin` | 미리보기에서 Festival을 끝낸 뒤 Memory로 바꾸고 휴대폰 두 대가 10초 안에 안내 띠를 본다. 전체 보기, 사진 보기, 내 꽃 보기가 열린다. 기록 보관 탭이 "2028-02-28부터 지울 수 있어요"를 보이고 버튼이 막혀 있다. 미리보기는 Memory에서 되돌릴 수 없으므로 확인 뒤 미리보기 데이터베이스 정원 설정을 다시 평소로 돌리는 절차를 `docs/setup/`에 적는다 | 두 사람에게 알리고 운영 배포를 하지 않는다 |
| 7. 실기기 점검 | 공개 전마다 실기기 4종 | `accessibility-checklist.md`의 Memory 항목(기능 설계 BR5.3). 캘린더 두 날짜 등록 확인 | 공개하지 않는다 |
| 8. 운영 배포 | 같은 이미지를 손으로 | 바뀌지 않는다. U7은 R4 공개 전, 결혼식 주간 배포 멈춤 전에 운영에 들어간다 | 아래 되돌리기 |
| 9. 운영 확인 | 휴대폰 두 대로 정원, `/admin` 로그인 | 평소 정원이 그대로이고 안내 띠가 없다. 기록 보관 탭이 열리고 버튼이 막혀 있다. 운영에서는 Memory로 바꾸지 않는다(결혼식 뒤에만) | 직전 버전으로 되돌린다 |

GitHub 보호 설정이 꺼져 있으므로(team.md Way of Working) 실패한 PR을 병합하지 않는 것은 두 사람의 약속이다.

## 테스트

기능 설계의 "자동 테스트로 확인할 것"을 그대로 돌린다. 공유 접점 테스트와 스토리 수용 기준 테스트는 U7 코드보다 먼저 쓴다(team.md Testing Posture). 시계는 고정한다. 보관 기한 경계는 테스트 시계로만 넘긴다.

| 종류 | U7 몫 | 실행 환경 |
|---|---|---|
| 공유 접점 | C7 scope all을 관리자 ID로 부르고 상태 읽기가 stepsSkipped를 준다. 기한 뒤 410 응답 모양. 바뀐 C4 메서드가 없으면 전체 보기 버튼이 보이지 않는다 | 작업 안에 띄운 Postgres와 U1·U3·U4·U5 실제 단계, U5 가짜 저장소 |
| 도메인 로직 | RetentionWindow 경계(1ms 전, 같은 시각, 뒤), dueOn, phase 계산(before, open, running, failed, done, overdue), 거르기 경로 표(`/assets/*`, `/admin/*`, `/healthz` 통과) | 단위 테스트 |
| 실시간 | memory로 바꾸면 하객 연결 둘이 10초 안에 안내 띠를 그린다. 모두 지우기 첫 단계가 하객 연결을 닫는다. 기한 뒤 `/ws/garden` 새 연결은 410 | 작업 안에서 `127.0.0.1`에 띄운 서버(NFR6) |
| 접근 권한 | 하객·로그인 없음·끝난 세션으로 U7 관리 API 거절. 하객 접근 정보로 모드 바꾸기 거절. 관리자 확인 전에는 C7을 부르지 않는다. 숨긴 메시지 본문과 승인 전 사진이 memory 응답에 없다 | 같은 서버 |
| 실패 상황 | 사진 단계 실패 뒤 다시 실행, 서버를 내렸다 올린 뒤 "멈춤"과 이어 하기, 두 요청 동시 실행, 사진 저장소 꺼짐(stepsSkipped) | 같은 서버, 가짜 저장소에 실패 넣기 |
| 화면 | 안내 띠, 전체 보기 켜고 끄기, 내 꽃 없으면 내 꽃 보기 없음, 기록 보관 탭 phase별 화면, 2초 누르기와 손 떼면 취소, 승인 안 된 그림은 그리지 않음 | 화면 조각 테스트 |

## 배포 방식

- U1과 같이 머신 한 대를 바로 바꾼다. 배포하는 몇 초 동안 하객 화면 연결이 끊기고, 다시 붙으면 정원 상태를 다시 읽는다.
- Memory 전환과 모두 지우기는 배포가 아니다. 관리 화면에서 한다.
- Memory 뒤 운영 설정(7)은 배포다. 결혼식 주간 배포 멈춤이 끝난 뒤에만 한다.

## 모두 지우기 날 절차 (2028-02-28~03-06)

1. 관리자가 운영 `/admin`에 로그인한다. 머신이 멈춰 있었으면 몇 초 뒤 열린다.
2. "기록 보관" 탭이 수(하객, 꽃, 사진)와 "2028-03-06까지 지워야 해요"를 보인다.
3. 모두 지우기를 2초 눌러 실행한다. 탭을 닫지 않고 "모두 지웠어요"가 나올 때까지 둔다.
4. "멈췄어요"가 나오면 다시 실행을 누른다. 두 번 해도 같은 단계에서 멈추면 서버 기록 `retention.delete_all.failed`의 code를 보고, 사진 저장소나 Neon 상태를 고친 뒤 다시 실행한다.
5. 끝나면 Neon에서 하객·꽃·메시지·사진 표가 비었는지, Tigris `photos/` 목록이 비었는지 본다. 점검표에 날짜와 확인한 사람을 적는다.
6. 휴대폰으로 `/garden`을 열어 작별 화면이 나오는지 본다.

## 되돌리기

| 상황 | 방법 | 데이터 |
|---|---|---|
| 운영 확인(9) 실패 | Fly에서 직전 운영 이미지로 다시 배포한다 | U7은 데이터가 없어 바뀌는 것이 없다 |
| Memory 화면에 문제 | 직전 이미지로 되돌린다. U7 이전 버전에서는 memory에서 버튼이 모두 숨고 안내 띠가 없는 정원이 보인다. 쓰기는 U4·U5가 계속 거절한다 | 바뀌지 않는다. memory 모드는 U3 설정이라 그대로다 |
| 운영 설정(7) 뒤 깨어나기가 늦거나 실패 | 그 PR을 되돌리는 PR을 squash 병합하고 배포해 늘 켜 두기로 돌아간다 | 바뀌지 않는다 |
| 승인한 그림이 잘못됨 | 카탈로그에서 그 그림의 status를 approved가 아닌 값으로 바꾸는 PR을 squash 병합하고 배포한다. 화면은 그 그림 없이 돈다 | 바뀌지 않는다 |
| 계약·U1·U4·U5 PR 뒤 정원이 이상함 | 그 PR을 되돌리는 PR을 squash 병합한다. 이때 U7 Unit 작업이 아직 들어가지 않았어야 한다 | 데이터 변경이 없다 |
| U7 병합 뒤 코드를 빼야 함 | 먼저 직전 운영 이미지를 다시 배포한다. 그다음 U7 병합 커밋을 되돌리는 커밋(`git revert -m 1`)을 작은 브랜치로 만들어 다른 한 사람이 확인한 뒤 squash 병합한다 | 데이터 변경이 없다 |
| 모두 지우기 | 되돌릴 수 없다. 그래서 수를 보이고 2초 눌러 확인한다(기능 설계 BR4.3) | 지운 데이터는 복원 이력 기간이 지나면 어디에도 없다 |

## 비밀값

| 비밀값 | 어디에 | 누가 넣나 | 비고 |
|---|---|---|---|
| 더하는 것 없음 | — | — | U7은 새 비밀값을 쓰지 않는다 |
| U1·U5의 비밀값 | 바뀌지 않는다 | — | U7 서버는 Tigris 접속값을 쓰지 않는다. 사진 지우기는 U5 단계가 한다 |

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/functional-spec.md`: 자동 테스트, 그림, 공유 계약 변경, W1~W5
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/rules.md`: BR3.2, BR3.3, BR4.1~BR4.8, BR5.3
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u7-memory-garden/functional-design/reviews/review-01.md`: R-02, R-04, R-06
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: DataRetention, AdminConsole
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C4, C5, C7
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/infrastructure-design/cicd-pipeline.md`: 단계표, 나눠 들어가기, 되돌리기 형식
- `aidlc/spaces/default/memory/team.md`: Way of Working(Unit 병합 절차, squash 병합, 에셋 검수), Testing Posture, Deployment(배포 멈춤 기간)
- `aidlc/spaces/default/memory/project.md`: Asset Management Rules, Forbidden
- `infrastructure-specification.md`, `monitoring-design.md`(이 Unit), `infrastructure-design-questions.md` [Q1], [Q2]

## Assumptions & Open Questions

- [assumption] 저장소에 `.github/workflows/`가 아직 없으면 U7 PR마다 같은 검사와 테스트를 각자 컴퓨터에서 돌리고 결과를 PR에 적는다(U6과 같다).
- [assumption] 미리보기에서 Memory로 바꾼 뒤 평소로 돌리는 것은 미리보기 데이터베이스만 손으로 고치는 시험 절차다. 운영에서는 하지 않는다.
- Unresolved: 계약·U1 PR(1)과 U4·U5 PR(2), U3 상태 읽기 PR(3)의 순서와 확인자는 코드 생성 계획에서 두 사람이 정한다(기능 설계 검토 R-04).
