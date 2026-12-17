# U6 Festival 배포 흐름

U6은 U1이 정한 배포 흐름(PR 검사 → `main` 병합 → 미리보기 자동 배포 → 운영 손 배포)을 그대로 쓴다. 이 문서는 U6이 더하는 것만 적는다. 병합 순서, Batch 04 에셋 승인, 검사와 테스트, 운영 작업, 되돌리기다. 도구는 U1과 같이 GitHub Actions와 Fly 명령줄 도구다.

- 기능 설계: `aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/functional-spec.md`("자동 테스트로 확인할 것", "Batch 04 에셋", "공유 계약과 다른 폴더에 필요한 변경")
- 컴포넌트: `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`
- 계약: `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`(C3, C4)

## 세 번에 나눠 들어간다

| 차례 | 무엇 | 병합 방식 | 누가 확인 |
|---|---|---|---|
| 1. 계약·U1 PR | C4 overlay에 정원 상태 넘기기, C3 따라잡기 문구(큰 화면 예외), U1 정원 화면 큰 화면 방식과 실시간 구독 자리, U1 `/admin/ws/garden` 경로와 경로별 역할, U5 rules.md 한 줄(기능 설계 변경 1~5) | Unit 작업이 아닌 작은 브랜치라 squash 병합 | PR을 쓰지 않은 다른 한 사람. 공유 폴더와 U1 폴더를 바꾸기 때문이다 |
| 2. Batch 04 에셋 PR | `scripts/assets/lib/avatar-kit.mjs`로 그리기 코드 옮기기, Batch 04 생성 스크립트, 결과 그림, `docs/asset-review/batch-04/`(README.md, index.html) | squash 병합. 카탈로그에는 아직 올리지 않거나 승인 전 상태로만 둔다 | PR을 쓰지 않은 다른 한 사람. Unit 폴더 밖(`scripts/assets/`)이다. 옮긴 뒤 승인된 CHR 파일이 한 바이트도 바뀌지 않았다는 확인을 PR에 적는다 |
| 2a. 화풍 고르기 | FES-002 시안 세 장(선화 매화 가지, 종이 오려 붙이기, 물자국 매화 테두리)을 먼저 올리고 두 사람이 하나를 고른 뒤 FES-001·003을 같은 화풍으로 만든다 | 2와 같은 PR이거나 그 뒤 PR | 두 사람 |
| 2b. 에셋 승인 | 두 사람이 검수 페이지로 확인하고 승인한 에셋만 카탈로그에 `status: approved`로 올린다. 같은 PR에서 U6의 Festival 그림 자리표(그림 역할 → 에셋 ID)에 승인된 ID를 채운다 | squash 병합(카탈로그는 공통 설정) | 두 사람 모두. AI가 만든 에셋도 자동으로 승인되지 않는다 |
| 3. U6 Unit 작업 | `units/u6-festival/`, `apps/web` 조립 몇 줄(큰 화면 페이지 입구 포함), `accessibility-checklist.md` Festival 항목 | `aidlc unit publish` → 리드가 `main` 작업 폴더에서 `aidlc unit pin` → `aidlc unit land`로 일반 병합 | `apps/web`과 점검표는 공통 파일이므로 다른 한 사람이 확인한 뒤 land한다(team.md Way of Working). 확인한 사람과 시각을 PR에 적는다 |

- 1이 `main`에 들어간 뒤 U6 코드를 시작한다. 1만 미리보기에 올라가도 지금 화면이 그대로여야 한다(값을 쓰지 않는 기존 overlay는 그대로 그린다).
- U6 Unit 작업(3)은 에셋 승인(2b)을 기다리지 않는다. U6 코드는 Batch 04 에셋 ID를 직접 쓰지 않고 그림 역할(매화 봉오리·반개·만개, 꽃잎, 신랑, 신부, FES-001~003)마다 빈 자리표를 둔다. 자리가 비어 있으면 Paper 판과 글자로 그린다(기능 설계 BR2.5). 승인된 ID는 2b PR에서 자리표에 채우므로, 3단계 지킴 검사(승인된 ID만 통과)와 부딪히지 않는다. FES-001~003은 이미 정해진 ID지만 승인 전에는 같은 방식으로 자리표에 넣지 않는다.

## 단계와 막는 조건

| 단계 | U1~U5에서 하던 일 | U6이 더하는 일 | 실패하면 |
|---|---|---|---|
| 1. 검사 | 포맷, 린트, 타입 검사 | U6 폴더와 바뀐 계약 파일도 같은 검사를 받는다 | 병합하지 않는다 |
| 2. 테스트 | 네 가지 자동 테스트 | U6 몫(아래 "테스트") | 병합하지 않는다 |
| 3. 지킴 검사 | 에셋, 비밀값 패턴, 브라우저 번들, 지우는 데이터 구조 변경 | U6 코드와 Festival 그림 자리표에 있는 에셋 ID가 모두 카탈로그에 approved로 있을 때만 통과한다(빈 자리는 통과). 모드 탭·큰 화면 코드가 하객 번들에 없는지 본다 | 병합하지 않는다 |
| 4. 이미지 만들기 | 커밋 해시로 이미지 | 바뀌지 않는다. 승인된 Batch 04 에셋만 실린다 | 미리보기에 올리지 않는다 |
| 5. 미리보기 배포 | 출시 전 명령 뒤 배포 | 데이터 구조 변경 없음 | 직전 미리보기가 그대로 돈다 |
| 6. 미리보기 확인 | `/healthz`, `/garden`, 실시간 연결, `/admin` | 서버 시작 기록 `festival.readiness`의 environment가 preview다. 로그인 없이 `/admin/venue`를 열면 로그인 화면으로 간다. 관리자로 큰 화면을 열고 모드 탭에 "큰 화면 연결됨"이 보인다. 휴대폰 두 대와 큰 화면을 붙인 채 Festival을 켜고 끄고 다시 켜서 10초 안에 바뀐다 | 두 사람에게 알리고 운영 배포를 하지 않는다 |
| 7. 실기기 점검 | 공개 전마다 실기기 4종 | `accessibility-checklist.md`의 Festival 항목(기능 설계 BR6.1~BR6.3). 2027-02-15까지 기록. 리허설 전후로 Fly 대시보드의 Tigris 읽기 횟수를 적어 비용 가정을 확인한다 | 공개하지 않는다 |
| 8. 운영 배포 | 같은 이미지를 손으로 | 바뀌지 않는다 | 아래 되돌리기 |
| 9. 운영 확인 | 휴대폰 두 대로 정원, `/admin` 로그인 | `festival.readiness`의 environment가 production이다. FES-001~003이 승인돼 있으면 missingAssets가 비어 있고 모드 탭 시작 버튼이 열린다. 승인 전이면 시작 버튼이 막혀 있다. 운영에서 실제로 켜고 끄는 시험은 하객이 들어오기 전인 2026-12-31 이전에 한 번만 한다(W6). 청첩장 발송 뒤 운영 배포에서는 기록과 시작 버튼 상태만 보고 Festival은 켜지 않는다. 켜기·끄기 확인은 미리보기에서 한다 | 직전 버전으로 되돌린다 |

GitHub 보호 설정이 꺼져 있으므로(team.md Way of Working) 실패한 PR을 병합하지 않는 것은 두 사람의 약속이다.

## 테스트

기능 설계의 "자동 테스트로 확인할 것"을 그대로 돌린다. 공유 접점 테스트와 스토리 수용 기준 테스트는 U6 코드보다 먼저 쓴다(team.md Testing Posture). 시계는 고정하고, 환경은 테스트에서 `FLY_APP_NAME`과 `NODE_ENV`를 넣어 바꾼다.

| 종류 | U6 몫 | 실행 환경 |
|---|---|---|
| 공유 접점 | 액자 답에 숨긴 메시지·승인 전 사진·guestId 없음, Festival이 아니면 빈 목록, C9 실패면 사진 없이 답함 | 작업 안에 띄운 Postgres와 U4·U5 실제 읽기 함수, U5 가짜 저장소 |
| 도메인 로직 | 바퀴 만들기(36개, 번갈아, 사진 반복, 같은 사진 연달아 없음, 순환), 30초 하한과 지난 목록 재사용, 만료 임박 사진 건너뛰기, 환경 판단 표(preview, 다른 앱 이름, 없음+NODE_ENV), 준비 상태, 모드 탭 단계 | 단위 테스트 |
| 실시간 | 하객 연결 둘과 큰 화면 연결이 켜기·끄기를 받음, 큰 화면은 정원 인원에 안 셈, messageHidden으로 액자에서 빠짐, 큰 화면이 알림을 놓쳐도 바퀴 끝 읽기로 맞춤 | 작업 안에서 `127.0.0.1`에 띄운 서버(NFR6) |
| 접근 권한 | 하객·로그인 없음·끝난 세션으로 시작 API, 큰 화면 API, `/admin/venue`, `/admin/ws/garden` 거절, 하객 쿠키로 venue가 안 됨, 관리자 쿠키만으로 `/ws/garden`에서 guest가 안 됨, 하객 접근 정보 없이 하객 액자 거절, 운영에서 FES 미승인이면 FESTIVAL_NOT_READY | 같은 서버 |
| 화면 | 2초 누르기·5초 취소·화면 떠남 취소, 되돌리기 남은 시간, Memory 버튼 조건, 빈 액자 없음, 동작 줄이기, 승인 안 된 그림은 그리지 않음 | 화면 조각 테스트 |
| 에셋 스크립트 | avatar-kit로 옮긴 뒤 승인된 CHR-001~007 파일의 해시가 그대로다 | 에셋 PR(2)에서 각자 컴퓨터로 한 번 돌리고 결과를 PR에 적는다 |

## 배포 방식

- U1과 같이 머신 한 대를 바로 바꾼다. 배포하는 몇 초 동안 하객 화면과 큰 화면의 연결이 끊기고, 다시 붙으면 정원 상태와 액자를 다시 읽는다(BR3.5, BR3.6).
- Festival 켜기·끄기, 되돌리기, Memory 전환은 배포가 아니다. 배포 멈춤 기간(2027-01-01~01-10, 2027-02-20~02-27)에도 관리 화면에서 한다.
- 에셋 승인은 카탈로그 PR과 배포가 필요하다. Festival 그림은 결혼식 주간 전에 승인과 운영 배포를 끝낸다(배포 멈춤 기간에는 꼭 필요한 수정만 한다).

## 되돌리기

| 상황 | 방법 | 데이터 |
|---|---|---|
| 운영 확인(9) 실패 | Fly에서 직전 운영 이미지로 다시 배포한다 | U6은 데이터가 없어 바뀌는 것이 없다 |
| 결혼식 당일 Festival 화면에 문제 | 배포하지 않고 모드 탭에서 Festival을 끈다(BR6.3, BR4.8). 하객은 평소 정원으로 돌아가고 큰 화면은 "와 주셔서 고맙습니다"를 보인다 | 꽃·메시지·사진은 그대로다 |
| 큰 화면만 이상 | 예식장 담당자가 큰 화면 창을 새로 고친다. 로그인이 풀렸으면 관리자 계정으로 다시 로그인한다 | 바뀌지 않는다 |
| 승인한 에셋이 잘못됨 | 카탈로그에서 그 에셋의 status를 approved가 아닌 값으로 바꾸는 PR을 squash 병합하고 배포한다. 화면은 그 그림 없이 Paper 판과 글자로 돈다 | 바뀌지 않는다 |
| 계약·U1 PR(1) 뒤 정원이 이상함 | 그 PR을 되돌리는 PR을 squash 병합한다. 이때 U6 Unit 작업이 아직 들어가지 않았어야 한다 | 데이터 변경이 없다 |
| U6 병합 뒤 코드를 빼야 함 | 먼저 직전 운영 이미지를 다시 배포해 운영을 살린다. 그다음 U6 병합 커밋을 되돌리는 커밋(`git revert -m 1`)을 작은 브랜치로 만들어 다른 한 사람이 확인한 뒤 squash 병합한다. 계약·U1 PR(1)까지 빼야 하면 U6 되돌림이 들어간 뒤에 따로 되돌린다 | 데이터 변경이 없다 |
| 결혼식 당일 운영에서 시작이 막힘 | 모드 탭이 "운영에서는 시작할 수 없어요"를 보이면 서버 시작 기록 `festival.readiness`의 missingAssets와 catalogReadFailed를 본다. 준비 상태가 맞았던 직전 운영 이미지를 다시 배포한다(배포 멈춤 기간의 "꼭 필요한 수정"이다). 그래도 안 되면 Festival 없이 평소 정원과 청첩장 서비스로 진행한다(team.md Deployment) | 바뀌지 않는다 |
| U6 이전 버전으로 되돌릴 때 | 모드 탭과 큰 화면이 사라진다. Festival을 켠 채 되돌리면 하객 화면은 평소 정원처럼 보이지만 모드는 festival로 남는다. 되돌리기 전에 Festival을 끈다 | 정원 설정은 U3 것이라 그대로다 |

## 비밀값

| 비밀값 | 어디에 | 누가 넣나 | 비고 |
|---|---|---|---|
| 더하는 것 없음 | — | — | 환경 판단은 Fly가 넣는 `FLY_APP_NAME`을 쓴다(인프라 설계 [Q1] B). 비밀값이 아니다 |
| U1·U5의 비밀값 | 바뀌지 않는다 | — | U6 서버는 Tigris 접속값을 쓰지 않는다 |

- 큰 화면은 관리자 쿠키로만 열린다. 큰 화면 주소에 비밀값이나 표를 싣지 않는다(U1 BR4.8).
- CI 테스트는 소스에서 `NODE_ENV=test`로 돌아 Fly 앱 이름 없이 development로 판단한다. 운영 판단 테스트는 테스트 안에서 값을 넣는다.
- 컨테이너 이미지는 `NODE_ENV=production`을 품고 있어서, `FLY_APP_NAME` 없이 이미지를 돌리면 production으로 판단되어 FES 승인 전에는 Festival 시작이 막힌다. 막히는 쪽이므로 그대로 두고, 이미지로 시험할 때는 `FLY_APP_NAME=ourday-preview`를 넣는다.

## Sources

- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/functional-spec.md`: 자동 테스트, Batch 04 에셋, 공유 계약 변경, W6
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u6-festival/functional-design/rules.md`: BR2.5, BR3.1~BR3.7, BR4.8, BR5.1~BR5.3, BR6.1~BR6.3
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/domain-design/components.md`: VenueScreen, AdminConsole
- `aidlc/spaces/default/intents/261208-ourday-v1/inception/contract-design/contract-summary.md`: C3, C4, C5
- `infrastructure-specification.md`, `monitoring-design.md`(이 Unit)
- `aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/infrastructure-design/cicd-pipeline.md`: 단계표, 나눠 들어가기, 되돌리기 형식
- `aidlc/spaces/default/memory/team.md`: Way of Working(Unit 병합 절차, squash 병합, 에셋 검수), Testing Posture, Deployment(배포 멈춤 기간), Code Style(승인 에셋 검사)
- `aidlc/spaces/default/memory/project.md`: Asset Management Rules, Forbidden

## Assumptions & Open Questions

- [assumption] 2026-12-15 기준 저장소에는 `.github/workflows/`가 아직 없다. 위 단계표는 U1이 설계한 흐름이 만들어졌을 때 U6이 더할 것이다. 그 전에는 U6 PR마다 같은 검사와 테스트를 각자 컴퓨터에서 돌리고 결과를 PR에 적는다.
- [assumption] Batch 04 에셋 PR(2)은 U6 Unit 작업과 따로 들어간다. 에셋 생성이 늦어도 U6 코드는 그림 없이 병합할 수 있다.
- Unresolved: 계약·U1 PR(1)이 다른 Unit 작업(U7)과 같은 파일을 건드리면 병합 순서를 두 사람이 정한다.
