## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-15
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/infrastructure-design/infrastructure-specification.md > "사진 처리의 메모리" 표 | 메모리 추정이 JPEG만 기준으로 돼 있다. "줄이며 읽기로 수십 MB"는 JPEG의 축소 읽기에만 해당한다. 10MB 이하 PNG는 5천만 화소 상한 안에서도 약 4,900만 화소 x 4바이트(RGBA) = 약 200MB로 풀리고, 동시 2장이면 400MB다. 512MB 머신(Node 기본 사용량과 정원 접속 50명 포함)에서는 넘친다. 표의 합계 "150MB 안팎"과도 맞지 않는다. 우회해 보낸 큰 PNG 한 장으로 정원이 멈출 수 있다. | PNG와 JPEG의 최악 메모리를 따로 계산해 표에 적는다. 입력 화소 상한을 실제 합계에 맞게 낮추거나(예: 1600px 줄이기 전 입력은 1,600만~2,500만 화소 이하) PNG는 더 낮은 상한을 둔다. 미리보기 점검(cicd 6단계)에 "10MB 가까운 큰 PNG 두 장 동시" 항목을 더한다. | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md > BR1.4(50행 근처 처리 순서) 및 BR2.7, infrastructure-specification.md > "올리기 받기"·"동시 처리 상한" | 동시 처리 자리(BR2.7)는 형식·크기 검사와 1분 5장 검사 뒤에 잡는다. 그런데 형식·크기 검사는 본문을 다 받은 뒤에 하므로, 자리를 기다리는 요청(최대 10초)과 자리 앞의 모든 요청이 본문을 메모리에 쌓는다. 하객 한 명당 최대 10.5MB이고 하객 수를 막는 상한이 없다. 결혼식 날 20명이 동시에 올리면 약 200MB가 처리 상한 밖에서 쌓인다. 처리 상한 2장은 이 구간을 지키지 못한다. 본문 한도 10.5MB도 같은 이유로 "1장당"일 뿐 서버 전체 한도가 아니다. | 본문을 받기 전에(또는 받는 중에 스트리밍으로 임시 파일 없이) 서버 전체 "받는 중" 수에 상한을 둔다. 예를 들어 자리 획득을 본문 읽기 앞으로 옮기고, 하객 확인·같은 올리기 확인·스위치·동의·1분 5장은 헤더와 앞부분으로 먼저 걸러낸다. 아니면 받는 중인 본문 합계에 한도를 두고 넘으면 UPLOAD_BUSY로 답한다. 이 값을 메모리 표에 합산한다. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md > BR5.3 | 인프라 설계는 "서명 시각을 10분 구간 시작으로 고정, 유효 15분"이라 어느 때 받아도 5분 넘게 남는다. 그런데 BR5.3은 아직 "남은 시간이 5분보다 짧으면 다음 구간 주소를 준다"고 적고 유효 시간 "제안 10분"이라 한다. 이 문장대로 구현하면 미래 시각으로 서명한 주소를 만들게 돼 S3 계열 시각 오차 검사에 걸릴 수 있다. 인프라 설계의 방식 자체는 AWS SDK v3 서명기의 `signingDate` 옵션과 SigV4 규칙으로 실현 가능하다(같은 구간 안에서 주소가 같다). | BR5.3에서 "다음 구간 주소" 문장을 지우고 "구간 시작 시각으로 서명, 유효 15분, 발급 시점에 5분 넘게 남음"으로 맞춘다. C9의 `urlExpiresAt`이 구간 시작 + 15분임을 적는다. 미리보기에서 서명된 주소가 Tigris에서 열리는지 처음 확인할 때 이 방식(과거 시각 서명)도 함께 본다. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/frontend-components.md > 66행 "받는 형식" | 파일 고르기에 `accept`로 HEIC를 직접 적으면 iPhone이 고를 때 JPEG로 자동 변환해 주지 않고 HEIC 원본을 넘기는 경우가 있다(확인 필요). 그러면 Q2 B가 기대는 "iPhone은 고를 때 대부분 JPEG로 바꿔 준다"는 전제가 약해지고, 카카오톡 안 브라우저에서 변환 실패가 늘 수 있다. 문서가 `accept` 값을 정하지 않았다. | `accept`를 `image/*` 또는 `image/jpeg,image/png`로 둘지 정하고, 4종 실기기 점검에 "iPhone 사진 고르기 결과가 JPEG인지"를 더한다. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/infrastructure-design/cicd-pipeline.md > 되돌리기 "U5 이전 버전으로 되돌릴 때" | U5 이전 버전에는 C7 삭제 단계 `photos.photos`가 없다. 그 상태에서 하객이나 전체 삭제를 하면 Tigris 사진 파일이 남는다(NFR7, AC8.2.1). 문서는 "사진은 그대로 남는다"만 적고 삭제 공백은 다루지 않는다. | 되돌린 동안에는 하객 삭제를 하지 않는다고 적거나, U5 버전으로 다시 올린 뒤 삭제 단계를 다시 실행한다는 절차를 더한다. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/infrastructure-design/cicd-pipeline.md > Assumptions & Open Questions 첫 항목, 단계표 | 저장소에 `.github/workflows/`가 아직 없다. 단계표는 아직 없는 흐름에 U5가 더하는 일을 적은 것이고, 비밀값·번들 지킴 검사의 실제 위치가 없다. 문서가 이를 가정으로 적어 두었으므로 막지는 않는다. 다만 "번들에 Tigris 비밀값 이름과 저장소 SDK가 없다"는 검사가 그 전에는 사람 손에 달려 있다. | U1의 CI 구축 시점이나 U5 코드 생성 시점에 번들 검사와 비밀값 패턴 검사를 가장 먼저 만들 것으로 표시한다. 그 전까지는 PR 설명에 검사 결과를 적는 약속을 유지한다. | New |
| R-07 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/infrastructure-design/infrastructure-specification.md > "비용 (NFR4)" 표와 monitoring-design.md > Tigris 사용량 | 비용 0원 근거(Tigris 무료 한도, Neon 깨움)가 모두 2026-12-15 웹 자료와 가정이다. 읽기 횟수 계산에서 "사진 시트를 열 때 칸마다 1회"는 맞지만, 열어 둔 시트에서 10분 구간이 바뀔 때마다 보이는 칸이 다시 받는 횟수와 Neon이 30초 새로 읽기로 계속 깨어 있는 계산 시간은 계산에 없다. 월 3만 원 상한과의 거리는 충분히 커서(넘어도 몇백 원) 막지는 않는다. | 코드 생성 전 가격표 재확인과 청첩장 발송 첫 주 사용량 확인(문서가 이미 적음)을 그대로 두되, Neon 계산 시간(0.25 CU 기준 시간)의 대략 계산을 한 줄 더한다. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 검증 도구 | 이 단계 정의에 지정된 도구 없음. 대신 `grep`으로 HEIC·축소판 문구, 파일을 직접 대조 | 아래 요약 참고 |
| HEIC 되돌려 적기(Q2 B) | requirements.md FR8.2, stories.md AC5.1.2, rules.md BR2.2·BR3.1·BR3.4, entities.md, functional-spec.md, frontend-components.md 모두 "서버는 HEIC를 받지 않음, 브라우저가 바꿀 때만"으로 일치. "서버가 HEIC를 바꾼다"는 문구는 이력 문서(functional-design-questions.md, memory.md)에만 남음 | 현행 문서의 남은 모순 없음 |
| 축소판 되돌려 적기(Q4 A) | rules.md BR2.5(파일 둘 쓰기·실패 시 둘 지우기), BR3.2·BR3.4, BR5.3, BR6.1(파일 둘 지우기), entities.md PhotoFile variant, functional-spec.md W1(thumbUrl), infra 명세의 쓰기·지우기·비용 표에 모두 반영. C9 `ApprovedPhoto` 모양(contract-summary.md C9)은 그대로이고 thumbUrl은 하객 쪽 응답(W1)과 관리 응답에만 있다 | C9를 바꾸지 않은 판단은 맞다. 소비자 U6·U7은 `url`(화면용)만 쓰면 되고, 축소판은 U5 내부 용도다. U7이 나중에 축소판을 원하면 계약 변경이 필요하다는 점만 U7 설계 때 기억하면 된다 |
| 비밀값 경계 | Tigris 키는 Fly 비밀값에만 있고 CI는 가짜 저장소를 쓰며 `.env.example`엔 이름만 둔다. 번들·패턴 검사가 단계 3에 있다 | project.md Forbidden과 맞는다. 검사 도구는 아직 없는 CI에 의존한다(위 Minor) |
| 배포 흐름 | 계약 PR(squash) → U5 Unit 작업(publish/pin/land) 순서, 처음 한 번 버킷 만들기, 미리보기 확인 항목, 되돌리기 표, 배포 멈춤 기간 모두 team.md Way of Working와 U4 선례와 일치 | 빠진 항목은 위 Minor 한 건(삭제 공백) |

### Summary

HEIC 철회와 축소판은 기능 설계·요구사항·스토리·계약에 일관되게 되돌려 적혔고, Tigris 비밀값 경계·비용·배포 순서도 U1·U4 선례와 맞다. 다만 512MB 머신의 보호가 충분하지 않다. 큰 PNG의 해독 메모리를 과소 추정했고, 동시 처리 상한 2장은 본문을 받는 구간(자리를 잡기 전)을 지키지 못한다. 이 두 건(Major 2)은 코드 생성 전에 설계에 반영하길 권한다. Major가 2건이라 규칙상 READY지만, 두 건을 고치지 않으면 결혼식 날 정원 실시간이 위협받는다.
