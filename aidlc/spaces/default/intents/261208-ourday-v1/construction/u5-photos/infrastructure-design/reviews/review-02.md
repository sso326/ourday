## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-15T09:12:34Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/infrastructure-design/infrastructure-specification.md > "사진 처리의 메모리" 표 | 메모리 추정이 JPEG만 기준으로 돼 있다. "줄이며 읽기로 수십 MB"는 JPEG의 축소 읽기에만 해당한다. 10MB 이하 PNG는 5천만 화소 상한 안에서도 약 4,900만 화소 x 4바이트(RGBA) = 약 200MB로 풀리고, 동시 2장이면 400MB다. 512MB 머신(Node 기본 사용량과 정원 접속 50명 포함)에서는 넘친다. 표의 합계 "150MB 안팎"과도 맞지 않는다. 우회해 보낸 큰 PNG 한 장으로 정원이 멈출 수 있다. | PNG와 JPEG의 최악 메모리를 따로 계산해 표에 적는다. 입력 화소 상한을 실제 합계에 맞게 낮추거나(예: 1600px 줄이기 전 입력은 1,600만~2,500만 화소 이하) PNG는 더 낮은 상한을 둔다. 미리보기 점검(cicd 6단계)에 "10MB 가까운 큰 PNG 두 장 동시" 항목을 더한다. | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md > BR1.4(50행 근처 처리 순서) 및 BR2.7, infrastructure-specification.md > "올리기 받기"·"동시 처리 상한" | 동시 처리 자리(BR2.7)는 형식·크기 검사와 1분 5장 검사 뒤에 잡는다. 그런데 형식·크기 검사는 본문을 다 받은 뒤에 하므로, 자리를 기다리는 요청(최대 10초)과 자리 앞의 모든 요청이 본문을 메모리에 쌓는다. 하객 한 명당 최대 10.5MB이고 하객 수를 막는 상한이 없다. 결혼식 날 20명이 동시에 올리면 약 200MB가 처리 상한 밖에서 쌓인다. 처리 상한 2장은 이 구간을 지키지 못한다. 본문 한도 10.5MB도 같은 이유로 "1장당"일 뿐 서버 전체 한도가 아니다. | 본문을 받기 전에(또는 받는 중에 스트리밍으로 임시 파일 없이) 서버 전체 "받는 중" 수에 상한을 둔다. 예를 들어 자리 획득을 본문 읽기 앞으로 옮기고, 하객 확인·같은 올리기 확인·스위치·동의·1분 5장은 헤더와 앞부분으로 먼저 걸러낸다. 아니면 받는 중인 본문 합계에 한도를 두고 넘으면 UPLOAD_BUSY로 답한다. 이 값을 메모리 표에 합산한다. | Resolved (reviewer) |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md > BR5.3 | 인프라 설계는 "서명 시각을 10분 구간 시작으로 고정, 유효 15분"이라 어느 때 받아도 5분 넘게 남는다. 그런데 BR5.3은 아직 "남은 시간이 5분보다 짧으면 다음 구간 주소를 준다"고 적고 유효 시간 "제안 10분"이라 한다. 이 문장대로 구현하면 미래 시각으로 서명한 주소를 만들게 돼 S3 계열 시각 오차 검사에 걸릴 수 있다. 인프라 설계의 방식 자체는 AWS SDK v3 서명기의 `signingDate` 옵션과 SigV4 규칙으로 실현 가능하다(같은 구간 안에서 주소가 같다). | BR5.3에서 "다음 구간 주소" 문장을 지우고 "구간 시작 시각으로 서명, 유효 15분, 발급 시점에 5분 넘게 남음"으로 맞춘다. C9의 `urlExpiresAt`이 구간 시작 + 15분임을 적는다. 미리보기에서 서명된 주소가 Tigris에서 열리는지 처음 확인할 때 이 방식(과거 시각 서명)도 함께 본다. | Resolved (reviewer) |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/frontend-components.md > 66행 "받는 형식" | 파일 고르기에 `accept`로 HEIC를 직접 적으면 iPhone이 고를 때 JPEG로 자동 변환해 주지 않고 HEIC 원본을 넘기는 경우가 있다(확인 필요). 그러면 Q2 B가 기대는 "iPhone은 고를 때 대부분 JPEG로 바꿔 준다"는 전제가 약해지고, 카카오톡 안 브라우저에서 변환 실패가 늘 수 있다. 문서가 `accept` 값을 정하지 않았다. | `accept`를 `image/*` 또는 `image/jpeg,image/png`로 둘지 정하고, 4종 실기기 점검에 "iPhone 사진 고르기 결과가 JPEG인지"를 더한다. | Resolved (reviewer) |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/infrastructure-design/cicd-pipeline.md > 되돌리기 "U5 이전 버전으로 되돌릴 때" | U5 이전 버전에는 C7 삭제 단계 `photos.photos`가 없다. 그 상태에서 하객이나 전체 삭제를 하면 Tigris 사진 파일이 남는다(NFR7, AC8.2.1). 문서는 "사진은 그대로 남는다"만 적고 삭제 공백은 다루지 않는다. | 되돌린 동안에는 하객 삭제를 하지 않는다고 적거나, U5 버전으로 다시 올린 뒤 삭제 단계를 다시 실행한다는 절차를 더한다. | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/infrastructure-design/cicd-pipeline.md > Assumptions & Open Questions 첫 항목, 단계표 | 저장소에 `.github/workflows/`가 아직 없다. 단계표는 아직 없는 흐름에 U5가 더하는 일을 적은 것이고, 비밀값·번들 지킴 검사의 실제 위치가 없다. 문서가 이를 가정으로 적어 두었으므로 막지는 않는다. 다만 "번들에 Tigris 비밀값 이름과 저장소 SDK가 없다"는 검사가 그 전에는 사람 손에 달려 있다. | U1의 CI 구축 시점이나 U5 코드 생성 시점에 번들 검사와 비밀값 패턴 검사를 가장 먼저 만들 것으로 표시한다. 그 전까지는 PR 설명에 검사 결과를 적는 약속을 유지한다. | Unresolved |
| R-07 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/infrastructure-design/infrastructure-specification.md > "비용 (NFR4)" 표와 monitoring-design.md > Tigris 사용량 | 비용 0원 근거(Tigris 무료 한도, Neon 깨움)가 모두 2026-12-15 웹 자료와 가정이다. 읽기 횟수 계산에서 "사진 시트를 열 때 칸마다 1회"는 맞지만, 열어 둔 시트에서 10분 구간이 바뀔 때마다 보이는 칸이 다시 받는 횟수와 Neon이 30초 새로 읽기로 계속 깨어 있는 계산 시간은 계산에 없다. 월 3만 원 상한과의 거리는 충분히 커서(넘어도 몇백 원) 막지는 않는다. | 코드 생성 전 가격표 재확인과 청첩장 발송 첫 주 사용량 확인(문서가 이미 적음)을 그대로 두되, Neon 계산 시간(0.25 CU 기준 시간)의 대략 계산을 한 줄 더한다. | Resolved (reviewer) |
| R-08 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/infrastructure-design/infrastructure-specification.md > 시작 때 읽기 절 ("배포 환경을 알아보는 방법은 지금 코드가 쓰는 관례를 그대로 쓴다") | 배포 환경(미리보기·운영)에서 `PHOTO_STORAGE=memory`를 거부한다는 새 규칙이 "지금 코드가 쓰는 관례"에 기대는데, 그런 관례가 서버 코드에 없다. `apps/web/server/`에는 `NODE_ENV`나 `FLY_APP_NAME`을 읽는 곳이 없고, `main.ts`(94행)는 네 값이 없고 `PHOTO_STORAGE=memory`면 무조건 메모리 저장소를 쓴다. 저장소 안의 흔적은 `Dockerfile`의 `ENV NODE_ENV=production` 하나뿐인데, 이는 컨테이너 이미지 안에서만 참이다. 개발자가 어떤 값으로 "배포됨"을 판단할지 추측해야 하고, 고르는 값에 따라 CI 컨테이너나 로컬 컨테이너 실행에서 테스트가 깨지거나 거부가 안 걸린다. | 판별 값을 이름으로 못 박는다(예: Fly 머신에서만 들어오는 `FLY_APP_NAME`, 또는 이미지에서 `NODE_ENV=production`). 로컬 `npm` 실행·CI·로컬 컨테이너에서는 거부가 걸리지 않는다는 점과 테스트가 그 값을 어떻게 흉내 내는지 한 줄 적는다. | New |
| R-09 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/infrastructure-design/cicd-pipeline.md > 2. 테스트 "접근 권한" 행 ("memory 모드와 스위치 꺼짐에 올리기 거절") | 이 행은 메모리 모드 자체가 올리기를 거절하는 것처럼 읽힌다. 새 규칙은 거부를 배포 환경으로만 한정하고(각자 컴퓨터·CI는 메모리 저장소로 올리기 성공을 시험한다, 같은 문서 47~48행), 둘이 어긋난다. | "배포 환경의 memory 모드와 스위치 꺼짐에 올리기 거절"로 고쳐 쓴다. | New |
| R-10 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/infrastructure-design/infrastructure-specification.md > "동시 처리 상한" 행 (60초 제한) | 60초는 "자리를 얻은 뒤 파일을 다 받는 데"만 잰다. 자리를 얻은 뒤의 처리와 Tigris 쓰기·Neon 기록에는 제한이 없어서, 저장소가 멈추면 자리 2장이 풀리지 않을 수 있다(S3 SDK 기본값은 전체 요청 제한이 없다). 반대로 10MB를 60초에 받으려면 약 1.4Mbps가 필요해 느린 모바일에서 정상 하객이 잘리고, 응답이 UPLOAD_BUSY(retryable true)라 같은 느린 연결로 다시 시도하는 반복이 생긴다. 또 자리를 얻기 전, 앞의 두 값을 읽는 구간의 연결 수와 시간에는 상한이 적혀 있지 않다. | Tigris 쓰기와 Neon 기록에도 시간 제한을 둔다고 적고(자리를 돌려주는 조건에 포함), 60초가 실기기 점검의 느린 회선에서 충분한지 한 번 확인하게 한다. 받는 앞 구간은 Fly 프록시의 연결 한도에 맡긴다는 점을 적는다. | New |
| R-11 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/infrastructure-design/infrastructure-specification.md > "비용 (NFR4)" 표 "Tigris 읽기"와 monitoring-design.md > Tigris 사용량 | 읽기 계산은 사진 60장을 쓰지만, 같은 표의 저장 계산은 사진 300장이다. BR5.5의 새 상한(하객 시트에 최근 승인 200장까지)은 300장에서 200칸이 된다. 이 값으로 다시 계산하면 하객 150명 x 월 3회 x 200장 = 약 9만 회에 가까워져 무료 10만 회와 monitoring의 "달 중간 읽기 5만 회" 기준에 근접한다. 격자 칸은 화면에 들어올 때만 받으므로 실제는 더 낮겠지만 문서의 계산은 상한과 맞지 않는다. 비용은 어차피 몇백 원 차이라 막지는 않는다. | 읽기 계산을 승인 사진 수 200 기준(또는 하객이 실제로 보는 칸 수)으로 다시 적고, 확인 기준 5만 회를 그에 맞게 둘지 정한다. | New |
| R-12 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/infrastructure-design/infrastructure-specification.md > 시작 때 읽기 절, "기록과 파일을 맞추는 규칙" 표 | 배포 환경에서 U5가 꺼졌을 때(저장소 없음) 하객 삭제·전체 삭제의 C7 단계 `photos.photos`가 어떻게 되는지 적혀 있지 않다. 코드 테스트는 단계가 그대로 등록된다고 하므로 저장소 없이 지우기가 실패하거나, 파일 없이 기록만 지워 파일이 남을 수 있다(NFR7). | 저장소가 꺼진 동안 삭제 단계는 실패로 멈추게 하고 Tigris가 돌아온 뒤 다시 실행한다고 적는다(BR6.1). | New |

> R-01 Reviewer note: "사진 처리의 메모리" 표가 입력 화소 1천만 상한과 PNG·JPEG 행을 따로 두고 합계 약 130MB로 맞아 있다. 미리보기 점검(cicd 6단계)에 큰 PNG 두 장 동시 올리기도 들어갔다. 클라이언트가 항상 1600px로 줄여 보내므로(frontend-components.md 69행) 정상 하객은 상한에 닿지 않는다.

> R-02 Reviewer note: 자리를 얻은 요청만 파일을 읽고(BR1.4, BR2.7), 기다림은 2개·10초로 묶였다. 기다리는 동안 파일은 서버 메모리에 올라오지 않는다. 본문 받기 전 구간의 연결 수는 Fly 프록시 몫으로 남는다(아래 새 지적에 적음).

> R-03 Reviewer note: BR5.3이 "구간 시작 시각으로 서명, 유효 15분, 미래 시각 서명 없음"으로 인프라 설계와 맞는다.

> R-04 Reviewer note: cicd 7단계가 파일 고르기 형식 값 `image/*`을 정하고 iPhone HEIC가 JPEG로 건네지는지 실기기 점검에 넣었다.

> R-05 Reviewer note: 되돌리기 표에 "되돌린 동안 하객 삭제를 하지 않는다, 급히 지웠다면 U5를 다시 올린 뒤 삭제를 다시 실행한다"가 들어갔다.

> R-06 Reviewer note: `.github/workflows/` 부재 가정은 그대로다. 번들 검사와 비밀값 패턴 검사가 어디에 만들어지는지는 여전히 열려 있다. 막지는 않는다.

> R-07 Reviewer note: 읽기 횟수 재계산과 Neon 깨움 계산이 비용 표에 들어갔다. 다만 아래 BR5.5 상한 지적이 읽기 계산의 사진 수 가정과 관련된다.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| required-sections, upstream-coverage, linter, type-check, traceability | 이 심사 안에서 돌리지 않았다 | 게이트에서 센서가 자동으로 도는 단계라, 여기서는 직접 읽고 BR2.7, BR5.3, BR5.5, 프런트 컴포넌트, `apps/web/server/main.ts`, `Dockerfile`과 맞춰 보는 것으로 대신했다. 이 때문에 막지는 않는다. |

### Summary

이번에 더한 60초 제한, 배포 환경 메모리 저장소 거부, 모니터링 항목, 테스트 행은 BR2.7과 BR5.5에 맞고 대체로 구현 가능하다. 막는 사항은 아니고, 배포 환경을 알아보는 값을 이름으로 정해 두면 개발자가 추측하지 않고 구현할 수 있다.
