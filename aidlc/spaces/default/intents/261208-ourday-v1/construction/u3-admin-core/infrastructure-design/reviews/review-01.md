## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-11
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/infrastructure-design/monitoring-design.md > Metrics & KPIs (모드 바꾸기, 로그인 실패·잠금 수) 와 Logs & Tracing | 모드 바꾸기 이력과 로그인 실패는 서버 기록(Fly 로그)에만 남는데, U1 monitoring-design은 Fly 기록 보관 기간을 7일 안팎으로 가정한다. 그런데 "기록에는 전부 남는다"고 적었다. 알람도 없고 누가 언제 기록을 볼지 정한 일정도 없다. 결혼식 당일 Festival 켜기·끄기를 누가 했는지는 일주일 뒤 사라지고, 로그인 무차별 대입 감지는 사람이 우연히 볼 때만 된다. 요구사항 NFR 어디에도 이 이력을 요구하지는 않지만 설계 문서의 주장이 실제 보존과 맞지 않는다. | "전부 남는다"는 문구를 "Fly 보관 기간 동안만"으로 바로잡는다. 이력이 필요하면 GardenSettings 옆에 모드 변경 이력을 데이터베이스 한 줄씩 남기는 방안(테이블 추가)을 검토하거나, 필요 없다고 두 사람이 승인 때 명시한다. 로그인 실패는 결혼식 전날 점검 항목에 "Fly 기록에서 최근 `admin.login_locked` 확인"을 더한다. | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/infrastructure-design/infrastructure-specification.md > Assumptions & Open Questions (두 번째 Unresolved) | 서버가 뜰 때 데이터베이스(Neon)에 닿지 못하면 정원 설정을 못 읽어 서버가 뜨지 않는다. 이 위험이 결혼식 당일 가장 크다. Fly 호스트 점검이나 프로세스 재시작은 배포 멈춤으로 막을 수 없고, Neon 무료 등급은 잠든 뒤 첫 연결이 실패할 수 있다(U1은 한 번 다시 시도). 문서의 대응은 "머신 한 대·바로 바꾸기 + 배포 멈춤 + 당일 점검"뿐이라 배포 아닌 재시작에는 대응이 없다. 서버가 안 뜨면 하객이 청첩장 연결 대신 빈 화면을 본다. | 시작 때 연결 재시도 횟수와 간격(예: 수 회, 수 초 간격)을 설계에 적는다. 정원 설정을 읽지 못할 때 서버가 죽을지, 마지막으로 알려진 평소 모드로 뜨고 계속 재시도할지를 정한다. 이 판단이 기능 설계(BR2.7)를 건드리면 그 사실을 두 사람이 승인할 때 보이게 적는다. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/infrastructure-design/cicd-pipeline.md > 단계와 막는 조건 아래 병합 문단 | "U3 폴더만 바꾼 PR은 진용이 스스로 병합한다"고 했지만 U3이 실제로 건드릴 곳은 U3 폴더 밖이다. `/admin` 경로 등록은 U1 소유의 `apps/web/server/main.ts`, 데이터 구조 변경 파일은 공유 마이그레이션 위치, CI에 더하는 번들 검사는 작업 흐름 파일이다. team.md는 공유 폴더와 공통 설정을 건드리는 PR을 다른 한 사람이 확인하라고 했다. 이 문서는 계약과 작업 흐름 파일만 신부 확인 대상으로 적어 서버 진입 파일과 마이그레이션이 빠졌다. | 신부 확인 대상에 `apps/web/server/main.ts` 같은 서버 진입 파일, 공유 마이그레이션 파일, `fly.toml`, CI 작업 흐름을 명시한다. 아니면 U3 코드 PR이 어디까지 스스로 병합해도 되는지 경계를 적는다. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/infrastructure-design/infrastructure-specification.md > Deployment, 예식 정보 설정 행 | `DELETION_CONTACT`(하객이 삭제를 요청할 연락처)를 "`fly.toml`의 `[env]`나 Fly 비밀값 어느 쪽이어도 된다"고 열어 두었다. 저장소는 공개(D-012)이고, 이 값은 실제 전화번호나 이메일일 가능성이 높다. `[env]`에 두면 공개 저장소에 개인 연락처가 커밋된다. `apps/web/server/main.ts` 헤더도 값은 호스팅 플랫폼 secrets에 둔다고 적고 있다. | `DELETION_CONTACT`는 Fly 비밀값(또는 앱별 환경 변수 설정)에만 두고 `fly.toml`에는 두지 않는다고 못 박는다. 장소 이름과 청첩장 주소처럼 이미 공개된 값만 `[env]` 후보로 남긴다. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/infrastructure-design/cicd-pipeline.md > 운영 작업 (계정 명령) | 계정 만들기, 비밀번호 바꾸기, 잠금 풀기가 모두 `fly ssh console`이고 문서가 진용 한 명의 Fly 로그인을 전제한다. GitHub Actions에는 권한을 주지 않으므로(옳은 결정) 결혼식 당일 아침 두 관리자가 모두 잠기면 진용의 Fly 접근 하나에 달려 있다. 진용이 연락 불가이면 복구 경로가 없다. 같은 이유로 미리보기가 멈춰 있을 때 ssh가 되는지도 "assumption"으로만 남아 있다. | 신부 Fly 계정에도 앱 접근 권한을 주는지, 아니면 잠금 풀기를 진용만 한다고 승인 때 인정할지 정한다. 코드 생성 전 `fly ssh console` 확인 때 정지된 미리보기 머신에서 되는지도 함께 본다. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u3-admin-core/infrastructure-design/infrastructure-specification.md > Deployment, 서버 안 정리 작업 및 비용 표 | 하루 한 번 정리 작업과 로그인 확인이 Neon 무료 등급의 자동 중지를 깨운다. "몇 줄 지우는 정도"라는 근거는 있지만 무료 등급 계산 시간 한도에 대한 수치는 없고, 관리 화면 홈 요약도 열 때마다 읽는다. 비용은 0원이라는 결론은 타당해 보이나 U1의 "무료 한도 확인" 열린 질문에 U3 부하를 더해 확인한다는 연결이 없다. | 비용 표에 "U1이 확인하는 Neon 무료 한도 확인에 U3의 하루 한 번 깨움과 관리 화면 조회를 포함한다"는 한 줄을 더한다. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| traceability.json JSON 파싱 | PASS | 올바른 JSON이다. `upstream_ids` NFR1~NFR7 일곱 개를 모두 `coverage`가 다루고, 상태는 OK 5개(NFR2, NFR3, NFR4, NFR6, NFR7)와 N/A 2개(NFR1, NFR5)다. N/A 사유(관리 화면은 하객 4종 점검 대상이 아님, 문구 언어는 인프라와 무관)는 requirements.md의 NFR 표와 모순되지 않는다. |
| 교차 참조 확인 | PASS | `apps/web/server/main.ts`가 `WEDDING_VENUE_NAME`, `INVITATION_URL`, `DELETION_CONTACT`, `HOST`(기본 127.0.0.1), `ALLOWED_ORIGINS`를 읽는다. 문서의 설명과 일치한다. U1 `fly.toml`의 `release_command`, 운영 `min_machines_running = 1`, 약 9,000원 비용도 U3 문서의 인용과 맞는다. |

### Summary

U3은 U1의 Fly 머신 한 대, Neon, 도메인, 파이프라인을 그대로 쓰고 새 비밀값 없이 비용을 늘리지 않으므로 호스팅 설계 자체는 타당하다. 남는 우려는 결혼식 당일에 배포가 아닌 재시작으로 서버가 못 뜰 수 있다는 점과, 모드 변경·로그인 실패 이력이 7일짜리 Fly 로그에만 있는데 "전부 남는다"고 적은 점이다. 두 사람이 승인 전에 이 두 가지를 보고 판단하면 된다.
