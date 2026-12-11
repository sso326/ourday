## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-10
**Iteration:** 1
**Verdict Dictated:** no

본 검토는 advisory(1회)이다. 위치·지적·제안을 사람이 승인 게이트에서 판단하도록 정리했다. 요청서에 `Date for this review:` 줄이 없어 날짜는 실행 환경의 오늘 날짜(2026-12-10)를 썼다. 표 형식은 엔진이 읽는 형식(심각도, 위치, 지적, 필요한 조치)을 따랐다. 아래 번호는 본문에서 인용하기 위한 것이다.

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/cicd-pipeline.md > 되돌리기 표 첫 행과 4~6. 미리보기 배포 (데이터 구조 변경은 출시 전 명령) | [1] 되돌리기가 `fly deploy`로 직전 이미지를 다시 올리면 `release_command = "node dist/migrate.js"`가 직전 이미지의 것으로 다시 돈다. 그때 DB에는 이미 더 새로운 변경이 적용돼 있다. 마이그레이션 도구가 적용 기록에 없는 변경 이력을 오류로 보는 경우(많은 도구가 그렇다) 출시 전 명령이 실패해 되돌리기 자체가 막힌다. 문서는 "직전 앱이 새 구조에서도 돈다"는 데이터 쪽만 논증하고 이 경로를 다루지 않는다 | 되돌리기 때 출시 전 명령이 어떻게 동작하는지 정한다. 이미 적용된 변경을 만나도 성공하는 마이그레이션 방식을 고르거나, 되돌리기 배포에서만 출시 전 명령을 건너뛰는 절차를 되돌리기 표에 적는다. Fly 명령의 해당 옵션은 코드 생성 전 문서 확인 목록에 넣는다. 미리보기에서 되돌리기를 한 번 연습하는 단계를 둔다 | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/cicd-pipeline.md > 단계 표 7~8행, 8. 운영 배포 | [2] "미리보기에서 확인한 같은 이미지를 운영에 올린다"를 강제하는 장치가 없다. 미리보기는 `main` 병합마다 자동으로 새 이미지로 바뀌므로, 실기기 점검(7)을 한 뒤 다른 PR이 병합되면 미리보기는 점검하지 않은 이미지가 된다. 운영은 사람이 이미지 이름을 직접 쳐서 올리므로(8) 점검한 해시와 다른 이미지가 올라가도 막을 곳이 없다. 이미지가 Fly 레지스트리에서 앱별로 놓이는 점, 미리보기 앱 이미지를 운영 앱에 올릴 수 있는지도 [assumption] 목록에 없다 | 점검 통과 이미지를 표시하는 방법을 정한다. 예를 들어 6·7을 통과하면 해당 커밋 해시에 표식(태그 또는 작업 흐름 요약 기록)을 남기고, 운영 배포 절차는 표식이 있는 해시만 쓰도록 적는다. 7이 진행되는 동안 병합을 미루거나 점검한 해시를 두 사람이 기록한다. 미리보기 레지스트리의 이미지를 운영 앱에 올리는 방법을 가정 목록에 더해 코드 생성 전에 확인한다 | New |
| R-03 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/cicd-pipeline.md > 단계 표 4행 (이미지 만들기) | [3] 4단계는 "`main`에 병합될 때"만 조건으로 두고 1~3(검사·테스트·지킴 검사)을 통과해야 한다는 연결이 없다. GitHub 보호 설정이 꺼져 있고(Q3) 두 사람 모두 `main`에 직접 올릴 수 있으며, 스쿼시 병합 커밋은 PR에서 검사한 상태와 다를 수 있다(뒤처진 기준 브랜치). 그러면 검사가 실패했거나 한 번도 돌지 않은 커밋이 자동으로 미리보기에 올라간다. 지금 구조에서는 이 자동 배포 앞이 유일하게 기계가 막을 수 있는 자리다 | `main` 푸시 때도 1~3을 다시 돌리고, 통과한 경우에만 이미지 만들기와 미리보기 배포(4~5)가 이어지게 한다(작업 흐름 안의 선행 조건). 같은 이유로 비밀값 패턴 검사도 PR 변경분뿐 아니라 `main` 푸시에서 돌게 한다 | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/cicd-pipeline.md > 비밀값 (미리보기 배포 토큰 예외) | [4] 배포 토큰을 GitHub Actions 비밀값에 두는 예외는 team.md의 "비밀값은 호스팅 환경 변수에만" 규칙과 어긋나지만 Proposed로 표시돼 있고 사람 확인을 요구해 처리 방식은 적절하다. 다만 저장소가 공개(D-012)이고 보호 설정이 없어서, 토큰이 노출되는 조건(어떤 이벤트에서 비밀값이 주입되는지)이 정해져 있지 않다. 비밀값 패턴 검사 도구도 미정이다 | 배포 작업은 `main` 푸시 이벤트에서만 돌고, PR 이벤트와 포크 PR에는 비밀값을 주지 않는다고 적는다(`pull_request_target` 금지). 작업 흐름 파일 변경은 다른 한 사람이 확인한다는 기존 규칙을 이 문서에도 연결한다. 토큰 만료와 교체 방법을 한 줄 더한다 | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/infrastructure-specification.md > Infrastructure Services (Neon Postgres, 연결 풀 주소 사용) 및 cicd-pipeline.md > 4~6 | [5] 마이그레이션은 DDL과 도구의 잠금(advisory lock) 때문에 풀링 주소(트랜잭션 모드)로 돌리면 실패하거나 잠금이 무의미해질 수 있다. 문서는 앱과 출시 전 명령이 같은 `DATABASE_URL`(풀 주소)을 쓰는 것으로 읽힌다. 또 Neon 잠든 뒤 첫 연결 지연이 출시 전 명령의 시간 제한에 걸릴 수 있다 | 출시 전 명령은 풀을 거치지 않는 직접 연결 주소를 쓰도록 비밀값 이름을 하나 더 정하거나 가정 목록에 올린다. 출시 전 명령의 시간 제한과 재시도를 정한다. CI의 Postgres 버전을 Neon 버전과 맞춘다 | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/cicd-pipeline.md > 4~6. 미리보기 배포 (배포 방식은 바로 바꾸기) | [6] 머신 1대 교체 중단과 재연결이 설계 수준에서 불완전하다. 종료 신호를 받았을 때 서버가 연결을 닫는 방법(종료 대기 시간, 닫을 때의 코드), 클라이언트의 재연결 간격(무작위 지연 포함), 새 머신이 상태 확인을 통과하기까지의 유예 시간이 없다. 하객 전원이 동시에 재연결하면 등록이 아니라 기존 쿠키로 들어오므로 BR4.4의 1분 30명 제한에는 걸리지 않아야 하는데, 이 구분이 문서에 없다. 몇 초라는 중단 길이도 근거가 없다 | 종료 처리와 재연결 방식을 한 단락으로 정하고 기능 설계 BR5.9와 맞춘다. 재연결은 등록 횟수 제한을 쓰지 않는다는 점을 확인한다. 미리보기에서 배포 중 끊김 시간을 한 번 재서 적는다 | New |
| R-07 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/monitoring-design.md > Metrics 첫 행, infrastructure-specification.md > Infrastructure Services (Fly 프록시) | [7] "상태 확인이 실패하면 Fly가 머신을 다시 시작한다"는 문장이 [assumption] 표시 없이 쓰였다. Fly 상태 확인 실패는 프록시 대상에서 빼는 동작이 기본이고 재시작은 프로세스가 죽을 때라는 해석도 있어, 머신 1대 구성에서 이 문장이 사실이 아니면 알람 없는 v1의 유일한 자동 복구가 사라진다 | 가정으로 표시하고 코드 생성 전 확인 목록에 올린다. 사실이 아니면 프로세스가 비정상일 때 스스로 종료하게 하는 방안을 적는다 | New |
| R-08 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/infrastructure-specification.md > Deployment (요청 주소 해시) 및 비용 표 | [8] 현실 점검 세 가지다. (a) `Fly-Client-IP`가 없으면 `unknown` 한 칸으로 세는데, 이 경우 모든 하객이 한 제한에 묶여 전체가 막힌다. 또 예식장 와이파이나 통신사 공용 주소에서는 하객 여러 명이 한 주소로 보여 1분 30명 제한에 걸릴 수 있다(결혼식 당일은 U6 범위이지만 U1이 값을 정한다). (b) 비용 표에 Fly 전용 IPv4 주소 요금과 apex 도메인 연결 방식(A/AAAA 레코드)이 없다. (c) Neon 무료 등급 계산 시간이 앱의 상시 연결로 소모되는지 확인이 필요하다. 합계 약 9,000원은 상한 3만 원 안에 여유가 있어 NFR4 결론은 유지되지만 가정으로 남은 항목이다 | (a) 헤더 없음 처리를 "제한 없이 통과하되 기록한다" 등으로 다시 정하고 공용 주소 제한값을 열린 질문에 올린다. (b) IP 요금과 apex 연결 방식을 확인 목록에 더한다. (c) 잠듦과 연결 유지의 관계를 코드 생성 전 확인에 더한다 | New |
| R-09 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u1-first-slice/infrastructure-design/cicd-pipeline.md > 8. 운영 배포 (배포 멈춤 기간, 급한 수정) | [9] 배포 멈춤 기간(2027-01-01~01-10, 02-20~02-27)과 급한 수정의 절차가 약속뿐이다. 급한 수정이 6·7 점검을 어디까지 줄여도 되는지(점검 없이 올릴 수 있는지), 멈춤 기간에 허용되는 변경의 기준이 적혀 있지 않다. 또 R1이 멈춤 시작(01-01) 전에 올라가야 한다는 순서가 이 문서에는 보이지 않는다 | 급한 수정용 단축 절차(최소 점검: 6 통과, 9 필수)와 멈춤 기간의 허용 기준을 두 줄로 적는다. R1 운영 배포를 2026-12-31 전에 마친다는 일정을 파이프라인 문서에서 연결한다 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 단계 정의의 검증 도구 | 해당 없음 (단계 정의에 검증 도구가 나열되지 않음) | 문서를 읽고 직접 교차 확인했다 |
| 교차 참조 확인 | BR4.4, BR4.8, BR5.2, BR5.9, BR5.11, NFR1~NFR7은 모두 기능 설계와 요구사항에 존재하고 인용 내용이 일치한다 | 참조 오류는 찾지 못했다. 이미지 승격과 되돌리기 절차의 구현 가능성 문제는 위 [1]~[3]이다 |
| 테스트 실행 | 해당 없음 (설계 단계, 실행할 코드 없음) | — |

### Summary

운영 반영 경로의 구현 가능성이 약하다: 되돌리기 때 출시 전 명령의 동작([1]), 점검한 이미지와 운영 이미지가 같다는 보장([2]), 검사 실패 커밋이 자동 배포로 이어지는 틈([3]) 세 가지가 Major다. 그 외 비밀값 처리, 머신 1대 교체와 재연결, 비용은 설계 방향이 비밀값·비용 규칙에 맞고, 남은 것은 코드 생성 전 확인할 가정이다.
