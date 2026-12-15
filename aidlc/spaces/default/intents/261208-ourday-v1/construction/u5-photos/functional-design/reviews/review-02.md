## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-15T09:08:09Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md > BR5.3, BR5.5, BR8.1 / entities.md > SignedPhotoUrl | 서명된 주소를 "요청 때마다 새로 만든다"고 했고 하객 시트는 30초마다 모음을 다시 읽는다. 읽을 때마다 사진 주소가 바뀌면 브라우저 캐시가 맞지 않아 3열 격자의 1600px JPEG를 30초마다 전부 다시 받는다. 하객 50명이 시트를 열어 두면 사진 수 × 50명 × 2회/분 만큼 내려가는 양이 생긴다. 축소판은 어디에도 없다. 월 3만 원 상한(NFR4)을 직접 건드리는 비용 요인인데 비용 근거가 없다 | (1) 같은 photoId의 주소를 만료 구간 단위로 고정해(예: 만료 시각을 10분 단위로 맞춘 서명) 30초 새로 읽기가 같은 주소를 돌려주게 하거나, 화면이 photoId가 같고 만료가 멀면 기존 주소를 유지하게 한다. (2) 격자용 축소판(예: 긴 변 400px)을 만들지, 1600px 원본 하나로 갈지 정하고 월 전송량을 어림해 NFR4 안에 있음을 적는다 | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md > BR2.3, BR3.1~BR3.3 / functional-spec.md > W2 7, 공유 계약과 다른 폴더 | 서버가 하는 일은 10MB 파일 받기, HEIC 해독, 방향 적용, 다시 줄이기, JPEG 인코딩이다. 이를 하객별로만 차례로 처리하고(BR2.3) 서버 전체 동시 처리 수에는 상한이 없다. Fly 한 대는 실시간 정원 연결(U1·U2)과 같은 프로세스다. 12MP HEIC 한 장을 풀면 수십 MB의 메모리를 쓰니 결혼식 날 여러 하객이 동시에 올리면 메모리 부족으로 서버가 죽고 정원 전체가 끊길 수 있다. 영향 범위가 사진 기능에 머물지 않는다. 또 HEIC 해독은 네이티브 라이브러리가 필요해 배포 이미지 크기와 구성이 달라지는데, 이 가정이 어디에도 적혀 있지 않다 | 서버 전체의 동시 이미지 처리 수 상한(예: 2)과 대기 시간 초과를 규칙으로 더하고, 초과하면 STORAGE_UNAVAILABLE이 아닌 retryable 오류(예: BUSY)로 거절한다. 요청 본문 크기 한도(10MB+여유)와 처리 메모리 한도를 인프라 설계가 확정할 값으로 열린 질문에 적고, HEIC 처리 도구가 안 될 때의 대안(브라우저 변환 필수, 못 읽으면 안내)을 함께 적는다 | Resolved (reviewer) |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md > BR6.1, BR2.5, BR1.4 | 하객 확인(BR1.1)은 올리기 시작에만 한다. 올리기가 처리 중일 때 삭제가 C7 order 10~50을 지나가면, 올리기가 마지막에 파일과 기록을 써서 지운 하객의 사진이 남을 수 있다. 전체 삭제(BR6.2)까지 안 지워지므로 AC8.2.1("저장소에서 사라진다")과 어긋난다. BR8.1이 닉네임 없는 사진을 목록에서 빼는 것도 이 사진을 가린다 | BR2.3의 하객별 직렬 처리와 같은 잠금을 deleteOne이 잡거나, 기록 쓰기 직전(BR2.5 2단계)에 하객이 아직 유효한지 다시 확인하도록 규칙과 테스트에 더한다 | Resolved (reviewer) |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md > BR2.4, BR5.1, BR5.4 / functional-spec.md > U5 API(사진 올리기 응답) | 같은 올리기를 다시 보내면 "처음 결과"를 돌려준다. 그사이 그 사진이 거절됐다면 거절된 사진의 photoId와 현재 상태가 하객 응답에 나갈 수 있다. BR5.1("거절 사진의 photoId는 어떤 하객 응답에도 없다")과 BR5.4("거절 사실을 알리지 않는다")와 모순된다 | 재시도 응답은 상태와 상관없이 처음 응답 모양(status pending)으로 고정하고 상태를 읽지 않는다고 적는다. 거절·삭제된 사진의 재시도는 테스트로 확인한다 | Resolved (reviewer) |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md > BR2.1 / frontend-components.md > ConsentCheck / functional-spec.md > W2 9 | 동의 유지 규칙이 세 곳에서 다르다. BR2.1은 "시트를 닫을 때까지 유지", 프런트 명세는 "유지하되 올리기 성공 뒤에는 비운다", W2 9와 상태 다이어그램(Done → Ready)은 성공 뒤 동의를 비운다 | 하나로 정한다. 동의가 사진 한 장마다라면 BR2.1을 "성공하면 비운다"로 고치고 BR2.1과 프런트 명세 문구를 맞춘다 | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/functional-spec.md > 공유 계약과 다른 폴더에 필요한 변경 2 / shared/contracts/guest-app-slots.ts, units/u1-first-slice/client/shell/GuestAppShell.tsx | C4 아이콘을 선택 항목으로 바꾸는 계획은 실현할 수 있다. 셸은 아이콘 주소가 없으면 `{icon && ...}`로 그림을 뺀다. 그런데 82행 `assetUrl(boot, b.icon)`은 `id: string`을 받아서 `icon?: AssetId`로 바꾸면 타입 검사가 깨진다. "타입과 테스트 한 줄"이라는 설명보다 U1 셸 코드를 한 곳 더 고쳐야 한다(`b.icon ? assetUrl(boot, b.icon) : undefined`). 셸 코드를 고치는 PR이라는 점이 계약 PR 설명에 없다 | 계약 PR 설명에 GuestAppShell.tsx 82행 수정과 "아이콘 없는 버튼 글자만 그림" 테스트(c4-slot-extensions.test.tsx 쪽)를 명시하고 U1 폴더가 바뀌는 PR이므로 진용 확인을 받는다 | Resolved (reviewer) |
| R-07 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/entities.md > SignedPhotoUrl / rules.md > BR5.3 / inception/contract-design/contract-summary.md > Open questions C9 | contract-summary.md는 C9 주소 유효 시간이 "큰 화면 액자 한 바퀴보다 길어야 한다"고 U5·U6의 열린 질문으로 남겼다. U5 설계는 "30초 새로 읽기보다 길고 10분 이하"만 적어 U6 한 바퀴 조건이 빠졌고 BR5.3 문장도 "길고 짧아야 한다"로 깨져 있다 | 유효 시간 조건에 U6 액자 한 바퀴보다 길어야 한다를 더하고 BR5.3 문장을 고친다. 값 확정을 인프라 설계와 U6 몫으로 명시한다 | Resolved (reviewer) |
| R-08 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/traceability.json > AC5.2.2, rules.md > BR4.2 | AC5.2.2와 FR8.4는 "승인 즉시 보인다"인데 설계는 최대 30초 뒤(Q3 B)로 정했다. traceability는 이 차이를 알리지 않고 OK로 둔다. BR4.2는 INVALID_INPUT을 적었지만 API는 `to`를 approved \| rejected만 받으므로 정해진 길이 아닌 요청이 생기는 경우가 없고 어떤 입력이 INVALID_INPUT인지 정의가 없다 | AC5.2.2 항목에 "다음 읽기(최대 30초)에 보임, Q3 B로 두 사람이 정한 편차"를 적는다. BR4.2에서 INVALID_INPUT은 `to` 값이 허용 목록이 아닐 때로 정의한다 | Resolved (reviewer) |
| R-09 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md > BR2.7 (60초 읽기 제한) / BR2.3 | 60초 제한은 자리 하나가 붙잡히는 시간을 막지만, 한 번 시간 초과가 난 뒤 곧바로 다시 보내는 일은 막지 않는다. 1분 5장 제한(BR2.3)은 저장에 성공한 것만 세므로 시간 초과 시도는 세지 않는다. 하객 둘이 계속 다시 보내면 두 자리를 60초씩 번갈아 계속 잡아 둘 수 있다. 느린 회선의 정직한 하객도 같은 사진을 같은 속도로 다시 보내 UPLOAD_BUSY를 반복해서 받는다. 서버가 바쁘다는 뜻의 오류라 하객이 원인을 알 수 없다. | 읽기 시간 초과 시도도 하객별로 센다(예: 1분 안 시간 초과 3회면 RATE_LIMITED)는 규칙을 더하거나, 이 위험을 50명 규모에서 받아들인다고 적는다. 시간 초과를 UPLOAD_BUSY와 따로 구분되는 코드나 안내 문구(연결이 느려요)로 낼지 정한다. | New |
| R-10 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/infrastructure-design/infrastructure-specification.md > 동시 처리 상한 (26행) / cicd-pipeline.md > 실패 상황 (48행) | BR2.7에 60초 읽기 제한이 생겼지만 인프라 명세의 동시 처리 상한 행과 CI 실패 상황 목록에는 이 제한도 느린 업로드 테스트도 없다. 명세는 "파일을 받는 구간까지 상한 안에 넣는다"고만 적어, 이 구간에 기한이 있는지 알 수 없다. 앞서 코드 생성 검토가 지적한 멈춘 업로드 문제의 해결책이 설계에만 있고 하류 문서에는 없다. | 인프라 명세의 해당 행에 60초 기한과 서버 요청 시간 제한 값을 맞춰 적고, 멈춘 스트림이 60초 뒤 자리를 돌려주는 테스트를 실패 상황 목록과 코드 생성 계획에 더한다. | New |
| R-11 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md > BR5.5 (200장 상한), BR8.1 / traceability.json > FR8.4, AC5.2.2 / frontend-components.md > ApprovedPhotoGrid | 200장 상한은 상위 요구사항 FR8.4, FR8.5, AC5.2.2 어디에도 없다. 승인된 사진은 정원에 보인다고만 적혀 있어, 하객 시트에서 오래된 승인 사진이 사라지는 것은 상위 문서와의 편차다. traceability는 30초 편차만 적고 이 상한은 적지 않았다. 프런트 명세에도 상한이 없어 화면은 잘린 사실을 알리지 않는다. 또 BR8.1은 닉네임 없는 사진을 빼는데, 상한을 그 제외 앞에 적용하는지 뒤에 적용하는지, 승인을 취소했다 다시 승인한 사진이 최근 순서에서 맨 앞으로 오는지 적혀 있지 않다. | traceability의 AC5.2.2 항목에 "하객 시트는 최근 승인 200장까지, 두 사람 결정(2026-12-15)"을 편차로 더하고 프런트 명세에도 상한을 적는다. 상한은 닉네임 없는 사진을 뺀 뒤 적용하고 정렬은 approvedAt 기준이라고 BR5.5에 한 줄 더한다. | New |

> R-01 Reviewer note: BR5.3은 주소를 10분 구간 시작 시각으로 서명하고 유효 시간을 15분으로 둔다. 같은 구간 안에서는 주소가 같다. 격자는 축소판(thumbUrl)을 쓴다(BR3.2, BR5.5). 월 전송량은 인프라 설계 쪽에 둔다고 적혀 있다.

> R-02 Reviewer note: BR2.7이 서버 전체 동시 처리 2장, 기다림 2개, 10초 대기, UPLOAD_BUSY를 정했다. 파일은 자리를 얻은 뒤에만 읽는다.

> R-03 Reviewer note: BR2.5 2단계가 하객 재확인과 기록 쓰기를 하객별 차례 안에서 하고, BR6.1도 같은 차례를 지난다.

> R-04 Reviewer note: BR2.4가 재시도 응답을 처음 성공 모양으로 고정하고 photoId와 상태를 담지 않는다고 적었다.

> R-05 Reviewer note: BR2.1과 프런트 명세 모두 "성공하거나 시트를 닫으면 비운다"로 같다.

> R-06 Reviewer note: 공유 계약 변경 항목이 GuestAppShell.tsx 82행 수정을 적고 변경 파일 목록에도 올라 있다.

> R-07 Reviewer note: BR5.3이 U6 액자 한 바퀴 조건과 15분 유효 시간을 적었다.

> R-08 Reviewer note: traceability의 AC5.2.2 항목에 30초 편차가 적혔고, BR4.2가 INVALID_INPUT의 뜻을 정했다.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| required-sections, upstream-coverage, linter, type-check, traceability sensors | 이 검토에서 직접 실행하지 않았다(도구 출력이 브리프에 없음). | 규칙, 명세, traceability.json을 직접 읽어 BR2.7, BR5.5의 앞뒤 참조와 상위 문서(FR8.4, AC5.2.2)를 확인했다. 센서 결과는 게이트에서 따로 본다. |

### Summary

새로 더한 BR2.7(60초 읽기 제한)과 BR5.5(200장 상한)는 기존 설계와 맞물리고 W1 3단계, 테스트 목록과도 일치한다. 이전 검토의 지적 8건은 모두 고쳐졌다. 남은 것은 시간 초과의 반복 시도와 오류 구분, 인프라 명세 반영, 200장 편차 기록이라는 가벼운 보완 세 건이다.
