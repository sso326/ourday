## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-15T00:00:00Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md > BR5.3, BR5.5, BR8.1 / entities.md > SignedPhotoUrl | 서명된 주소를 "요청 때마다 새로 만든다"고 했고 하객 시트는 30초마다 모음을 다시 읽는다. 읽을 때마다 사진 주소가 바뀌면 브라우저 캐시가 맞지 않아 3열 격자의 1600px JPEG를 30초마다 전부 다시 받는다. 하객 50명이 시트를 열어 두면 사진 수 × 50명 × 2회/분 만큼 내려가는 양이 생긴다. 축소판은 어디에도 없다. 월 3만 원 상한(NFR4)을 직접 건드리는 비용 요인인데 비용 근거가 없다 | (1) 같은 photoId의 주소를 만료 구간 단위로 고정해(예: 만료 시각을 10분 단위로 맞춘 서명) 30초 새로 읽기가 같은 주소를 돌려주게 하거나, 화면이 photoId가 같고 만료가 멀면 기존 주소를 유지하게 한다. (2) 격자용 축소판(예: 긴 변 400px)을 만들지, 1600px 원본 하나로 갈지 정하고 월 전송량을 어림해 NFR4 안에 있음을 적는다 | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md > BR2.3, BR3.1~BR3.3 / functional-spec.md > W2 7, 공유 계약과 다른 폴더 | 서버가 하는 일은 10MB 파일 받기, HEIC 해독, 방향 적용, 다시 줄이기, JPEG 인코딩이다. 이를 하객별로만 차례로 처리하고(BR2.3) 서버 전체 동시 처리 수에는 상한이 없다. Fly 한 대는 실시간 정원 연결(U1·U2)과 같은 프로세스다. 12MP HEIC 한 장을 풀면 수십 MB의 메모리를 쓰니 결혼식 날 여러 하객이 동시에 올리면 메모리 부족으로 서버가 죽고 정원 전체가 끊길 수 있다. 영향 범위가 사진 기능에 머물지 않는다. 또 HEIC 해독은 네이티브 라이브러리가 필요해 배포 이미지 크기와 구성이 달라지는데, 이 가정이 어디에도 적혀 있지 않다 | 서버 전체의 동시 이미지 처리 수 상한(예: 2)과 대기 시간 초과를 규칙으로 더하고, 초과하면 STORAGE_UNAVAILABLE이 아닌 retryable 오류(예: BUSY)로 거절한다. 요청 본문 크기 한도(10MB+여유)와 처리 메모리 한도를 인프라 설계가 확정할 값으로 열린 질문에 적고, HEIC 처리 도구가 안 될 때의 대안(브라우저 변환 필수, 못 읽으면 안내)을 함께 적는다 | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md > BR6.1, BR2.5, BR1.4 | 하객 확인(BR1.1)은 올리기 시작에만 한다. 올리기가 처리 중일 때 삭제가 C7 order 10~50을 지나가면, 올리기가 마지막에 파일과 기록을 써서 지운 하객의 사진이 남을 수 있다. 전체 삭제(BR6.2)까지 안 지워지므로 AC8.2.1("저장소에서 사라진다")과 어긋난다. BR8.1이 닉네임 없는 사진을 목록에서 빼는 것도 이 사진을 가린다 | BR2.3의 하객별 직렬 처리와 같은 잠금을 deleteOne이 잡거나, 기록 쓰기 직전(BR2.5 2단계)에 하객이 아직 유효한지 다시 확인하도록 규칙과 테스트에 더한다 | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md > BR2.4, BR5.1, BR5.4 / functional-spec.md > U5 API(사진 올리기 응답) | 같은 올리기를 다시 보내면 "처음 결과"를 돌려준다. 그사이 그 사진이 거절됐다면 거절된 사진의 photoId와 현재 상태가 하객 응답에 나갈 수 있다. BR5.1("거절 사진의 photoId는 어떤 하객 응답에도 없다")과 BR5.4("거절 사실을 알리지 않는다")와 모순된다 | 재시도 응답은 상태와 상관없이 처음 응답 모양(status pending)으로 고정하고 상태를 읽지 않는다고 적는다. 거절·삭제된 사진의 재시도는 테스트로 확인한다 | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/rules.md > BR2.1 / frontend-components.md > ConsentCheck / functional-spec.md > W2 9 | 동의 유지 규칙이 세 곳에서 다르다. BR2.1은 "시트를 닫을 때까지 유지", 프런트 명세는 "유지하되 올리기 성공 뒤에는 비운다", W2 9와 상태 다이어그램(Done → Ready)은 성공 뒤 동의를 비운다 | 하나로 정한다. 동의가 사진 한 장마다라면 BR2.1을 "성공하면 비운다"로 고치고 BR2.1과 프런트 명세 문구를 맞춘다 | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/functional-spec.md > 공유 계약과 다른 폴더에 필요한 변경 2 / shared/contracts/guest-app-slots.ts, units/u1-first-slice/client/shell/GuestAppShell.tsx | C4 아이콘을 선택 항목으로 바꾸는 계획은 실현할 수 있다. 셸은 아이콘 주소가 없으면 `{icon && ...}`로 그림을 뺀다. 그런데 82행 `assetUrl(boot, b.icon)`은 `id: string`을 받아서 `icon?: AssetId`로 바꾸면 타입 검사가 깨진다. "타입과 테스트 한 줄"이라는 설명보다 U1 셸 코드를 한 곳 더 고쳐야 한다(`b.icon ? assetUrl(boot, b.icon) : undefined`). 셸 코드를 고치는 PR이라는 점이 계약 PR 설명에 없다 | 계약 PR 설명에 GuestAppShell.tsx 82행 수정과 "아이콘 없는 버튼 글자만 그림" 테스트(c4-slot-extensions.test.tsx 쪽)를 명시하고 U1 폴더가 바뀌는 PR이므로 진용 확인을 받는다 | New |
| R-07 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/entities.md > SignedPhotoUrl / rules.md > BR5.3 / inception/contract-design/contract-summary.md > Open questions C9 | contract-summary.md는 C9 주소 유효 시간이 "큰 화면 액자 한 바퀴보다 길어야 한다"고 U5·U6의 열린 질문으로 남겼다. U5 설계는 "30초 새로 읽기보다 길고 10분 이하"만 적어 U6 한 바퀴 조건이 빠졌고 BR5.3 문장도 "길고 짧아야 한다"로 깨져 있다 | 유효 시간 조건에 U6 액자 한 바퀴보다 길어야 한다를 더하고 BR5.3 문장을 고친다. 값 확정을 인프라 설계와 U6 몫으로 명시한다 | New |
| R-08 | Minor | aidlc/spaces/default/intents/261208-ourday-v1/construction/u5-photos/functional-design/traceability.json > AC5.2.2, rules.md > BR4.2 | AC5.2.2와 FR8.4는 "승인 즉시 보인다"인데 설계는 최대 30초 뒤(Q3 B)로 정했다. traceability는 이 차이를 알리지 않고 OK로 둔다. BR4.2는 INVALID_INPUT을 적었지만 API는 `to`를 approved \| rejected만 받으므로 정해진 길이 아닌 요청이 생기는 경우가 없고 어떤 입력이 INVALID_INPUT인지 정의가 없다 | AC5.2.2 항목에 "다음 읽기(최대 30초)에 보임, Q3 B로 두 사람이 정한 편차"를 적는다. BR4.2에서 INVALID_INPUT은 `to` 값이 허용 목록이 아닐 때로 정의한다 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 계약 대조(contract-summary.md C1·C2·C5·C7·C9, shared/contracts/*.ts) | C9 ApprovedPhoto(photoId, nickname, approvedAt, url, urlExpiresAt), listApprovedPhotos, countPhotosByGuest, STORAGE_UNAVAILABLE retryable true가 일치. `photos-read.ts`는 아직 없고 계약 PR로 더한다고 적혀 있어 맞음. C7 `photos.photos` order 50과 멱등·중단 규칙이 guest-deletion.ts와 일치. C5 `registerGuestRecordCount` 모양과 "관리자 확인 뒤에만 호출" 규칙이 맞음. C2 `setPhotoUploadsOpen`과 `photoUploadsOpen`이 garden-state.ts·garden-operations.ts와 맞음. MODE_CLOSED·UPLOADS_CLOSED는 코드에 상수 정의가 없고 contract-summary 문장 규칙이라 U5가 문자열로 쓴다 | 계약 정합성은 통과. 오류 코드 상수가 계약 코드에 없는 점은 U4 선례와 같아 문제 없음 |
| 수용 기준 추적 | AC5.1.1~AC5.3.3, AC8.2.1이 BR에 연결되고, AC8.2.2·AC8.2.3은 U1, AC8.2.4는 U3 몫으로 표시한 것이 stories.md와 unit-of-work 배정에 맞음 | 위 Minor(AC5.2.2 편차 표기)를 빼면 통과 |
| 상태 전환 일치 | BR4.2, 상태 표, mermaid 다이어그램이 모두 pending→approved/rejected, approved↔rejected로 일치 | 통과 |

### Summary

계약 모양, 승인 전 사진의 비공개, 서버의 위치 정보 삭제, 관리자 확인 순서, 검사 순서와 멱등 재시도는 대체로 일관되어 있고 U4 선례의 깊이를 맞춘다. 다만 30초 새로 읽기 때마다 주소가 바뀌어 전송 비용이 커질 수 있다는 점과, 서버 전체의 이미지 처리 동시 수에 상한이 없어 한 대짜리 서버(정원 실시간과 같은 프로세스)가 위험하다는 점은 구현 전에 규칙으로 정하는 편이 낫다. 나머지는 문구 정리 수준이어서 READY로 판정한다(Major 2건 이하).
