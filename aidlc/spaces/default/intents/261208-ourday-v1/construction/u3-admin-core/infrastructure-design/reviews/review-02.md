## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-11T08:34:50Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/infrastructure-design/monitoring-design.md > Metrics & KPIs (모드 바꾸기, 로그인 실패·잠금 수) 와 Logs & Tracing | 모드 바꾸기 이력과 로그인 실패는 서버 기록(Fly 로그)에만 남는데, U1 monitoring-design은 Fly 기록 보관 기간을 7일 안팎으로 가정한다. 그런데 "기록에는 전부 남는다"고 적었다. 알람도 없고 누가 언제 기록을 볼지 정한 일정도 없다. 결혼식 당일 Festival 켜기·끄기를 누가 했는지는 일주일 뒤 사라지고, 로그인 무차별 대입 감지는 사람이 우연히 볼 때만 된다. 요구사항 NFR 어디에도 이 이력을 요구하지는 않지만 설계 문서의 주장이 실제 보존과 맞지 않는다. | "전부 남는다"는 문구를 "Fly 보관 기간 동안만"으로 바로잡는다. 이력이 필요하면 GardenSettings 옆에 모드 변경 이력을 데이터베이스 한 줄씩 남기는 방안(테이블 추가)을 검토하거나, 필요 없다고 두 사람이 승인 때 명시한다. 로그인 실패는 결혼식 전날 점검 항목에 "Fly 기록에서 최근 `admin.login_locked` 확인"을 더한다. | Unresolved |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/infrastructure-design/infrastructure-specification.md > Assumptions & Open Questions (두 번째 Unresolved) | 서버가 뜰 때 데이터베이스(Neon)에 닿지 못하면 정원 설정을 못 읽어 서버가 뜨지 않는다. 이 위험이 결혼식 당일 가장 크다. Fly 호스트 점검이나 프로세스 재시작은 배포 멈춤으로 막을 수 없고, Neon 무료 등급은 잠든 뒤 첫 연결이 실패할 수 있다(U1은 한 번 다시 시도). 문서의 대응은 "머신 한 대·바로 바꾸기 + 배포 멈춤 + 당일 점검"뿐이라 배포 아닌 재시작에는 대응이 없다. 서버가 안 뜨면 하객이 청첩장 연결 대신 빈 화면을 본다. | 시작 때 연결 재시도 횟수와 간격(예: 수 회, 수 초 간격)을 설계에 적는다. 정원 설정을 읽지 못할 때 서버가 죽을지, 마지막으로 알려진 평소 모드로 뜨고 계속 재시도할지를 정한다. 이 판단이 기능 설계(BR2.7)를 건드리면 그 사실을 두 사람이 승인할 때 보이게 적는다. | Unresolved |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/infrastructure-design/cicd-pipeline.md > 단계와 막는 조건 아래 병합 문단 | "U3 폴더만 바꾼 PR은 진용이 스스로 병합한다"고 했지만 U3이 실제로 건드릴 곳은 U3 폴더 밖이다. `/admin` 경로 등록은 U1 소유의 `apps/web/server/main.ts`, 데이터 구조 변경 파일은 공유 마이그레이션 위치, CI에 더하는 번들 검사는 작업 흐름 파일이다. team.md는 공유 폴더와 공통 설정을 건드리는 PR을 다른 한 사람이 확인하라고 했다. 이 문서는 계약과 작업 흐름 파일만 신부 확인 대상으로 적어 서버 진입 파일과 마이그레이션이 빠졌다. | 신부 확인 대상에 `apps/web/server/main.ts` 같은 서버 진입 파일, 공유 마이그레이션 파일, `fly.toml`, CI 작업 흐름을 명시한다. 아니면 U3 코드 PR이 어디까지 스스로 병합해도 되는지 경계를 적는다. | Unresolved |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/infrastructure-design/infrastructure-specification.md > Deployment, 예식 정보 설정 행 | `DELETION_CONTACT`(하객이 삭제를 요청할 연락처)를 "`fly.toml`의 `[env]`나 Fly 비밀값 어느 쪽이어도 된다"고 열어 두었다. 저장소는 공개(D-012)이고, 이 값은 실제 전화번호나 이메일일 가능성이 높다. `[env]`에 두면 공개 저장소에 개인 연락처가 커밋된다. `apps/web/server/main.ts` 헤더도 값은 호스팅 플랫폼 secrets에 둔다고 적고 있다. | `DELETION_CONTACT`는 Fly 비밀값(또는 앱별 환경 변수 설정)에만 두고 `fly.toml`에는 두지 않는다고 못 박는다. 장소 이름과 청첩장 주소처럼 이미 공개된 값만 `[env]` 후보로 남긴다. | Unresolved |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/infrastructure-design/cicd-pipeline.md > 운영 작업 (계정 명령) | 계정 만들기, 비밀번호 바꾸기, 잠금 풀기가 모두 `fly ssh console`이고 문서가 진용 한 명의 Fly 로그인을 전제한다. GitHub Actions에는 권한을 주지 않으므로(옳은 결정) 결혼식 당일 아침 두 관리자가 모두 잠기면 진용의 Fly 접근 하나에 달려 있다. 진용이 연락 불가이면 복구 경로가 없다. 같은 이유로 미리보기가 멈춰 있을 때 ssh가 되는지도 "assumption"으로만 남아 있다. | 신부 Fly 계정에도 앱 접근 권한을 주는지, 아니면 잠금 풀기를 진용만 한다고 승인 때 인정할지 정한다. 코드 생성 전 `fly ssh console` 확인 때 정지된 미리보기 머신에서 되는지도 함께 본다. | Unresolved |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/infrastructure-design/infrastructure-specification.md > Deployment, 서버 안 정리 작업 및 비용 표 | 하루 한 번 정리 작업과 로그인 확인이 Neon 무료 등급의 자동 중지를 깨운다. "몇 줄 지우는 정도"라는 근거는 있지만 무료 등급 계산 시간 한도에 대한 수치는 없고, 관리 화면 홈 요약도 열 때마다 읽는다. 비용은 0원이라는 결론은 타당해 보이나 U1의 "무료 한도 확인" 열린 질문에 U3 부하를 더해 확인한다는 연결이 없다. | 비용 표에 "U1이 확인하는 Neon 무료 한도 확인에 U3의 하루 한 번 깨움과 관리 화면 조회를 포함한다"는 한 줄을 더한다. | Unresolved |
| R-07 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/infrastructure-design/monitoring-design.md > Metrics & KPIs "모드 바꾸기" 줄 | 이번 기능 설계 수정으로 "Festival 시작 1분 안의 끝내기는 시작 취소"가 되었다(BR2.3). 모니터링은 `garden.mode_changed`와 `garden.mode_undone`만 적는다. 끝내기 버튼이 만든 시작 취소를 어느 이벤트로 남기는지 적혀 있지 않아, 두 사람이 로그에서 이를 `mode_undone`으로 읽어야 하는지 `mode_changed`(to=normal)로 읽어야 하는지 알 수 없다. | 시작 취소가 `garden.mode_undone`으로 남는지, 별도 필드(예: `reason`)가 붙는지 한 줄로 적는다. | New |
| R-08 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/infrastructure-design/infrastructure-specification.md > Deployment "크기" 줄, monitoring-design.md > Alerts | 느린 해시를 서버 전체에서 동시에 2개로 제한하는 새 규칙(BR1.1)이 인프라 문서에 반영되지 않았다. (1) 메모리 512MB에서 해시 두 개가 동시에 쓰는 메모리 상한이 적혀 있지 않다. (2) 아무 아이디로 로그인 요청을 계속 보내면 두 칸이 계속 차 관리자가 결혼식 당일 `LOGIN_BUSY`로 로그인하지 못할 수 있다. 모니터링은 이를 "살펴본다"고만 하고, 잠금 풀기 명령은 이 상황에 도움이 되지 않는다. | 해시 비용(메모리 포함)을 코드 생성에서 잴 때 동시 2개 기준으로 재도록 크기 줄을 고친다. `LOGIN_BUSY`가 이어질 때의 대응(예: 결혼식 주간 전에 로그인해 둔다는 기존 점검에 더해, 필요하면 Fly 쪽 요청 제한이나 일시 차단)을 점검표에 한 줄 적는다. | New |

> R-01 Reviewer note: monitoring-design.md의 "기록에는 전부 남는다"가 그대로다. 이번에 로그 이벤트(`admin.login_busy`, `stepsSkipped`)가 늘었지만 모두 Fly 로그에만 남고, 로그는 약 7일만 보관된다. 모드 바꾸기·로그인 기록을 정해진 날에 훑어보는 일정이나 알람이 없다. 문구를 "약 7일간만 남는다"로 고치고 결혼식 전 점검표에 로그 확인 날짜를 넣어야 한다.

> R-02 Reviewer note: infrastructure-specification.md의 Assumptions는 여전히 시작 때 Neon에 닿지 못하면 서버가 뜨지 않는다는 점을 Unresolved로 두고 배포 멈춤으로 줄인다고만 적었다. 배포가 아닌 재시작(머신 장애, Neon 일시 장애)에 대한 재시도나 대체 동작은 정해지지 않았다.

> R-03 Reviewer note: cicd-pipeline.md 병합 문단은 공유 계약과 작업 흐름 파일만 신부 확인 대상으로 적는다. `apps/web/server/main.ts`, 데이터 구조 변경 파일, `fly.toml`은 빠져 있다.

> R-04 Reviewer note: infrastructure-specification.md Deployment의 예식 정보 설정 줄이 `DELETION_CONTACT`도 `fly.toml [env]`에 둘 수 있다고 적는다. 공개 저장소이므로 연락처는 Fly 비밀값으로만 두도록 못박아야 한다.

> R-05 Reviewer note: 계정 만들기, 비밀번호 바꾸기, 잠금 풀기는 모두 진용의 Fly 로그인 하나에 달려 있다. 결혼식 날 진용이 없으면 잠금을 풀 사람이 없다.

> R-06 Reviewer note: 하루 한 번 정리 작업과 관리 화면 조회가 Neon을 깨운다는 점이 U1의 무료 등급 확인과 연결되어 있지 않다. 비용 표는 "0원"으로만 적었다.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| (스테이지 정의에 나열된 도구 없음) | 실행 안 함 | 세 문서(`infrastructure-specification.md`, `monitoring-design.md`, `cicd-pipeline.md`)를 기능 설계 `rules.md`, `entities.md`, `functional-spec.md`의 수정 내용과 대조했다. |

### Summary

이번 수정 중 로그인 폭주 표시(`admin.login_busy`)와 건너뛴 삭제 단계(`stepsSkipped`)는 monitoring-design.md에 맞게 반영되었고, 잠금 기록 1,000줄 상한은 새 인프라를 요구하지 않는다. 다만 시작 취소 이벤트와 해시 동시 2개의 자원·가용성 영향은 인프라 문서에 아직 없다. 이전 Major 두 건(R-01 로그 보관 7일, R-02 시작 시 Neon 불가)과 Minor 네 건은 모두 그대로이며, Critical이 없고 Major가 2건이라 READY로 보되 R-01·R-02는 승인 전에 고치는 편이 안전하다.
